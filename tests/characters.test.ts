import { describe, expect, it } from 'vitest'
import { characterById, characters, normalize, searchCharacters, withinEdits } from '../src/data/characters'
import { CRITERIA } from '../src/core/criteria'

describe('base de personnages', () => {
  it('a des identifiants uniques et des noms non vides', () => {
    expect(new Set(characters.map((c) => c.id)).size).toBe(characters.length)
    for (const c of characters) expect(c.name.trim().length, c.id).toBeGreaterThan(0)
    expect(characters.length).toBeGreaterThanOrEqual(300)
  })

  it("n'utilise que des critères connus, sans doublon", () => {
    for (const c of characters) {
      for (const t of c.tags) expect(CRITERIA[t], `${c.id}: ${t}`).toBeDefined()
      expect(new Set(c.tags).size, c.id).toBe(c.tags.length)
    }
  })

  it('a des niveaux valides', () => {
    for (const c of characters) if (c.difficulty) expect(['facile', 'moyen', 'difficile', 'expert']).toContain(c.difficulty)
  })

  it('ne donne à aucun alias le nom exact d’un autre personnage', () => {
    const byName = new Map(characters.map((c) => [normalize(c.name), c.id]))
    for (const c of characters) for (const a of c.aliases ?? []) {
      const owner = byName.get(normalize(a))
      if (owner) expect(owner, `${c.id} a l'alias « ${a} »`).toBe(c.id)
    }
  })

  it('a des photos en https', () => {
    for (const c of characters) if (c.image && !c.image.startsWith('/') && !c.image.startsWith('./')) expect(c.image.startsWith('https://'), c.id).toBe(true)
  })

  it('a des critères déduits cohérents avec les indices', () => {
    for (const c of characters) {
      const h = c.hints
      if (c.tags.includes('prime-1md')) expect(c.tags, c.id).toContain('prime-500m')
      if (!h) continue
      if (h.dead) expect(c.tags, c.id).toContain('decede')
      if (h.gender === 'femme') expect(c.tags, c.id).toContain('femme')
      if ((h.bounty ?? 0) >= 500_000_000) expect(c.tags, c.id).toContain('prime-500m')
    }
  })

  it('connaît quelques faits vérifiés', () => {
    expect(characterById.get('jack')?.tags).toContain('homme-poisson')
    expect(characterById.get('luffy')?.tags).toContain('chapeau')
    expect(characterById.get('luffy')?.tags).toContain('haki-rois')
  })
})

describe('recherche', () => {
  const ids = (q: string) => searchCharacters(q, new Set(), 8).map((c) => c.id)
  it('ignore accents, majuscules, tirets et apostrophes', () => {
    expect(normalize("  Monkey D. Luffy ")).toBe('monkey d luffy')
    expect(normalize('Nico-Robin')).toBe('nico robin')
    expect(ids('ZORO')).toContain('zoro')
    expect(ids('barbeblanche')).toContain('whitebeard')
  })
  it('trouve par alias', () => {
    expect(ids('chapeau de paille')).toContain('luffy')
  })
  it('tolère une faute de frappe', () => {
    expect(withinEdits('luffi', 'luffy', 1)).toBe(true)
    expect(withinEdits('lfufy', 'luffy', 1)).toBe(true) // inversion
    expect(withinEdits('abcd', 'wxyz', 1)).toBe(false)
    expect(ids('Doflamigno')).toContain('doflamingo')
  })
  it('exclut les personnages déjà utilisés et respecte la limite', () => {
    expect(searchCharacters('zoro', new Set(['zoro']), 8).map((c) => c.id)).not.toContain('zoro')
    expect(searchCharacters('an', new Set(), 5).length).toBeLessThanOrEqual(5)
  })
  it("ne propose rien en dessous de 2 lettres", () => {
    expect(ids('l')).toEqual([])
  })
  it('reste rapide', () => {
    const t = performance.now()
    for (let i = 0; i < 200; i++) searchCharacters('kizaru' + (i % 3 ? '' : 'x'), new Set(), 8)
    expect((performance.now() - t) / 200).toBeLessThan(10)
  })
})
