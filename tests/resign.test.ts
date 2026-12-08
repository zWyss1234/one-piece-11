import { describe, expect, it } from 'vitest'
import { newGame, rematch, apply } from '../src/games/morpion/engine'
import { newDevine } from '../src/games/devine/engine'
import { resign } from '../src/app/useMultiplayer'

describe('abandon', () => {
  it('donne la manche à l’autre joueur, une seule fois', () => {
    const g = newGame({ X: 'A', O: 'B' }, 'X', undefined, 'normal')
    const r = resign(g, 'X')
    expect(r.winner).toBe('O')
    expect(r.score).toEqual({ X: 0, O: 1 })
    expect(r.resigned).toBe('X')
    expect(resign(r, 'O')).toBe(r) // manche déjà finie
    expect(apply(r as typeof g, { kind: 'pass' }, 'O')).toBe(r) // plus de coup après l'abandon
  })
  it('la revanche repart sans la marque d’abandon et garde le score', () => {
    const g = newGame({ X: 'A', O: 'B' }, 'X', undefined, 'normal')
    const next = rematch(resign(g, 'O') as typeof g)
    expect((next as { resigned?: string }).resigned).toBeUndefined()
    expect(next.score).toEqual({ X: 1, O: 0 })
  })
  it('marche aussi pour Devine', () => {
    const d = newDevine({ X: 'A', O: 'B' }, 'O', 'normal')
    expect(resign(d, 'O').winner).toBe('X')
  })
})
