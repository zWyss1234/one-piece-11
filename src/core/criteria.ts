// Moteur de critères commun à tous les modes : libellés, groupes de critères et vérification
// qu'un personnage remplit un critère. Les tags des personnages sont dans src/data/characters.ts.

import { characterById, characters, type Character, type Tag } from '../data/characters'
import { affiliations } from './affiliations'
import { occupations } from './occupations'
import { perfectMatching } from './matching'

export const CRITERIA: Record<Tag, string> = {
  chapeau: affiliations['Straw Hat Pirates'],
  roger: affiliations['Roger Pirates'],
  'barbe-blanche': affiliations['Whitebeard Pirates'],
  'big-mom': affiliations['Big Mom Pirates'],
  kaido: affiliations['Beasts Pirates'],
  'barbe-noire': affiliations['Blackbeard Pirates'],
  roux: affiliations['Red Hair Pirates'],
  heart: affiliations['Heart Pirates'],
  kid: affiliations['Kid Pirates'],
  donquixote: affiliations['Donquixote Pirates'],
  baroque: affiliations['Baroque Works'],
  cp9: affiliations.CP9,
  marine: `${affiliations.Marines} (ancien ou actuel)`,
  revo: affiliations['Revolutionary Army'],
  'cross-guild': affiliations['Cross Guild'],
  rocks: affiliations['Rocks Pirates'],
  vinsmoke: affiliations['Vinsmoke Family'],
  soleil: affiliations['Sun Pirates'],
  'grande-flotte': affiliations['Straw Hat Grand Fleet'],
  corsaire: `${occupations['Warlord of the Sea']} (ancien ou actuel)`,
  yonko: `${occupations.Emperor} (ancien ou actuel)`,
  'pire-generation': 'Pire Génération',
  wano: 'Originaire de Wano',
  'east-blue': "Originaire d'East Blue",
  'homme-poisson': 'Homme-poisson ou sirène',
  geant: 'Géant',
  mink: 'Mink',
  paramecia: 'Fruit Paramecia',
  zoan: 'Fruit Zoan',
  logia: 'Fruit Logia',
  'sans-fruit': 'Sans fruit du démon',
  epeiste: 'Épéiste',
  'haki-rois': 'Haki des Rois',
  'prime-1md': 'Prime ≥ 1 milliard',
  femme: 'Personnage féminin',
  decede: 'Mort dans l’histoire',
  'haki-armement': 'Haki de l’armement',
  'haki-observation': 'Haki de l’observation',
  'prime-500m': 'Prime ≥ 500 millions',
  'north-blue': 'Originaire de North Blue',
  'south-blue': 'Originaire de South Blue',
  'west-blue': 'Originaire de West Blue',
  'apres-ellipse': 'Apparu après l’ellipse',
}

/** Critères qui existent mais ne sortent pas dans les grilles et le bingo : trop peu de personnages (famille de 7). */
export const GRID_EXCLUDED: Tag[] = ['vinsmoke']

export const FRUIT_TAGS: Tag[] = ['paramecia', 'zoan', 'logia', 'sans-fruit']
/** Critères très larges : un seul par grille, sinon ils reviennent tout le temps. */
export const BROAD_TAGS: Tag[] = ['haki-rois', 'prime-1md', 'paramecia', 'sans-fruit', 'haki-armement', 'haki-observation', 'prime-500m', 'apres-ellipse']

export const ALL_TAGS = Object.keys(CRITERIA) as Tag[]

/** Grilles à thème : les trois critères des lignes viennent tous du thème. */
export const GRID_THEMES = {
  tous: { label: 'Tous les critères', tags: [] as Tag[] },
  equipages: { label: 'Équipages', tags: ['chapeau', 'roger', 'barbe-blanche', 'big-mom', 'kaido', 'barbe-noire', 'roux', 'heart', 'kid', 'donquixote', 'baroque', 'cp9', 'marine', 'revo', 'cross-guild', 'rocks', 'soleil', 'grande-flotte'] as Tag[] },
  pouvoirs: { label: 'Pouvoirs', tags: ['paramecia', 'zoan', 'logia', 'sans-fruit', 'epeiste', 'haki-rois', 'haki-armement', 'haki-observation'] as Tag[] },
  origines: { label: 'Origines', tags: ['wano', 'east-blue', 'north-blue', 'south-blue', 'west-blue', 'homme-poisson', 'geant', 'mink'] as Tag[] },
  titres: { label: 'Titres et primes', tags: ['corsaire', 'yonko', 'pire-generation', 'prime-1md', 'prime-500m', 'femme', 'decede', 'apres-ellipse'] as Tag[] },
} as const
export type GridTheme = keyof typeof GRID_THEMES

export const hasTag = (c: Character | undefined, t: Tag) => !!c && c.tags.includes(t)

/** Vrai si le personnage remplit tous les critères. */
export function matchesAll(characterId: string, tags: readonly Tag[]): boolean {
  const c = characterById.get(characterId)
  return !!c && tags.every((t) => c.tags.includes(t))
}

/** Personnages qui remplissent tous les critères. */
export function answersOf(tags: readonly Tag[], pool: readonly Character[] = characters): Character[] {
  return pool.filter((c) => tags.every((t) => c.tags.includes(t)))
}

/**
 * Une solution complète de la grille (un personnage différent par case, lignes × colonnes),
 * ou null s'il n'en existe pas.
 */
export function gridSolution(rows: readonly Tag[], cols: readonly Tag[], pool: readonly Character[] = characters): string[] | null {
  return perfectMatching(rows.flatMap((r) => cols.map((c) => answersOf([r, c], pool).map((x) => x.id))))
}
