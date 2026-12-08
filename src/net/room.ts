import Peer, { type DataConnection } from 'peerjs'

// Connexion directe entre deux navigateurs (WebRTC) via le serveur PeerJS public et gratuit.
// L'hôte s'enregistre sous l'identifiant "op11-<CODE>", l'invité s'y connecte avec le code.

const PREFIX = 'op11-'
const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789' // sans 0/O ni 1/I pour éviter les confusions

export type Role = 'host' | 'guest'
export type Status = 'idle' | 'waiting' | 'connecting' | 'connected' | 'closed' | 'error'

/** Message échangé entre les deux joueurs. Les modes de jeu ajouteront leurs propres types. */
export type Message =
  | { type: 'hello'; name: string }
  | { type: 'chat'; name: string; text: string }
  | { type: 'game'; payload: unknown }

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
  private peer: Peer | null = null
  private conn: DataConnection | null = null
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
    room.startHost()
    return room
  }

  /** Rejoint la partie d'un ami à partir de son code. */
  static join(code: string, events: RoomEvents): Room {
    const room = new Room('guest', normalizeCode(code), events)
    room.startGuest()
    return room
  }

  private startHost(retries = 3) {
    this.events.onStatus('connecting')
    const peer = new Peer(PREFIX + this.code)
    this.peer = peer
    peer.on('open', () => this.events.onStatus('waiting'))
    peer.on('connection', (conn) => {
      // Une seule partie à deux : on refuse un troisième joueur.
      if (this.conn?.open) {
        conn.on('open', () => conn.close())
        return
      }
      this.attach(conn)
    })
    peer.on('error', (err) => {
      if (err.type === 'unavailable-id' && retries > 0) {
        // Code déjà pris par quelqu'un d'autre : on en tire un nouveau.
        peer.destroy()
        this.code = randomCode()
        this.startHost(retries - 1)
        return
      }
      this.events.onStatus('error', describeError(err.type))
    })
  }

  private startGuest() {
    this.events.onStatus('connecting')
    const peer = new Peer()
    this.peer = peer
    peer.on('open', () => this.attach(peer.connect(PREFIX + this.code, { reliable: true })))
    peer.on('error', (err) => this.events.onStatus('error', describeError(err.type)))
  }

  private attach(conn: DataConnection) {
    this.conn = conn
    conn.on('open', () => this.events.onStatus('connected'))
    conn.on('data', (data) => this.events.onMessage(data as Message))
    conn.on('close', () => this.events.onStatus('closed'))
    conn.on('error', () => this.events.onStatus('error', 'La connexion avec ton ami a été coupée.'))
  }

  send(msg: Message) {
    if (this.conn?.open) this.conn.send(msg)
  }

  leave() {
    this.conn?.close()
    this.peer?.destroy()
    this.conn = null
    this.peer = null
  }
}

function describeError(type: string): string {
  switch (type) {
    case 'peer-unavailable':
      return "Aucune partie trouvée avec ce code. Vérifie le code ou demande à ton ami d'en créer une nouvelle."
    case 'network':
    case 'server-error':
    case 'socket-error':
    case 'socket-closed':
      return 'Impossible de joindre le serveur de connexion. Vérifie ta connexion internet.'
    case 'browser-incompatible':
      return 'Ce navigateur ne permet pas le jeu en ligne. Essaie Chrome, Firefox ou Safari récent.'
    default:
      return `Erreur de connexion (${type}).`
  }
}
