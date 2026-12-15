import { describe, expect, it } from 'vitest'
import { characterById } from '../src/data/characters'
import fruits from '../src/data/generated/fruits.json'

type Fruit = { name: string; type: string; holders: string[] }

describe('cohérence des fruits du démon', () => {
  it('les détenteurs existent', () => {
    for (const f of fruits as Fruit[]) for (const id of f.holders) expect(characterById.has(id), `${f.name} → ${id}`).toBe(true)
  })

  it('un fruit = un seul utilisateur vivant (les anciens utilisateurs sont décédés)', () => {
    for (const f of fruits as Fruit[]) {
      const vivants = f.holders.filter((id) => !characterById.get(id)!.tags.includes('decede'))
      expect(vivants.length, `${f.name} : vivants = ${vivants.join(', ')}`).toBeLessThanOrEqual(1)
    }
  })

  it('Jiki Jiki no Mi : Kidd (actuel) et Captain John (ancien, décédé, chapitre 1163)', () => {
    const f = (fruits as Fruit[]).find((x) => x.name === 'Jiki Jiki no Mi')!
    expect(f.holders).toEqual(expect.arrayContaining(['kid', 'captain-john']))
    expect(characterById.get('captain-john')!.tags).toContain('decede')
    expect(characterById.get('kid')!.tags).not.toContain('decede')
  })
})
