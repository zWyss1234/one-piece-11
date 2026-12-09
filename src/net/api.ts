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
export interface WeekBoard { week: string; total: number; modes: number; entries: WeekEntry[]; me: { position: number; points: number } | null }

export const api = {
  register: (name: string, password: string) => call<Session>('POST', '/register', null, { name, password }),
  login: (name: string, password: string) => call<Session>('POST', '/login', null, { name, password }),
  logout: (token: string) => call<{ ok: true }>('POST', '/logout', token),
  me: (token: string) => call<{ name: string; created: number }>('GET', '/me', token),
  deleteAccount: (token: string, password: string) => call<{ ok: true }>('DELETE', '/me', token, { password }),
  getProfile: (token: string) => call<{ profile: unknown; at: number | null }>('GET', '/profile', token),
  putProfile: (token: string, profile: unknown) => call<{ at: number }>('PUT', '/profile', token, { profile }),
  submitScore: (token: string, mode: RankedMode, day: string, moves: unknown[]) =>
    call<{ score: number; position: number; already?: boolean }>('POST', '/scores', token, { mode, day, moves }),
  board: (mode: RankedMode, day: string, token: string | null) => call<Board>('GET', `/leaderboard?mode=${mode}&day=${day}`, token),
  week: (week: string, token: string | null) => call<WeekBoard>('GET', `/leaderboard/week?week=${week}`, token),
}
