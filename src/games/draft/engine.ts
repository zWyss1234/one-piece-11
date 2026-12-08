// Draft de primes : 6 tours, 3 personnages proposés à chaque tour ; on en recrute un. Les primes sont
// cachées : la prime totale de l'équipage est le score, comparée au meilleur équipage possible.
// Seuls les personnages à prime connue sont proposés, jamais deux primes égales dans un même tour.

import { characterById } from '../../data/characters'
import { seededRandom, shuffle } from '../../core/random'
import { dailySeed } from '../../core/day'
import { levelPool } from '../../core/pool'
import type { GridLevel } from '../morpion/engine'

export const PICKS = 6
export const CHOICES = 3

export const bountyOf = (id: string) => {
  const b = characterById.get(id)?.hints?.bounty
  return b && b > 0 ? b : null
}

export interface DraftState {
  gid: string
  level: GridLevel
  daily: string | null
  rounds: string[][]
  picks: string[]
}

export function newDraft(level: GridLevel, daily: string | null = null): DraftState {
  const lvl = daily ? 'normal' : level
  const seed = daily ? dailySeed('draft', daily) : crypto.randomUUID()
  const pool = shuffle(levelPool(lvl, !daily).filter((c) => bountyOf(c.id) !== null), seededRandom(seed))
  const rounds: string[][] = []
  let round: string[] = []
  for (const c of pool) {
    if (rounds.length === PICKS) break
    if (round.some((id) => bountyOf(id) === bountyOf(c.id))) continue
    round.push(c.id)
    if (round.length === CHOICES) {
      rounds.push(round)
      round = []
    }
  }
  return { gid: daily ? `draft:jour:${daily}` : `draft:${seed}`, level: lvl, daily, rounds, picks: [] }
}

export const isOver = (s: DraftState) => s.picks.length >= s.rounds.length
export const total = (ids: string[]) => ids.reduce((n, id) => n + (bountyOf(id) ?? 0), 0)
export const bestOf = (round: string[]) => [...round].sort((a, b) => bountyOf(b)! - bountyOf(a)!)[0]
export const bestTotal = (s: DraftState) => total(s.rounds.map(bestOf))
/** Pourcentage du meilleur équipage possible (0–100). */
export const percent = (s: DraftState) => (bestTotal(s) ? Math.round((total(s.picks) / bestTotal(s)) * 100) : 0)
/** Tours où le joueur a pris la plus grosse prime. */
export const bestPicks = (s: DraftState) => s.picks.filter((id, i) => id === bestOf(s.rounds[i])).length

export function pick(s: DraftState, id: string): DraftState {
  if (isOver(s) || !s.rounds[s.picks.length].includes(id)) return s
  return { ...s, picks: [...s.picks, id] }
}
