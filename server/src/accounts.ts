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
import { finishedSeasons, periodRange, SEASON_BADGE_TOP, type Period } from '../../src/core/day'
import type { Env } from './index'
import { RANKED_GAMES, type RankedGame } from './ranked'
import { ELO_START, eloChange } from './elo'
import { addDays, cleanName, DAY_RE, hashPassword, mondayOf, nameKey, newToken, passwordOk, randomHex, sameHex, sha256, TOKEN_RE } from './auth'

const SESSION_DAYS = 90
const PROFILE_MAX = 200_000 // octets
const LOGIN_FAILS = 8 // essais ratés avant blocage du pseudo
const LOCK_MS = 15 * 60 * 1000
const IP_LIMIT = 240 // requêtes par minute et par adresse (plusieurs joueurs peuvent partager une adresse)
const REGISTER_PER_HOUR = 10
const TOP = 50
const REPORTS_PER_HOUR = 30 // signalements par adresse
const REPORT_MODES = ['grille', 'morpion', 'bingo', 'survie'] as const
const FRIENDS_MAX = 200
const FRIEND_REQUESTS_PER_HOUR = 30
const MATCH_WAIT_MS = 15_000 // une demande de partie rapide expire sans signe de vie de l'hôte
const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
const TICKET_RE = /^[a-f0-9]{32}$/
const ROOM_CODE_RE = /^[A-Z0-9]{4,8}$/
const INVITE_TTL = 10 * 60 * 1000 // une invitation à jouer expire au bout de 10 min
const INVITES_PER_HOUR = 60
const LOBBY_TTL = 25_000 // un salon public disparaît sans signe de vie de l'hôte
const LOBBIES_PER_HOUR = 30
const RANKED_WAIT_MS = 8_000 // file d'attente classée : le navigateur redemande toutes les 3 s

type Json = Record<string, unknown>
class HttpError extends Error {
  constructor(public status: number, message: string) { super(message) }
}

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json; charset=utf-8' } })

export class Accounts extends DurableObject<Env> {
  private hits = new Map<string, { n: number; reset: number }>()

  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env)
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
      CREATE TABLE IF NOT EXISTS invites (a INTEGER NOT NULL, b INTEGER NOT NULL, code TEXT NOT NULL, at INTEGER NOT NULL, PRIMARY KEY (a, b));
      CREATE INDEX IF NOT EXISTS invites_b ON invites(b);
      CREATE TABLE IF NOT EXISTS lobbies (code TEXT PRIMARY KEY, name TEXT NOT NULL, ip TEXT NOT NULL, at INTEGER NOT NULL);
      CREATE TABLE IF NOT EXISTS ranked_wait (user_id INTEGER PRIMARY KEY, mode TEXT NOT NULL, at INTEGER NOT NULL);
      CREATE TABLE IF NOT EXISTS ranked_games (
        code TEXT PRIMARY KEY, mode TEXT NOT NULL, x INTEGER NOT NULL, o INTEGER NOT NULL, kx TEXT, x_got INTEGER NOT NULL DEFAULT 0,
        status TEXT NOT NULL, winner TEXT, at INTEGER NOT NULL
      );
      CREATE INDEX IF NOT EXISTS ranked_games_x ON ranked_games(x, status);
      CREATE TABLE IF NOT EXISTS elo (
        user_id INTEGER NOT NULL, mode TEXT NOT NULL, rating INTEGER NOT NULL, games INTEGER NOT NULL,
        wins INTEGER NOT NULL, losses INTEGER NOT NULL, draws INTEGER NOT NULL, PRIMARY KEY (user_id, mode)
      );
      CREATE INDEX IF NOT EXISTS elo_board ON elo(mode, rating DESC);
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
    if (m === 'GET' && path === '/leaderboard/period') return this.period(url.searchParams, await this.user(request, false))
    if (m === 'GET' && path === '/elo') return this.eloBoard(url.searchParams, await this.user(request, false))
    if (m === 'GET' && path === '/lobbies') return this.lobbies()
    if (m === 'POST' && path === '/lobbies') return this.lobbyOpen(await body(request), ip)
    if (m === 'DELETE' && path === '/lobbies') return this.lobbyClose(await body(request), ip)
    // Appels internes (objet des parties classées) : le Worker retire cet en-tête des requêtes venues de l'extérieur.
    if (path.startsWith('/internal/')) {
      if (request.headers.get('X-Op11-Internal') !== 'ok') throw new HttpError(404, 'Introuvable.')
      if (m === 'POST' && path === '/internal/ranked/result') return this.rankedResult(await body(request))
      throw new HttpError(404, 'Introuvable.')
    }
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
    if (m === 'GET' && path === '/me') return json({ name: user.name, created: user.created, seasons: this.seasonBadges(user) })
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
    if (m === 'GET' && path === '/invites') return this.invitesList(user)
    if (m === 'POST' && path === '/invites') return this.inviteSend(user, await body(request))
    if (m === 'DELETE' && path === '/invites') return this.inviteDrop(user, await body(request))
    if (m === 'POST' && path === '/ranked/queue') return this.rankedQueue(user, await body(request))
    if (m === 'DELETE' && path === '/ranked/queue') return this.rankedLeave(user)
    if (m === 'GET' && path === '/ranked/me') return this.rankedMe(user)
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
    this.sql('DELETE FROM invites WHERE a = ? OR b = ?', user.id, user.id)
    this.sql('DELETE FROM elo WHERE user_id = ?', user.id)
    this.sql('DELETE FROM ranked_wait WHERE user_id = ?', user.id)
    this.sql('DELETE FROM ranked_games WHERE x = ? OR o = ?', user.id, user.id)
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
    return this.periodBoard(start, addDays(start, 6), q.get('scope') === 'friends', user, { week: start })
  }

  /** Classement du mois ou de la saison (3 mois) : somme des points des défis du jour. */
  private period(q: URLSearchParams, user: User | null) {
    const kind = (['week', 'month', 'season'] as const).find((k) => k === q.get('kind')) as Period | undefined
    const day = q.get('day') ?? dayKey()
    if (!kind || !DAY_RE.test(day)) throw new HttpError(400, 'Requête invalide.')
    const r = periodRange(kind, day)
    return this.periodBoard(r.from, r.to, q.get('scope') === 'friends', user, { week: r.from, kind, from: r.from, to: r.to, label: r.label })
  }

  /** Badges de fin de saison : la place du joueur dans chaque saison terminée, s'il était dans le top. */
  private seasonBadges(user: User) {
    const out: { label: string; position: number; points: number }[] = []
    for (const s of finishedSeasons(dayKey())) {
      const mine = this.one<{ points: number | null }>('SELECT SUM(points) AS points FROM scores WHERE user_id = ? AND day BETWEEN ? AND ?', user.id, s.from, s.to)
      if (mine?.points == null) continue
      const above = this.one<{ n: number }>(
        `SELECT COUNT(*) AS n FROM (SELECT SUM(points) AS p, MIN(at) AS first FROM scores WHERE day BETWEEN ? AND ? GROUP BY user_id)
         WHERE p > ? OR (p = ? AND first < (SELECT MIN(at) FROM scores WHERE user_id = ? AND day BETWEEN ? AND ?))`,
        s.from, s.to, mine.points, mine.points, user.id, s.from, s.to)!.n
      if (above < SEASON_BADGE_TOP) out.push({ label: s.label, position: above + 1, points: mine.points })
    }
    return out
  }

  private periodBoard(start: string, end: string, friends: boolean, user: User | null, extra: Json) {
    if (friends) {
      if (!user) throw new HttpError(401, 'Connecte-toi pour voir le classement de tes amis.')
      const ids = [user.id, ...this.friendIds(user.id)]
      const rows = this.all<{ name: string; points: number; games: number; user_id: number }>(
        `SELECT u.name, SUM(s.points) AS points, COUNT(*) AS games, s.user_id FROM scores s JOIN users u ON u.id = s.user_id
         WHERE s.day BETWEEN ? AND ? AND s.user_id IN (${ids.map(() => '?').join(',')}) GROUP BY s.user_id ORDER BY points DESC, MIN(s.at) ASC`, start, end, ...ids)
      const at = rows.findIndex((r) => r.user_id === user.id)
      return json({
        ...extra, total: rows.length, modes: RANKED_MODES.length, scope: 'friends',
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
      ...extra, total, modes: RANKED_MODES.length,
      entries: rows.map((r, i) => ({ position: i + 1, name: r.name, points: r.points, games: r.games, me: r.user_id === user?.id })),
      me,
    })
  }

  // ─── Invitations à jouer (entre amis) ────────────────────────────────────────────────────

  /** L'hôte d'une partie invite un ami : celui-ci voit l'invitation et rejoint la partie par son code. */
  private inviteSend(user: User, b: Json) {
    const name = cleanName(b.name)
    const code = typeof b.code === 'string' ? b.code.toUpperCase() : ''
    if (!name || !ROOM_CODE_RE.test(code)) throw new HttpError(400, 'Invitation invalide.')
    const other = this.one<{ id: number; name: string }>('SELECT id, name FROM users WHERE name_key = ?', nameKey(name))
    if (!other || !this.friendIds(user.id).includes(other.id)) throw new HttpError(403, 'Tu ne peux inviter que tes amis.')
    this.throttle(`invite:${user.id}`, INVITES_PER_HOUR, 60 * 60 * 1000, 'Trop d’invitations envoyées, réessaie plus tard.')
    this.count(`invite:${user.id}`, 60 * 60 * 1000)
    this.sql('INSERT OR REPLACE INTO invites (a, b, code, at) VALUES (?, ?, ?, ?)', user.id, other.id, code, Date.now())
    return json({ ok: true, name: other.name }, 201)
  }

  private invitesList(user: User) {
    const now = Date.now()
    this.sql('DELETE FROM invites WHERE at < ?', now - INVITE_TTL)
    const rows = this.all<{ name: string; code: string; at: number }>(
      `SELECT u.name, i.code, i.at FROM invites i JOIN users u ON u.id = i.a WHERE i.b = ? ORDER BY i.at DESC`, user.id)
    // Seulement les amis actuels (une amitié retirée annule l'invitation).
    const friends = new Set(this.friendIds(user.id))
    const ids = this.all<{ a: number; code: string }>('SELECT a, code FROM invites WHERE b = ?', user.id)
    const ok = new Set(ids.filter((r) => friends.has(r.a)).map((r) => r.code))
    return json({ invites: rows.filter((r) => ok.has(r.code)) })
  }

  /** Invitation refusée (ou rejointe) : elle disparaît. */
  private inviteDrop(user: User, b: Json) {
    const name = cleanName(b.name)
    const other = name ? this.one<{ id: number }>('SELECT id FROM users WHERE name_key = ?', nameKey(name)) : null
    if (other) this.sql('DELETE FROM invites WHERE a = ? AND b = ?', other.id, user.id)
    return json({ ok: true })
  }

  // ─── Salons publics ──────────────────────────────────────────────────────────────────────
  // L'hôte d'une partie en attente peut l'afficher dans la liste publique. Seuls le code et le
  // pseudo de jeu choisi sur la page sont visibles ; le salon disparaît dès que l'hôte ne confirme plus.

  private lobbies() {
    this.sql('DELETE FROM lobbies WHERE at < ?', Date.now() - LOBBY_TTL)
    return json({ lobbies: this.all<{ code: string; name: string; at: number }>('SELECT code, name, at FROM lobbies ORDER BY at DESC LIMIT 30') })
  }

  private lobbyOpen(b: Json, ip: string) {
    const code = typeof b.code === 'string' ? b.code.toUpperCase() : ''
    const name = cleanName(b.name) ?? 'Pirate'
    if (!ROOM_CODE_RE.test(code)) throw new HttpError(400, 'Code invalide.')
    const known = this.one<{ ip: string }>('SELECT ip FROM lobbies WHERE code = ?', code)
    if (known && known.ip !== ip) throw new HttpError(409, 'Ce salon appartient à un autre joueur.')
    if (!known) {
      this.throttle(`lobby:${ip}`, LOBBIES_PER_HOUR, 60 * 60 * 1000, 'Trop de salons ouverts, réessaie plus tard.')
      this.count(`lobby:${ip}`, 60 * 60 * 1000)
    }
    this.sql('INSERT OR REPLACE INTO lobbies (code, name, ip, at) VALUES (?, ?, ?, ?)', code, name, ip, Date.now())
    return json({ ok: true })
  }

  private lobbyClose(b: Json, ip: string) {
    const code = typeof b.code === 'string' ? b.code.toUpperCase() : ''
    this.sql('DELETE FROM lobbies WHERE code = ? AND ip = ?', code, ip)
    return json({ ok: true })
  }

  // ─── Parties classées (arbitrées par le serveur) et Elo ──────────────────────────────────
  // Deux comptes qui cherchent le même jeu sont réunis. La partie se joue dans l'objet « Ranked »,
  // qui applique lui-même les règles ; il annonce le résultat ici, et l'Elo des deux joueurs change.

  private rating(userId: number, mode: string): number {
    return this.one<{ rating: number }>('SELECT rating FROM elo WHERE user_id = ? AND mode = ?', userId, mode)?.rating ?? ELO_START
  }

  private async rankedQueue(user: User, b: Json) {
    const mode = RANKED_GAMES.find((g) => g === b.mode) as RankedGame | undefined
    if (!mode) throw new HttpError(400, 'Jeu classé inconnu.')
    const now = Date.now()
    // Un adversaire nous a déjà trouvé pendant qu'on attendait.
    const found = this.one<{ code: string; kx: string; o: number }>(
      "SELECT code, kx, o FROM ranked_games WHERE x = ? AND mode = ? AND status = 'live' AND x_got = 0 AND at > ?", user.id, mode, now - 60_000)
    if (found) {
      this.sql('UPDATE ranked_games SET x_got = 1, kx = NULL WHERE code = ?', found.code)
      this.sql('DELETE FROM ranked_wait WHERE user_id = ?', user.id)
      const opp = this.one<{ name: string }>('SELECT name FROM users WHERE id = ?', found.o)
      return json({ code: found.code, seat: 'X', key: found.kx, opponent: opp?.name ?? '?', rating: this.rating(user.id, mode), opponentRating: this.rating(found.o, mode) })
    }
    this.sql('DELETE FROM ranked_wait WHERE at < ?', now - RANKED_WAIT_MS)
    const other = this.one<{ user_id: number; name: string }>(
      'SELECT w.user_id, u.name FROM ranked_wait w JOIN users u ON u.id = w.user_id WHERE w.mode = ? AND w.user_id != ? ORDER BY w.at ASC LIMIT 1', mode, user.id)
    if (!other) {
      this.sql('INSERT OR REPLACE INTO ranked_wait (user_id, mode, at) VALUES (?, ?, ?)', user.id, mode, now)
      return json({ waiting: true, rating: this.rating(user.id, mode) })
    }
    this.sql('DELETE FROM ranked_wait WHERE user_id IN (?, ?)', other.user_id, user.id)
    const code = Array.from(crypto.getRandomValues(new Uint8Array(8)), (x) => CODE_CHARS[x % CODE_CHARS.length]).join('')
    const kx = randomHex(16)
    const ko = randomHex(16)
    // L'objet de la partie garde les empreintes des clés : seul chaque joueur connaît la sienne.
    const init = await this.env.RANKED.get(this.env.RANKED.idFromName(code)).fetch('https://ranked/init', {
      method: 'POST',
      headers: { 'X-Op11-Internal': 'ok', 'content-type': 'application/json' },
      body: JSON.stringify({ code, mode, names: { X: other.name, O: user.name }, keys: { X: await sha256(kx), O: await sha256(ko) } }),
    })
    if (!init.ok) throw new HttpError(500, 'Impossible de créer la partie classée.')
    this.sql("INSERT INTO ranked_games (code, mode, x, o, kx, status, at) VALUES (?, ?, ?, ?, ?, 'live', ?)", code, mode, other.user_id, user.id, kx, now)
    return json({ code, seat: 'O', key: ko, opponent: other.name, rating: this.rating(user.id, mode), opponentRating: this.rating(other.user_id, mode) })
  }

  private rankedLeave(user: User) {
    this.sql('DELETE FROM ranked_wait WHERE user_id = ?', user.id)
    return json({ ok: true })
  }

  private rankedMe(user: User) {
    const rows = this.all<{ mode: string; rating: number; games: number; wins: number; losses: number; draws: number }>(
      'SELECT mode, rating, games, wins, losses, draws FROM elo WHERE user_id = ?', user.id)
    return json({ ratings: Object.fromEntries(RANKED_GAMES.map((g) => [g, rows.find((r) => r.mode === g) ?? { mode: g, rating: ELO_START, games: 0, wins: 0, losses: 0, draws: 0 }])) })
  }

  /** Résultat annoncé par l'objet de la partie (jamais par un joueur). void : partie jamais commencée. */
  private rankedResult(b: Json) {
    const code = typeof b.code === 'string' ? b.code : ''
    const winner = b.winner === 'X' || b.winner === 'O' || b.winner === 'draw' || b.winner === 'void' ? b.winner : null
    const g = this.one<{ mode: string; x: number; o: number; status: string }>('SELECT mode, x, o, status FROM ranked_games WHERE code = ?', code)
    if (!g || !winner || g.status !== 'live') return json({ ok: false })
    this.sql("UPDATE ranked_games SET status = 'done', winner = ?, kx = NULL WHERE code = ?", winner, code)
    if (winner === 'void') return json({ ok: true })
    const rx = this.rating(g.x, g.mode)
    const ro = this.rating(g.o, g.mode)
    const sx = winner === 'X' ? 1 : winner === 'draw' ? 0.5 : 0
    const dx = eloChange(rx, ro, sx)
    const save = (id: number, r: number, d: number, s: number) => this.sql(
      `INSERT INTO elo (user_id, mode, rating, games, wins, losses, draws) VALUES (?, ?, ?, 1, ?, ?, ?)
       ON CONFLICT(user_id, mode) DO UPDATE SET rating = ?, games = games + 1, wins = wins + ?, losses = losses + ?, draws = draws + ?`,
      id, g.mode, r + d, +(s === 1), +(s === 0), +(s === 0.5), r + d, +(s === 1), +(s === 0), +(s === 0.5))
    save(g.x, rx, dx, sx)
    save(g.o, ro, -dx, 1 - sx)
    return json({ ok: true, change: { X: dx, O: -dx } })
  }

  private eloBoard(q: URLSearchParams, user: User | null) {
    const mode = RANKED_GAMES.find((g) => g === q.get('mode'))
    if (!mode) throw new HttpError(400, 'Requête invalide.')
    const rows = this.all<{ name: string; rating: number; games: number; wins: number; user_id: number }>(
      'SELECT u.name, e.rating, e.games, e.wins, e.user_id FROM elo e JOIN users u ON u.id = e.user_id WHERE e.mode = ? ORDER BY e.rating DESC, e.games DESC LIMIT ?', mode, TOP)
    const total = this.one<{ n: number }>('SELECT COUNT(*) AS n FROM elo WHERE mode = ?', mode)!.n
    const mine = user ? this.one<{ rating: number; games: number }>('SELECT rating, games FROM elo WHERE user_id = ? AND mode = ?', user.id, mode) : null
    const position = mine ? this.one<{ n: number }>('SELECT COUNT(*) AS n FROM elo WHERE mode = ? AND rating > ?', mode, mine.rating)!.n + 1 : null
    return json({
      mode, total,
      entries: rows.map((r, i) => ({ position: i + 1, name: r.name, rating: r.rating, games: r.games, wins: r.wins, me: r.user_id === user?.id })),
      me: mine ? { position, rating: mine.rating, games: mine.games } : null,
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
