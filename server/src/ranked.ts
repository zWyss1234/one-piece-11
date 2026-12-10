// Parties classées : le serveur fait l'arbitre. Chaque partie est un Durable Object (code à 8 caractères)
// créé par l'objet des comptes quand deux joueurs connectés sont réunis. Ici, aucun navigateur ne fait foi :
// l'objet tire la grille ou le paquet, vérifie chaque action avec le moteur du jeu, gère le chrono
// (alarmes) et annonce le résultat aux comptes, qui mettent l'Elo à jour.
//
// Connexion : wss://<worker>/ranked/<CODE>?seat=X|O&key=<clé reçue en rejoignant la file>
// Le protocole est celui des parties entre amis, vu du côté de l'invité : messages { sys }, puis
// { type: 'hello' } et { type: 'game', payload: { kind: 'state', state, remainingMs } }.

import { DurableObject } from 'cloudflare:workers'
import type { Env } from './index'
import { newBucket, take, type Bucket, MAX_MESSAGE } from './validate'
import { sha256 } from './auth'
import { parseAction } from '../../src/net/validate'
import { TURN_SECONDS, type Seat } from '../../src/games/morpion/engine'
import { applyDuo, newDuo, publicDuo, roundOf, type DuoState } from '../../src/games/duo'

/** Jeux classés. Pour Devine, le mystère reste sur le serveur : les joueurs ne reçoivent que les indices (publicDuo). */
export const RANKED_GAMES = ['morpion', 'bingo', 'devine'] as const
export type RankedGame = (typeof RANKED_GAMES)[number]

const START_WITHIN = 60_000 // les deux joueurs doivent arriver dans la minute, sinon la partie est annulée
const FORFEIT_AFTER = 60_000 // un joueur déconnecté plus longtemps perd la partie
const KEEP_DONE = 10 * 60 * 1000
const KEY_RE = /^[0-9a-f]{32}$/
const SEATS: Seat[] = ['X', 'O']
const other = (s: Seat): Seat => (s === 'X' ? 'O' : 'X')

interface Meta {
  code: string
  mode: RankedGame
  names: Record<Seat, string>
  keys: Record<Seat, string> // empreintes SHA-256 des clés des joueurs
  created: number
}
interface Live {
  state: DuoState | null
  deadline: number | null
  away: Partial<Record<Seat, number>>
  done: boolean
}

export class Ranked extends DurableObject<Env> {
  async fetch(request: Request): Promise<Response> {
    const url = new URL(request.url)
    if (request.headers.get('Upgrade') !== 'websocket') {
      // Création par l'objet des comptes uniquement (le Worker n'envoie ici que des WebSockets).
      if (url.pathname === '/init' && request.method === 'POST' && request.headers.get('X-Op11-Internal') === 'ok') return this.init(request)
      return new Response('Introuvable', { status: 404 })
    }
    const pair = new WebSocketPair()
    const [client, server] = Object.values(pair)
    const meta = await this.ctx.storage.get<Meta>('meta')
    const seat = url.searchParams.get('seat')
    const key = url.searchParams.get('key') ?? ''
    const ok = meta && (seat === 'X' || seat === 'O') && KEY_RE.test(key) && (await sha256(key)) === meta.keys[seat]
    if (!ok) {
      this.ctx.acceptWebSocket(server, ['rejected'])
      server.send(JSON.stringify({ sys: 'error', reason: meta ? 'denied' : 'not-found' }))
      server.close(4000, 'denied')
      return new Response(null, { status: 101, webSocket: client })
    }
    const s = seat as Seat
    const stale = this.live(s)
    this.ctx.acceptWebSocket(server, [s])
    server.serializeAttachment(newBucket(Date.now()))
    stale.forEach((ws) => ws.close(4001, 'replaced'))

    const live = await this.liveState()
    delete live.away[s]
    server.send(JSON.stringify({ sys: 'ready' }))
    server.send(JSON.stringify({ type: 'hello', name: meta.names[other(s)] }))
    const peer = this.live(other(s))[0]
    if (peer) {
      peer.send(JSON.stringify({ sys: 'peer-joined' }))
      server.send(JSON.stringify({ sys: 'peer-joined' }))
    }
    // Les deux sont là pour la première fois : la partie commence (premier joueur tiré au sort).
    if (!live.state && peer && !live.done) {
      live.state = newDuo(meta.mode, meta.names, Math.random() < 0.5 ? 'X' : 'O', 'normal')
      live.deadline = Date.now() + TURN_SECONDS * 1000
      await this.save(live)
      this.broadcast(live)
    } else {
      await this.save(live)
      if (live.state) this.sendState(server, live)
    }
    await this.schedule(live, meta)
    return new Response(null, { status: 101, webSocket: client })
  }

  private async init(request: Request): Promise<Response> {
    if (await this.ctx.storage.get('meta')) return new Response('Déjà créée', { status: 409 })
    const b = (await request.json()) as Meta
    const meta: Meta = { code: b.code, mode: b.mode, names: b.names, keys: b.keys, created: Date.now() }
    await this.ctx.storage.put('meta', meta)
    await this.save({ state: null, deadline: null, away: {}, done: false })
    await this.ctx.storage.setAlarm(Date.now() + START_WITHIN)
    return new Response('ok')
  }

  async webSocketMessage(ws: WebSocket, message: string | ArrayBuffer) {
    if (typeof message !== 'string' || message.length > MAX_MESSAGE) return
    const seat = this.seatOf(ws)
    if (!seat) return
    const { bucket, ok } = take((ws.deserializeAttachment() as Bucket | null) ?? newBucket(Date.now()), Date.now())
    ws.serializeAttachment(bucket)
    if (!ok) {
      if (bucket.strikes >= 20) ws.close(4008, 'rate-limit')
      return
    }
    if (message === 'ping') return ws.send('pong')
    let msg: { type?: string; payload?: { kind?: string; action?: unknown } }
    try {
      msg = JSON.parse(message)
    } catch {
      return
    }
    // Seules les actions de jeu comptent ici (pas de chat ni de revanche en partie classée).
    if (msg.type !== 'game' || msg.payload?.kind !== 'action') return
    const action = parseAction(msg.payload.action)
    if (!action || action.kind === 'timeout') return // le chrono, c'est le serveur
    await this.act(action, seat)
  }

  async webSocketClose(ws: WebSocket, code: number, reason: string) {
    await this.left(ws, code === 1000 && reason === 'leave')
  }

  async webSocketError(ws: WebSocket) {
    await this.left(ws, false)
  }

  /** Quitter la partie (bouton « Quitter ») = abandon. Une coupure laisse une minute pour revenir. */
  private async left(ws: WebSocket, gone: boolean) {
    const seat = this.seatOf(ws)
    if (!seat || this.live(seat).some((w) => w !== ws)) return
    const live = await this.liveState()
    if (live.state && !live.done && gone) return this.act({ kind: 'resign' }, seat)
    this.live(other(seat))[0]?.send(JSON.stringify({ sys: 'peer-left', gone }))
    if (!live.done) {
      live.away[seat] = Date.now()
      await this.save(live)
      const meta = await this.ctx.storage.get<Meta>('meta')
      if (meta) await this.schedule(live, meta)
    }
  }

  private async act(action: Parameters<typeof applyDuo>[1], by: Seat) {
    const live = await this.liveState()
    if (!live.state || live.done) return
    const prev = live.state
    const next = applyDuo(prev, action, by)
    if (next === prev) return
    live.state = next
    if (next.winner) live.deadline = null
    else if (prev.turnId !== next.turnId || roundOf(prev) !== roundOf(next)) live.deadline = Date.now() + TURN_SECONDS * 1000
    if (next.winner) live.done = true
    await this.save(live)
    this.broadcast(live)
    const meta = (await this.ctx.storage.get<Meta>('meta'))!
    if (live.done) await this.finish(meta, next.winner as Seat | 'draw')
    else await this.schedule(live, meta)
  }

  /** Chrono écoulé, joueur parti trop longtemps, ou partie jamais commencée. */
  async alarm() {
    const meta = await this.ctx.storage.get<Meta>('meta')
    if (!meta) return
    const live = await this.liveState()
    const now = Date.now()
    if (live.done) {
      if (now - meta.created > KEEP_DONE) await this.ctx.storage.deleteAll()
      else await this.ctx.storage.setAlarm(now + KEEP_DONE)
      return
    }
    if (!live.state) {
      if (now - meta.created >= START_WITHIN) {
        live.done = true
        await this.save(live)
        for (const ws of [...this.live('X'), ...this.live('O')]) {
          ws.send(JSON.stringify({ sys: 'error', reason: 'no-opponent' }))
          ws.close(4000, 'no-opponent')
        }
        await this.finish(meta, 'void')
      } else await this.schedule(live, meta)
      return
    }
    const gone = SEATS.find((s) => live.away[s] !== undefined && now - live.away[s]! >= FORFEIT_AFTER)
    if (gone) return this.act({ kind: 'resign' }, gone)
    if (live.deadline !== null && now >= live.deadline - 50) {
      return this.act({ kind: 'timeout', turnId: live.state.turnId }, live.state.turn)
    }
    await this.schedule(live, meta)
  }

  private async finish(meta: Meta, winner: Seat | 'draw' | 'void') {
    let change: Record<Seat, number> | null = null
    try {
      const res = await this.env.ACCOUNTS.get(this.env.ACCOUNTS.idFromName('global')).fetch('https://accounts/api/internal/ranked/result', {
        method: 'POST',
        headers: { 'X-Op11-Internal': 'ok', 'content-type': 'application/json' },
        body: JSON.stringify({ code: meta.code, winner }),
      })
      change = ((await res.json()) as { change?: Record<Seat, number> }).change ?? null
    } catch (e) {
      console.error('résultat classé non enregistré', e)
    }
    // Journal sans pseudo ni clé : seulement le code de partie, le jeu et l'issue.
    console.log(JSON.stringify({ ranked: meta.code, mode: meta.mode, winner, elo: change ? 'ok' : 'non enregistré' }))
    if (change) for (const s of SEATS) this.live(s).forEach((ws) => ws.send(JSON.stringify({ type: 'game', payload: { kind: 'elo', change: change![s] } })))
    await this.ctx.storage.setAlarm(Date.now() + KEEP_DONE)
  }

  private async schedule(live: Live, meta: Meta) {
    if (live.done) return
    const times: number[] = []
    if (!live.state) times.push(meta.created + START_WITHIN)
    if (live.deadline !== null) times.push(live.deadline)
    for (const s of SEATS) if (live.away[s] !== undefined) times.push(live.away[s]! + FORFEIT_AFTER)
    if (times.length) await this.ctx.storage.setAlarm(Math.max(Date.now() + 100, Math.min(...times)))
  }

  private broadcast(live: Live) {
    for (const s of SEATS) this.live(s).forEach((ws) => this.sendState(ws, live))
  }

  private sendState(ws: WebSocket, live: Live) {
    const remainingMs = live.deadline === null ? null : Math.max(0, live.deadline - Date.now())
    ws.send(JSON.stringify({ type: 'game', payload: { kind: 'state', state: live.state && publicDuo(live.state), remainingMs } }))
  }

  private async liveState(): Promise<Live> {
    return (await this.ctx.storage.get<Live>('live')) ?? { state: null, deadline: null, away: {}, done: false }
  }

  private save(live: Live) {
    return this.ctx.storage.put('live', live)
  }

  private seatOf(ws: WebSocket): Seat | null {
    const tags = this.ctx.getTags(ws)
    return tags.includes('X') ? 'X' : tags.includes('O') ? 'O' : null
  }

  private live(seat: Seat): WebSocket[] {
    return this.ctx.getWebSockets(seat).filter((ws) => ws.readyState === WebSocket.OPEN)
  }
}
