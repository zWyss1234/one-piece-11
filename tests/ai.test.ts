import { describe, expect, it } from 'vitest'
import { aiAction } from '../src/games/morpion/ai'
import { apply, generateGrid, newGame, type GridLevel, type MorpionState } from '../src/games/morpion/engine'
import { characters } from '../src/data/characters'
import { matchesAll } from '../src/core/criteria'
import { seededRandom } from '../src/core/random'

const names = { X: 'Toi', O: 'Ordi' }

/** Partie reproductible : grille tirée avec une graine. */
function seeded(seed: string, starter: 'X' | 'O' = 'O'): MorpionState {
  return { ...newGame(names, starter), ...generateGrid(seededRandom('grille' + seed)) }
}

function playOut(level: GridLevel, seed: string): MorpionState {
  let s = seeded(seed)
  const rand = seededRandom(seed)
  for (let i = 0; i < 40 && !s.winner; i++) {
    const a = aiAction(s, s.turn, s.turn === 'O' ? level : 'facile', rand)
    if (a.kind === 'play') {
      // Jamais de personnage déjà utilisé ni de mauvaise réponse.
      expect(s.used).not.toContain(a.characterId)
      expect(s.cells[a.cell].owner).toBeNull()
      expect(matchesAll(a.characterId, [s.rows[Math.floor(a.cell / 3)], s.cols[a.cell % 3]])).toBe(true)
    }
    s = apply(s, a, s.turn)
  }
  return s
}

describe('IA du morpion', () => {
  for (const level of ['facile', 'normal', 'expert'] as GridLevel[]) {
    it(`${level} : respecte les règles sur 30 parties`, () => {
      for (let i = 0; i < 30; i++) playOut(level, `${level}${i}`)
    })
  }
  it('gagne quand une ligne est à finir', () => {
    // Une grille où la case 2 a une réponse connue au niveau normal.
    const known = characters.filter((c) => c.difficulty === 'facile' || c.difficulty === 'moyen')
    let s = seeded('0')
    for (let i = 1; !known.some((c) => c.tags.includes(s.rows[0]) && c.tags.includes(s.cols[2])); i++) s = seeded(String(i))
    s = { ...s, cells: s.cells.map((c, i) => (i === 0 || i === 1 ? { owner: 'O' as const, characterId: 'x' + i } : c)) }
    const a = aiAction(s, 'O', 'normal', () => 0.5)
    expect(a).toMatchObject({ kind: 'play', cell: 2 })
  })
  it("l'expert bat le facile plus souvent que l'inverse", () => {
    let exp = 0
    let fac = 0
    for (let i = 0; i < 40; i++) {
      const s = playOut('expert', `duel${i}`)
      if (s.winner === 'O') exp++
      if (s.winner === 'X') fac++
    }
    expect(exp).toBeGreaterThan(fac)
  })
})
