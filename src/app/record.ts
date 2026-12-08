// Traduit la fin d'une partie de chaque mode en résultat pour le profil (prime, stats, collection).
import { addRivalResult, loadProfile, recordGame, rivalKey, updateProfile, type GameResult } from '../core/profile'
import type { GrilleState } from '../games/grille/engine'
import { GUESSES } from '../games/grille/engine'
import { completeLines, sideOf, type BingoState } from '../games/bingo/engine'
import type { Seat } from '../games/morpion/engine'
import type { DuoState } from './useMultiplayer'
import { play } from './sound'

const sound = (o: GameResult['outcome']) => play(o === 'win' ? 'win' : o === 'loss' ? 'wrong' : 'ok')

export function recordGrille(s: GrilleState) {
  const correct = s.cells.filter(Boolean).length
  const hints = Object.keys(s.hints ?? {}).length
  const outcome = correct === 9 ? 'win' : 'loss'
  // Chrono : le meilleur temps d'une grille parfaite.
  const time = s.startedAt && s.endedAt ? Math.round((s.endedAt - s.startedAt) / 1000) : null
  recordGame({
    ...(time !== null && correct === 9 ? { recordKey: 'grille-chrono', score: time, recordMin: true } : {}),
    id: s.gid ?? `grille:${s.daily ?? s.rows.join() + s.cols.join()}`,
    mode: 'grille', daily: s.daily, level: s.level ?? 'normal', outcome, correct,
    wrong: Math.max(0, GUESSES - s.guessesLeft - hints) + hints, // un indice compte comme une erreur pour le « sans faute »
    characters: s.cells.filter((c): c is string => !!c),
  })
  sound(outcome)
}

export function recordDevineSolo(s: { gid?: string; mysteryId: string; guesses: string[]; daily: string | null; level: string }, guessMs: number[]) {
  const won = s.guesses.includes(s.mysteryId)
  recordGame({
    id: s.gid ?? `devine:${s.daily ?? s.mysteryId + s.guesses.join()}`,
    mode: 'devine', daily: s.daily, level: s.level, outcome: won ? 'win' : 'loss',
    correct: won ? 1 : 0, wrong: s.guesses.length - (won ? 1 : 0),
    answerMs: won && guessMs.length ? [guessMs.reduce((a, b) => a + b, 0)] : undefined,
    characters: won ? [s.mysteryId] : [],
  })
  sound(won ? 'win' : 'loss')
}

export function recordBingoSolo(s: BingoState) {
  const placed = s.cards.X.filter((c): c is string => !!c)
  const outcome = placed.length === s.criteria.length ? 'win' : 'loss'
  const time = s.startedAt && s.endedAt ? Math.round((s.endedAt - s.startedAt) / 1000) : null
  recordGame({
    lines: completeLines(s.cards.X, sideOf(s)),
    ...(time !== null && outcome === 'win' ? { recordKey: `bingo-chrono-${sideOf(s)}`, score: time, recordMin: true } : {}),
    id: s.gid ?? `bingo:${s.daily ?? s.deck.join()}`,
    mode: 'bingo', daily: s.daily, level: s.level, outcome, correct: placed.length, wrong: s.wrongs?.X ?? 0, characters: placed,
  })
  sound(outcome)
}

/** Fin d'une manche à deux. Sur le même écran, la partie compte sans prime de victoire. */
export function recordDuo(g: DuoState, mySeats: Seat[], kind: 'local' | 'online' | 'ai') {
  if (!g.winner) return
  const seat = mySeats[0]
  const outcome: GameResult['outcome'] = kind === 'local' || g.winner === 'draw' ? 'draw' : g.winner === seat ? 'win' : 'loss'
  const round = `${g.gid ?? JSON.stringify(g.score)}:${seat}`
  let r: Omit<GameResult, 'id' | 'outcome' | 'multiplayer'>
  if ('game' in g && g.game === 'devine') {
    const mine = g.guesses.filter((x) => mySeats.includes(x.by))
    const found = g.guesses.some((x) => x.id === g.mysteryId && mySeats.includes(x.by))
    r = { mode: 'devine', daily: null, level: g.level, correct: found ? 1 : 0, wrong: mine.length - (found ? 1 : 0), characters: found ? [g.mysteryId] : [] }
  } else if ('game' in g && g.game === 'bingo') {
    const placed = mySeats.flatMap((s) => g.cards[s]).filter((c): c is string => !!c)
    r = { mode: 'bingo', daily: null, level: g.level, correct: placed.length, wrong: mySeats.reduce((n, s) => n + (g.wrongs?.[s] ?? 0), 0), characters: placed }
  } else {
    const mine = g.cells.filter((c) => c.owner && mySeats.includes(c.owner)).map((c) => c.characterId!)
    r = { mode: 'morpion', daily: null, level: g.level ?? 'normal', correct: mine.length, wrong: mySeats.reduce((n, s) => n + (g.wrongs?.[s] ?? 0), 0), characters: mine }
  }
  const id = `${r.mode}:${round}`
  const counted = loadProfile().recorded.includes(id)
  recordGame({ ...r, id, outcome, multiplayer: kind })
  sound(outcome)
  // Bilan des confrontations (pas sur le même écran : les deux joueurs partagent l'appareil).
  if (!counted && kind !== 'local') {
    const opp = g.names[seat === 'X' ? 'O' : 'X']
    const key = kind === 'ai' ? rivalKey('ai', g.level ?? 'normal') : rivalKey('online', opp)
    updateProfile((p) => addRivalResult(p, key, kind === 'ai' ? `Ordinateur (${g.level ?? 'normal'})` : opp, outcome))
  }
}
