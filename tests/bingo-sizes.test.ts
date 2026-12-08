import { describe, expect, it } from 'vitest'
import { applyBingo, completeLines, currentCard, matchesCriterion, newBingoSolo, solvable, SOLO_DECKS, type BingoState } from '../src/games/bingo/engine'
import { perfectMatching } from '../src/core/matching'

describe('Bingo 4×4 et 5×5', () => {
  it.each([
    ['facile', 4], ['normal', 4], ['expert', 4], ['facile', 5], ['normal', 5], ['expert', 5],
  ] as const)('carte %s, côté %i : critères distincts et carte remplissable', (level, side) => {
    for (let n = 0; n < 20; n++) {
      const s = newBingoSolo(level, null, side)
      expect(s.side).toBe(side)
      expect(s.criteria).toHaveLength(side * side)
      expect(new Set(s.criteria).size).toBe(side * side)
      expect(s.cards.X).toHaveLength(side * side)
      expect(s.deck).toHaveLength(SOLO_DECKS[side])
      expect(solvable(s.criteria, s.deck)).toBe(true)
    }
  })

  it('le bingo du jour reste en 3×3', () => {
    const s = newBingoSolo('normal', '2026-12-08', 5)
    expect(s.criteria).toHaveLength(9)
    expect(s.side).toBeUndefined()
  })

  it('en jouant parfaitement, la carte 4×4 se remplit et la partie est gagnée', () => {
    let s: BingoState = newBingoSolo('normal', null, 4)
    const plan = perfectMatching(s.criteria.map((t) => s.deck.filter((id) => matchesCriterion(id, t))))!
    while (!s.winner) {
      const id = currentCard(s)!
      const cell = plan.indexOf(id)
      s = applyBingo(s, cell >= 0 ? { kind: 'place', cell } : { kind: 'pass' }, 'X')
    }
    expect(s.winner).toBe('X')
    expect(completeLines(s.cards.X, 4)).toBe(10)
    expect(applyBingo({ ...s, winner: null }, { kind: 'place', cell: 16 }, 'X')).toEqual({ ...s, winner: null })
  })

  it('compte les lignes complètes', () => {
    const card = Array(9).fill(null)
    ;[0, 1, 2, 4, 8].forEach((i) => (card[i] = 'x'))
    expect(completeLines(card, 3)).toBe(2) // première ligne + diagonale
  })
})

describe('bingo : thèmes et prime par ligne', () => {
  it('une carte à thème prend surtout ses critères dans le thème', async () => {
    const { GRID_THEMES } = await import('../src/core/criteria')
    const { newBingoSolo } = await import('../src/games/bingo/engine')
    const s = newBingoSolo('normal', null, 3, { theme: 'equipages' })
    expect(s.theme).toBe('equipages')
    expect(s.criteria.filter((t) => GRID_THEMES.equipages.tags.includes(t)).length).toBeGreaterThanOrEqual(5)
  })
  it('le bingo du jour ignore thème et chrono', async () => {
    const { newBingoSolo } = await import('../src/games/bingo/engine')
    const a = newBingoSolo('normal', '2026-12-01')
    const b = newBingoSolo('normal', '2026-12-01', 3, { theme: 'pouvoirs', timed: true })
    expect(b.criteria).toEqual(a.criteria)
    expect(b.deck).toEqual(a.deck)
    expect(b.startedAt).toBeUndefined()
  })
  it('chaque ligne complète rapporte une prime', async () => {
    const { applyResult, newProfile } = await import('../src/core/profile')
    const { REWARDS } = await import('../src/core/rewards')
    const base = { id: 'x', mode: 'bingo' as const, daily: null, level: 'normal', outcome: 'loss' as const, correct: 6, wrong: 1, characters: [] }
    const without = applyResult(newProfile(), base).summary.gained
    const withLines = applyResult(newProfile(), { ...base, lines: 2 }).summary.gained
    expect(withLines - without).toBe(2 * REWARDS.line)
  })
})
