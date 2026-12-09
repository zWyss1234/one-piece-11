// Réglages du pipeline : tailles cibles, correspondances wiki → données du jeu.

import type { Tag } from '../../src/data/characters'
import type { Level } from '../../src/data/characterInfo'

export const TARGET = 300
/** Répartition par niveau de difficulté (du plus reconnaissable au plus pointu). */
export const LEVELS = [
  ['facile', 50],
  ['moyen', 100],
  ['difficile', 100],
  ['expert', 50],
] as const satisfies readonly (readonly [Level, number])[]
/** Chaque saga doit être représentée par au moins ce nombre de personnages. */
export const MIN_PER_SAGA = 6
/** Taille du premier tri (avant de télécharger les fiches complètes). */
export const PREFILTER = 520

// Personnages du jeu dont la page du wiki (anglais) ne porte pas le même nom que chez nous.
export const WIKI_TITLES: Record<string, string> = {
  enel: 'Enel',
  brulee: 'Charlotte Brulee',
  tamago: 'Tamago',
  king: 'Alber',
  queen: 'Queen',
  jack: 'Jack',
  morgan: 'Morgan',
  kinemon: "Kin'emon",
  'whos-who': "Who's-Who",
  speed: 'Speed',
  chu: 'Chew',
  kong: 'Kong',
  pell: 'Pell',
  leo: 'Leo',
  heat: 'Heat',
  wire: 'Wire',
  hack: 'Hack',
  'mr-5': 'Gem',
  'bon-clay': 'Bentham',
  babe: 'Babe',
  vegapunk: 'Vegapunk',
  wolf: 'Sanjuan Wolf',
  hatchan: 'Hatchan',
  kiku: 'Kikunojo',
  ryuma: 'Shimotsuki Ryuma',
  't-bone': 'T Bone',
  shirley: 'Shirley',
  'little-oars': 'Little Oars Jr.',
}

/**
 * Pages exclues même si elles sont canon : formes, transformations ou entités qui font doublon
 * avec un personnage déjà présent. La raison apparaît dans le rapport.
 */
export const EXCLUDE: Record<string, string> = {
  Nika: 'divinité / forme de Luffy (Gear 5)',
  'Sun God Nika': 'divinité / forme de Luffy (Gear 5)',
  Pandaman: 'caméo humoristique, sans rôle dans l’histoire',
}

// Arcs du wiki → nom français et saga.
export const ARCS: Record<string, { fr: string; saga: string }> = {
  'Romance Dawn Arc': { fr: 'Romance Dawn', saga: 'East Blue' },
  'Orange Town Arc': { fr: 'Orange Town', saga: 'East Blue' },
  'Syrup Village Arc': { fr: 'Village de Sirop', saga: 'East Blue' },
  'Baratie Arc': { fr: 'Baratie', saga: 'East Blue' },
  'Arlong Park Arc': { fr: 'Arlong Park', saga: 'East Blue' },
  'Loguetown Arc': { fr: 'Loguetown', saga: 'East Blue' },
  'Reverse Mountain Arc': { fr: 'Reverse Mountain', saga: 'Alabasta' },
  'Whisky Peak Arc': { fr: 'Whisky Peak', saga: 'Alabasta' },
  'Little Garden Arc': { fr: 'Little Garden', saga: 'Alabasta' },
  'Drum Island Arc': { fr: 'Royaume de Drum', saga: 'Alabasta' },
  'Arabasta Arc': { fr: 'Alabasta', saga: 'Alabasta' },
  'Alabasta Arc': { fr: 'Alabasta', saga: 'Alabasta' },
  'Jaya Arc': { fr: 'Jaya', saga: 'Île céleste' },
  'Skypiea Arc': { fr: 'Skypiea', saga: 'Île céleste' },
  'Long Ring Long Land Arc': { fr: 'Long Ring Long Land', saga: 'Water Seven' },
  'Water 7 Arc': { fr: 'Water Seven', saga: 'Water Seven' },
  'Enies Lobby Arc': { fr: 'Enies Lobby', saga: 'Water Seven' },
  'Post-Enies Lobby Arc': { fr: 'Après Enies Lobby', saga: 'Water Seven' },
  'Thriller Bark Arc': { fr: 'Thriller Bark', saga: 'Thriller Bark' },
  'Sabaody Archipelago Arc': { fr: 'Archipel Sabaody', saga: 'Guerre au sommet' },
  'Amazon Lily Arc': { fr: 'Amazon Lily', saga: 'Guerre au sommet' },
  'Impel Down Arc': { fr: 'Impel Down', saga: 'Guerre au sommet' },
  'Marineford Arc': { fr: 'Marineford', saga: 'Guerre au sommet' },
  'Post-War Arc': { fr: 'Après-guerre', saga: 'Guerre au sommet' },
  'Return to Sabaody Arc': { fr: 'Retour à Sabaody', saga: 'Île des Hommes-Poissons' },
  'Fish-Man Island Arc': { fr: 'Île des Hommes-Poissons', saga: 'Île des Hommes-Poissons' },
  'Punk Hazard Arc': { fr: 'Punk Hazard', saga: 'Dressrosa' },
  'Dressrosa Arc': { fr: 'Dressrosa', saga: 'Dressrosa' },
  'Zou Arc': { fr: 'Zo', saga: 'Whole Cake Island' },
  'Whole Cake Island Arc': { fr: 'Whole Cake Island', saga: 'Whole Cake Island' },
  'Levely Arc': { fr: 'Rêverie', saga: 'Pays des Wa' },
  'Reverie Arc': { fr: 'Rêverie', saga: 'Pays des Wa' },
  'Wano Country Arc': { fr: 'Pays des Wa', saga: 'Pays des Wa' },
  'Egghead Arc': { fr: 'Egghead', saga: 'Saga finale' },
  'Elbaph Arc': { fr: 'Elbaph', saga: 'Saga finale' },
}
export const SAGAS = [...new Set(Object.values(ARCS).map((a) => a.saga))]

// Catégories du wiki → peuple (en français). Un personnage peut en avoir plusieurs (ex. demi-géant).
export const RACES: Record<string, string> = {
  Humans: 'Humain',
  'Fish-Men': 'Homme-poisson',
  Merfolk: 'Triton / sirène',
  Minks: 'Mink',
  'Mink Tribe': 'Mink',
  Giants: 'Géant',
  Dwarves: 'Nain',
  'Longarm Tribe': 'Tribu des Longs-Bras',
  'Longleg Tribe': 'Tribu des Longues-Jambes',
  'Snakeneck Tribe': 'Tribu des Long-Cous',
  'Three-Eye Tribe': 'Tribu aux trois yeux',
  Lunarians: 'Lunarien',
  'Skypieans': 'Habitant du ciel',
  Shandia: 'Shandia',
  Birkans: 'Birkan',
  Wotan: 'Wotan',
  Cyborgs: 'Cyborg',
  Animals: 'Animal',
  'Kuja': 'Humain',
}

export const HAKI: Record<string, 'observation' | 'armement' | 'rois'> = {
  'Observation Haki Users': 'observation',
  'Armament Haki Users': 'armement',
  'Supreme King Haki Users': 'rois',
}

/** Un équipage et ses sous-catégories de membres (« Officers », « Division Commanders »…), anciens compris. */
const crew = (name: string) =>
  new RegExp(`^(Former )?${name}( (Members|Officers|Senior Officers|Division Commanders|Commanders|Deputy Commanders|Headliners|Executives|Agents|Officer Agents|Sweet Commanders|Captains))?$`)

/**
 * Tags de grille déduits automatiquement des catégories du wiki (pour les personnages qui ne sont
 * pas saisis à la main). Les anciens membres comptent : le tag veut dire « en a fait partie ».
 * Les catégories « … Slaves », « … Prisoners », « … Subordinates » ne comptent pas.
 */
export const CATEGORY_TAGS: [RegExp, Tag][] = [
  [crew('Straw Hat Pirates'), 'chapeau'],
  [crew('Roger Pirates'), 'roger'],
  [crew('Whitebeard Pirates'), 'barbe-blanche'],
  [crew('Big Mom Pirates'), 'big-mom'],
  [/^Charlotte Family$/, 'big-mom'],
  [crew('Beasts Pirates'), 'kaido'],
  [crew('Blackbeard Pirates'), 'barbe-noire'],
  [crew('Red Hair Pirates'), 'roux'],
  [crew('Heart Pirates'), 'heart'],
  [crew('Kid Pirates'), 'kid'],
  [crew('Donquixote Pirates'), 'donquixote'],
  [/^Donquixote Family$/, 'donquixote'],
  [crew('Baroque Works'), 'baroque'],
  [/^(Former )?(Officer Agents|Frontier Agents)$/, 'baroque'],
  [crew('CP9'), 'cp9'],
  [/^(Former )?Marines$/, 'marine'],
  [/^Marine (Fleet Admirals?|Admirals|Vice Admirals|Rear Admirals|Commodores|Captains|Commanders|Lieutenant Commanders|Lieutenants|Officers|Base Commanders|Scientists|Instructors)$/, 'marine'],
  [/^(G-\d+|\d+(st|nd|rd|th) Branch) Marines$/, 'marine'],
  [crew('Revolutionary Army'), 'revo'],
  [/^(Former )?Revolutionaries$/, 'revo'],
  [crew('Cross Guild'), 'cross-guild'],
  [crew('Rocks Pirates'), 'rocks'],
  [/^Vinsmoke Family$/, 'vinsmoke'],
  [crew('Sun Pirates'), 'soleil'],
  [crew('Straw Hat Grand Fleet'), 'grande-flotte'],
  [/^(Former )?Seven Warlords of the Sea$/, 'corsaire'],
  [/^(Former )?Four Emperors$/, 'yonko'],
  [/^Worst Generation$/, 'pire-generation'],
  [/^(Fish-Men|Merfolk)$/, 'homme-poisson'],
  [/^(Minks|Mink Tribe)$/, 'mink'],
  [/^Giants$/, 'geant'],
  [/^Swordsmen$/, 'epeiste'],
  [/^Supreme King Haki Users$/, 'haki-rois'],
]

/** Affiliations de l'infobox → tags (les catégories du wiki oublient parfois l'équipage). */
export const AFFILIATION_TAGS: [string, Tag][] = [
  ['Straw Hat Pirates', 'chapeau'],
  ['Straw Hat Grand Fleet', 'grande-flotte'],
  ['Roger Pirates', 'roger'],
  ['Whitebeard Pirates', 'barbe-blanche'],
  ['Big Mom Pirates', 'big-mom'],
  ['Beasts Pirates', 'kaido'],
  ['Blackbeard Pirates', 'barbe-noire'],
  ['Red Hair Pirates', 'roux'],
  ['Heart Pirates', 'heart'],
  ['Kid Pirates', 'kid'],
  ['Donquixote Pirates', 'donquixote'],
  ['Baroque Works', 'baroque'],
  ['CP9', 'cp9'],
  ['Marines', 'marine'],
  ['Revolutionary Army', 'revo'],
  ['Cross Guild', 'cross-guild'],
  ['Rocks Pirates', 'rocks'],
  ['Vinsmoke Family', 'vinsmoke'],
  ['Sun Pirates', 'soleil'],
  ['Seven Warlords of the Sea', 'corsaire'],
  ['Four Emperors', 'yonko'],
]

/**
 * Écarts volontaires entre les tags saisis et ceux du wiki (non signalés dans le rapport) :
 * Vivi n'a jamais rejoint l'équipage, et le critère « Grande flotte » vise les équipages alliés,
 * pas l'équipage du Chapeau de paille lui-même.
 */
export const IGNORED_WIKI_TAGS: Record<string, Tag[]> = { vivi: ['chapeau'] }

/**
 * Peuple manquant sur le wiki : certaines fiches récentes n'ont pas encore la catégorie du peuple
 * (ex. « Giants » absente des pages de Loki et Harald, géants d'Elbaph). Vérifié à la main.
 */
export const RACE_FIXES: Record<string, string> = { loki: 'Géant', harald: 'Géant' }

/**
 * Un critère de grille doit avoir au moins MIN_PER_TAG personnages, sinon il ne sort presque jamais.
 * Pour les critères en dessous, on ajoute (hors des 300) les membres canon les mieux classés de ces catégories.
 */
export const MIN_PER_TAG = 10
export const TAG_POOLS: Partial<Record<Tag, string[]>> = {
  kid: ['Kid Pirates'],
  heart: ['Heart Pirates'],
  vinsmoke: ['Germa 66', 'Vinsmoke Family'],
  geant: ['Giants', 'Giant Warrior Pirates', 'New Giant Warrior Pirates'],
  'cross-guild': ['Cross Guild'],
  soleil: ['Sun Pirates'],
  roux: ['Red Hair Pirates', 'Red Hair Pirates Senior Officers'],
  mink: ['Mink Tribe'],
  rocks: ['Rocks Pirates'],
  cp9: ['CP9'],
  yonko: ['Four Emperors'],
  'grande-flotte': ['Straw Hat Grand Fleet'],
  corsaire: ['Seven Warlords of the Sea'],
}
