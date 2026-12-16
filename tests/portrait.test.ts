import { expect, test } from 'vitest'
import profiles from '../data/personnages.json'
import { affiliations } from '../src/core/affiliations'
import { occupations } from '../src/core/occupations'
import { portrait } from '../src/core/portrait'
import { CRITERIA } from '../src/core/criteria'

test('les premières mentions actuelles du wiki ont toutes un libellé', () => {
  for (const profile of profiles) {
    const group = profile.affiliations[0]
    const job = profile.occupations.find(v => !v.endsWith(' (ancien)'))
    if (group) expect(Object.hasOwn(affiliations, group), group).toBe(true)
    if (job) expect(Object.hasOwn(occupations, job), job).toBe(true)
  }
})

test('Devine reprend le nom du groupe des critères et accorde le métier', () => {
  const name = (id: string) => portrait(profiles.find(p => p.id === id)!)
  expect(CRITERIA.chapeau).toBe('Équipage du Chapeau de paille')
  expect(name('nami')).toBe(`${CRITERIA.chapeau} · Navigatrice`)
  expect(name('sanji')).toBe(`${CRITERIA.chapeau} · Cuisinier`)
  expect(CRITERIA.yonko).toBe('Empereur (ancien ou actuel)')
})

test('les valeurs absentes, anciennes ou non traduites restent masquées', () => {
  const profile = { affiliations: [], occupations: ['Captain (ancien)'], gender: null }
  expect(portrait(profile)).toBe('')
  expect(portrait({ ...profile, affiliations: ['Marines'], occupations: ['Unknown'] })).toBe('Marine')
  expect(portrait({ ...profile, occupations: ['Doctor'] })).toBe('Médecin')
})
