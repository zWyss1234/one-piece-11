// Relais de parties One Piece 11.
// Chaque partie = un Durable Object identifié par son code. Il accepte deux WebSockets
// (l'hôte et l'invité) et transmet chaque message de l'un à l'autre.
//
// Connexion : wss://<worker>/room/<CODE>?role=host|guest
// Messages système envoyés par le serveur : { sys: 'ready' | 'peer-joined' | 'peer-left' | 'error', reason?, gone? }
//
// Reconnexion : chaque joueur envoie une clé secrète (&key=…). Après une coupure (réseau, page
// rechargée), il reprend sa place avec la même clé. Sa place n'est libérée que s'il quitte la partie
// (fermeture 1000 « leave ») ; l'autre joueur reçoit alors peer-left avec gone: true.

import { DurableObject } from 'cloudflare:workers'
import { admit, KEY_RE, MAX_MESSAGE, newBucket, originAllowed, sanitize, take, type Bucket } from './validate'
import { Accounts } from './accounts'
import { Ranked } from './ranked'

export { Accounts, Ranked }

export interface Env {
  ROOMS: DurableObjectNamespace<Room>
  ACCOUNTS: DurableObjectNamespace<Accounts>
  RANKED: DurableObjectNamespace<Ranked>
  /** Sites autorisés en plus du site GitHub Pages, séparés par des virgules (ex. futur nom de domaine). */
  ALLOWED_ORIGINS?: string
  /** Jeton de l'administrateur (secret Cloudflare, jamais dans le site) : liste des signalements. */
  ADMIN_TOKEN?: string
}

type Role = 'host' | 'guest'

const CODE_RE = /^[A-Z0-9]{4,8}$/
const MAX_STRIKES = 20 // messages refusés d'affilée avant de couper la connexion
const ROOM_TTL = 2 * 60 * 60 * 1000 // une partie sans joueur connecté est oubliée au bout de 2 h

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url)
    if (url.pathname.startsWith('/api/')) return api(request, env)
    // Partie classée : arbitrée par le serveur (server/src/ranked.ts).
    const ranked = url.pathname.match(/^\/ranked\/([A-Z0-9]{8})$/)
    if (ranked) {
      if (!originAllowed(request.headers.get('Origin'), env.ALLOWED_ORIGINS)) return new Response('Origine refusée', { status: 403 })
      if (request.headers.get('Upgrade') !== 'websocket') return new Response('WebSocket attendu', { status: 426 })
      return env.RANKED.get(env.RANKED.idFromName(ranked[1])).fetch(request)
    }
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

/** API des comptes et classements : seul le site du jeu peut l'appeler (CORS limité à ses adresses). */
async function api(request: Request, env: Env): Promise<Response> {
  const path = new URL(request.url).pathname
  // En-tête interne : jamais accepté tel quel depuis l'extérieur.
  const forward = new Request(request)
  forward.headers.delete('X-Op11-Admin')
  forward.headers.delete('X-Op11-Internal')
  if (path.startsWith('/api/internal/')) return new Response('Introuvable', { status: 404 })
  if (path.startsWith('/api/admin/')) {
    const token = request.headers.get('Authorization')?.match(/^Bearer (.+)$/)?.[1] ?? ''
    if (request.method === 'OPTIONS') return adminCors(request, env, new Response(null, { status: 204 }))
    if (!env.ADMIN_TOKEN || env.ADMIN_TOKEN.length < 32 || !(await sameSecret(token, env.ADMIN_TOKEN))) {
      return adminCors(request, env, new Response(JSON.stringify({ error: 'Jeton administrateur refusé.' }), { status: 401, headers: { 'content-type': 'application/json' } }))
    }
    forward.headers.set('X-Op11-Admin', 'ok')
    const res = await env.ACCOUNTS.get(env.ACCOUNTS.idFromName('global')).fetch(forward)
    return adminCors(request, env, new Response(res.body, res))
  }
  request = forward
  const origin = request.headers.get('Origin')
  if (!originAllowed(origin, env.ALLOWED_ORIGINS)) return new Response('Origine refusée', { status: 403 })
  const cors = {
    'Access-Control-Allow-Origin': origin!,
    'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
    'Access-Control-Allow-Headers': 'Authorization, Content-Type',
    'Access-Control-Max-Age': '86400',
    Vary: 'Origin',
  }
  if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors })
  // Un seul objet pour tous les comptes : les pseudos restent uniques et les classements cohérents.
  const res = await env.ACCOUNTS.get(env.ACCOUNTS.idFromName('global')).fetch(request)
  const out = new Response(res.body, res)
  for (const [k, v] of Object.entries(cors)) out.headers.set(k, v)
  out.headers.set('Cache-Control', 'no-store')
  return out
}

/** Page d'administration ouverte depuis le site : mêmes origines autorisées. Sans origine (outil en ligne de commande) : pas de CORS. */
function adminCors(request: Request, env: Env, res: Response): Response {
  const origin = request.headers.get('Origin')
  const out = new Response(res.body, res)
  if (origin && originAllowed(origin, env.ALLOWED_ORIGINS)) {
    out.headers.set('Access-Control-Allow-Origin', origin)
    out.headers.set('Access-Control-Allow-Methods', 'GET, POST, OPTIONS')
    out.headers.set('Access-Control-Allow-Headers', 'Authorization, Content-Type')
    out.headers.set('Vary', 'Origin')
  }
  out.headers.set('Cache-Control', 'no-store')
  return out
}

/** Comparaison en temps constant (empreintes SHA-256). */
async function sameSecret(a: string, b: string): Promise<boolean> {
  const h = async (s: string) => new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)))
  const [x, y] = await Promise.all([h(a), h(b)])
  let diff = 0
  for (let i = 0; i < x.length; i++) diff |= x[i] ^ y[i]
  return diff === 0
}

export class Room extends DurableObject<Env> {
  async fetch(request: Request): Promise<Response> {
    const params = new URL(request.url).searchParams
    const role = params.get('role') as Role
    const rawKey = params.get('key')
    const key = rawKey && KEY_RE.test(rawKey) ? rawKey : null
    const pair = new WebSocketPair()
    const [client, server] = Object.values(pair)

    const [hostKey, guestKey] = await Promise.all([this.ctx.storage.get<string>('key:host'), this.ctx.storage.get<string>('key:guest')])
    const decision = admit(role, key, {
      hostLive: this.live('host').length > 0,
      guestLive: this.live('guest').length > 0,
      hostKey: hostKey ?? null,
      guestKey: guestKey ?? null,
    })
    const reason = decision === 'accept' || decision === 'reconnect' ? null : decision

    if (reason) {
      // Accepté puis fermé tout de suite, pour que le client reçoive la raison du refus.
      this.ctx.acceptWebSocket(server, ['rejected'])
      server.send(JSON.stringify({ sys: 'error', reason }))
      server.close(4000, reason)
      return new Response(null, { status: 101, webSocket: client })
    }

    // Le joueur revient : son ancienne connexion (peut-être à moitié morte) est remplacée.
    const stale = decision === 'reconnect' ? this.live(role) : []
    if (key) await this.ctx.storage.put(`key:${role}`, key)

    // Hibernation : l'objet peut s'endormir entre deux messages sans couper les connexions.
    this.ctx.acceptWebSocket(server, [role])
    server.serializeAttachment(newBucket(Date.now()))
    stale.forEach((ws) => ws.close(4001, 'replaced'))
    server.send(JSON.stringify({ sys: 'ready' }))
    const peer = this.other(role)
    if (peer) {
      peer.send(JSON.stringify({ sys: 'peer-joined' }))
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

  async webSocketClose(ws: WebSocket, code: number, reason: string) {
    await this.left(ws, code === 1000 && reason === 'leave')
  }

  async webSocketError(ws: WebSocket) {
    await this.left(ws, false)
  }

  /** Un joueur part. gone : il a quitté la partie (sa place est libérée), sinon c'est une coupure. */
  private async left(ws: WebSocket, gone: boolean) {
    const role = this.roleOf(ws)
    if (!role) return
    if (gone) await this.ctx.storage.delete(`key:${role}`)
    // Remplacée par une reconnexion du même joueur : rien à annoncer.
    if (!gone && this.live(role).some((w) => w !== ws)) return
    this.other(role)?.send(JSON.stringify({ sys: 'peer-left', gone }))
    if (this.live('host').length + this.live('guest').length === 0) await this.ctx.storage.setAlarm(Date.now() + ROOM_TTL)
  }

  /** Personne n'est revenu : la partie est oubliée (le code redevient libre). */
  async alarm() {
    if (this.live('host').length + this.live('guest').length === 0) await this.ctx.storage.deleteAll()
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
