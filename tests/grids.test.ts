import { describe, expect, it } from 'vitest'
import { answersFor, generateGrid, type GridLevel } from '../src/games/morpion/engine'
import { gridSolution, GRID_EXCLUDED } from '../src/core/criteria'
import { seededRandom } from '../src/core/random'
import { characters } from '../src/data/characters'
import { guess, buyHint, newGrille, isOver, score } from '../src/games/grille/engine'

const known = characters.filter((c) => c.difficulty === 'facile' || c.difficulty === 'moyen')

describe('génération des grilles', () => {
  for (const level of ['facile', 'normal', 'expert'] as GridLevel[]) {
    it(`${level} : 150 grilles ont toutes une solution complète`, () => {
      for (let i = 0; i < 150; i++) {
        const { rows, cols } = generateGrid(seededRandom(`${level}-${i}`), level)
        expect(new Set([...rows, ...cols]).size).toBe(6)
        for (const t of [...rows, ...cols]) expect(GRID_EXCLUDED).not.toContain(t)
        expect(gridSolution(rows, cols), `${rows} × ${cols}`).not.toBeNull()
        for (const r of rows) for (const c of cols) {
          const n = answersFor(r, c)
          expect(n).toBeGreaterThan(0)
          if (level === 'facile') expect(known.filter((k) => k.tags.includes(r) && k.tags.includes(c)).length).toBeGreaterThanOrEqual(2)
          if (level === 'expert') expect(n).toBeLessThanOrEqual(4)
        }
      }
    })
  }
  it('la grille du jour est la même pour tout le monde', () => {
    expect(newGrille('2026-12-08').rows).toEqual(newGrille('2026-12-08').rows)
    expect(newGrille('2026-12-08').cols).toEqual(newGrille('2026-12-08').cols)
  })
})

describe('grille solo', () => {
  const s0 = newGrille('2026-12-08')
  const sol = gridSolution(s0.rows, s0.cols)!
  it('une bonne réponse ne coûte pas d’essai', () => {
    const s = guess(s0, 0, sol[0])
    expect(s.cells[0]).toBe(sol[0])
    expect(s.guessesLeft).toBe(s0.guessesLeft)
  })
  it('une mauvaise réponse coûte un essai', () => {
    const wrong = characters.find((c) => !(c.tags.includes(s0.rows[0]) && c.tags.includes(s0.cols[0])))!
    const s = guess(s0, 0, wrong.id)
    expect(s.cells[0]).toBeNull()
    expect(s.guessesLeft).toBe(s0.guessesLeft - 1)
    expect(s.wrong).toEqual([0])
  })
  it('refuse un personnage déjà utilisé', () => {
    const s = guess(s0, 0, sol[0])
    expect(guess(s, 1, sol[0])).toBe(s)
  })
  it('se remplit entièrement avec la solution', () => {
    let s = s0
    sol.forEach((id, i) => (s = guess(s, i, id)))
    expect(score(s)).toBe(9)
    expect(isOver(s)).toBe(true)
  })
  it("l'indice coûte un essai et donne le début d'une bonne réponse", () => {
    const s = buyHint(s0, 4)
    expect(s.guessesLeft).toBe(s0.guessesLeft - 1)
    const hint = s.hints![4]
    const ok = characters.some((c) => c.name.startsWith(hint) && c.tags.includes(s0.rows[1]) && c.tags.includes(s0.cols[1]))
    expect(ok).toBe(true)
    expect(buyHint(s, 4)).toBe(s) // un seul indice par case
  })
})
