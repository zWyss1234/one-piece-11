// Règles communes des parties à deux (morpion, conquête, devine, bingo), sans React :
// utilisées par le navigateur de l'hôte et par le serveur pour les parties classées.
import { apply, newGame, rematch, type Action, type GridLevel, type MorpionState, type Seat } from './morpion/engine'
import { applyDevine, newDevine, publicDevine, rematchDevine, type DevineAction, type DevineState } from './devine/engine'
import { applyBingo, newBingo, rematchBingo, type BingoAction, type BingoState } from './bingo/engine'

/** resigned : le joueur qui a abandonné la manche. */
export type DuoState = (MorpionState | DevineState | BingoState) & { resigned?: Seat }
export type DuoAction = Action | DevineAction | BingoAction | { kind: 'resign' }
export type DuoGame = 'morpion' | 'conquete' | 'devine' | 'bingo'
export const isDevine = (s: DuoState): s is DevineState => 'game' in s && s.game === 'devine'
export const isBingo = (s: DuoState): s is BingoState => 'game' in s && s.game === 'bingo'
/** Change à chaque nouvelle manche (nouvelle grille, nouveau mystère ou nouveau paquet). */
export const roundOf = (s: DuoState) => (isDevine(s) ? s.mysteryId : isBingo(s) ? s.deck.join() : s.rows.join())

/** Abandon : l'autre joueur gagne la manche. */
export function resign(s: DuoState, by: Seat): DuoState {
  if (s.winner) return s
  const w: Seat = by === 'X' ? 'O' : 'X'
  return { ...s, winner: w, score: { ...s.score, [w]: s.score[w] + 1 }, resigned: by } as DuoState
}

export function applyDuo(s: DuoState, a: DuoAction, by: Seat): DuoState {
  if (a.kind === 'resign') return resign(s, by)
  if (isDevine(s)) return a.kind === 'play' || a.kind === 'place' ? s : applyDevine(s, a, by)
  if (isBingo(s)) return a.kind === 'play' || a.kind === 'guess' ? s : applyBingo(s, a, by)
  return a.kind === 'guess' || a.kind === 'place' ? s : apply(s, a, by)
}
/** Ce que voient les joueurs d'une partie classée (le mystère de Devine reste sur le serveur). */
export const publicDuo = (s: DuoState): DuoState => (isDevine(s) ? { ...publicDevine(s), resigned: s.resigned } : s)
export const rematchDuo = (s: DuoState): DuoState => (isDevine(s) ? rematchDevine(s) : isBingo(s) ? rematchBingo(s) : rematch(s))
export function newDuo(kind: DuoGame, names: Record<Seat, string>, starter: Seat, level: GridLevel): DuoState {
  if (kind === 'devine') return newDevine(names, starter, level)
  if (kind === 'bingo') return newBingo(names, starter, level)
  return newGame(names, starter, undefined, level, kind === 'conquete')
}
