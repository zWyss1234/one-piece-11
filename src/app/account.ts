// Compte en ligne : connexion, sauvegarde du profil dans le compte, envoi des scores du jour.
// Sans compte, tout marche comme avant (profil sur l'appareil). Avec un compte :
// - le profil est sauvegardé en ligne et retrouvé sur un autre appareil ;
// - les défis du jour finis sont envoyés au serveur, qui rejoue la partie pour vérifier le score.
import { useSyncExternalStore } from 'react'
import { api, ApiError } from '../net/api'
import { loadProfile, migrate, saveProfile, subscribe as onProfile, updateProfile, type Profile } from '../core/profile'
import { isRankedMode, movesOf, type RankedMode } from '../core/ranked'
import { dayKey, previousDay } from '../core/day'
import { toast } from './toast'

const KEY = 'op11-account'
const PENDING = 'op11-pending-scores'
const SYNC_AT = 'op11-sync-at' // date (serveur) de la version du profil que cet appareil a vue en dernier

export interface AccountState {
  name: string | null
  token: string | null
  /** Le compte a déjà un profil et cet appareil aussi : le joueur doit choisir lequel garder. */
  conflict: { server: Profile; at: number } | null
  syncing: boolean
  lastSync: number | null
  error: string | null
}

let state: AccountState = { name: null, token: null, conflict: null, syncing: false, lastSync: null, error: null }
const listeners = new Set<() => void>()
const set = (patch: Partial<AccountState>) => {
  state = { ...state, ...patch }
  listeners.forEach((l) => l())
}

function read<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key)
    return raw ? (JSON.parse(raw) as T) : fallback
  } catch {
    return fallback
  }
}
function write(key: string, value: unknown) {
  try {
    if (value === null) localStorage.removeItem(key)
    else localStorage.setItem(key, JSON.stringify(value))
  } catch {
    /* stockage interdit : on continue en mémoire */
  }
}

export const useAccount = () => useSyncExternalStore((l) => (listeners.add(l), () => listeners.delete(l)), () => state)
export const accountState = () => state

// ─── Connexion ───────────────────────────────────────────────────────────────────────────

export async function register(name: string, password: string) {
  const s = await api.register(name, password)
  // Pas encore de pseudo sur l'avis de recherche : celui du compte.
  if (!loadProfile().name) updateProfile((p) => ({ ...p, name: s.name }))
  await opened(s.token, s.name)
}

export async function login(name: string, password: string) {
  const s = await api.login(name, password)
  await opened(s.token, s.name)
}

async function opened(token: string, name: string) {
  write(KEY, { token, name })
  write(SYNC_AT, null)
  set({ token, name, error: null })
  await pull(true)
  void flushScores()
}

export async function logout() {
  const { token } = state
  forget()
  if (token) await api.logout(token).catch(() => undefined)
}

export async function deleteAccount(password: string) {
  if (!state.token) return
  await api.deleteAccount(state.token, password)
  forget()
}

function forget() {
  write(KEY, null)
  write(SYNC_AT, null)
  set({ token: null, name: null, conflict: null, lastSync: null, error: null })
}

// ─── Profil ──────────────────────────────────────────────────────────────────────────────

const hasProgress = (p: Profile) => p.history.length > 0 || p.bounty > 0

/** Récupère le profil du compte. firstLogin : cet appareil se connecte pour la première fois. */
async function pull(firstLogin: boolean) {
  const token = state.token
  if (!token) return
  set({ syncing: true })
  try {
    const { profile, at } = await api.getProfile(token)
    const local = loadProfile()
    if (!profile || at === null) {
      await push() // compte neuf : il prend la progression de cet appareil
    } else if (firstLogin && hasProgress(local)) {
      set({ conflict: { server: migrate(profile), at } }) // les deux ont une progression : le joueur choisit
    } else if (at > (read<number>(SYNC_AT, 0)) && !dirty) {
      applying = true
      saveProfile(migrate(profile))
      applying = false
      write(SYNC_AT, at)
      set({ lastSync: at })
    } else if (dirty) {
      await push()
    } else {
      set({ lastSync: at })
    }
    set({ error: null })
  } catch (e) {
    if (e instanceof ApiError && e.status === 401) forget()
    else set({ error: e instanceof Error ? e.message : 'Erreur' })
  } finally {
    set({ syncing: false })
  }
}

/** Choix du joueur en cas de conflit : garder la progression de l'appareil, ou celle du compte. */
export async function resolveConflict(keep: 'device' | 'account') {
  const c = state.conflict
  if (!c) return
  set({ conflict: null })
  if (keep === 'account') {
    applying = true
    saveProfile(c.server)
    applying = false
    write(SYNC_AT, c.at)
    set({ lastSync: c.at })
  } else {
    await push()
  }
}

let dirty = false
let applying = false
let timer: ReturnType<typeof setTimeout> | null = null

async function push() {
  const token = state.token
  if (!token || state.conflict) return
  dirty = false
  try {
    const { at } = await api.putProfile(token, loadProfile())
    write(SYNC_AT, at)
    set({ lastSync: at, error: null })
  } catch (e) {
    dirty = true
    if (e instanceof ApiError && e.status === 401) forget()
    else set({ error: e instanceof Error ? e.message : 'Erreur' })
  }
}

// ─── Scores du jour ──────────────────────────────────────────────────────────────────────

interface Pending { mode: RankedMode; day: string; moves: unknown[] }

/**
 * Une partie du jour est finie : on garde ses coups, et on les envoie si le joueur a un compte.
 * Sans compte, ils attendent (jusqu'au lendemain) : créer un compte dans la journée les envoie.
 */
export function submitDaily(mode: string, state: { daily?: string | null } & object) {
  const day = state.daily
  const moves = movesOf(mode, state)
  if (!day || !moves || !isRankedMode(mode)) return
  const pending = read<Pending[]>(PENDING, []).filter((p) => !(p.mode === mode && p.day === day))
  write(PENDING, [...pending, { mode, day, moves }])
  void flushScores(true)
}

const sentListeners = new Set<(mode: string, day: string) => void>()
/** Prévient quand un score du jour est enregistré par le serveur (ex. pour afficher la rareté de la grille). */
export function onScoreSent(l: (mode: string, day: string) => void): () => void {
  sentListeners.add(l)
  return () => sentListeners.delete(l)
}

let flushing = false
async function flushScores(announce = false) {
  const token = state.token
  if (!token || flushing) return
  flushing = true
  try {
    const open = new Set([dayKey(), previousDay(dayKey())])
    let pending = read<Pending[]>(PENDING, []).filter((p) => open.has(p.day))
    for (const p of [...pending]) {
      try {
        const r = await api.submitScore(token, p.mode, p.day, p.moves)
        sentListeners.forEach((l) => l(p.mode, p.day))
        if (announce && !r.already) toast('Score envoyé au classement', `${r.position === 1 ? '1er' : `${r.position}e`} du jour pour l’instant.`, 'gold')
        pending = pending.filter((x) => x !== p)
      } catch (e) {
        if (e instanceof ApiError && e.status === 401) { forget(); break }
        if (e instanceof ApiError && e.status >= 400 && e.status < 500 && e.status !== 429) pending = pending.filter((x) => x !== p) // refusé : inutile de réessayer
        else break // réseau : on réessaiera
      }
    }
    write(PENDING, pending)
  } finally {
    flushing = false
  }
}

// ─── Démarrage ───────────────────────────────────────────────────────────────────────────

export function startAccount() {
  // Chaque changement du profil est sauvegardé en ligne, 3 secondes après le dernier.
  onProfile(() => {
    if (applying || !state.token) return
    dirty = true
    if (timer) clearTimeout(timer)
    timer = setTimeout(() => void push(), 3000)
  })
  addEventListener('online', () => void flushScores())
  // Retour sur l'appli : récupère ce qui a pu être joué sur un autre appareil (au plus une fois par minute).
  let lastPull = 0
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState !== 'visible' || !state.token || Date.now() - lastPull < 60_000) return
    lastPull = Date.now()
    void pull(false)
  })
  const saved = read<{ token: string; name: string } | null>(KEY, null)
  if (!saved?.token) return
  set({ token: saved.token, name: saved.name })
  lastPull = Date.now()
  void pull(false).then(() => flushScores())
}
