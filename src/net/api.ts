// Appels à l'API des comptes et classements (même Worker que le relais multijoueur).
import type { RankedMode } from '../core/ranked'

const RELAY_URL: string = import.meta.env.VITE_RELAY_URL ?? 'ws://localhost:8787'
export const API_URL = RELAY_URL.replace(/^ws/, 'http') + '/api'

export class ApiError extends Error {
  status: number
  constructor(status: number, message: string) {
    super(message)
    this.status = status
  }
}

async function call<T>(method: string, path: string, token: string | null, body?: unknown): Promise<T> {
  let res: Response
  try {
    res = await fetch(API_URL + path, {
      method,
      headers: { ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}), ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      body: body !== undefined ? JSON.stringify(body) : undefined,
    })
  } catch {
    throw new ApiError(0, 'Serveur injoignable. Vérifie ta connexion.')
  }
  const data = (await res.json().catch(() => ({}))) as { error?: string }
  if (!res.ok) throw new ApiError(res.status, data.error ?? 'Erreur du serveur.')
  return data as T
}

export interface Session { token: string; name: string }
export interface BoardEntry { position: number; name: string; score: number; me: boolean }
export interface Board { mode: RankedMode; day: string; total: number; entries: BoardEntry[]; me: { position: number; score: number } | null }
export interface WeekEntry { position: number; name: string; points: number; games: number; me: boolean }
export interface WeekBoard { week: string; total: number; modes: number; entries: WeekEntry[]; me: { position: number; points: number } | null; label?: string; from?: string; to?: string }
export type PeriodKind = 'week' | 'month' | 'season'
export type RankedGame = 'morpion' | 'bingo' | 'devine'
export interface EloEntry { position: number; name: string; rating: number; games: number; wins: number; me: boolean }
export interface EloBoard { mode: RankedGame; total: number; entries: EloEntry[]; me: { position: number; rating: number; games: number } | null }
export interface EloStats { mode: RankedGame; rating: number; games: number; wins: number; losses: number; draws: number }
export type RankedTicket = { code: string; seat: 'X' | 'O'; key: string; opponent: string; rating: number; opponentRating: number }
/** Place dans le top d'une saison terminée (calculée par le serveur). */
export interface SeasonBadge { label: string; position: number; points: number }
export interface Invite { name: string; code: string; at: number }
export interface Lobby { code: string; name: string; at: number }

export interface GrilleStats { day: string; players: number; cells: Record<string, number>[] }
export interface Friends { friends: string[]; incoming: string[]; outgoing: string[] }
export interface Report {
  id: number; mode: string; character: string; criteria: string[]; day: string | null
  notes: string[]; count: number; first_at: number; last_at: number; status: 'open' | 'done'
}
export type ReportInput = { mode: 'grille' | 'morpion' | 'bingo' | 'survie'; character: string; criteria: string[]; day?: string | null; note?: string }
export type Scope = 'all' | 'friends'

export const api = {
  register: (name: string, password: string) => call<Session>('POST', '/register', null, { name, password }),
  login: (name: string, password: string) => call<Session>('POST', '/login', null, { name, password }),
  logout: (token: string) => call<{ ok: true }>('POST', '/logout', token),
  me: (token: string) => call<{ name: string; created: number; seasons?: SeasonBadge[] }>('GET', '/me', token),
  deleteAccount: (token: string, password: string) => call<{ ok: true }>('DELETE', '/me', token, { password }),
  getProfile: (token: string) => call<{ profile: unknown; at: number | null }>('GET', '/profile', token),
  putProfile: (token: string, profile: unknown) => call<{ at: number }>('PUT', '/profile', token, { profile }),
  submitScore: (token: string, mode: RankedMode, day: string, moves: unknown[]) =>
    call<{ score: number; position: number; already?: boolean }>('POST', '/scores', token, { mode, day, moves }),
  board: (mode: RankedMode, day: string, token: string | null, scope: Scope = 'all') =>
    call<Board>('GET', `/leaderboard?mode=${mode}&day=${day}${scope === 'friends' ? '&scope=friends' : ''}`, token),
  week: (week: string, token: string | null, scope: Scope = 'all') =>
    call<WeekBoard>('GET', `/leaderboard/week?week=${week}${scope === 'friends' ? '&scope=friends' : ''}`, token),
  period: (kind: PeriodKind, day: string, token: string | null, scope: Scope = 'all') =>
    call<WeekBoard>('GET', `/leaderboard/period?kind=${kind}&day=${day}${scope === 'friends' ? '&scope=friends' : ''}`, token),
  elo: (mode: RankedGame, token: string | null) => call<EloBoard>('GET', `/elo?mode=${mode}`, token),
  rankedQueue: (token: string, mode: RankedGame) => call<RankedTicket | { waiting: true; rating: number }>('POST', '/ranked/queue', token, { mode }),
  rankedLeave: (token: string) => call<{ ok: true }>('DELETE', '/ranked/queue', token),
  rankedMe: (token: string) => call<{ ratings: Record<RankedGame, EloStats> }>('GET', '/ranked/me', token),
  invites: (token: string) => call<{ invites: Invite[] }>('GET', '/invites', token),
  invite: (token: string, name: string, code: string) => call<{ ok: true; name: string }>('POST', '/invites', token, { name, code }),
  dropInvite: (token: string, name: string) => call<{ ok: true }>('DELETE', '/invites', token, { name }),
  lobbies: () => call<{ lobbies: Lobby[] }>('GET', '/lobbies', null),
  openLobby: (code: string, name: string) => call<{ ok: true }>('POST', '/lobbies', null, { code, name }),
  closeLobby: (code: string) => call<{ ok: true }>('DELETE', '/lobbies', null, { code }),
  report: (r: ReportInput) => call<{ ok: true }>('POST', '/reports', null, r),
  grilleStats: (day: string, token: string | null) => call<GrilleStats>('GET', `/grille/stats?day=${day}`, token),
  friends: (token: string) => call<Friends>('GET', '/friends', token),
  addFriend: (token: string, name: string) => call<{ status: 'pending' | 'friends'; name: string }>('POST', '/friends', token, { name }),
  removeFriend: (token: string, name: string) => call<{ ok: true }>('DELETE', '/friends', token, { name }),
  match: (ticket: string) => call<{ code: string; role: 'host' | 'guest' }>('POST', '/match', null, { ticket }),
  matchKeep: (ticket: string) => call<{ waiting: boolean }>('POST', '/match/keep', null, { ticket }),
  matchCancel: (ticket: string) => call<{ ok: true }>('DELETE', '/match', null, { ticket }),
  adminReports: (token: string, status: 'open' | 'done' | 'all') => call<{ reports: Report[] }>('GET', `/admin/reports?status=${status}`, token),
  adminSetReport: (token: string, id: number, status: 'open' | 'done') => call<{ ok: true }>('POST', `/admin/reports/${id}`, token, { status }),
}
