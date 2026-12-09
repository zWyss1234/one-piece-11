// Vérification des scores du jour : le serveur ne croit jamais un score envoyé par le joueur.
// Il reçoit les coups joués et rejoue la partie du jour avec le même code que le jeu
// (même graine, mêmes règles). Le score retenu est celui de cette partie rejouée.
//
// Limite connue : toutes les réponses sont dans les données du jeu. On empêche les scores
// impossibles, pas quelqu'un qui chercherait les réponses ailleurs.

import { characterById } from '../data/characters'
import { buyHint, guess as grilleGuess, isOver as grilleOver, newGrille, score as grilleScore, type GrilleMove } from '../games/grille/engine'
import { dailyMystery, SOLO_GUESSES } from '../games/devine/engine'
import { applyBingo, filled, newBingoSolo } from '../games/bingo/engine'
import { answer as holAnswer, dailyCategory, newHol } from '../games/hol/engine'
import { answer as fruitAnswer, isOver as fruitsOver, newFruits, scoreOf as fruitsScore } from '../games/fruits/engine'
import { isOver as chronoOver, newChrono, scoreOf as chronoScore, submit as chronoSubmit } from '../games/chrono/engine'
import { guess as silGuess, isOver as silOver, nextRound, scoreOf as silScore, newSilhouette } from '../games/silhouette/engine'
import { isOver as draftOver, newDraft, percent, pick } from '../games/draft/engine'

import { type RankedMode } from './ranked'

export { isRankedMode, RANKED_MODES, type RankedMode } from './ranked'

export interface Verified {
  /** Score affiché (ex. 7 cases sur 9). */
  score: number
  /** Sert à départager : plus grand = mieux (ex. moins d'erreurs à score égal). */
  rank: number
  /** Points pour le classement de la semaine, de 0 à 100 par défi. */
  points: number
  /** Grille : personnage de chaque case à la fin (null : case vide), pour les statistiques de rareté. */
  cells?: (string | null)[]
}

const MAX_MOVES = 80
const isStr = (v: unknown): v is string => typeof v === 'string' && v.length <= 64
const isInt = (v: unknown, min: number, max: number): v is number => Number.isInteger(v) && (v as number) >= min && (v as number) <= max
const strings = (v: unknown, max: number): string[] | null => (Array.isArray(v) && v.length <= max && v.every(isStr) ? v : null)
const pct = (n: number, max: number) => Math.round((Math.max(0, Math.min(n, max)) / max) * 100)

/** Rejoue la partie du jour `day` avec les coups `moves`. null : coups invalides ou partie pas finie. */
export function verifyDaily(mode: RankedMode, day: string, moves: unknown): Verified | null {
  if (!Array.isArray(moves) || moves.length > MAX_MOVES) return null
  switch (mode) {
    case 'grille': {
      let s = newGrille(day)
      for (const m of moves as unknown[]) {
        if (!Array.isArray(m) || !isInt(m[0], 0, 8)) return null
        const move = m as GrilleMove
        if (move.length === 1) s = buyHint(s, move[0])
        else if (move.length === 2 && isStr(move[1])) s = grilleGuess(s, move[0], move[1])
        else return null
      }
      if (!grilleOver(s)) return null
      const n = grilleScore(s)
      return { score: n, rank: n * 100 + s.guessesLeft, points: pct(n, 9), cells: [...s.cells] }
    }
    case 'devine': {
      const guesses = strings(moves, SOLO_GUESSES)
      if (!guesses || new Set(guesses).size !== guesses.length || !guesses.every((g) => characterById.get(g)?.hints)) return null
      const mystery = dailyMystery(day)
      const at = guesses.indexOf(mystery)
      if (at >= 0 && at !== guesses.length - 1) return null // rien après la bonne réponse
      if (at < 0 && guesses.length < SOLO_GUESSES) return null // partie pas finie
      const n = at < 0 ? 0 : SOLO_GUESSES - at // 8 points au premier essai, 1 au dernier
      return { score: at < 0 ? 0 : guesses.length, rank: n, points: pct(n, SOLO_GUESSES) }
    }
    case 'bingo': {
      let s = newBingoSolo('normal', day)
      for (const m of moves as unknown[]) {
        if (!isInt(m, -1, 8)) return null
        s = applyBingo(s, m < 0 ? { kind: 'pass' } : { kind: 'place', cell: m }, 'X')
      }
      if (!s.winner) return null
      const n = filled(s.cards.X)
      return { score: n, rank: n * 100 - (s.wrongs?.X ?? 0), points: pct(n, s.criteria.length) }
    }
    case 'hol': {
      let s = newHol(dailyCategory(day), 'normal', day)
      for (const m of moves as unknown[]) {
        if (m !== 'more' && m !== 'less') return null
        s = holAnswer(s, m)
      }
      if (!s.over) return null
      return { score: s.score, rank: s.score, points: pct(s.score, 20) }
    }
    case 'fruits': {
      const answers = strings(moves, 20)
      if (!answers) return null
      let s = newFruits('normal', day)
      for (const id of answers) s = fruitAnswer(s, id)
      if (!fruitsOver(s)) return null
      const n = fruitsScore(s)
      return { score: n, rank: n, points: pct(n, s.questions.length) }
    }
    case 'chrono': {
      let s = newChrono('normal', day)
      for (const order of moves as unknown[]) {
        const o = strings(order, 8)
        if (!o) return null
        s = chronoSubmit(s, o)
      }
      if (!chronoOver(s)) return null
      const n = chronoScore(s)
      return { score: n, rank: n, points: pct(n, 20) }
    }
    case 'silhouette': {
      let s = newSilhouette('normal', day)
      for (const [i, round] of (moves as unknown[]).entries()) {
        const g = strings(round, 8)
        if (!g) return null
        if (i > 0) s = nextRound(s)
        for (const id of g) s = silGuess(s, id)
      }
      if (!silOver(s)) return null
      const n = silScore(s)
      return { score: n, rank: n, points: pct(n, 20) }
    }
    case 'draft': {
      const picks = strings(moves, 12)
      if (!picks) return null
      let s = newDraft('normal', day)
      for (const id of picks) s = pick(s, id)
      if (!draftOver(s)) return null
      const n = percent(s)
      return { score: n, rank: n, points: pct(n, 100) }
    }
  }
}
