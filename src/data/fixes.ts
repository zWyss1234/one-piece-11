// Corrections vérifiées de la base, appliquées par-dessus les fiches saisies et générées.
// Audit du 9 décembre 2026 : chaque personnage et chaque critère croisés entre le wiki anglais
// (onepiece.fandom.com) et le wiki français (onepiece.fandom.com/fr) : catégories et fiche (infobox).
// Règle : un critère est ajouté quand les deux wikis l'indiquent (ou un seul, vérifié à la main) ;
// il est retiré quand les deux wikis le contredisent et que c'est vérifié à la main.
// Ce fichier survit à `npm run persos -- --apply` : la base générée peut être refaite sans perdre ces corrections.

import type { Hints } from './characterInfo'
import type { Tag } from './characters'

/** Premier défi du jour qui utilise les indices corrigés (les défis déjà publiés ne changent pas). */
export const HINT_FIXES_FROM = '2026-12-10'

/** Indices du mode Devine corrigés (avant le calcul des critères déduits : décès, prime, ellipse…). */
export const HINT_FIXES: Record<string, Partial<Hints>> = {
  // Première apparition : son corps zombie à Thriller Bark (chapitre 448), pas le flashback de Wano.
  ryuma: { chapter: 448, arc: 'Thriller Bark', saga: 'Thriller Bark' },
  // Primes de la Marine indiquées par les deux wikis.
  garp: { bounty: 3_000_000_000 },
  akainu: { bounty: 5_000_000_000 },
  kizaru: { bounty: 3_000_000_000 },
  fujitora: { bounty: 3_000_000_000 },
  ryokugyu: { bounty: 3_000_000_000 },
  jango: { bounty: 9_000_000 },
  // Décès indiqués par les deux wikis (ou par le wiki français, vérifié : Shaka meurt à Egghead).
  'captain-john': { dead: true },
  'victoria-cindry': { dead: true },
  oars: { dead: true },
  kumacy: { dead: true },
  shaka: { dead: true },
  ain: { gender: 'femme' },
  'charlotte-praline': { race: 'Triton / sirène' },
}

/** Premier défi du jour qui utilise les âges au décès ci-dessous (les défis déjà publiés ne changent pas). */
export const AGE_FIXES_FROM = '2026-12-11'

/**
 * Âge des personnages morts : le wiki anglais le range dans le champ « age2 » (âge au décès), que la
 * collecte ne lisait pas. Valeurs relevées le 10 décembre 2026 dans les fiches (Vivre Card, SBS ou chapitre
 * cités par le wiki). Laissés vides : Joy Boy (« environ 100 »), Momonosuke (8 ans, 28 biologiquement).
 */
export const AGE_AT_DEATH: Record<string, Partial<Hints>> = {
  ashura: { age: 56 },
  'bell-mere': { age: 30 },
  'claw-d-clover': { age: 85 },
  'fisher-tiger': { age: 48 },
  ginney: { age: 39 },
  harald: { age: 144 },
  hiluluk: { age: 68 },
  kalgara: { age: 39 },
  kanjuro: { age: 34 },
  kuina: { age: 11 },
  monet: { age: 30 },
  'mont-blanc-noland': { age: 39 },
  'nico-olvia': { age: 33 },
  oars: { age: 159 },
  oden: { age: 39 },
  orochi: { age: 54 },
  otohime: { age: 36 },
  pedro: { age: 32 },
  roger: { age: 53 },
  rosinante: { age: 26 },
  ryuma: { age: 47 },
  toki: { age: 36 },
  tom: { age: 67 },
  ushimaru: { age: 50 },
  vegapunk: { age: 65 },
  vergo: { age: 41 },
  'victoria-cindry': { age: 24 },
  xebec: { age: 43 },
  yasuie: { age: 71 },
  zephyr: { age: 74 },
}

export const TAG_FIXES: Record<string, { add?: Tag[]; remove?: Tag[] }> = {
  // Épéistes : catégorie « Swordsmen » / « Épéistes » des deux wikis.
  orochi: { add: ['epeiste', 'kaido'] }, // ancien membre de l'équipage aux Cent Bêtes (les deux wikis)
  'building-snake': { add: ['epeiste'] },
  heat: { add: ['epeiste'] },
  streusen: { add: ['epeiste', 'rocks'] }, // ancien membre des Pirates de Rocks
  tamago: { add: ['epeiste', 'zoan'] },
  holdem: { add: ['epeiste', 'wano'] },
  kuroobi: { add: ['epeiste'] },
  buffalo: { add: ['epeiste'] },
  chaka: { add: ['epeiste'] },
  lola: { add: ['epeiste'] },
  brannew: { add: ['epeiste'] },
  yamakaji: { add: ['epeiste'] },
  onigumo: { add: ['epeiste', 'zoan'] }, // SMILE (Zoan artificiel), comme les autres Gifters
  snack: { add: ['epeiste'] },
  ryuboshi: { add: ['epeiste'] },
  manboshi: { add: ['epeiste'] },
  fukurokuju: { add: ['kaido'] },
  // Fruits classés Paramecia par les deux wikis.
  luffy: { add: ['paramecia'] }, // Gomu Gomu no Mi, longtemps présenté comme Paramecia
  blamenco: { add: ['paramecia'] },
  wolf: { add: ['paramecia'] },
  'vasco-shot': { add: ['paramecia'] },
  'captain-john': { add: ['paramecia'] },
  's-snake': { add: ['paramecia'], remove: ['zoan'] }, // pouvoir du Mero Mero no Mi
  // Haki : catégories des wikis.
  yasopp: { add: ['haki-armement'] },
  speed: { add: ['haki-armement'] },
  loki: { add: ['haki-armement'] },
  aphelandra: { add: ['haki-armement'] },
  beckman: { add: ['haki-observation'] },
  'lucky-roux': { add: ['haki-observation'] },
  helmeppo: { add: ['haki-observation'] },
  kyros: { add: ['haki-observation'] },
  'douglas-bullet': { add: ['haki-rois', 'haki-armement', 'haki-observation'] },
  // Primes de la Marine (≥ 1 milliard), indiquées par les deux wikis.
  garp: { add: ['prime-1md'] },
  akainu: { add: ['prime-1md'] },
  kizaru: { add: ['prime-1md'] },
  fujitora: { add: ['prime-1md'] },
  ryokugyu: { add: ['prime-1md'] },
  // Peuples.
  'charlotte-praline': { add: ['homme-poisson'] },
  chimney: { add: ['homme-poisson'] }, // petite-fille de la sirène Kokoro (les deux wikis)
  // Personnages saisis à la main sans fiche d'indices.
  isuka: { add: ['femme'] },
  // Stussy est un clone de Miss Buckingham Stussy : c'est l'originale qui était chez Rocks.
  stussy: { remove: ['rocks'] },
}

/**
 * Sans fruit du démon : ni le wiki anglais ni le wiki français ne leur donnent de fruit (fiche et catégories).
 * Écartés volontairement, pouvoirs encore inconnus : Dragon, Rocks D. Xebec, Scopper Gaban, Figarland Shamrock.
 */
export const NO_FRUIT: string[] = [
  'rockstar', 'bonk-punch', 'building-snake', 'howling-gab', 'penguin', 'shachi', 'jean-bart', 'heat',
  'wire', 'crocus', 'thatch', 'namur', 'haruta', 'fossa', 'rakuyo', 'curiel', 'aladine', 'cabaji', 'mohji',
  'hiyori', 'sukiyaki', 'hyogoro', 'ushimaru', 'wanda', 'shishilian', 'marianne', 'babe', 'igaram',
  'helmeppo', 'momonga', 'doberman', 'bastille', 'morgan', 'saul', 'weevil', 'dellinger', 'oimo', 'kashii',
  'gloriosa', 'wang-zhi', 'wadatsumi', 'dosun', 'zeo', 'ikaros-much', 'amande', 'flampe', 'lola', 'chiffon',
  'kong', 'brannew', 'hibari', 'isuka', 'lindbergh', 'lao-g', 'kaya', 'makino', 'genzo', 'kuina', 'koshiro',
  'hannyabal', 'gion', 'tokikake', 'yamakaji', 't-bone', 'snack', 'compote', 'fukurokuju', 'fukaboshi',
  'ryuboshi', 'manboshi', 'otohime', 'shirley', 'little-oars', 'kureha', 'karoo', 'mont-blanc-noland',
  'hiluluk', 'bell-mere', 'chinjao', 'icebarg', 'laboon', 'shakuyaku', 'wiper', 'pauly', 'lilith', 'gaimon',
  'nojiko', 'doll', 'zeus', 'kalgara', 'nico-olvia', 'curly-dadan', 'marguerite', 'conis', 'victoria-cindry',
  'mont-blanc-cricket', 'johnny', 'chouchou', 'nefertari-cobra', 'gin', 'hoop-slap', 'yosaku', 'atlas',
  'tom', 'chimney', 'shaka', 'demalo-black', 'kokoro', 'york', 'gerd', 'pappug', 'oars', 'sadi', 'duval',
  'harald', 'porche', 'sora', 'koza', 'gan-forr', 'meuh-meuh', 'ginney', 'charlotte-praline', 'hattori',
  'vito', 'hogback', 'aisa', 'riku', 'aphelandra', 'rika', 'kumacy', 'bogart', 'patty', 'ishilly', 'gedatsu',
  'laki', 'claw-d-clover', 'whitey-bay', 'richie', 'heracles', 'saint-rosward-charlos', 'mocha', 'zunesh',
  'merry', 'portgas-d-rouge', 'gonbe', 'manjaro', 'toto', 'ripley', 'yokozuna', 'edison', 'yorki',
  'chadros-higelyges', 'bubblegum', 'uk', 'pomp', 'boogie', 'dive', 'mosh', 'ikkaku', 'clione', 'yomo',
]
