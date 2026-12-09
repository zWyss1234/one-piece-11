import { describe, expect, it } from 'vitest'
import { GRID_THEMES, type GridTheme } from '../src/core/criteria'
import { generateGrid, answersFor } from '../src/games/morpion/engine'
import { archiveGrille, elapsed, guess, mmss, newGrille, shareText } from '../src/games/grille/engine'
import { characterById } from '../src/data/characters'
import { applyResult, newProfile } from '../src/core/profile'

describe('grilles à thème', () => {
  for (const t of Object.keys(GRID_THEMES) as GridTheme[]) {
    if (t === 'tous') continue
    it(`${GRID_THEMES[t].label} : les lignes viennent du thème, à chaque niveau`, () => {
      for (const level of ['facile', 'normal', 'expert'] as const) {
        for (let i = 0; i < 5; i++) {
          const g = generateGrid(Math.random, level, true, false, GRID_THEMES[t].tags)
          expect(g.rows.every((r) => GRID_THEMES[t].tags.includes(r))).toBe(true)
          for (const r of g.rows) for (const c of g.cols) expect(answersFor(r, c)).toBeGreaterThan(0)
        }
      }
    })
  }
  it('la grille garde son thème et le partage le cite', () => {
    const s = newGrille(null, 'normal', { theme: 'pouvoirs' })
    expect(s.theme).toBe('pouvoirs')
    globalThis.location ??= { origin: 'https://exemple.test', pathname: '/' } as Location
    expect(shareText(s)).toContain('Pouvoirs')
  })
})

describe('grilles précédentes', () => {
  it('rejoue la même grille que ce jour-là, sans compter comme défi du jour', () => {
    const day = '2026-11-20'
    const a = archiveGrille(day)
    const d = newGrille(day)
    expect([a.rows, a.cols]).toEqual([d.rows, d.cols])
    expect(a.daily).toBeNull()
    expect(a.gid).toBe(`grille:archive:${day}`)
  })
})

describe('chrono de la grille', () => {
  it('mesure le temps et le garde comme record le plus bas', () => {
    const s = { ...newGrille(null, 'normal', { timed: true, now: 1000 }), endedAt: 1000 + 125_000 }
    expect(elapsed(s)).toBe(125)
    expect(mmss(125)).toBe('2:05')
    const base = { mode: 'grille' as const, daily: null, level: 'normal', outcome: 'win' as const, correct: 9, wrong: 0, characters: [], recordKey: 'grille-chrono', recordMin: true }
    let p = applyResult(newProfile(), { ...base, id: 'a', score: 125 }).profile
    p = applyResult(p, { ...base, id: 'b', score: 200 }).profile
    expect(p.records['grille-chrono']).toBe(125)
    p = applyResult(p, { ...base, id: 'c', score: 90 }).profile
    expect(p.records['grille-chrono']).toBe(90)
  })
})

describe('géants d’Elbaph (Loki, Harald)', () => {
  it('comptent comme géants apparus après l’ellipse', () => {
    for (const id of ['loki', 'harald']) {
      const tags = characterById.get(id)!.tags
      expect(tags).toContain('geant')
      expect(tags).toContain('apres-ellipse')
    }
  })

  it('la grille publiée du 9 décembre 2026 reste la même et les accepte', () => {
    let s = newGrille('2026-12-09')
    expect(s.rows).toEqual(['epeiste', 'marine', 'apres-ellipse'])
    expect(s.cols).toEqual(['femme', 'zoan', 'geant'])
    s = guess(s, 8, 'harald') // Apparu après l'ellipse × Géant
    expect(s.cells[8]).toBe('harald')
  })
})
