import { describe, expect, it } from 'vitest'
import { aiAction } from '../src/games/morpion/ai'
import { apply, canSteal, generateGrid, newGame, rematch, STEALS, type MorpionState } from '../src/games/morpion/engine'
import { characters } from '../src/data/characters'
import { matchesAll } from '../src/core/criteria'
import { seededRandom } from '../src/core/random'

const names = { X: 'A', O: 'B' }
const conquest = (seed: string): MorpionState => ({ ...newGame(names, 'X', undefined, 'normal', true), ...generateGrid(seededRandom('c' + seed)) })

/** Deux personnages libres et valables pour une case. */
function two(s: MorpionState, cell: number): [string, string] {
  const ok = characters.filter((c) => !s.used.includes(c.id) && matchesAll(c.id, [s.rows[Math.floor(cell / 3)], s.cols[cell % 3]]))
  return [ok[0].id, ok[1].id]
}

describe('Morpion conquête', () => {
  it('sans conquête, une case prise reste à son propriétaire', () => {
    let s: MorpionState = { ...newGame(names, 'X'), ...generateGrid(seededRandom('c1')) }
    const [a, b] = two(s, 4)
    s = apply(s, { kind: 'play', cell: 4, characterId: a }, 'X')
    expect(canSteal(s, 4, 'O')).toBe(false)
    expect(apply(s, { kind: 'play', cell: 4, characterId: b }, 'O')).toBe(s)
  })

  it('prendre une case : un autre personnage valable, puis la case est verrouillée', () => {
    let s = conquest('2')
    const [a, b] = two(s, 4)
    s = apply(s, { kind: 'play', cell: 4, characterId: a }, 'X')
    expect(canSteal(s, 4, 'O')).toBe(true)
    expect(apply(s, { kind: 'play', cell: 4, characterId: a }, 'O')).toBe(s) // même personnage : refusé
    s = apply(s, { kind: 'play', cell: 4, characterId: b }, 'O')
    expect(s.cells[4]).toEqual({ owner: 'O', characterId: b })
    expect(s.conquest!.left).toEqual({ X: STEALS, O: STEALS - 1 })
    expect(s.conquest!.locked).toEqual([4])
    expect(s.last).toMatchObject({ kind: 'ok', stole: true })
    expect(canSteal(s, 4, 'X')).toBe(false) // verrouillée
    expect(s.used).toEqual(expect.arrayContaining([a, b]))
  })

  it('une prise ratée coûte une prise et le tour ; plus de prise, plus de vol', () => {
    let s = conquest('3')
    const [a] = two(s, 0)
    s = apply(s, { kind: 'play', cell: 0, characterId: a }, 'X')
    const wrong = characters.find((c) => !s.used.includes(c.id) && !matchesAll(c.id, [s.rows[0], s.cols[0]]))!.id
    for (let i = 0; i < STEALS; i++) {
      s = apply(s, { kind: 'play', cell: 0, characterId: wrong }, 'O')
      expect(s.turn).toBe('X')
      s = apply(s, { kind: 'pass' }, 'X')
    }
    expect(s.conquest!.left.O).toBe(0)
    expect(s.cells[0].owner).toBe('X')
    expect(canSteal(s, 0, 'O')).toBe(false)
  })

  it('la revanche garde le mode conquête', () => {
    expect(rematch(conquest('4')).conquest?.left).toEqual({ X: STEALS, O: STEALS })
  })

  it('l’ordinateur ne fait que des coups permis, prises comprises', () => {
    for (let n = 0; n < 30; n++) {
      let s = conquest('ai' + n)
      const rand = seededRandom('r' + n)
      for (let i = 0; i < 40 && !s.winner; i++) {
        const a = aiAction(s, s.turn, s.turn === 'O' ? 'expert' : 'normal', rand)
        if (a.kind === 'play') {
          expect(s.used).not.toContain(a.characterId)
          expect(matchesAll(a.characterId, [s.rows[Math.floor(a.cell / 3)], s.cols[a.cell % 3]])).toBe(true)
          if (s.cells[a.cell].owner) expect(canSteal(s, a.cell, s.turn)).toBe(true)
        }
        const next = apply(s, a, s.turn)
        expect(next).not.toBe(s) // toujours une action acceptée
        s = next
      }
    }
  })
})
