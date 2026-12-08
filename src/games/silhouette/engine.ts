// « Qui se cache ? » (mode Silhouette) : une photo très zoomée et floue, qui se précise à chaque essai.
// Les photos du wiki ont un décor : une vraie silhouette noire n'est pas possible proprement, d'où ce
// dévoilement progressif. 5 personnages par partie, 4 essais chacun ; trouvé au 1er essai = 4 points.

import { characterById } from '../../data/characters'
import { seededRandom, shuffle } from '../../core/random'
import { dailySeed } from '../../core/day'
import { levelPool } from '../../core/pool'
import type { GridLevel } from '../morpion/engine'

export const ROUNDS = 5
export const TRIES = 4
export const MAX_SCORE = ROUNDS * TRIES
export const WIN_AT = 12

/** Dévoilement selon le nombre d'essais déjà faits : zoom et flou. */
export const REVEAL = [
  { zoom: 2.6, blur: 5 },
  { zoom: 1.9, blur: 3 },
  { zoom: 1.4, blur: 1.5 },
  { zoom: 1.1, blur: 0 },
]

export interface SilhouetteState {
  gid: string
  level: GridLevel
  daily: string | null
  ids: string[] // personnages à trouver
  guesses: string[][] // propositions pour chaque manche commencée
}

export function newSilhouette(level: GridLevel, daily: string | null = null): SilhouetteState {
  const lvl = daily ? 'normal' : level
  const seed = daily ? dailySeed('silhouette', daily) : crypto.randomUUID()
  const ids = shuffle(levelPool(lvl, !daily), seededRandom(seed)).slice(0, ROUNDS).map((c) => c.id)
  return { gid: daily ? `silhouette:jour:${daily}` : `silhouette:${seed}`, level: lvl, daily, ids, guesses: [[]] }
}

const roundDone = (s: SilhouetteState, i: number) => {
  const g = s.guesses[i] ?? []
  return g.includes(s.ids[i]) || g.length >= TRIES
}

/** Manche en cours (ids.length quand la partie est finie). */
export const currentRound = (s: SilhouetteState) => {
  const i = s.guesses.length - 1
  return roundDone(s, i) && i === s.ids.length - 1 ? s.ids.length : i
}
export const isOver = (s: SilhouetteState) => s.ids.length === 0 || currentRound(s) >= s.ids.length
export const isRoundDone = roundDone

/** Points d'une manche : 4 au premier essai, 1 au quatrième, 0 si pas trouvé. */
export function roundPoints(s: SilhouetteState, i: number): number {
  const at = (s.guesses[i] ?? []).indexOf(s.ids[i])
  return at < 0 ? 0 : TRIES - at
}
export const scoreOf = (s: SilhouetteState) => s.ids.reduce((n, _, i) => n + roundPoints(s, i), 0)

export function guess(s: SilhouetteState, id: string): SilhouetteState {
  const i = s.guesses.length - 1
  if (isOver(s) || roundDone(s, i) || !characterById.has(id) || s.guesses[i].includes(id)) return s
  return { ...s, guesses: [...s.guesses.slice(0, i), [...s.guesses[i], id]] }
}

/** Passe à la manche suivante une fois la manche finie (le joueur a vu la réponse). */
export function nextRound(s: SilhouetteState): SilhouetteState {
  const i = s.guesses.length - 1
  if (!roundDone(s, i) || i >= s.ids.length - 1) return s
  return { ...s, guesses: [...s.guesses, []] }
}
