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
