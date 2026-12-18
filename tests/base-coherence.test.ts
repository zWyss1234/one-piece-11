import { describe, expect, it } from 'vitest'
import { characters, type Character, type Tag } from '../src/data/characters'

// Tests de cohérence de la base (OP-5) : on ne corrige aucune valeur ici, on vérifie que les données
// ne se contredisent pas. Les anomalies déjà connues sont listées en exceptions, avec leur raison.
// Une exception qui n'a plus lieu d'être fait échouer le test (pour qu'on la retire).

const avecIndices = characters.filter((c): c is Character & { hints: NonNullable<Character['hints']> } => !!c.hints)

function verifier(nom: string, anormaux: (c: (typeof avecIndices)[number]) => boolean, exceptions: Record<string, string> = {}) {
  it(nom, () => {
    const trouves = avecIndices.filter(anormaux).map((c) => c.id)
    const inattendus = trouves.filter((id) => !(id in exceptions))
    expect(inattendus, `anomalies : ${inattendus.join(', ')}`).toEqual([])
    const perimees = Object.keys(exceptions).filter((id) => !trouves.includes(id))
    expect(perimees, `exceptions périmées : ${perimees.join(', ')}`).toEqual([])
  })
}

const tag = (c: Character, t: Tag) => c.tags.includes(t)

describe('cohérence de la base : indices ↔ critères', () => {
  verifier('genre « femme » ↔ critère femme', (c) => (c.hints.gender === 'femme') !== tag(c, 'femme'))
  verifier('décès ↔ critère decede', (c) => !!c.hints.dead !== tag(c, 'decede'))
  verifier('Haki des Rois ↔ critère haki-rois', (c) => (c.hints.haki ?? []).includes('rois') !== tag(c, 'haki-rois'))
  verifier('Haki d’armement ↔ critère haki-armement', (c) => (c.hints.haki ?? []).includes('armement') !== tag(c, 'haki-armement'), {
    ...Object.fromEntries(['yasopp', 'speed', 'loki', 'aphelandra'].map((id) => [id, 'le critère vient d’une catégorie du wiki, l’indice « Haki » de la fiche ne le confirme pas'])),
  })
  verifier('Haki d’observation ↔ critère haki-observation', (c) => (c.hints.haki ?? []).includes('observation') !== tag(c, 'haki-observation'), {
    ...Object.fromEntries(['beckman', 'lucky-roux', 'helmeppo', 'kyros'].map((id) => [id, 'le critère vient d’une catégorie du wiki, l’indice « Haki » de la fiche ne le confirme pas'])),
  })
  verifier('prime ≥ 1 milliard ↔ critère prime-1md', (c) => (c.hints.bounty ?? 0) >= 1_000_000_000 !== tag(c, 'prime-1md'))
  verifier('prime ≥ 500 M ↔ critère prime-500m', (c) => (c.hints.bounty ?? 0) >= 500_000_000 !== tag(c, 'prime-500m'))
  verifier('« sans fruit » ↔ indice fruit « Aucun »', (c) => (c.hints.fruit === 'Aucun') !== tag(c, 'sans-fruit'))
  verifier('un personnage a au plus un type de fruit', (c) => ['paramecia', 'zoan', 'logia', 'sans-fruit'].filter((t) => tag(c, t as Tag)).length > 1, {
    teach: 'Barbe Noire a bien deux fruits (Yami Yami = Logia, Gura Gura = Paramecia) : cas canon, pas une erreur',
    luffy: 'ANOMALIE : critères zoan (saisi à la main) et paramecia (catégorie du wiki, ancien classement du fruit) ; Luffy n’a qu’un fruit, Zoan mythique',
  })
  verifier('type de fruit indiqué ↔ critère de fruit', (c) => {
    const f = (c.hints.fruit ?? '').toLowerCase()
    return ['paramecia', 'zoan', 'logia'].some((t) => f.startsWith(t) && !tag(c, t as Tag))
  }, {
    's-snake': 'ANOMALIE : indice « Zoan artificiel » mais critère paramecia (fruit SMILE : à classer en Zoan ou à écarter)',
  })
})

describe('cohérence de la base : valeurs plausibles', () => {
  it('les chapitres de première apparition sont entre 1 et 1200 et vont avec un arc', () => {
    for (const c of avecIndices) {
      const { chapter, arc } = c.hints
      if (chapter != null) expect(chapter >= 1 && chapter <= 1200, `${c.id} : chapitre ${chapter}`).toBe(true)
      expect(chapter != null, `${c.id} : chapitre et arc vont ensemble`).toBe(arc != null)
    }
  })

  it('un arc couvre une plage de chapitres étroite, sans chevauchement avec les arcs d’une autre saga', () => {
    const parArc = new Map<string, { saga: string | null; min: number; max: number }>()
    for (const c of avecIndices) {
      const { arc, chapter, saga } = c.hints
      if (!arc || chapter == null) continue
      const cle = `${saga}/${arc}`
      const a = parArc.get(cle) ?? { saga, min: chapter, max: chapter }
      a.min = Math.min(a.min, chapter)
      a.max = Math.max(a.max, chapter)
      parArc.set(cle, a)
    }
    for (const [cle, a] of parArc) expect(a.max - a.min, `arc ${cle} : chapitres ${a.min}–${a.max}`).toBeLessThanOrEqual(130)
    const sagas = new Map<string, { min: number; max: number }>()
    for (const a of parArc.values()) {
      if (!a.saga) continue
      const s = sagas.get(a.saga) ?? { min: a.min, max: a.max }
      s.min = Math.min(s.min, a.min)
      s.max = Math.max(s.max, a.max)
      sagas.set(a.saga, s)
    }
    const triees = [...sagas.entries()].sort((x, y) => x[1].min - y[1].min)
    for (let i = 1; i < triees.length; i++) {
      expect(triees[i][1].min, `${triees[i - 1][0]} (→ ${triees[i - 1][1].max}) puis ${triees[i][0]} (${triees[i][1].min} →)`).toBeGreaterThan(triees[i - 1][1].max - 1)
    }
  })

  it('les âges sont entre 1 et 200 ans', () => {
    for (const c of avecIndices) if (c.hints.age != null) expect(c.hints.age >= 1 && c.hints.age <= 200, `${c.id} : ${c.hints.age} ans`).toBe(true)
  })

  it('les tailles sont positives et sous 1 km (géants, Laboon et Oars sont canon)', () => {
    for (const c of avecIndices) if (c.hints.height != null) expect(c.hints.height > 0 && c.hints.height <= 100_000, `${c.id} : ${c.hints.height} cm`).toBe(true)
  })

  it('les primes sont des entiers positifs, ronds au millier près (sauf Bepo), sous 10 milliards', () => {
    for (const c of avecIndices) {
      const b = c.hints.bounty
      if (b == null) continue
      expect(Number.isInteger(b) && b > 0 && b <= 10_000_000_000, `${c.id} : ${b}`).toBe(true)
      if (c.id !== 'bepo') expect(b % 1000, `${c.id} : ${b}`).toBe(0)
    }
  })
})
