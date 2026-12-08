import { describe, expect, it } from 'vitest'
import { apply, newGame, rematch, type MorpionState } from '../src/games/morpion/engine'
import { gridSolution } from '../src/core/criteria'
import { applyDevine, clues, dailyMystery, mysteryPool, newDevine } from '../src/games/devine/engine'
import { applyBingo, generateBingo, newBingo, newBingoSolo, solvable, matchesCriterion, currentCard, type BingoState } from '../src/games/bingo/engine'
import { seededRandom } from '../src/core/random'
import { characters } from '../src/data/characters'

const names = { X: 'A', O: 'B' }

describe('morpion', () => {
  const g = newGame(names, 'X')
  const sol = gridSolution(g.rows, g.cols)!
  const play = (s: MorpionState, cell: number, by = s.turn) => apply(s, { kind: 'play', cell, characterId: sol[cell] }, by)

  it('refuse un joueur qui ne joue pas à son tour', () => {
    expect(apply(g, { kind: 'pass' }, 'O')).toBe(g)
  })
  it('alterne les tours et retient les personnages utilisés', () => {
    const s = play(g, 0)
    expect(s.cells[0].owner).toBe('X')
    expect(s.turn).toBe('O')
    expect(s.used).toEqual([sol[0]])
    expect(apply(s, { kind: 'play', cell: 1, characterId: sol[0] }, 'O')).toBe(s)
  })
  it('une mauvaise réponse passe le tour sans poser', () => {
    const wrong = characters.find((c) => !(c.tags.includes(g.rows[0]) && c.tags.includes(g.cols[0])))!
    const s = apply(g, { kind: 'play', cell: 0, characterId: wrong.id }, 'X')
    expect(s.cells[0].owner).toBeNull()
    expect(s.turn).toBe('O')
    expect(s.last?.kind).toBe('wrong')
  })
  it('détecte une ligne gagnante et compte le point', () => {
    let s = g
    s = play(s, 0) // X
    s = play(s, 3) // O
    s = play(s, 1) // X
    s = play(s, 4) // O
    s = play(s, 2) // X gagne
    expect(s.winner).toBe('X')
    expect(s.winLine).toEqual([0, 1, 2])
    expect(s.score.X).toBe(1)
    expect(play(s, 5, 'O')).toBe(s)
  })
  it('ignore un chrono périmé', () => {
    expect(apply(g, { kind: 'timeout', turnId: g.turnId + 5 }, 'X')).toBe(g)
    expect(apply(g, { kind: 'timeout', turnId: g.turnId }, 'X').turn).toBe('O')
  })
  it('la revanche garde le score et change de premier joueur', () => {
    const r = rematch({ ...g, score: { X: 2, O: 1 } })
    expect(r.score).toEqual({ X: 2, O: 1 })
    expect(r.turn).toBe('O')
  })
})

describe('devine le personnage', () => {
  it('donne des indices identiques pour le mystère lui-même', () => {
    const id = dailyMystery('2026-12-08')
    for (const c of clues(id, id)) expect(['ok', 'unknown']).toContain(c.verdict)
  })
  it('le perso du jour est le même pour tout le monde et vient du niveau normal', () => {
    expect(dailyMystery('2026-12-08')).toBe(dailyMystery('2026-12-08'))
    expect(mysteryPool('normal').map((c) => c.id)).toContain(dailyMystery('2026-12-08'))
  })
  it('donne des flèches cohérentes pour la prime', () => {
    const big = characters.filter((c) => c.hints?.bounty).sort((a, b) => b.hints!.bounty! - a.hints!.bounty!)
    const clue = clues(big[big.length - 1].id, big[0].id).find((c) => c.key === 'bounty')!
    expect(clue.arrow).toBe('up')
  })
  it('à deux : le premier qui trouve gagne', () => {
    const s = newDevine(names, 'X', 'normal')
    const other = mysteryPool('normal').find((c) => c.id !== s.mysteryId)!
    const s1 = applyDevine(s, { kind: 'guess', characterId: other.id }, 'X')
    expect(s1.turn).toBe('O')
    const s2 = applyDevine(s1, { kind: 'guess', characterId: s.mysteryId }, 'O')
    expect(s2.winner).toBe('O')
    expect(s2.score.O).toBe(1)
    expect(applyDevine(s1, { kind: 'guess', characterId: other.id }, 'O')).toBe(s1) // déjà proposé
  })
})

describe('bingo', () => {
  it('chaque carte est réalisable avec des personnages distincts', () => {
    for (const level of ['facile', 'normal', 'expert'] as const) for (let i = 0; i < 100; i++) {
      for (const size of [16, 30]) {
        const { criteria, deck } = generateBingo(seededRandom(`${level}${size}${i}`), level, size)
        expect(new Set(criteria).size).toBe(9)
        expect(new Set(deck).size).toBe(deck.length)
        expect(deck.length).toBeGreaterThanOrEqual(size)
        expect(solvable(criteria, deck)).toBe(true)
      }
    }
  })
  const findCell = (s: BingoState, ok: boolean) => s.criteria.findIndex((t, i) => !s.cards[s.turn][i] && matchesCriterion(currentCard(s)!, t) === ok)

  it('pose un bon personnage et avance d’une carte', () => {
    let s = newBingoSolo('normal', '2026-12-08')
    while (findCell(s, true) < 0) s = applyBingo(s, { kind: 'pass' }, 'X')
    const pos = s.pos
    const cell = findCell(s, true)
    const n = applyBingo(s, { kind: 'place', cell }, 'X')
    expect(n.cards.X[cell]).toBe(currentCard(s))
    expect(n.pos).toBe(pos + 1)
  })
  it('une erreur coûte la carte et la suivante', () => {
    let s = newBingoSolo('normal', '2026-12-08')
    while (findCell(s, false) < 0) s = applyBingo(s, { kind: 'pass' }, 'X')
    const n = applyBingo(s, { kind: 'place', cell: findCell(s, false) }, 'X')
    expect(n.pos).toBe(s.pos + 2)
    expect(n.last?.kind).toBe('wrong')
  })
  it('à deux : la partie finit quand le paquet est vide', () => {
    let s = newBingo(names, 'X', 'normal')
    for (let i = 0; i < 100 && !s.winner; i++) s = applyBingo(s, { kind: 'pass' }, s.turn)
    expect(s.winner).toBe('draw')
    expect(applyBingo(s, { kind: 'pass' }, s.turn)).toBe(s)
  })
  it('refuse le joueur qui ne joue pas à son tour', () => {
    const s = newBingo(names, 'X', 'normal')
    expect(applyBingo(s, { kind: 'pass' }, 'O')).toBe(s)
  })
})
