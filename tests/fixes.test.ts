import { describe, expect, it } from 'vitest'
import { characterById, hintsOn } from '../src/data/characters'
import { HINT_FIXES, HINT_FIXES_FROM, NO_FRUIT, TAG_FIXES } from '../src/data/fixes'
import { bountyOf } from '../src/games/draft/engine'

const tags = (id: string) => characterById.get(id)!.tags

describe('corrections vérifiées de la base (audit des deux wikis)', () => {
  it('ne visent que des personnages existants', () => {
    for (const id of [...Object.keys(TAG_FIXES), ...Object.keys(HINT_FIXES), ...NO_FRUIT]) expect(characterById.has(id), id).toBe(true)
  })

  it('sont appliquées', () => {
    expect(tags('ryuma')).not.toContain('apres-ellipse') // apparu à Thriller Bark (chapitre 448)
    expect(characterById.get('ryuma')!.hints!.chapter).toBe(448)
    expect(tags('garp')).toEqual(expect.arrayContaining(['prime-1md', 'prime-500m']))
    expect(tags('orochi')).toEqual(expect.arrayContaining(['epeiste', 'kaido']))
    expect(tags('s-snake')).toContain('paramecia')
    expect(tags('s-snake')).not.toContain('zoan')
    expect(tags('stussy')).not.toContain('rocks')
    expect(tags('ain')).toContain('femme')
    expect(tags('captain-john')).toContain('decede')
  })

  it('sans fruit : jamais avec un type de fruit, et l’indice dit « Aucun »', () => {
    for (const id of NO_FRUIT) {
      expect(tags(id), id).toContain('sans-fruit')
      expect(tags(id).some((t) => ['paramecia', 'zoan', 'logia'].includes(t)), id).toBe(false)
      const f = characterById.get(id)!.hints?.fruit
      if (f !== undefined) expect(f, id).toBe('Aucun')
    }
  })

  it('les défis du jour déjà publiés gardent les anciens indices', () => {
    const jango = characterById.get('jango')!
    expect(hintsOn(jango, '2026-12-09')!.bounty).toBe(1_000_000)
    expect(hintsOn(jango, HINT_FIXES_FROM)!.bounty).toBe(9_000_000)
    expect(bountyOf('garp', '2026-12-09')).toBeNull()
    expect(bountyOf('garp', HINT_FIXES_FROM)).toBe(3_000_000_000)
  })
})
