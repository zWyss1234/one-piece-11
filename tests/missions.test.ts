import { describe, expect, it } from 'vitest'
import { applyResult, newProfile, type GameResult } from '../src/core/profile'
import { claimMission, missionStatus, weekMissions, weeklyGridId } from '../src/core/missions'
import { weeklyGrille, weeklyTheme } from '../src/games/grille/engine'
import { GRID_THEMES } from '../src/core/criteria'

const MON = Date.parse('2026-12-07T10:00:00Z') // lundi
const game = (i: number, extra: Partial<GameResult> = {}): GameResult => ({
  id: `g${i}`, mode: 'grille', daily: null, level: 'normal', outcome: 'win', correct: 5, wrong: 0, characters: [], ...extra,
})

describe('missions de la semaine', () => {
  it('les mêmes pour tout le monde, la grille de la semaine en premier', () => {
    expect(weekMissions('2026-12-07').map((m) => m.id)).toEqual(weekMissions('2026-12-07').map((m) => m.id))
    expect(weekMissions('2026-12-07')[0].id).toBe('grille-semaine')
    expect(weekMissions('2026-12-07')).toHaveLength(4)
  })
  it('compte les vraies parties de la semaine et se réclame une seule fois', () => {
    let p = newProfile(MON - 10 * 86_400_000)
    // Une partie de la semaine d'avant ne compte pas.
    p = applyResult(p, game(0), MON - 3 * 86_400_000).profile
    for (let i = 1; i <= 12; i++) p = applyResult(p, game(i, i <= 6 ? { daily: `2026-12-0${i}` } : {}), MON + i * 60_000).profile
    p = applyResult(p, game(99, { id: weeklyGridId('2026-12-07') }), MON + 3_600_000).profile
    const st = missionStatus(p, MON + 7_200_000)
    const grid = st.find((m) => m.id === 'grille-semaine')!
    expect(grid.done).toBe(true)
    const before = p.bounty
    const claimed = claimMission(p, 'grille-semaine', MON + 7_200_000)
    expect(claimed.bounty - before).toBe(grid.reward)
    expect(claimMission(claimed, 'grille-semaine', MON + 7_200_000)).toBe(claimed)
    // Mission pas terminée : rien.
    const notDone = missionStatus(newProfile(), MON).find((m) => m.id !== 'grille-semaine')!
    expect(claimMission(newProfile(), notDone.id, MON).bounty).toBe(0)
  })
})

describe('grille de la semaine', () => {
  it('même grille pour tous, en expert, sur le thème de la semaine', () => {
    const a = weeklyGrille('2026-12-07')
    const b = weeklyGrille('2026-12-07')
    expect([a.rows, a.cols]).toEqual([b.rows, b.cols])
    expect(a.level).toBe('expert')
    expect(a.rows.every((r) => GRID_THEMES[weeklyTheme('2026-12-07')].tags.includes(r))).toBe(true)
    expect(a.gid).toBe(weeklyGridId('2026-12-07'))
    expect(weeklyTheme('2026-12-07')).not.toBe(weeklyTheme('2026-12-14'))
  })
})
