// Connexion entre les deux joueurs via le relais Cloudflare (dossier server/).
// L'hôte ouvre une partie avec un code, l'invité la rejoint avec ce code.
// Le relais transmet chaque message de l'un à l'autre : ça marche sur tous les réseaux (Wi-Fi, 4G…).

const RELAY_URL: string = import.meta.env.VITE_RELAY_URL ?? 'ws://localhost:8787'
const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789' // sans 0/O ni 1/I pour éviter les confusions
const CONNECT_TIMEOUT = 10_000
const PING_EVERY = 25_000

export type Role = 'host' | 'guest'
export type Status = 'idle' | 'waiting' | 'connecting' | 'connected' | 'closed' | 'error'

/** Message échangé entre les deux joueurs. Les modes de jeu ajouteront leurs propres types. */
export type Message =
  | { type: 'hello'; name: string }
  | { type: 'chat'; name: string; text: string }
  | { type: 'game'; payload: unknown }

type SystemMessage = { sys: 'ready' | 'peer-joined' | 'peer-left' } | { sys: 'error'; reason: string }

export interface RoomEvents {
  onStatus: (status: Status, detail?: string) => void
  onMessage: (msg: Message) => void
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
  readonly role: Role
  code: string
  private events: RoomEvents

  private constructor(role: Role, code: string, events: RoomEvents) {
    this.role = role
    this.code = code
    this.events = events
  }

  /** Crée une partie et attend que l'ami la rejoigne. */
  static host(events: RoomEvents): Room {
    const room = new Room('host', randomCode(), events)
    room.connect()
    return room
  }

  /** Rejoint la partie d'un ami à partir de son code. */
  static join(code: string, events: RoomEvents): Room {
    const room = new Room('guest', normalizeCode(code), events)
    room.connect()
    return room
  }

  private connect(retries = 3) {
    this.clearTimers()
    this.events.onStatus('connecting')
    const ws = new WebSocket(`${RELAY_URL}/room/${this.code}?role=${this.role}`)
    this.ws = ws
    let settled = false

    this.timers.push(
      window.setTimeout(() => {
        if (settled) return
        ws.close()
        this.fail('Le serveur de jeu ne répond pas. Vérifie ta connexion internet et réessaie.')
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
          this.timers.push(window.setInterval(() => ws.readyState === WebSocket.OPEN && ws.send('ping'), PING_EVERY))
          if (this.role === 'host') this.events.onStatus('waiting')
          break
        case 'peer-joined':
          this.peerHere = true
          this.events.onStatus('connected')
          break
        case 'peer-left':
          this.peerHere = false
          this.events.onStatus('closed')
          break
        case 'error':
          settled = true
          if (data.reason === 'taken' && this.role === 'host' && retries > 0) {
            // Code déjà utilisé par une autre partie : on en tire un nouveau.
            this.code = randomCode()
            this.connect(retries - 1)
          } else {
            this.fail(describeError(data.reason))
          }
          break
      }
    }

    ws.onclose = () => {
      if (this.ws !== ws || this.left || !settled) return
      if (this.peerHere || this.role === 'host') this.fail('La connexion au serveur de jeu a été coupée.')
    }
    ws.onerror = () => {
      if (this.ws !== ws || settled) return
      settled = true
      this.fail('Impossible de joindre le serveur de jeu. Vérifie ta connexion internet.')
    }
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

  leave() {
    this.left = true
    this.clearTimers()
    this.ws?.close()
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
    default:
      return `Erreur de connexion (${reason}).`
  }
}
