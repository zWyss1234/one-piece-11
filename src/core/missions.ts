// Défi et missions de la semaine (lundi 00:00 UTC → dimanche). Les mêmes pour tout le monde.
// La progression est calculée à partir des parties vraiment jouées (historique du profil) :
// rien n'est simulé. Une mission terminée se réclame une fois, contre une prime.

import { seededRandom, shuffle } from './random'
import { dailySeed, weekKey } from './day'
import { rankOf } from './rewards'
import type { HistoryEntry, Profile } from './profile'

export interface Mission {
  id: string
  label: string
  goal: number
  reward: number
}

interface MissionDef extends Mission {
  progress: (games: HistoryEntry[], p: Profile, week: string) => number
}

/** Identifiant de la grille de la semaine dans le profil (parties déjà comptées). */
export const weeklyGridId = (week: string) => `grille:semaine:${week}`

const POOL: MissionDef[] = [
  { id: 'jouer', label: 'Termine 10 parties', goal: 10, reward: 3_000_000, progress: (g) => g.length },
  { id: 'defis', label: 'Termine 5 défis du jour', goal: 5, reward: 4_000_000, progress: (g) => g.filter((x) => x.daily).length },
  { id: 'gagner', label: 'Gagne 5 parties', goal: 5, reward: 3_000_000, progress: (g) => g.filter((x) => x.outcome === 'win').length },
  { id: 'persos', label: 'Trouve 40 personnages', goal: 40, reward: 3_000_000, progress: (g) => g.reduce((n, x) => n + x.correct, 0) },
  { id: 'duo', label: 'Joue 3 manches à deux ou contre l’ordinateur', goal: 3, reward: 3_000_000, progress: (g) => g.filter((x) => x.multiplayer).length },
  { id: 'sans-faute', label: 'Gagne 2 parties sans faute', goal: 2, reward: 4_000_000, progress: (g) => g.filter((x) => x.outcome === 'win' && x.wrong === 0).length },
  { id: 'modes', label: 'Joue à 5 modes différents', goal: 5, reward: 3_000_000, progress: (g) => new Set(g.map((x) => x.mode)).size },
]

const WEEKLY_GRID: MissionDef = {
  id: 'grille-semaine', label: 'Termine la grille de la semaine', goal: 1, reward: 5_000_000,
  progress: (_g, p, week) => (p.recorded.includes(weeklyGridId(week)) ? 1 : 0),
}

/** Les missions de la semaine : la grille de la semaine, plus trois missions tirées pour la semaine. */
export function weekMissions(week = weekKey()): MissionDef[] {
  return [WEEKLY_GRID, ...shuffle(POOL, seededRandom(dailySeed('missions', week))).slice(0, 3)]
}

export interface MissionStatus extends Mission {
  progress: number
  done: boolean
  claimed: boolean
}

/** Parties jouées depuis le début de la semaine. */
const gamesOfWeek = (p: Profile, week: string) => p.history.filter((h) => h.at >= Date.parse(`${week}T00:00:00Z`))

export function missionStatus(p: Profile, now = Date.now()): MissionStatus[] {
  const week = weekKey(now)
  const games = gamesOfWeek(p, week)
  const claimed = p.missions?.week === week ? p.missions.claimed : []
  return weekMissions(week).map(({ progress, ...m }) => {
    const n = Math.min(m.goal, progress(games, p, week))
    return { ...m, progress: n, done: n >= m.goal, claimed: claimed.includes(m.id) }
  })
}

/** Réclame la prime d'une mission terminée (une fois par semaine). Renvoie le profil inchangé sinon. */
export function claimMission(p: Profile, id: string, now = Date.now()): Profile {
  const week = weekKey(now)
  const m = missionStatus(p, now).find((x) => x.id === id)
  if (!m || !m.done || m.claimed) return p
  const claimed = p.missions?.week === week ? p.missions.claimed : []
  return {
    ...p,
    bounty: p.bounty + m.reward,
    gains: [...p.gains, { at: now, amount: m.reward, reason: `Mission de la semaine · ${m.label}` }].slice(-50),
    missions: { week, claimed: [...claimed, id] },
  }
}

/** Rang avant/après une réclamation, pour annoncer une montée de rang. */
export const rankChange = (before: Profile, after: Profile) => (rankOf(before.bounty).id !== rankOf(after.bounty).id ? rankOf(after.bounty) : null)

/** Millisecondes avant la semaine suivante (lundi 00:00 UTC). */
export function msUntilNextWeek(now = Date.now()): number {
  return Date.parse(`${weekKey(now)}T00:00:00Z`) + 7 * 86_400_000 - now
}
