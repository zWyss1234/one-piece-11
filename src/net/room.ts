// Connexion entre les deux joueurs via le relais Cloudflare (dossier server/).
// L'hôte ouvre une partie avec un code, l'invité la rejoint avec ce code.
// Le relais transmet chaque message de l'un à l'autre : ça marche sur tous les réseaux (Wi-Fi, 4G…).

const RELAY_URL: string = import.meta.env.VITE_RELAY_URL ?? 'ws://localhost:8787'
const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789' // sans 0/O ni 1/I pour éviter les confusions
const CONNECT_TIMEOUT = 10_000
const PING_EVERY = 25_000
/** Après une coupure, on retente pendant ce temps avant d'abandonner. */
const RECONNECT_FOR = 90_000
const SAVED_KEY = 'op11-room'
const SAVED_FOR = 2 * 60 * 60 * 1000
const KEYS_KEY = 'op11-room-keys'

export type Role = 'host' | 'guest'
export type Status = 'idle' | 'waiting' | 'connecting' | 'connected' | 'reconnecting' | 'closed' | 'error'
/** L'autre joueur : présent, déconnecté (il peut revenir) ou parti pour de bon. */
export type Peer = 'none' | 'here' | 'away' | 'gone'

/** Message échangé entre les deux joueurs. Les modes de jeu ajouteront leurs propres types. */
export type Message =
  | { type: 'hello'; name: string }
  | { type: 'chat'; name: string; text: string }
  | { type: 'game'; payload: unknown }

type SystemMessage = { sys: 'ready' | 'peer-joined' } | { sys: 'peer-left'; gone?: boolean } | { sys: 'error'; reason: string }

export interface RoomEvents {
  onStatus: (status: Status, detail?: string) => void
  onMessage: (msg: Message) => void
  onPeer?: (peer: Peer) => void
}

/** Partie en cours gardée pour la durée de l'onglet : un rechargement de la page la reprend. */
export interface SavedRoom {
  code: string
  role: Role
  key: string
  at: number
  /** Partie classée (arbitrée par le serveur) : la place du joueur. */
  seat?: 'X' | 'O'
}

function randomKey(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(18))
  return btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

export function savedRoom(): SavedRoom | null {
  try {
    const r = JSON.parse(sessionStorage.getItem(SAVED_KEY) ?? 'null') as SavedRoom | null
    if (!r || typeof r.code !== 'string' || (r.role !== 'host' && r.role !== 'guest') || typeof r.key !== 'string') return null
    return Date.now() - r.at < SAVED_FOR ? r : null
  } catch {
    return null
  }
}
function saveRoom(r: SavedRoom | null, id?: string) {
  try {
    if (r) sessionStorage.setItem(SAVED_KEY, JSON.stringify(r))
    else sessionStorage.removeItem(SAVED_KEY)
    // Clés gardées par code : rouvrir le lien d'invitation après avoir fermé l'onglet reprend la place.
    const keys = JSON.parse(localStorage.getItem(KEYS_KEY) ?? '{}') as Record<string, { key: string; at: number }>
    for (const c of Object.keys(keys)) if (Date.now() - keys[c].at > SAVED_FOR) delete keys[c]
    if (r) keys[`${r.role}:${r.code}`] = { key: r.key, at: r.at }
    else if (id) delete keys[id]
    localStorage.setItem(KEYS_KEY, JSON.stringify(keys))
  } catch {
    /* stockage indisponible : pas de reprise après rechargement */
  }
}
function keptKey(id: string): string | undefined {
  try {
    const k = (JSON.parse(localStorage.getItem(KEYS_KEY) ?? '{}') as Record<string, { key: string; at: number }>)[id]
    return k && Date.now() - k.at < SAVED_FOR && typeof k.key === 'string' ? k.key : undefined
  } catch {
    return undefined
  }
}

function randomCode(length = 5): string {
  let code = ''
  const bytes = crypto.getRandomValues(new Uint8Array(length))
  for (const b of bytes) code += CODE_CHARS[b % CODE_CHARS.length]
  return code
}

export function normalizeCode(raw: string): string {
  return raw.trim().toUpperCase().replace(/[^A-Z0-9]/g, '')
}

export class Room {
  private ws: WebSocket | null = null
  private timers: number[] = []
  private peerHere = false
  private left = false
  /** Déjà entré dans la partie une fois : une coupure déclenche alors une reconnexion. */
  private joined = false
  private lostAt = 0
  private retry = 0
  readonly role: Role
  readonly key: string
  /** Partie classée : le serveur fait foi, le joueur a cette place. */
  readonly seat: 'X' | 'O' | null = null
  code: string
  private events: RoomEvents

  private constructor(role: Role, code: string, events: RoomEvents, key = randomKey(), seat: 'X' | 'O' | null = null) {
    this.role = role
    this.code = code
    this.events = events
    this.key = key
    this.seat = seat
  }

  /** Partie classée : on rejoint l'arbitre du serveur avec la clé reçue de la file d'attente. */
  static ranked(code: string, seat: 'X' | 'O', key: string, events: RoomEvents): Room {
    const room = new Room('guest', code, events, key, seat)
    room.connect()
    return room
  }

  /** Reprend la partie de l'onglet après un rechargement de la page. */
  static resume(saved: SavedRoom, events: RoomEvents): Room {
    const room = new Room(saved.role, saved.code, events, saved.key, saved.seat ?? null)
    room.joined = true
    room.lostAt = Date.now()
    room.connect()
    return room
  }

  /** Crée une partie et attend que l'ami la rejoigne. */
  static host(events: RoomEvents): Room {
    const room = new Room('host', randomCode(), events)
    room.connect()
    return room
  }

  /** Ouvre une partie avec un code donné par le serveur (partie rapide contre un inconnu). */
  static hostCode(code: string, events: RoomEvents): Room {
    const room = new Room('host', normalizeCode(code), events)
    room.connect()
    return room
  }

  /** Rejoint la partie d'un ami à partir de son code. */
  static join(code: string, events: RoomEvents): Room {
    const c = normalizeCode(code)
    const room = new Room('guest', c, events, keptKey(`guest:${c}`))
    room.connect()
    return room
  }

  private connect(retries = 3) {
    this.clearTimers()
    this.events.onStatus(this.joined ? 'reconnecting' : 'connecting')
    const ws = new WebSocket(this.seat
      ? `${RELAY_URL}/ranked/${this.code}?seat=${this.seat}&key=${this.key}`
      : `${RELAY_URL}/room/${this.code}?role=${this.role}&key=${this.key}`)
    this.ws = ws
    let settled = false

    this.timers.push(
      window.setTimeout(() => {
        if (settled) return
        settled = true
        ws.close()
        if (this.joined) this.reconnectLater()
        else this.fail('Le serveur de jeu ne répond pas. Vérifie ta connexion internet et réessaie.')
      }, CONNECT_TIMEOUT),
    )

    ws.onmessage = (e) => {
      if (e.data === 'pong') return
      let data: SystemMessage | Message
      try {
        data = JSON.parse(e.data)
      } catch {
        return
      }
      if (!('sys' in data)) return this.events.onMessage(data)

      switch (data.sys) {
        case 'ready':
          settled = true
          this.joined = true
          this.retry = 0
          this.lostAt = 0
          saveRoom({ code: this.code, role: this.role, key: this.key, at: Date.now(), ...(this.seat ? { seat: this.seat } : {}) })
          this.timers.push(window.setInterval(() => ws.readyState === WebSocket.OPEN && ws.send('ping'), PING_EVERY))
          // Sans l'autre joueur pour l'instant ; « peer-joined » suit tout de suite s'il est là.
          if (this.role === 'host' && !this.peerHere) this.events.onStatus('waiting')
          if (this.peerHere) {
            this.events.onStatus('connected')
            this.events.onPeer?.('away')
          }
          break
        case 'peer-joined':
          this.peerHere = true
          this.events.onStatus('connected')
          this.events.onPeer?.('here')
          break
        case 'peer-left':
          if (data.gone) {
            this.peerHere = false
            this.events.onPeer?.('gone')
            this.events.onStatus('closed')
          } else {
            this.events.onPeer?.('away')
          }
          break
        case 'error':
          settled = true
          if (data.reason === 'taken' && this.role === 'host' && retries > 0 && !this.joined) {
            // Code déjà utilisé par une autre partie : on en tire un nouveau.
            this.code = randomCode()
            this.connect(retries - 1)
          } else {
            if (this.joined) saveRoom(null, `${this.role}:${this.code}`) // la place n'existe plus (partie oubliée par le serveur)
            this.fail(this.joined && data.reason !== 'no-opponent' ? 'La partie n’existe plus sur le serveur.' : describeError(data.reason))
          }
          break
      }
    }

    ws.onclose = (e) => {
      if (this.ws !== ws || this.left) return
      if (e.code === 4001) return // remplacée par une nouvelle connexion (autre onglet)
      if (!settled) {
        settled = true
        if (this.joined) return this.reconnectLater()
        return this.fail('Impossible de joindre le serveur de jeu. Vérifie ta connexion internet.')
      }
      if (this.joined) this.reconnectLater()
      else this.fail('La connexion au serveur de jeu a été coupée.')
    }
    ws.onerror = () => {
      /* onclose suit toujours : c'est lui qui décide */
    }
  }

  /** Coupure (réseau, mise en veille du téléphone) : on retente, de plus en plus espacé. */
  private reconnectLater() {
    this.clearTimers()
    this.ws = null
    if (!this.lostAt) this.lostAt = Date.now()
    if (Date.now() - this.lostAt > RECONNECT_FOR) {
      saveRoom(null)
      return this.fail('La connexion au serveur de jeu a été coupée.')
    }
    this.events.onStatus('reconnecting')
    const delay = Math.min(8000, 1000 * 2 ** this.retry++)
    this.timers.push(window.setTimeout(() => this.connect(), delay))
  }

  /** Retente tout de suite (retour sur l'onglet, réseau revenu). */
  wake() {
    if (this.left || !this.joined || this.ws) return
    this.retry = 0
    this.connect()
  }

  private fail(detail: string) {
    this.clearTimers()
    this.ws = null
    this.events.onStatus('error', detail)
  }

  private clearTimers() {
    this.timers.forEach((t) => clearTimeout(t))
    this.timers = []
  }

  send(msg: Message) {
    if (this.ws?.readyState === WebSocket.OPEN) this.ws.send(JSON.stringify(msg))
  }

  /** Quitte la partie pour de bon : la place est libérée et l'autre joueur est prévenu. */
  leave() {
    this.left = true
    this.clearTimers()
    saveRoom(null, `${this.role}:${this.code}`)
    this.ws?.close(1000, 'leave')
    this.ws = null
  }
}

function describeError(reason: string): string {
  switch (reason) {
    case 'not-found':
      return "Aucune partie trouvée avec ce code. Vérifie le code ou demande à ton ami d'en créer une nouvelle."
    case 'full':
      return 'Cette partie est déjà complète (2 joueurs).'
    case 'taken':
      return 'Impossible de créer la partie, réessaie.'
    case 'denied':
      return 'Cette partie classée ne t’est pas destinée.'
    case 'no-opponent':
      return 'Ton adversaire n’est pas arrivé : la partie classée est annulée, ton classement ne change pas.'
    default:
      return `Erreur de connexion (${reason}).`
  }
}
