import { describe, expect, it } from 'vitest'
import { applyResult, migrate, newProfile, unlockedTitles, type GameResult, type Profile } from '../src/core/profile'
import { RANKS, REWARDS, nextRank, rankOf } from '../src/core/rewards'
import { dayKey, daysBetween, msUntilNextDay, previousDay, weekKey } from '../src/core/day'

const T0 = Date.parse('2026-12-08T10:00:00Z')
const DAY = 86_400_000
const res = (over: Partial<GameResult> = {}): GameResult => ({ id: Math.random().toString(36), mode: 'grille', daily: null, level: 'normal', outcome: 'win', correct: 9, wrong: 0, characters: ['luffy', 'zoro'], ...over })

describe('jour de référence', () => {
  it('utilise minuit UTC', () => {
    expect(dayKey(Date.parse('2026-12-08T23:30:00-05:00'))).toBe('2026-12-09')
    expect(previousDay('2026-03-01')).toBe('2026-02-28')
    expect(daysBetween('2026-12-08', '2026-12-10')).toBe(2)
    expect(msUntilNextDay(Date.parse('2026-12-08T23:00:00Z'))).toBe(3_600_000)
    expect(weekKey(Date.parse('2026-12-10T12:00:00Z'))).toBe('2026-12-07') // lundi
  })
})

describe('rangs', () => {
  it('suit les seuils', () => {
    expect(rankOf(0).name).toBe('Rookie')
    expect(rankOf(9_999_999).name).toBe('Rookie')
    expect(rankOf(10_000_000).name).toBe('Pirate')
    expect(rankOf(5_000_000_000).name).toBe('Roi des pirates')
    expect(nextRank(5_000_000_000)).toBeNull()
    expect(nextRank(30_000_000)!.rank.name).toBe('Capitaine')
    expect(nextRank(30_000_000)!.progress).toBeCloseTo(0.5)
    expect(RANKS.map((r) => r.min)).toEqual([...RANKS.map((r) => r.min)].sort((a, b) => a - b))
  })
})

describe('primes', () => {
  it('commence à 0 et augmente en jouant', () => {
    const p = newProfile(T0)
    expect(p.bounty).toBe(0)
    const { profile, summary } = applyResult(p, res(), T0)
    expect(summary.gained).toBeGreaterThan(0)
    expect(profile.bounty).toBe(summary.gained)
    expect(profile.stats.grille.played).toBe(1)
    expect(profile.collection.luffy).toBe(T0)
  })
  it('ne compte pas deux fois la même partie', () => {
    const r = res()
    const a = applyResult(newProfile(T0), r, T0).profile
    const b = applyResult(a, r, T0)
    expect(b.profile).toBe(a)
    expect(b.summary.gained).toBe(0)
  })
  it('récompense plus le niveau expert', () => {
    const base = applyResult(newProfile(T0), res({ correct: 5, wrong: 2 }), T0).summary.lines.find((l) => l.reason === 'Victoire')!.amount
    const exp = applyResult(newProfile(T0), res({ correct: 5, wrong: 2, level: 'expert' }), T0).summary.lines.find((l) => l.reason === 'Victoire')!.amount
    expect(exp).toBeGreaterThan(base)
  })
  it('ne donne pas de prime de victoire sur le même écran', () => {
    const s = applyResult(newProfile(T0), res({ mode: 'morpion', multiplayer: 'local', correct: 3 }), T0).summary
    expect(s.lines.some((l) => l.reason === 'Victoire')).toBe(false)
  })
  it('réduit les gains au-delà de 20 parties au hasard par jour (anti-farming)', () => {
    let p: Profile = newProfile(T0)
    const gains: number[] = []
    for (let i = 0; i < 55; i++) {
      const r = applyResult(p, res({ correct: 1, wrong: 1, characters: [] }), T0 + i)
      p = r.profile
      gains.push(r.summary.lines.filter((l) => !l.reason.startsWith('Succès')).reduce((n, l) => n + l.amount, 0))
    }
    expect(gains[25]).toBeLessThan(gains[5])
    expect(gains[54]).toBe(0)
  })
  it('donne une prime de défi du jour une seule fois par mode et par jour', () => {
    const today = dayKey(T0)
    const a = applyResult(newProfile(T0), res({ daily: today }), T0)
    expect(a.summary.lines.some((l) => l.reason === 'Défi du jour')).toBe(true)
    const b = applyResult(a.profile, res({ daily: today }), T0 + 1000)
    expect(b.summary.lines.some((l) => l.reason === 'Défi du jour')).toBe(false)
  })
  it('signale un changement de rang', () => {
    const p = { ...newProfile(T0), bounty: 9_900_000 }
    expect(applyResult(p, res(), T0).summary.rankUp?.name).toBe('Pirate')
  })
})

describe('série quotidienne', () => {
  const playDaily = (p: Profile, t: number) => applyResult(p, res({ daily: dayKey(t) }), t).profile
  it('augmente chaque jour et repart à 1 après une coupure', () => {
    let p = newProfile(T0)
    for (let d = 0; d < 3; d++) p = playDaily(p, T0 + d * DAY)
    expect(p.daily.streak).toBe(3)
    p = playDaily(p, T0 + 6 * DAY)
    expect(p.daily.streak).toBe(1)
    expect(p.daily.best).toBe(3)
  })
  it('un jour manqué est pardonné grâce à un jour de repos gagné en 7 jours', () => {
    let p = newProfile(T0)
    for (let d = 0; d < 7; d++) p = playDaily(p, T0 + d * DAY)
    expect(p.daily.freezes).toBe(1)
    p = playDaily(p, T0 + 8 * DAY) // le jour 7 est manqué
    expect(p.daily.streak).toBe(8)
    expect(p.daily.freezes).toBe(0)
  })
})

describe('succès et titres', () => {
  it('débloque la première victoire et la grille parfaite', () => {
    const { profile, summary } = applyResult(newProfile(T0), res(), T0)
    expect(summary.achievements).toEqual(expect.arrayContaining(['first-game', 'first-win', 'grid-perfect']))
    expect(unlockedTitles(profile)).toContain('Cartographe')
    expect(summary.lines.some((l) => l.reason.startsWith('Succès') && l.amount === REWARDS.achievement.rare)).toBe(true)
  })
})

describe('migration', () => {
  it('reprend le pseudo des anciennes versions et corrige les valeurs abîmées', () => {
    expect(migrate(null, { name: 'Ace' }).name).toBe('Ace')
    const m = migrate({ bounty: -5, name: 'x'.repeat(40), stats: { grille: { played: 2 } } })
    expect(m.bounty).toBe(0)
    expect(m.name).toHaveLength(20)
    expect(m.stats.grille.wins).toBe(0)
    expect(m.settings.theme).toBe('system')
  })
})

describe('confrontations', () => {
  it('cumule le bilan par adversaire, pseudo sans majuscules', async () => {
    const { addRivalResult, newProfile, rivalKey } = await import('../src/core/profile')
    let p = newProfile()
    p = addRivalResult(p, rivalKey('online', 'Zoro '), 'Zoro', 'win', 1)
    p = addRivalResult(p, rivalKey('online', 'zoro'), 'zoro', 'loss', 2)
    p = addRivalResult(p, rivalKey('ai', 'expert'), 'Ordinateur (expert)', 'draw', 3)
    expect(p.rivals?.['online:zoro']).toMatchObject({ win: 1, loss: 1, draw: 0, last: 2 })
    expect(Object.keys(p.rivals ?? {})).toHaveLength(2)
  })
  it('garde au plus 50 adversaires, les plus récents', async () => {
    const { addRivalResult, newProfile, rivalKey } = await import('../src/core/profile')
    let p = newProfile()
    for (let i = 0; i < 60; i++) p = addRivalResult(p, rivalKey('online', `ami${i}`), `ami${i}`, 'win', i)
    expect(Object.keys(p.rivals ?? {})).toHaveLength(50)
    expect(p.rivals?.['online:ami0']).toBeUndefined()
    expect(p.rivals?.['online:ami59']).toBeDefined()
  })
})
