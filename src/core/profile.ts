// Profil du joueur, gardé sur l'appareil (mode invité) : prime, statistiques, série quotidienne,
// succès, collection et réglages. Versionné, avec migration des anciennes données.
// Les classements en ligne ne lisent jamais ces données : elles restent sur l'appareil.

import { ACHIEVEMENTS, achievementById } from './achievements'
import { dayKey, daysBetween } from './day'
import { REWARDS, rankOf, type Rank } from './rewards'

export type ModeId = 'grille' | 'morpion' | 'devine' | 'bingo' | 'hol' | 'fruits' | 'chrono' | 'survie' | 'silhouette' | 'draft'
export const MODE_NAMES: Record<ModeId, string> = { grille: 'Grille', morpion: 'Morpion', devine: 'Devine le perso', bingo: 'Bingo', hol: 'Plus ou moins', fruits: 'Fruits du démon', chrono: 'Chronologie', survie: 'Survie', silhouette: 'Qui se cache ?', draft: 'Draft' }
export const DAILY_MODES: ModeId[] = ['grille', 'devine', 'bingo', 'hol', 'fruits', 'chrono', 'silhouette', 'draft']

export interface ModeStats {
  played: number
  wins: number
  losses: number
  draws: number
  correct: number
  wrong: number
  answerMs: number // somme des temps de réponse mesurés
  answers: number // nombre de réponses chronométrées
  streak: number // bonnes réponses d'affilée en cours
  bestStreak: number
}

export interface Settings {
  theme: 'system' | 'dark' | 'light'
  motion: 'system' | 'on' | 'off'
  sound: boolean
  /** Anti-spoiler : dernier chapitre lu (null : pas de filtre). */
  spoilerChapter?: number | null
}

export interface Gain {
  at: number
  amount: number
  reason: string
}

export interface HistoryEntry {
  at: number
  mode: ModeId
  daily: string | null
  level: string
  outcome: GameResult['outcome']
  correct: number
  wrong: number
  gained: number
  multiplayer?: 'local' | 'online' | 'ai'
}

export interface Profile {
  version: 1
  createdAt: number
  name: string
  favoriteCharacter: string | null // sert aussi d'avatar
  favoriteCrew: string | null
  title: string | null
  bounty: number
  gains: Gain[] // 50 derniers gains
  stats: Record<string, ModeStats>
  history: HistoryEntry[] // 100 dernières parties
  daily: { lastDay: string | null; streak: number; best: number; freezes: number; done: Record<string, string>; days: string[] }
  achievements: Record<string, number> // id → date d'obtention
  collection: Record<string, number> // personnage → date de découverte
  recorded: string[] // identifiants des parties déjà comptées (contre les doubles récompenses)
  rewardedToday: { day: string; count: number }
  onlineWins: number
  /** Records personnels (meilleure série de Plus ou moins par catégorie…). */
  records: Record<string, number>
  /** Missions de la semaine déjà réclamées. */
  missions?: { week: string; claimed: string[] }
  /** Bilan contre chaque adversaire (ami en ligne par pseudo, ordinateur par niveau). */
  rivals?: Record<string, Rival>
  settings: Settings
}

export interface Rival {
  name: string
  win: number
  loss: number
  draw: number
  last: number
}

const MAX_RIVALS = 50

/** Ajoute le résultat d'une manche au bilan contre cet adversaire. */
export function addRivalResult(p: Profile, key: string, name: string, outcome: 'win' | 'loss' | 'draw', now = Date.now()): Profile {
  const prev = p.rivals?.[key] ?? { name, win: 0, loss: 0, draw: 0, last: 0 }
  const rivals = { ...(p.rivals ?? {}), [key]: { ...prev, name, [outcome]: prev[outcome] + 1, last: now } }
  const keys = Object.keys(rivals).sort((a, b) => rivals[b].last - rivals[a].last)
  for (const k of keys.slice(MAX_RIVALS)) delete rivals[k]
  return { ...p, rivals }
}

/** Clé d'un adversaire : les pseudos sont comparés sans majuscules ni espaces en trop. */
export const rivalKey = (kind: 'online' | 'ai', name: string) => `${kind}:${name.trim().toLowerCase().replace(/\s+/g, ' ')}`

/** Résultat d'une partie terminée, envoyé par chaque mode. */
export interface GameResult {
  id: string // identifiant unique de la partie : une partie n'est comptée qu'une fois
  mode: ModeId
  daily: string | null
  level: string
  outcome: 'win' | 'loss' | 'draw'
  correct: number
  wrong: number
  /** Temps de chaque réponse, en ms, si le mode est chronométré. */
  answerMs?: number[]
  multiplayer?: 'local' | 'online' | 'ai'
  /** Personnages trouvés ou utilisés correctement : ils entrent dans la collection. */
  characters: string[]
  /** Mode à score : le score de la partie et la clé de son record personnel. */
  score?: number
  recordKey?: string
  /** Bingo : lignes complètes (une prime chacune). */
  lines?: number
  /** Record où le plus petit score gagne (meilleur temps). */
  recordMin?: boolean
}

export interface RecordSummary {
  gained: number
  lines: { reason: string; amount: number }[]
  rankUp: Rank | null
  achievements: string[]
}

const KEY = 'op11-profile'
const emptyStats = (): ModeStats => ({ played: 0, wins: 0, losses: 0, draws: 0, correct: 0, wrong: 0, answerMs: 0, answers: 0, streak: 0, bestStreak: 0 })

export function newProfile(now = Date.now()): Profile {
  return {
    version: 1,
    createdAt: now,
    name: '',
    favoriteCharacter: null,
    favoriteCrew: null,
    title: null,
    bounty: 0,
    gains: [],
    stats: {},
    history: [],
    daily: { lastDay: null, streak: 0, best: 0, freezes: 0, done: {}, days: [] },
    achievements: {},
    collection: {},
    recorded: [],
    rewardedToday: { day: '', count: 0 },
    onlineWins: 0,
    records: {},
    settings: { theme: 'system', motion: 'system', sound: false },
  }
}

/** Remet un profil lu (stockage, import) dans la forme attendue ; reprend les anciennes données. */
export function migrate(raw: unknown, legacy: { name?: string | null } = {}): Profile {
  const base = newProfile()
  if (!raw || typeof raw !== 'object') return { ...base, name: legacy.name?.slice(0, 20) ?? '' }
  const r = raw as Partial<Profile>
  const num = (v: unknown, d: number) => (typeof v === 'number' && Number.isFinite(v) && v >= 0 ? v : d)
  return {
    ...base,
    ...r,
    version: 1,
    name: typeof r.name === 'string' ? r.name.slice(0, 20) : base.name,
    bounty: num(r.bounty, 0),
    daily: { ...base.daily, ...(r.daily ?? {}) },
    settings: { ...base.settings, ...(r.settings ?? {}) },
    stats: Object.fromEntries(Object.entries(r.stats ?? {}).map(([k, v]) => [k, { ...emptyStats(), ...v }])),
  }
}

// ─── Stockage et abonnement ───────────────────────────────────────────────────────────────

let current: Profile | null = null
const listeners = new Set<() => void>()

export function loadProfile(): Profile {
  if (current) return current
  try {
    const raw = localStorage.getItem(KEY)
    current = migrate(raw ? JSON.parse(raw) : null, { name: localStorage.getItem('op11-name') })
  } catch {
    current = newProfile()
  }
  return current
}

export function saveProfile(p: Profile) {
  current = p
  try {
    localStorage.setItem(KEY, JSON.stringify(p))
  } catch {
    /* stockage plein ou interdit : le profil reste en mémoire pour la session */
  }
  listeners.forEach((l) => l())
}

export function updateProfile(fn: (p: Profile) => Profile) {
  saveProfile(fn(loadProfile()))
}

export function subscribe(l: () => void): () => void {
  listeners.add(l)
  return () => listeners.delete(l)
}

/** Pour les tests : repartir d'un profil donné sans toucher au stockage. */
export function resetForTests(p: Profile | null) {
  current = p
}

// ─── Enregistrer une partie ───────────────────────────────────────────────────────────────

/**
 * Applique une partie terminée au profil : statistiques, collection, série quotidienne, prime et
 * succès. Pure : renvoie le nouveau profil et le détail des gains. Une partie déjà comptée ne
 * rapporte rien une deuxième fois.
 */
export function applyResult(p: Profile, r: GameResult, now = Date.now()): { profile: Profile; summary: RecordSummary } {
  const none: RecordSummary = { gained: 0, lines: [], rankUp: null, achievements: [] }
  if (p.recorded.includes(r.id)) return { profile: p, summary: none }
  const today = dayKey(now)
  const lines: { reason: string; amount: number }[] = []
  const add = (reason: string, amount: number) => amount > 0 && lines.push({ reason, amount: Math.round(amount) })

  // Statistiques du mode.
  const s = { ...emptyStats(), ...p.stats[r.mode] }
  s.played++
  if (r.outcome === 'win') s.wins++
  else if (r.outcome === 'loss') s.losses++
  else s.draws++
  s.correct += r.correct
  s.wrong += r.wrong
  for (const ms of r.answerMs ?? []) {
    s.answerMs += ms
    s.answers++
  }
  s.streak = r.wrong === 0 ? s.streak + r.correct : r.correct
  s.bestStreak = Math.max(s.bestStreak, s.streak)

  // Collection.
  const collection = { ...p.collection }
  for (const id of r.characters) collection[id] ??= now

  // Série quotidienne : un défi du jour terminé aujourd'hui.
  const daily = { ...p.daily, done: { ...p.daily.done }, days: [...p.daily.days] }
  const isTodayDaily = r.daily === today
  let firstDailyOfMode = false
  if (isTodayDaily && daily.done[r.mode] !== today) {
    firstDailyOfMode = true
    daily.done[r.mode] = today
    if (daily.lastDay !== today) {
      const gap = daily.lastDay ? daysBetween(daily.lastDay, today) : 1
      // Un jour manqué peut être rattrapé par un « jour de repos » gagné tous les 7 jours de série.
      if (gap === 1) daily.streak++
      else if (gap === 2 && daily.freezes > 0) {
        daily.freezes--
        daily.streak++
      } else daily.streak = 1
      if (daily.streak % 7 === 0) daily.freezes = Math.min(2, daily.freezes + 1)
      daily.best = Math.max(daily.best, daily.streak)
      daily.lastDay = today
      daily.days = [...daily.days, today].slice(-60)
    }
  }

  // Prime.
  const local = r.multiplayer === 'local'
  const levelMult = REWARDS.level[r.level] ?? 1
  add(`${r.correct} bonne${r.correct > 1 ? 's' : ''} réponse${r.correct > 1 ? 's' : ''}`, r.correct * REWARDS.correct * levelMult)
  if (r.lines) add(`${r.lines} ligne${r.lines > 1 ? 's' : ''} complète${r.lines > 1 ? 's' : ''}`, r.lines * REWARDS.line * levelMult)
  if (r.outcome === 'win' && !(local && !REWARDS.localWins)) add('Victoire', REWARDS.win * levelMult)
  else if (r.outcome === 'draw') add('Match nul', REWARDS.draw)
  else add('Partie terminée', REWARDS.played)
  if (r.outcome === 'win' && r.wrong === 0 && r.correct > 0 && !local) add('Sans faute', REWARDS.perfect * levelMult)
  if (r.answerMs?.length) {
    const avg = r.answerMs.reduce((a, b) => a + b, 0) / r.answerMs.length
    const bonus = Math.max(0, Math.min(1, (20_000 - avg) / 15_000)) * REWARDS.speedMax // rapide : sous 5 s en moyenne
    if (bonus > 0) add('Rapidité', lines.reduce((n, l) => n + l.amount, 0) * bonus)
  }
  // Anti-farming : les parties au hasard rapportent moins au-delà d'un certain nombre par jour.
  const count = p.rewardedToday.day === today ? p.rewardedToday.count + 1 : 1
  if (!isTodayDaily && count > REWARDS.fullGamesPerDay) {
    const f = count > REWARDS.reducedGamesPerDay ? 0 : REWARDS.reducedFactor
    for (const l of lines) l.amount = Math.round(l.amount * f)
  }
  if (firstDailyOfMode) {
    add('Défi du jour', REWARDS.daily)
    add(`Série de ${daily.streak} jour${daily.streak > 1 ? 's' : ''}`, Math.min(daily.streak, REWARDS.streakMaxDays) * REWARDS.streakPerDay)
  }

  let next: Profile = {
    ...p,
    stats: { ...p.stats, [r.mode]: s },
    collection,
    daily,
    recorded: [...p.recorded, r.id].slice(-300),
    rewardedToday: { day: today, count },
    onlineWins: p.onlineWins + (r.multiplayer === 'online' && r.outcome === 'win' ? 1 : 0),
    records: r.recordKey && r.score !== undefined ? { ...p.records, [r.recordKey]: bestOf(p.records?.[r.recordKey], r.score, !!r.recordMin) } : p.records ?? {},
  }

  // Succès (après les statistiques, pour qu'ils voient cette partie).
  const unlocked: string[] = []
  const withBounty = (q: Profile, gain: number) => ({ ...q, bounty: q.bounty + gain })
  next = withBounty(next, lines.reduce((n, l) => n + l.amount, 0))
  for (let round = 0; round < 2; round++) {
    for (const a of ACHIEVEMENTS) {
      if (next.achievements[a.id] || unlocked.includes(a.id) || !a.done(next, r)) continue
      unlocked.push(a.id)
      const amount = REWARDS.achievement[a.rarity]
      lines.push({ reason: `Succès : ${a.name}`, amount })
      next = withBounty({ ...next, achievements: { ...next.achievements, [a.id]: now } }, amount)
    }
  }

  const gained = lines.reduce((n, l) => n + l.amount, 0)
  const before = rankOf(p.bounty)
  const after = rankOf(next.bounty)
  next.gains = [...p.gains, ...lines.filter((l) => l.amount > 0).map((l) => ({ at: now, amount: l.amount, reason: `${MODE_NAMES[r.mode]} · ${l.reason}` }))].slice(-50)
  next.history = [
    ...p.history,
    { at: now, mode: r.mode, daily: r.daily, level: r.level, outcome: r.outcome, correct: r.correct, wrong: r.wrong, gained, multiplayer: r.multiplayer },
  ].slice(-100)
  return { profile: next, summary: { gained, lines: lines.filter((l) => l.amount > 0), rankUp: after.id !== before.id ? after : null, achievements: unlocked } }
}

/** Enregistre une partie dans le profil de l'appareil et prévient l'interface. */
function bestOf(prev: number | undefined, score: number, min: boolean): number {
  if (prev === undefined) return min ? score : Math.max(0, score)
  return min ? Math.min(prev, score) : Math.max(prev, score)
}

export function recordGame(r: GameResult): RecordSummary {
  const { profile, summary } = applyResult(loadProfile(), r)
  if (profile !== loadProfile()) saveProfile(profile)
  if (summary.gained > 0 || summary.achievements.length) gameListeners.forEach((l) => l(summary))
  return summary
}

const gameListeners = new Set<(s: RecordSummary) => void>()
export function onGameRecorded(l: (s: RecordSummary) => void): () => void {
  gameListeners.add(l)
  return () => gameListeners.delete(l)
}

/** Titres cosmétiques débloqués : ceux des rangs atteints et des succès obtenus. */
export function unlockedTitles(p: Profile): string[] {
  const ranks = ['Rookie', 'Pirate', 'Capitaine', 'Supernova', 'Commandant', 'Empereur', 'Roi des pirates']
  const reached = ranks.slice(0, ranks.indexOf(rankOf(p.bounty).name) + 1)
  return [...reached, ...ACHIEVEMENTS.filter((a) => a.title && p.achievements[a.id]).map((a) => a.title!)]
}

export { achievementById }
