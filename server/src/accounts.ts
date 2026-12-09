// Comptes joueurs, sauvegarde du profil et classements, dans un Durable Object stocké en SQLite
// (inclus dans l'offre gratuite de Cloudflare, aucun service en plus à créer).
//
// Ce qui est public : le pseudo et les scores vérifiés des défis du jour. Rien d'autre.
// Le profil sauvegardé (prime, collection, statistiques) n'est lisible que par son propriétaire.

import { DurableObject } from 'cloudflare:workers'
import { dayKey, previousDay } from '../../src/core/day'
import { verifyDaily } from '../../src/core/verify'
import { isRankedMode, RANKED_MODES } from '../../src/core/ranked'
import { characterById } from '../../src/data/characters'
import { ALL_TAGS } from '../../src/core/criteria'
import { addDays, cleanName, DAY_RE, hashPassword, mondayOf, nameKey, newToken, passwordOk, randomHex, sameHex, sha256, TOKEN_RE } from './auth'

const SESSION_DAYS = 90
const PROFILE_MAX = 200_000 // octets
const LOGIN_FAILS = 8 // essais ratés avant blocage du pseudo
const LOCK_MS = 15 * 60 * 1000
const IP_LIMIT = 120 // requêtes par minute et par adresse
const REGISTER_PER_HOUR = 10
const TOP = 50
const REPORTS_PER_HOUR = 30 // signalements par adresse
const REPORT_MODES = ['grille', 'morpion', 'bingo', 'survie'] as const
const FRIENDS_MAX = 200
const FRIEND_REQUESTS_PER_HOUR = 30
const MATCH_WAIT_MS = 15_000 // une demande de partie rapide expire sans signe de vie de l'hôte
const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
const TICKET_RE = /^[a-f0-9]{32}$/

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
      CREATE TABLE IF NOT EXISTS reports (
        id INTEGER PRIMARY KEY AUTOINCREMENT, mode TEXT NOT NULL, character TEXT NOT NULL, criteria TEXT NOT NULL,
        day TEXT, notes TEXT NOT NULL DEFAULT '[]', count INTEGER NOT NULL, first_at INTEGER NOT NULL, last_at INTEGER NOT NULL,
        status TEXT NOT NULL DEFAULT 'open'
      );
      CREATE INDEX IF NOT EXISTS reports_open ON reports(status, character, criteria);
      CREATE TABLE IF NOT EXISTS grille_picks (day TEXT NOT NULL, cell INTEGER NOT NULL, character TEXT NOT NULL, n INTEGER NOT NULL, PRIMARY KEY (day, cell, character));
      CREATE TABLE IF NOT EXISTS grille_players (day TEXT PRIMARY KEY, n INTEGER NOT NULL);
      CREATE TABLE IF NOT EXISTS friends (a INTEGER NOT NULL, b INTEGER NOT NULL, status TEXT NOT NULL, at INTEGER NOT NULL, PRIMARY KEY (a, b));
      CREATE INDEX IF NOT EXISTS friends_b ON friends(b);
      CREATE TABLE IF NOT EXISTS match_wait (ticket TEXT PRIMARY KEY, code TEXT NOT NULL, at INTEGER NOT NULL);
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
    if (m === 'POST' && path === '/reports') return this.report(await body(request), ip)
    if (m === 'GET' && path === '/grille/stats') return this.grilleStats(url.searchParams, await this.user(request, false))
    if (m === 'POST' && path === '/match') return this.match(await body(request))
    if (m === 'POST' && path === '/match/keep') return this.matchKeep(await body(request))
    if (m === 'DELETE' && path === '/match') return this.matchCancel(await body(request))
    // Réservé à l'administrateur : le Worker vérifie le jeton (secret ADMIN_TOKEN) avant de transmettre.
    if (path.startsWith('/admin/')) {
      if (request.headers.get('X-Op11-Admin') !== 'ok') throw new HttpError(403, 'Réservé.')
      if (m === 'GET' && path === '/admin/reports') return this.reportsList(url.searchParams)
      const done = path.match(/^\/admin\/reports\/(\d+)$/)
      if (m === 'POST' && done) return this.reportSet(Number(done[1]), await body(request))
      throw new HttpError(404, 'Introuvable.')
    }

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
    if (m === 'GET' && path === '/friends') return this.friendsList(user)
    if (m === 'POST' && path === '/friends') return this.friendAdd(user, await body(request))
    if (m === 'DELETE' && path === '/friends') return this.friendRemove(user, await body(request))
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
    this.sql('DELETE FROM friends WHERE a = ? OR b = ?', user.id, user.id)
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
    // Rareté de la grille : réponses comptées sans lien avec le joueur (une seule fois par compte et par jour).
    if (b.mode === 'grille' && v.cells) {
      this.sql('INSERT INTO grille_players (day, n) VALUES (?, 1) ON CONFLICT(day) DO UPDATE SET n = n + 1', day)
      v.cells.forEach((id, cell) => {
        if (id) this.sql('INSERT INTO grille_picks (day, cell, character, n) VALUES (?, ?, ?, 1) ON CONFLICT(day, cell, character) DO UPDATE SET n = n + 1', day, cell, id)
      })
    }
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
    if (q.get('scope') === 'friends') {
      if (!user) throw new HttpError(401, 'Connecte-toi pour voir le classement de tes amis.')
      const ids = [user.id, ...this.friendIds(user.id)]
      const rows = this.all<{ name: string; score: number; user_id: number }>(
        `SELECT u.name, s.score, s.user_id FROM scores s JOIN users u ON u.id = s.user_id
         WHERE s.mode = ? AND s.day = ? AND s.user_id IN (${ids.map(() => '?').join(',')}) ORDER BY s.rank DESC, s.at ASC`, mode, day, ...ids)
      const at = rows.findIndex((r) => r.user_id === user.id)
      return json({
        mode, day, total: rows.length, scope: 'friends',
        entries: rows.map((r, i) => ({ position: i + 1, name: r.name, score: r.score, me: r.user_id === user.id })),
        me: at >= 0 ? { position: at + 1, score: rows[at].score } : null,
      })
    }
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
    if (q.get('scope') === 'friends') {
      if (!user) throw new HttpError(401, 'Connecte-toi pour voir le classement de tes amis.')
      const ids = [user.id, ...this.friendIds(user.id)]
      const rows = this.all<{ name: string; points: number; games: number; user_id: number }>(
        `SELECT u.name, SUM(s.points) AS points, COUNT(*) AS games, s.user_id FROM scores s JOIN users u ON u.id = s.user_id
         WHERE s.day BETWEEN ? AND ? AND s.user_id IN (${ids.map(() => '?').join(',')}) GROUP BY s.user_id ORDER BY points DESC, MIN(s.at) ASC`, start, end, ...ids)
      const at = rows.findIndex((r) => r.user_id === user.id)
      return json({
        week: start, total: rows.length, modes: RANKED_MODES.length, scope: 'friends',
        entries: rows.map((r, i) => ({ position: i + 1, name: r.name, points: r.points, games: r.games, me: r.user_id === user.id })),
        me: at >= 0 ? { position: at + 1, points: rows[at].points } : null,
      })
    }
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

  // ─── Signalements d'erreurs ──────────────────────────────────────────────────────────────

  /** Un joueur pense qu'une réponse a été refusée (ou acceptée) à tort. Anonyme : rien sur le joueur. */
  private report(b: Json, ip: string) {
    const mode = REPORT_MODES.find((x) => x === b.mode)
    const character = typeof b.character === 'string' && characterById.has(b.character) ? b.character : null
    const criteria = Array.isArray(b.criteria) && b.criteria.length >= 1 && b.criteria.length <= 2 && b.criteria.every((t) => ALL_TAGS.includes(t as never))
      ? [...new Set(b.criteria as string[])].sort() : null
    const day = typeof b.day === 'string' && DAY_RE.test(b.day) ? b.day : null
    // Caractères de contrôle retirés (texte affiché tel quel dans la page d'administration).
    // eslint-disable-next-line no-control-regex
    const note = typeof b.note === 'string' ? b.note.replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, 300) : ''
    if (!mode || !character || !criteria) throw new HttpError(400, 'Signalement invalide.')
    this.throttle(`report:${ip}`, REPORTS_PER_HOUR, 60 * 60 * 1000, 'Trop de signalements envoyés, réessaie plus tard.')
    this.count(`report:${ip}`, 60 * 60 * 1000)
    const key = criteria.join(',')
    const now = Date.now()
    const open = this.one<{ id: number; notes: string }>("SELECT id, notes FROM reports WHERE status = 'open' AND character = ? AND criteria = ?", character, key)
    if (open) {
      const notes = JSON.parse(open.notes) as string[]
      if (note && notes.length < 20) notes.push(note)
      this.sql('UPDATE reports SET count = count + 1, last_at = ?, notes = ? WHERE id = ?', now, JSON.stringify(notes), open.id)
    } else {
      this.sql('INSERT INTO reports (mode, character, criteria, day, notes, count, first_at, last_at) VALUES (?, ?, ?, ?, ?, 1, ?, ?)',
        mode, character, key, day, JSON.stringify(note ? [note] : []), now, now)
    }
    return json({ ok: true }, 201)
  }

  private reportsList(q: URLSearchParams) {
    const status = q.get('status') === 'done' ? 'done' : q.get('status') === 'all' ? null : 'open'
    const rows = this.all<{ id: number; mode: string; character: string; criteria: string; day: string | null; notes: string; count: number; first_at: number; last_at: number; status: string }>(
      `SELECT * FROM reports ${status ? 'WHERE status = ?' : ''} ORDER BY count DESC, last_at DESC LIMIT 500`, ...(status ? [status] : []))
    return json({ reports: rows.map((r) => ({ ...r, criteria: r.criteria.split(','), notes: JSON.parse(r.notes) })) })
  }

  private reportSet(id: number, b: Json) {
    const status = b.status === 'done' ? 'done' : b.status === 'open' ? 'open' : null
    if (!status) throw new HttpError(400, 'Statut invalide.')
    this.sql('UPDATE reports SET status = ? WHERE id = ?', status, id)
    return json({ ok: true })
  }

  // ─── Rareté de la grille du jour ─────────────────────────────────────────────────────────

  /** Pour chaque case : combien de joueurs (scores vérifiés) ont posé chaque personnage. */
  private grilleStats(q: URLSearchParams, user: User | null) {
    const day = q.get('day') ?? ''
    const today = dayKey()
    if (!DAY_RE.test(day) || day > today) throw new HttpError(400, 'Requête invalide.')
    // Défi encore ouvert (aujourd'hui ou hier) : seulement après l'avoir fini, sinon ce serait une liste de réponses.
    if (day >= previousDay(today) && !(user && this.one('SELECT 1 FROM scores WHERE user_id = ? AND mode = ? AND day = ?', user.id, 'grille', day))) {
      throw new HttpError(403, 'Finis la grille du jour (avec un compte) pour voir ce qu’ont répondu les autres.')
    }
    const players = this.one<{ n: number }>('SELECT n FROM grille_players WHERE day = ?', day)?.n ?? 0
    const cells: Record<string, number>[] = Array.from({ length: 9 }, () => ({}))
    for (const r of this.all<{ cell: number; character: string; n: number }>('SELECT cell, character, n FROM grille_picks WHERE day = ?', day)) {
      if (r.cell >= 0 && r.cell < 9) cells[r.cell][r.character] = r.n
    }
    return json({ day, players, cells })
  }

  // ─── Amis ────────────────────────────────────────────────────────────────────────────────

  private friendIds(userId: number): number[] {
    return this.all<{ id: number }>("SELECT b AS id FROM friends WHERE a = ? AND status = 'ok' UNION SELECT a AS id FROM friends WHERE b = ? AND status = 'ok'", userId, userId).map((r) => r.id)
  }

  private friendsList(user: User) {
    const names = (sql: string) => this.all<{ name: string }>(sql, user.id).map((r) => r.name).sort((x, y) => x.localeCompare(y, 'fr'))
    return json({
      friends: names("SELECT u.name FROM friends f JOIN users u ON u.id = CASE WHEN f.a = ?1 THEN f.b ELSE f.a END WHERE (f.a = ?1 OR f.b = ?1) AND f.status = 'ok'"),
      incoming: names("SELECT u.name FROM friends f JOIN users u ON u.id = f.a WHERE f.b = ? AND f.status = 'pending'"),
      outgoing: names("SELECT u.name FROM friends f JOIN users u ON u.id = f.b WHERE f.a = ? AND f.status = 'pending'"),
    })
  }

  /** Demande d'ami, ou acceptation si l'autre a déjà demandé. */
  private friendAdd(user: User, b: Json) {
    const name = cleanName(b.name)
    const other = name ? this.one<{ id: number; name: string }>('SELECT id, name FROM users WHERE name_key = ?', nameKey(name)) : null
    if (!other) throw new HttpError(404, 'Aucun joueur avec ce pseudo.')
    if (other.id === user.id) throw new HttpError(400, 'C’est ton propre pseudo.')
    const mine = this.one<{ status: string }>('SELECT status FROM friends WHERE a = ? AND b = ?', user.id, other.id)
    const theirs = this.one<{ status: string }>('SELECT status FROM friends WHERE a = ? AND b = ?', other.id, user.id)
    if (mine?.status === 'ok' || theirs?.status === 'ok') return json({ status: 'friends', name: other.name })
    if (theirs) {
      this.sql("UPDATE friends SET status = 'ok', at = ? WHERE a = ? AND b = ?", Date.now(), other.id, user.id)
      return json({ status: 'friends', name: other.name })
    }
    if (mine) return json({ status: 'pending', name: other.name })
    if (this.friendIds(user.id).length >= FRIENDS_MAX) throw new HttpError(400, `${FRIENDS_MAX} amis au maximum.`)
    this.throttle(`friend:${user.id}`, FRIEND_REQUESTS_PER_HOUR, 60 * 60 * 1000, 'Trop de demandes d’amis, réessaie plus tard.')
    this.count(`friend:${user.id}`, 60 * 60 * 1000)
    this.sql("INSERT INTO friends (a, b, status, at) VALUES (?, ?, 'pending', ?)", user.id, other.id, Date.now())
    return json({ status: 'pending', name: other.name }, 201)
  }

  /** Retire un ami, refuse ou annule une demande. */
  private friendRemove(user: User, b: Json) {
    const name = cleanName(b.name)
    const other = name ? this.one<{ id: number }>('SELECT id FROM users WHERE name_key = ?', nameKey(name)) : null
    if (other) this.sql('DELETE FROM friends WHERE (a = ? AND b = ?) OR (a = ? AND b = ?)', user.id, other.id, other.id, user.id)
    return json({ ok: true })
  }

  // ─── Partie rapide (adversaire au hasard) ────────────────────────────────────────────────
  // Le premier joueur reçoit un code de partie et l'ouvre comme hôte ; il confirme qu'il attend
  // toujours (match/keep). Le suivant reçoit ce code et la rejoint. Aucune donnée sur les joueurs.

  private match(b: Json) {
    const ticket = typeof b.ticket === 'string' && TICKET_RE.test(b.ticket) ? b.ticket : null
    if (!ticket) throw new HttpError(400, 'Requête invalide.')
    const now = Date.now()
    this.sql('DELETE FROM match_wait WHERE at < ?', now - MATCH_WAIT_MS)
    const waiting = this.one<{ ticket: string; code: string }>('SELECT ticket, code FROM match_wait WHERE ticket != ? ORDER BY at ASC LIMIT 1', ticket)
    if (waiting) {
      this.sql('DELETE FROM match_wait WHERE ticket = ?', waiting.ticket)
      return json({ code: waiting.code, role: 'guest' })
    }
    const mine = this.one<{ code: string }>('SELECT code FROM match_wait WHERE ticket = ?', ticket)
    const code = mine?.code ?? Array.from(crypto.getRandomValues(new Uint8Array(6)), (x) => CODE_CHARS[x % CODE_CHARS.length]).join('')
    this.sql('INSERT OR REPLACE INTO match_wait (ticket, code, at) VALUES (?, ?, ?)', ticket, code, now)
    return json({ code, role: 'host' })
  }

  private matchKeep(b: Json) {
    const ticket = typeof b.ticket === 'string' && TICKET_RE.test(b.ticket) ? b.ticket : null
    if (!ticket) throw new HttpError(400, 'Requête invalide.')
    this.sql('UPDATE match_wait SET at = ? WHERE ticket = ?', Date.now(), ticket)
    return json({ waiting: !!this.one('SELECT 1 FROM match_wait WHERE ticket = ?', ticket) })
  }

  private matchCancel(b: Json) {
    if (typeof b.ticket === 'string' && TICKET_RE.test(b.ticket)) this.sql('DELETE FROM match_wait WHERE ticket = ?', b.ticket)
    return json({ ok: true })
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
