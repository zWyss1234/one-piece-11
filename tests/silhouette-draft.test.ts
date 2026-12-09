import { describe, expect, it } from 'vitest'
import { characterById } from '../src/data/characters'
import * as S from '../src/games/silhouette/engine'
import * as D from '../src/games/draft/engine'

describe('Qui se cache ?', () => {
  it('5 personnages distincts avec photo ; même défi du jour pour tous', () => {
    const s = S.newSilhouette('expert')
    expect(new Set(s.ids).size).toBe(S.ROUNDS)
    s.ids.forEach((id) => expect(characterById.get(id)?.image).toBeTruthy())
    expect(S.newSilhouette('facile', '2026-12-08')).toEqual(S.newSilhouette('expert', '2026-12-08'))
  })

  it('points : 4 au premier essai, 0 après 4 erreurs ; la manche suivante attend le joueur', () => {
    let s = S.newSilhouette('normal')
    const wrong = [...characterById.keys()].filter((id) => !s.ids.includes(id))
    s = S.guess(s, s.ids[0])
    expect(S.roundPoints(s, 0)).toBe(4)
    expect(S.guess(s, wrong[0])).toBe(s) // manche finie : plus de proposition
    s = S.nextRound(s)
    for (let i = 0; i < S.TRIES; i++) s = S.guess(s, wrong[i])
    expect(S.roundPoints(s, 1)).toBe(0)
    expect(S.guess(S.nextRound(s), wrong[0])).not.toBe(S.nextRound(s))
    s = S.nextRound(s)
    s = S.guess(S.guess(s, wrong[0]), s.ids[2])
    expect(S.roundPoints(s, 2)).toBe(3)
    s = S.guess(S.nextRound(s), s.ids[3])
    s = S.guess(S.nextRound(s), s.ids[4])
    expect(S.isOver(s)).toBe(true)
    expect(S.scoreOf(s)).toBe(4 + 0 + 3 + 4 + 4)
    expect(S.nextRound(s)).toBe(s)
  })

  it('refuse deux fois la même proposition', () => {
    const s = S.guess(S.newSilhouette('normal'), 'luffy')
    expect(S.guess(s, 'luffy')).toBe(s)
  })
})

describe('Draft de primes', () => {
  it.each(['facile', 'normal', 'expert'] as const)('6 tours de 3 primes connues et différentes (%s)', (level) => {
    for (let n = 0; n < 20; n++) {
      const s = D.newDraft(level)
      expect(s.rounds).toHaveLength(D.PICKS)
      expect(new Set(s.rounds.flat()).size).toBe(D.PICKS * D.CHOICES)
      for (const r of s.rounds) {
        const b = r.map((id) => D.bountyOf(id, s.daily))
        b.forEach((x) => expect(x).toBeGreaterThan(0))
        expect(new Set(b).size).toBe(D.CHOICES)
      }
    }
  })

  it('le meilleur draft vaut 100 %, un mauvais moins', () => {
    let best = D.newDraft('normal', '2026-12-08')
    expect(D.newDraft('expert', '2026-12-08')).toEqual(best)
    let worst = best
    for (const r of best.rounds) {
      best = D.pick(best, D.bestOf(r))
      worst = D.pick(worst, [...r].sort((a, b) => D.bountyOf(a)! - D.bountyOf(b)!)[0])
    }
    expect(D.percent(best)).toBe(100)
    expect(D.bestPicks(best)).toBe(D.PICKS)
    expect(D.percent(worst)).toBeLessThan(100)
    expect(D.pick(best, best.rounds[0][0])).toBe(best)
    expect(D.pick(D.newDraft('normal'), 'luffy-pas-propose')).toEqual(expect.objectContaining({ picks: [] }))
  })
})
