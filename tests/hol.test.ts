import { describe, expect, it } from 'vitest'
import { answer, CATEGORIES, dailyCategory, fairPair, holPool, newHol, valueOf, type HolState } from '../src/games/hol/engine'
import { characterById } from '../src/data/characters'

const v = (s: HolState, id: string) => valueOf(characterById.get(id)!, s.cat)!
const right = (s: HolState) => (v(s, s.next) > v(s, s.current) ? 'more' : 'less')

describe('plus ou moins', () => {
  it('a assez de personnages par catégorie et niveau', () => {
    for (const c of CATEGORIES) for (const l of ['facile', 'normal', 'expert'] as const) expect(holPool(c.id, l).length, `${c.id} ${l}`).toBeGreaterThan(20)
  })
  it('n’oppose jamais deux valeurs égales et respecte l’écart du niveau', () => {
    expect(fairPair(100, 100, 'expert')).toBe(false)
    expect(fairPair(100, 120, 'facile')).toBe(false)
    expect(fairPair(100, 200, 'facile')).toBe(true)
    for (const c of CATEGORIES) {
      let s = newHol(c.id, 'facile')
      for (let i = 0; i < 25 && !s.over; i++) {
        expect(v(s, s.next)).not.toBe(v(s, s.current))
        expect(fairPair(v(s, s.current), v(s, s.next), 'facile')).toBe(true)
        s = answer(s, right(s))
      }
    }
  })
  it('compte les bonnes réponses et s’arrête à la première erreur', () => {
    let s = newHol('prime', 'normal')
    s = answer(s, right(s))
    s = answer(s, right(s))
    expect(s.score).toBe(2)
    expect(s.over).toBe(false)
    s = answer(s, right(s) === 'more' ? 'less' : 'more')
    expect(s.over).toBe(true)
    expect(s.score).toBe(2)
    expect(answer(s, 'more')).toBe(s)
  })
  it('ne montre jamais deux fois le même personnage', () => {
    let s = newHol('taille', 'expert')
    for (let i = 0; i < 40 && !s.over; i++) s = answer(s, right(s))
    expect(new Set(s.used).size).toBe(s.used.length)
  })
  it('le défi du jour est le même pour tout le monde', () => {
    const cat = dailyCategory('2026-12-08')
    const a = newHol(cat, 'expert', '2026-12-08')
    const b = newHol(cat, 'facile', '2026-12-08')
    expect([a.current, a.next]).toEqual([b.current, b.next])
    expect(answer(a, right(a)).next).toBe(answer(b, right(b)).next)
    expect(dailyCategory('2026-12-09')).not.toBe(cat)
  })
})

describe('Plus ou moins : âge', () => {
  it('propose l’âge en partie libre, avec des valeurs connues et jamais égales', async () => {
    const H = await import('../src/games/hol/engine')
    expect(H.CATEGORIES.map((c) => c.id)).toContain('age')
    expect(H.holPool('age', 'normal').length).toBeGreaterThan(40)
    const s = H.newHol('age', 'facile')
    const { characterById } = await import('../src/data/characters')
    const a = H.valueOf(characterById.get(s.current)!, 'age')!
    const b = H.valueOf(characterById.get(s.next)!, 'age')!
    expect(a).not.toBe(b)
    expect(H.formatValue(19, 'age')).toBe('19 ans')
  })
  it('la rotation du défi du jour ne change pas', async () => {
    const H = await import('../src/games/hol/engine')
    const days = ['2026-12-06', '2026-12-07', '2026-12-08', '2026-12-09']
    expect(days.map(H.dailyCategory).every((c) => c !== 'age')).toBe(true)
    expect(new Set(days.slice(0, 3).map(H.dailyCategory)).size).toBe(3)
  })
})
