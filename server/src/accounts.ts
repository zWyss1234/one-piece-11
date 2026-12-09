// Comptes joueurs, sauvegarde du profil et classements, dans un Durable Object stocké en SQLite
// (inclus dans l'offre gratuite de Cloudflare, aucun service en plus à créer).
//
// Ce qui est public : le pseudo et les scores vérifiés des défis du jour. Rien d'autre.
// Le profil sauvegardé (prime, collection, statistiques) n'est lisible que par son propriétaire.

import { DurableObject } from 'cloudflare:workers'
import { dayKey, previousDay } from '../../src/core/day'
import { verifyDaily } from '../../src/core/verify'
import { isRankedMode, RANKED_MODES } from '../../src/core/ranked'
import { addDays, cleanName, DAY_RE, hashPassword, mondayOf, nameKey, newToken, passwordOk, randomHex, sameHex, sha256, TOKEN_RE } from './auth'

const SESSION_DAYS = 90
const PROFILE_MAX = 200_000 // octets
const LOGIN_FAILS = 8 // essais ratés avant blocage du pseudo
const LOCK_MS = 15 * 60 * 1000
const IP_LIMIT = 120 // requêtes par minute et par adresse
const REGISTER_PER_HOUR = 10
const TOP = 50

type Json = Record<string, unknown>
class HttpError extends Error {
  constructor(public status: number, message: string) { super(message) }
}

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json; charset=utf-8' } })

export class Accounts extends DurableObject {
  private hits = new Map<string, { n: number; reset: number }>()

  constructor(ctx: DurableObjectState, env: unknown) {
    super(ctx, env as never)
    ctx.storage.sql.exec(`
      CREATE TABLE IF NOT EXISTS users (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL, name_key TEXT NOT NULL UNIQUE,
        salt TEXT NOT NULL, hash TEXT NOT NULL, iterations INTEGER NOT NULL,
        created INTEGER NOT NULL, profile TEXT, profile_at INTEGER
      );
      CREATE TABLE IF NOT EXISTS sessions (token_hash TEXT PRIMARY KEY, user_id INTEGER NOT NULL, expires INTEGER NOT NULL);
      CREATE INDEX IF NOT EXISTS sessions_user ON sessions(user_id);
      CREATE TABLE IF NOT EXISTS scores (
        user_id INTEGER NOT NULL, mode TEXT NOT NULL, day TEXT NOT NULL,
        score INTEGER NOT NULL, rank INTEGER NOT NULL, points INTEGER NOT NULL, at INTEGER NOT NULL,
        PRIMARY KEY (user_id, mode, day)
      );
      CREATE INDEX IF NOT EXISTS scores_board ON scores(mode, day, rank DESC, at);
      CREATE INDEX IF NOT EXISTS scores_day ON scores(day);
      CREATE TABLE IF NOT EXISTS throttle (key TEXT PRIMARY KEY, count INTEGER NOT NULL, until INTEGER NOT NULL);
    `)
  }

  async fetch(request: Request): Promise<Response> {
    try {
      const ip = request.headers.get('CF-Connecting-IP') ?? 'local'
      if (!this.allow(ip)) throw new HttpError(429, 'Trop de requêtes, réessaie dans une minute.')
      return await this.route(request, ip)
    } catch (e) {
      if (e instanceof HttpError) return json({ error: e.message }, e.status)
      console.error(e)
      return json({ error: 'Erreur du serveur.' }, 500)
    }
  }

  private async route(request: Request, ip: string): Promise<Response> {
    const url = new URL(request.url)
    const path = url.pathname.replace(/^\/api/, '')
    const m = request.method
    if (m === 'POST' && path === '/register') return this.register(await body(request), ip)
    if (m === 'POST' && path === '/login') return this.login(await body(request))
    if (m === 'GET' && path === '/leaderboard') return this.board(url.searchParams, await this.user(request, false))
    if (m === 'GET' && path === '/leaderboard/week') return this.week(url.searchParams, await this.user(request, false))

    const user = (await this.user(request, true))!
    if (m === 'GET' && path === '/me') return json({ name: user.name, created: user.created })
    if (m === 'POST' && path === '/logout') {
      this.sql('DELETE FROM sessions WHERE token_hash = ?', user.tokenHash)
      return json({ ok: true })
    }
    if (m === 'DELETE' && path === '/me') return this.deleteAccount(user, await body(request))
    if (m === 'GET' && path === '/profile') {
      const row = this.one<{ profile: string | null; profile_at: number | null }>('SELECT profile, profile_at FROM users WHERE id = ?', user.id)
      return json({ profile: row?.profile ? JSON.parse(row.profile) : null, at: row?.profile_at ?? null })
    }
    if (m === 'PUT' && path === '/profile') return this.saveProfile(user, request)
    if (m === 'POST' && path === '/scores') return this.submit(user, await body(request))
    throw new HttpError(404, 'Introuvable.')
  }

  // ─── Comptes ─────────────────────────────────────────────────────────────────────────────

  private async register(b: Json, ip: string) {
    const name = cleanName(b.name)
    if (!name) throw new HttpError(400, 'Pseudo : 3 à 20 caractères (lettres, chiffres, espace, point, tiret).')
    if (!passwordOk(b.password)) throw new HttpError(400, 'Mot de passe : au moins 8 caractères.')
    this.throttle(`register:${ip}`, REGISTER_PER_HOUR, 60 * 60 * 1000, 'Trop de comptes créés depuis cette connexion, réessaie plus tard.')
    const key = nameKey(name)
    if (this.one('SELECT id FROM users WHERE name_key = ?', key)) throw new HttpError(409, 'Ce pseudo est déjà pris.')
    const salt = randomHex(16)
    const hash = await hashPassword(b.password, salt)
    this.sql('INSERT INTO users (name, name_key, salt, hash, iterations, created) VALUES (?, ?, ?, ?, ?, ?)', name, key, salt, hash, 100_000, Date.now())
    const id = this.one<{ id: number }>('SELECT id FROM users WHERE name_key = ?', key)!.id
    this.count(`register:${ip}`, 60 * 60 * 1000)
    return json({ token: await this.openSession(id), name }, 201)
  }

  private async login(b: Json) {
    const name = cleanName(b.name)
    if (!name || typeof b.password !== 'string') throw new HttpError(400, 'Pseudo ou mot de passe incorrect.')
    const key = nameKey(name)
    this.throttle(`login:${key}`, LOGIN_FAILS, LOCK_MS, 'Trop d’essais ratés pour ce pseudo. Réessaie dans 15 minutes.')
    const u = this.one<{ id: number; name: string; salt: string; hash: string; iterations: number }>('SELECT id, name, salt, hash, iterations FROM users WHERE name_key = ?', key)
    // Même calcul quand le pseudo n'existe pas : la réponse ne dit pas si le pseudo est pris.
    const hash = await hashPassword(b.password.slice(0, 200), u?.salt ?? '00'.repeat(16), u?.iterations)
    if (!u || !sameHex(hash, u.hash)) {
      this.count(`login:${key}`, LOCK_MS)
      throw new HttpError(401, 'Pseudo ou mot de passe incorrect.')
    }
    this.sql('DELETE FROM throttle WHERE key = ?', `login:${key}`)
    return json({ token: await this.openSession(u.id), name: u.name })
  }

  private async deleteAccount(user: User, b: Json) {
    const u = this.one<{ salt: string; hash: string; iterations: number }>('SELECT salt, hash, iterations FROM users WHERE id = ?', user.id)!
    if (typeof b.password !== 'string' || !sameHex(await hashPassword(b.password.slice(0, 200), u.salt, u.iterations), u.hash)) {
      throw new HttpError(401, 'Mot de passe incorrect.')
    }
    this.sql('DELETE FROM scores WHERE user_id = ?', user.id)
    this.sql('DELETE FROM sessions WHERE user_id = ?', user.id)
    this.sql('DELETE FROM users WHERE id = ?', user.id)
    return json({ ok: true })
  }

  private async openSession(userId: number): Promise<string> {
    const token = newToken()
    const now = Date.now()
    this.sql('DELETE FROM sessions WHERE expires < ?', now)
    this.sql('INSERT INTO sessions (token_hash, user_id, expires) VALUES (?, ?, ?)', await sha256(token), userId, now + SESSION_DAYS * 86_400_000)
    return token
  }

  private async user(request: Request, required: boolean): Promise<User | null> {
    const token = request.headers.get('Authorization')?.match(/^Bearer (.+)$/)?.[1]
    if (token && TOKEN_RE.test(token)) {
      const tokenHash = await sha256(token)
      const u = this.one<{ id: number; name: string; created: number }>(
        'SELECT u.id, u.name, u.created FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token_hash = ? AND s.expires > ?', tokenHash, Date.now())
      if (u) return { ...u, tokenHash }
    }
    if (required) throw new HttpError(401, 'Connecte-toi pour continuer.')
    return null
  }

  // ─── Profil ──────────────────────────────────────────────────────────────────────────────

  private async saveProfile(user: User, request: Request) {
    const text = await request.text()
    if (text.length > PROFILE_MAX) throw new HttpError(413, 'Profil trop gros.')
    let b: Json
    try { b = JSON.parse(text) } catch { throw new HttpError(400, 'Requête invalide.') }
    if (!b.profile || typeof b.profile !== 'object' || Array.isArray(b.profile)) throw new HttpError(400, 'Profil invalide.')
    const at = Date.now()
    this.sql('UPDATE users SET profile = ?, profile_at = ? WHERE id = ?', JSON.stringify(b.profile), at, user.id)
    return json({ at })
  }

  // ─── Scores et classements ───────────────────────────────────────────────────────────────

  private submit(user: User, b: Json) {
    if (!isRankedMode(b.mode)) throw new HttpError(400, 'Mode inconnu.')
    const today = dayKey()
    // Le défi d'hier est encore accepté : une partie commencée avant minuit UTC peut finir après.
    if (b.day !== today && b.day !== previousDay(today)) throw new HttpError(400, 'Ce défi n’est plus ouvert.')
    const day = b.day as string
    const existing = this.one<{ score: number }>('SELECT score FROM scores WHERE user_id = ? AND mode = ? AND day = ?', user.id, b.mode, day)
    if (existing) return json({ score: existing.score, position: this.position(b.mode, day, user.id), already: true })
    const v = verifyDaily(b.mode, day, b.moves)
    if (!v) throw new HttpError(422, 'Partie invalide : le score n’a pas pu être vérifié.')
    this.sql('INSERT INTO scores (user_id, mode, day, score, rank, points, at) VALUES (?, ?, ?, ?, ?, ?, ?)', user.id, b.mode, day, v.score, v.rank, v.points, Date.now())
    return json({ score: v.score, position: this.position(b.mode, day, user.id) }, 201)
  }

  private position(mode: string, day: string, userId: number): number {
    const me = this.one<{ rank: number; at: number }>('SELECT rank, at FROM scores WHERE user_id = ? AND mode = ? AND day = ?', userId, mode, day)
    if (!me) return 0
    return this.one<{ n: number }>('SELECT COUNT(*) AS n FROM scores WHERE mode = ? AND day = ? AND (rank > ? OR (rank = ? AND at < ?))', mode, day, me.rank, me.rank, me.at)!.n + 1
  }

  private board(q: URLSearchParams, user: User | null) {
    const mode = q.get('mode')
    const day = q.get('day') ?? dayKey()
    if (!isRankedMode(mode) || !DAY_RE.test(day)) throw new HttpError(400, 'Requête invalide.')
    const rows = this.all<{ name: string; score: number; user_id: number }>(
      'SELECT u.name, s.score, s.user_id FROM scores s JOIN users u ON u.id = s.user_id WHERE s.mode = ? AND s.day = ? ORDER BY s.rank DESC, s.at ASC LIMIT ?', mode, day, TOP)
    const total = this.one<{ n: number }>('SELECT COUNT(*) AS n FROM scores WHERE mode = ? AND day = ?', mode, day)!.n
    const mine = user ? this.one<{ score: number }>('SELECT score FROM scores WHERE user_id = ? AND mode = ? AND day = ?', user.id, mode, day) : null
    return json({
      mode, day, total,
      entries: rows.map((r, i) => ({ position: i + 1, name: r.name, score: r.score, me: r.user_id === user?.id })),
      me: mine && user ? { position: this.position(mode, day, user.id), score: mine.score } : null,
    })
  }

  private week(q: URLSearchParams, user: User | null) {
    const start = mondayOf(q.get('week') && DAY_RE.test(q.get('week')!) ? q.get('week')! : dayKey())
    const end = addDays(start, 6)
    const rows = this.all<{ name: string; points: number; games: number; user_id: number }>(
      `SELECT u.name, SUM(s.points) AS points, COUNT(*) AS games, s.user_id FROM scores s JOIN users u ON u.id = s.user_id
       WHERE s.day BETWEEN ? AND ? GROUP BY s.user_id ORDER BY points DESC, MIN(s.at) ASC LIMIT ?`, start, end, TOP)
    const total = this.one<{ n: number }>('SELECT COUNT(DISTINCT user_id) AS n FROM scores WHERE day BETWEEN ? AND ?', start, end)!.n
    let me: { position: number; points: number } | null = null
    if (user) {
      const mine = this.one<{ points: number | null }>('SELECT SUM(points) AS points FROM scores WHERE user_id = ? AND day BETWEEN ? AND ?', user.id, start, end)
      if (mine?.points != null) {
        const above = this.one<{ n: number }>(
          'SELECT COUNT(*) AS n FROM (SELECT SUM(points) AS p FROM scores WHERE day BETWEEN ? AND ? GROUP BY user_id) WHERE p > ?', start, end, mine.points)!.n
        me = { position: above + 1, points: mine.points }
      }
    }
    return json({
      week: start, total, modes: RANKED_MODES.length,
      entries: rows.map((r, i) => ({ position: i + 1, name: r.name, points: r.points, games: r.games, me: r.user_id === user?.id })),
      me,
    })
  }

  // ─── Limites ─────────────────────────────────────────────────────────────────────────────

  private allow(ip: string): boolean {
    const now = Date.now()
    const h = this.hits.get(ip)
    if (!h || h.reset < now) {
      if (this.hits.size > 10_000) this.hits.clear()
      this.hits.set(ip, { n: 1, reset: now + 60_000 })
      return true
    }
    return ++h.n <= IP_LIMIT
  }

  private throttle(key: string, max: number, _windowMs: number, message: string) {
    const t = this.one<{ count: number; until: number }>('SELECT count, until FROM throttle WHERE key = ?', key)
    if (t && t.until > Date.now() && t.count >= max) throw new HttpError(429, message)
  }

  private count(key: string, windowMs: number) {
    const now = Date.now()
    const t = this.one<{ count: number; until: number }>('SELECT count, until FROM throttle WHERE key = ?', key)
    if (!t || t.until < now) this.sql('INSERT OR REPLACE INTO throttle (key, count, until) VALUES (?, 1, ?)', key, now + windowMs)
    else this.sql('UPDATE throttle SET count = count + 1 WHERE key = ?', key)
  }

  // ─── SQL ─────────────────────────────────────────────────────────────────────────────────

  private sql(query: string, ...params: unknown[]) {
    this.ctx.storage.sql.exec(query, ...params)
  }
  private all<T>(query: string, ...params: unknown[]): T[] {
    return this.ctx.storage.sql.exec(query, ...params).toArray() as T[]
  }
  private one<T = Json>(query: string, ...params: unknown[]): T | null {
    return (this.all<T>(query, ...params)[0] ?? null)
  }
}

interface User { id: number; name: string; created: number; tokenHash: string }

async function body(request: Request): Promise<Json> {
  const text = await request.text()
  if (text.length > 20_000) throw new HttpError(413, 'Requête trop grosse.')
  try {
    const b = JSON.parse(text)
    if (b && typeof b === 'object' && !Array.isArray(b)) return b as Json
  } catch { /* plus bas */ }
  throw new HttpError(400, 'Requête invalide.')
}
