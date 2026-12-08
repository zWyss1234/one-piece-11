// Relais de parties One Piece 11.
// Chaque partie = un Durable Object identifié par son code. Il accepte deux WebSockets
// (l'hôte et l'invité) et transmet chaque message de l'un à l'autre.
//
// Connexion : wss://<worker>/room/<CODE>?role=host|guest
// Messages système envoyés par le serveur : { sys: 'ready' | 'peer-joined' | 'peer-left' | 'error', reason? }

import { DurableObject } from 'cloudflare:workers'
import { MAX_MESSAGE, newBucket, originAllowed, sanitize, take, type Bucket } from './validate'

export interface Env {
  ROOMS: DurableObjectNamespace<Room>
  /** Sites autorisés en plus du site GitHub Pages, séparés par des virgules (ex. futur nom de domaine). */
  ALLOWED_ORIGINS?: string
}

type Role = 'host' | 'guest'

const CODE_RE = /^[A-Z0-9]{4,8}$/
const MAX_STRIKES = 20 // messages refusés d'affilée avant de couper la connexion

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url)
    const match = url.pathname.match(/^\/room\/([^/]+)$/)
    if (!match) return new Response('One Piece 11 – relais', { status: 200 })

    const code = match[1].toUpperCase()
    const role = url.searchParams.get('role')
    if (!CODE_RE.test(code) || (role !== 'host' && role !== 'guest')) {
      return new Response('Requête invalide', { status: 400 })
    }
    // Seul le site du jeu peut ouvrir une partie (un autre site ne peut pas utiliser le relais).
    if (!originAllowed(request.headers.get('Origin'), env.ALLOWED_ORIGINS)) {
      return new Response('Origine refusée', { status: 403 })
    }
    if (request.headers.get('Upgrade') !== 'websocket') {
      return new Response('WebSocket attendu', { status: 426 })
    }
    return env.ROOMS.get(env.ROOMS.idFromName(code)).fetch(request)
  },
} satisfies ExportedHandler<Env>

export class Room extends DurableObject<Env> {
  async fetch(request: Request): Promise<Response> {
    const role = new URL(request.url).searchParams.get('role') as Role
    const pair = new WebSocketPair()
    const [client, server] = Object.values(pair)

    const hosts = this.live('host').length
    const guests = this.live('guest').length
    let reason: string | null = null
    if (role === 'host' && hosts > 0) reason = 'taken'
    else if (role === 'guest' && hosts === 0) reason = 'not-found'
    else if (role === 'guest' && guests > 0) reason = 'full'

    if (reason) {
      // Accepté puis fermé tout de suite, pour que le client reçoive la raison du refus.
      this.ctx.acceptWebSocket(server, ['rejected'])
      server.send(JSON.stringify({ sys: 'error', reason }))
      server.close(4000, reason)
      return new Response(null, { status: 101, webSocket: client })
    }

    // Hibernation : l'objet peut s'endormir entre deux messages sans couper les connexions.
    this.ctx.acceptWebSocket(server, [role])
    server.serializeAttachment(newBucket(Date.now()))
    server.send(JSON.stringify({ sys: 'ready' }))
    if (role === 'guest') {
      this.other('guest')?.send(JSON.stringify({ sys: 'peer-joined' }))
      server.send(JSON.stringify({ sys: 'peer-joined' }))
    }

    return new Response(null, { status: 101, webSocket: client })
  }

  async webSocketMessage(ws: WebSocket, message: string | ArrayBuffer) {
    if (typeof message !== 'string' || message.length > MAX_MESSAGE) return
    const role = this.roleOf(ws)
    if (!role) return
    // Limite de débit : un joueur ne peut pas inonder l'autre de messages.
    const { bucket, ok } = take((ws.deserializeAttachment() as Bucket | null) ?? newBucket(Date.now()), Date.now())
    ws.serializeAttachment(bucket)
    if (!ok) {
      if (bucket.strikes >= MAX_STRIKES) ws.close(4008, 'rate-limit')
      return
    }
    if (message === 'ping') return ws.send('pong')
    const clean = sanitize(message)
    if (clean) this.other(role)?.send(clean)
  }

  async webSocketClose(ws: WebSocket) {
    this.left(ws)
  }

  async webSocketError(ws: WebSocket) {
    this.left(ws)
  }

  private left(ws: WebSocket) {
    const role = this.roleOf(ws)
    if (!role) return
    this.other(role)?.send(JSON.stringify({ sys: 'peer-left' }))
  }

  private roleOf(ws: WebSocket): Role | null {
    const tags = this.ctx.getTags(ws)
    if (tags.includes('rejected')) return null
    return tags.includes('host') ? 'host' : tags.includes('guest') ? 'guest' : null
  }

  private live(role: Role): WebSocket[] {
    return this.ctx.getWebSockets(role).filter((ws) => ws.readyState === WebSocket.OPEN)
  }

  /** La connexion de l'autre joueur, s'il y en a une. */
  private other(role: Role): WebSocket | undefined {
    return this.live(role === 'host' ? 'guest' : 'host')[0]
  }
}
