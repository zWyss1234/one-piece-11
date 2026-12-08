import { afterEach, describe, expect, it } from 'vitest'
import { characterById } from '../src/data/characters'
import { setSpoilerLimit, spoilerLimit, spoilerSafe } from '../src/core/spoiler'
import { newGame } from '../src/games/morpion/engine'
import { levelPool } from '../src/core/pool'
import { answersOf } from '../src/core/criteria'
import { newGrille } from '../src/games/grille/engine'
import { newBingoSolo } from '../src/games/bingo/engine'
import { mysteryPool, dailyMystery } from '../src/games/devine/engine'
import { newHol } from '../src/games/hol/engine'
import { newFruits } from '../src/games/fruits/engine'
import { newChrono } from '../src/games/chrono/engine'
import { newSurvie, respond } from '../src/games/survie/engine'

const ok = (id: string) => spoilerSafe(characterById.get(id)!)

afterEach(() => setSpoilerLimit(null))

describe('Anti-spoiler', () => {
  it('le filtre commence au chapitre 100', () => {
    setSpoilerLimit(20)
    expect(spoilerLimit()).toBe(100)
  })

  it('les grilles et morpions se génèrent toujours au chapitre 100', { timeout: 60000 }, () => {
    setSpoilerLimit(100)
    for (const lvl of ['facile', 'normal', 'expert'] as const) {
      for (let i = 0; i < 25; i++) {
        expect(() => newGrille(null, lvl)).not.toThrow()
        expect(() => newGame({ X: 'a', O: 'b' }, 'X', undefined, lvl)).not.toThrow()
      }
    }
  })

  it('sans réglage, rien n’est filtré', () => {
    expect(levelPool('expert').some((c) => (c.hints?.chapter ?? 0) > 1000)).toBe(true)
  })

  it.each([100, 300, 600])('au chapitre %i, les parties au hasard restent jouables et sans spoiler', { timeout: 20000 }, (limit) => {
    setSpoilerLimit(limit)
    for (let n = 0; n < 4; n++) {
      // Grille : une solution complète existe parmi les personnages autorisés.
      const g = newGrille(null, 'normal')
      const solvable = g.rows.every((r) => g.cols.every((c) => answersOf([r, c]).some((x) => spoilerSafe(x))))
      expect(solvable).toBe(true)
      expect(newBingoSolo('normal').deck.every(ok)).toBe(true)
      expect(newFruits('normal').questions.every((q) => q.options.every(ok))).toBe(true)
      expect(newChrono('normal').rounds.flat().every(ok)).toBe(true)
      expect(mysteryPool('normal').every((c) => spoilerSafe(c))).toBe(true)
      const h = newHol('prime', 'normal')
      expect([h.current, h.next].every(ok)).toBe(true)
      let s = newSurvie('facile')
      s = respond(s, null)
      expect(s.question).not.toBeNull()
    }
  })

  it('les défis du jour ne changent pas', () => {
    const day = '2026-12-08'
    const before = { g: newGrille(day), b: newBingoSolo('normal', day), d: dailyMystery(day), f: newFruits('normal', day), c: newChrono('normal', day) }
    setSpoilerLimit(50)
    expect(newGrille(day)).toEqual({ ...before.g, gid: newGrille(day).gid })
    expect(newBingoSolo('normal', day).deck).toEqual(before.b.deck)
    expect(dailyMystery(day)).toBe(before.d)
    expect(newFruits('normal', day)).toEqual(before.f)
    expect(newChrono('normal', day)).toEqual(before.c)
  })
})
