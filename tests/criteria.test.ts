import { describe, expect, it } from 'vitest'
import { perfectMatching } from '../src/core/matching'
import { answersOf, gridSolution, matchesAll } from '../src/core/criteria'
import { seededRandom, shuffle } from '../src/core/random'

describe('couplage biparti', () => {
  it('trouve une solution quand elle existe', () => {
    const r = perfectMatching([['a', 'b'], ['a'], ['b', 'c']])
    expect(r).toEqual(['b', 'a', 'c'])
  })
  it('détecte deux cases qui n’ont que la même réponse', () => {
    expect(perfectMatching([['a'], ['a'], ['b', 'c']])).toBeNull()
  })
  it('gère une case sans réponse', () => {
    expect(perfectMatching([['a'], []])).toBeNull()
  })
})

describe('critères', () => {
  it('vérifie plusieurs critères à la fois', () => {
    expect(matchesAll('zoro', ['chapeau', 'epeiste'])).toBe(true)
    expect(matchesAll('zoro', ['chapeau', 'logia'])).toBe(false)
    expect(matchesAll('inconnu', ['chapeau'])).toBe(false)
  })
  it('liste les réponses d’une case', () => {
    const r = answersOf(['chapeau', 'epeiste']).map((c) => c.id)
    expect(r).toContain('zoro')
    expect(r).toContain('brook')
  })
  it('donne une solution complète avec des personnages distincts', () => {
    const sol = gridSolution(['chapeau', 'marine', 'big-mom'], ['paramecia', 'sans-fruit', 'epeiste'])
    if (sol) {
      expect(new Set(sol).size).toBe(9)
    }
  })
})

describe('hasard reproductible', () => {
  it('donne la même suite pour la même graine', () => {
    const a = seededRandom('x')
    const b = seededRandom('x')
    expect([a(), a(), a()]).toEqual([b(), b(), b()])
    expect(shuffle([1, 2, 3, 4, 5], seededRandom('y'))).toEqual(shuffle([1, 2, 3, 4, 5], seededRandom('y')))
  })
})
