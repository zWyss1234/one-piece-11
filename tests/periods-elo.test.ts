import { describe, expect, it } from 'vitest'
import { periodRange } from '../src/core/day'
import { eloChange } from '../server/src/elo'
import { applyDuo, newDuo } from '../src/games/duo'

describe('périodes de classement', () => {
  it('mois : du 1er au dernier jour, années bissextiles comprises', () => {
    expect(periodRange('month', '2028-02-10')).toMatchObject({ from: '2028-02-01', to: '2028-02-29', label: 'Février 2028' })
    expect(periodRange('month', '2026-12-31')).toMatchObject({ from: '2026-12-01', to: '2026-12-31' })
  })
  it('saisons de 3 mois, l’hiver à cheval sur deux années', () => {
    for (const d of ['2026-12-01', '2027-01-15', '2027-02-28']) {
      expect(periodRange('season', d)).toMatchObject({ from: '2026-12-01', to: '2027-02-28', label: 'Saison hiver 2026-2027' })
    }
    expect(periodRange('season', '2027-03-01')).toMatchObject({ from: '2027-03-01', to: '2027-05-31', label: 'Saison printemps 2027' })
    expect(periodRange('season', '2027-08-31')).toMatchObject({ from: '2027-06-01', to: '2027-08-31', label: 'Saison été 2027' })
    expect(periodRange('season', '2027-11-30')).toMatchObject({ from: '2027-09-01', to: '2027-11-30', label: 'Saison automne 2027' })
  })
  it('semaine : du lundi au dimanche', () => {
    expect(periodRange('week', '2026-12-10')).toMatchObject({ from: '2026-12-07', to: '2026-12-13' })
  })
})

describe('Elo', () => {
  it('à égalité : +16 / −16, nul : 0', () => {
    expect(eloChange(1000, 1000, 1)).toBe(16)
    expect(eloChange(1000, 1000, 0)).toBe(-16)
    expect(eloChange(1000, 1000, 0.5)).toBe(0)
  })
  it('battre un joueur bien plus fort rapporte plus', () => {
    expect(eloChange(1000, 1400, 1)).toBeGreaterThan(25)
    expect(eloChange(1400, 1000, 1)).toBeLessThan(5)
  })
})

describe('règles à deux (partagées avec le serveur)', () => {
  it('un joueur ne peut pas jouer hors de son tour, l’abandon fait gagner l’autre', () => {
    const s = newDuo('morpion', { X: 'A', O: 'B' }, 'X', 'normal')
    expect(applyDuo(s, { kind: 'pass' }, 'O')).toBe(s)
    const r = applyDuo(s, { kind: 'resign' }, 'X')
    expect(r.winner).toBe('O')
    expect(r.resigned).toBe('X')
  })
})

describe('Devine classé : le mystère reste sur le serveur', () => {
  it('les joueurs ne reçoivent que les indices tant que personne n’a trouvé', async () => {
    const { publicDuo } = await import('../src/games/duo')
    const { clues } = await import('../src/games/devine/engine')
    const s = newDuo('devine', { X: 'A', O: 'B' }, 'X', 'normal') as import('../src/games/devine/engine').DevineState
    const wrong = (await import('../src/games/devine/engine')).guessable.find((c) => c.id !== s.mysteryId)!.id
    const after = applyDuo(s, { kind: 'guess', characterId: wrong }, 'X') as typeof s
    const seen = publicDuo(after) as typeof s
    expect(JSON.stringify(seen)).not.toContain(`"${s.mysteryId}"`)
    expect(seen.hidden!.clues[0]).toEqual(clues(wrong, s.mysteryId))
    expect(seen.hidden!.bonus.every((b) => b.value === null)).toBe(true)
    const won = applyDuo(after, { kind: 'guess', characterId: s.mysteryId }, 'O') as typeof s
    expect((publicDuo(won) as typeof s).mysteryId).toBe(s.mysteryId)
  })
})

describe('badges de saison', () => {
  it('aucune saison terminée avant le 1er mars 2027, puis une par trimestre', async () => {
    const { finishedSeasons } = await import('../src/core/day')
    expect(finishedSeasons('2027-02-28')).toEqual([])
    expect(finishedSeasons('2027-03-01').map((s) => s.label)).toEqual(['Saison hiver 2026-2027'])
    expect(finishedSeasons('2027-12-01').map((s) => s.label)).toEqual(['Saison hiver 2026-2027', 'Saison printemps 2027', 'Saison été 2027', 'Saison automne 2027'])
  })
})

describe('âges au décès', () => {
  it('nouveaux à partir du 11 décembre 2026, les défis déjà publiés gardent les anciens indices', async () => {
    const { characterById, hintsOn } = await import('../src/data/characters')
    const oden = characterById.get('oden')!
    expect(hintsOn(oden, '2026-12-10')?.age ?? null).toBeNull()
    expect(hintsOn(oden, '2026-12-11')?.age).toBe(39)
    expect(oden.hints?.age).toBe(39)
    // Ryuma a deux vagues de corrections : premier chapitre (10 déc.) puis âge (11 déc.).
    const ryuma = characterById.get('ryuma')!
    expect(hintsOn(ryuma, '2026-12-09')?.chapter).not.toBe(448)
    expect(hintsOn(ryuma, '2026-12-10')).toMatchObject({ chapter: 448 })
    expect(hintsOn(ryuma, '2026-12-10')?.age ?? null).toBeNull()
    expect(hintsOn(ryuma, '2026-12-11')).toMatchObject({ chapter: 448, age: 47 })
  })
})
