// Fiche détaillée d'un personnage, produite par le pipeline scripts/characters/ (data/personnages.json).
// Règle : null = information inconnue. « aucun » n'est écrit que si une source le confirme.

import type { Tag } from './characters'

export type Level = 'facile' | 'moyen' | 'difficile' | 'expert'

export interface GeneratedCharacter {
  id: string
  name: string // nom français (titre de la page du wiki francophone, qui suit la traduction Glénat)
  nameSource: 'wiki-fr' | 'wiki-en' // wiki-en : pas de page française, nom anglais gardé
  wikiTitle: string // page du wiki anglais (clé stable pour les mises à jour)
  originalName: string | null // nom japonais
  romanizedName: string | null
  aliases: string[] // autres orthographes et surnoms acceptés dans la recherche
  gender: 'homme' | 'femme' | null
  age: number | null // âge le plus récent connu
  height: number | null // en cm, taille la plus récente connue
  race: string | null
  affiliations: string[] // noms anglais du wiki
  formerAffiliations: string[]
  occupations: string[]
  devilFruit: {
    status: 'oui' | 'aucun' | 'inconnu'
    fruits: { name: string; english: string | null; type: string | null }[]
  }
  haki: {
    status: 'oui' | 'inconnu' // le wiki ne confirme jamais l'absence de Haki
    types: ('observation' | 'armement' | 'rois')[]
  }
  bounty: {
    status: 'oui' | 'inconnu'
    amount: number | null // en berrys, prime actuelle
  }
  origin: { sea: string | null; place: string | null }
  firstAppearance: { chapter: number | null; arc: string | null; saga: string | null }
  status: 'décédé' | null // null : pas de décès confirmé (le wiki ne confirme pas « vivant »)
  difficulty: Level
  popularity: {
    score: number // 0–100, combine popularité et importance dans l'histoire
    anilistFavourites: number | null
    worldTop100Rank: number | null
    worldTop100Votes: number | null
  }
  tags: Tag[] // critères de grille déduits des catégories du wiki
  image: string | null
  sources: string[]
  updatedAt: string
}

/** Indices du mode « Devine le personnage ». null = inconnu. */
export interface Hints {
  gender: 'homme' | 'femme' | null
  height: number | null
  bounty: number | null
  fruit: string | null // type de fruit, « Aucun », ou null si inconnu
  haki: ('observation' | 'armement' | 'rois')[] | null // null : aucun Haki connu
  sea: string | null
  chapter: number | null
  arc: string | null
  saga: string | null
  dead: boolean // décès confirmé par le wiki
  race?: string | null // « Humain », « Homme-poisson »… (null : inconnue)
  age?: number | null // âge actuel selon le wiki (après l'ellipse)
}

/** Ce que le site charge (src/data/generated/characters.json) : le strict nécessaire pour jouer. */
export type GameEntry = Pick<GeneratedCharacter, 'id' | 'name' | 'aliases' | 'tags' | 'image' | 'difficulty'> & { hints: Hints }

export function hintsOf(g: GeneratedCharacter): Hints {
  const fruit =
    g.devilFruit.status === 'oui' ? (g.devilFruit.fruits[0]?.type ?? 'Type inconnu') : g.devilFruit.status === 'aucun' ? 'Aucun' : null
  return {
    gender: g.gender,
    height: g.height,
    bounty: g.bounty.amount,
    fruit,
    haki: g.haki.status === 'oui' ? g.haki.types : null,
    sea: g.origin.sea,
    chapter: g.firstAppearance.chapter,
    arc: g.firstAppearance.arc,
    saga: g.firstAppearance.saga,
    dead: g.status === 'décédé',
    race: g.race,
    age: g.age,
  }
}

/** Un fruit du démon et ceux qui l'ont mangé (mode « Fruits du démon »). */
export interface FruitEntry {
  name: string // nom japonais romanisé, celui que tout le monde connaît (« Gomu Gomu no Mi »)
  type: string | null
  holders: string[] // identifiants des personnages connus pour l'avoir mangé
}

/** Liste des fruits à partir des fiches : un fruit mangé par deux personnages (Mera Mera) n'apparaît qu'une fois. */
export function fruitsOf(list: GeneratedCharacter[]): FruitEntry[] {
  const byName = new Map<string, FruitEntry>()
  for (const g of list) {
    if (g.devilFruit.status !== 'oui') continue
    for (const f of g.devilFruit.fruits) {
      // Les fruits artificiels (SMILE, Séraphins…) ne sont pas « le » fruit : on les écarte.
      if (/artifici/i.test(`${f.name} ${f.type ?? ''}`)) continue
      const name = f.name.replace(/\s*\(.*$/, '').replace(/[;,]\s*$/, '').trim()
      if (!/^\S+ \S+ no Mi\b/.test(name)) continue // nom incomplet ou générique (« Akuma no Mi ») : écarté
      const e = byName.get(name) ?? { name, type: f.type, holders: [] }
      if (!e.holders.includes(g.id)) e.holders.push(g.id)
      byName.set(name, e)
    }
  }
  return [...byName.values()].sort((a, b) => a.name.localeCompare(b.name))
}
