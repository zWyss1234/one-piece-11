import { describe, expect, it } from 'vitest'
import { ALL_TAGS, CRITERIA, GRID_EXCLUDED, answersOf } from '../src/core/criteria'
import { generateGrid } from '../src/games/morpion/engine'
import { seededRandom } from '../src/core/random'
import { characters, type Tag } from '../src/data/characters'


/** OP-4 : « Famille Vinsmoke » reste un critère (Devine, Collection) mais ne doit jamais sortir dans une grille. */
describe('critères exclus des grilles', () => {
  it('Vinsmoke est exclu : 7 membres seulement, trop peu pour une case de grille', () => {
    expect(GRID_EXCLUDED).toContain('vinsmoke')
    const membres = characters.filter((c) => c.tags.includes('vinsmoke'))
    expect(membres.length).toBeLessThanOrEqual(8)
    // seuls quelques critères larges (sans fruit, North Blue, après l’ellipse) croisent au moins 3 membres
    const larges = (ALL_TAGS as Tag[]).filter((t) => t !== 'vinsmoke' && membres.filter((c) => c.tags.includes(t)).length >= 3)
    expect(larges.sort()).toEqual(['apres-ellipse', 'north-blue', 'sans-fruit'])
  })
  it('un critère exclu garde son libellé et ses réponses (utilisé par Devine et la Collection)', () => {
    for (const t of GRID_EXCLUDED) {
      expect(CRITERIA[t]).toBeTruthy()
      expect(answersOf([t]).length).toBeGreaterThan(0)
    }
  })
  it('aucune grille de morpion générée ne contient un critère exclu', () => {
    for (let i = 0; i < 300; i++) {
      const { rows, cols } = generateGrid(seededRandom(String(i)))
      for (const t of [...rows, ...cols]) expect(GRID_EXCLUDED).not.toContain(t)
    }
  })
})
