// Devine le personnage : un personnage mystère, et pour chaque proposition des indices qui le
// comparent au mystère (genre, groupe, fruit, Haki, prime, taille, origine, race, âge, statut,
// apparition). Des indices bonus sur le mystère se dévoilent au fil des erreurs.
// Solo (grille du jour ou au hasard) ou à deux, chacun son tour : le premier qui trouve gagne.

import { characterById, characters, type Character, type Tag } from '../../data/characters'
import { withoutSpoilers } from '../../core/spoiler'
import { CRITERIA, seededRandom, type GridLevel, type Rand, type Seat } from '../morpion/engine'

export const SOLO_GUESSES = 8
export const DUO_MAX_GUESSES = 20 // au-delà : match nul

/** Personnages jouables : ceux qui ont des indices et une photo. */
export const guessable = characters.filter((c) => c.hints && c.image)

/** Personnages mystères selon le niveau : les plus connus en facile, les plus pointus en expert. */
export function mysteryPool(level: GridLevel, spoilers = true): Character[] {
  const ok: Record<GridLevel, string[]> = { facile: ['facile'], normal: ['facile', 'moyen'], expert: ['difficile', 'expert'] }
  return withoutSpoilers(guessable.filter((c) => c.difficulty && ok[level].includes(c.difficulty)), spoilers)
}

export function pickMystery(level: GridLevel, rand: Rand = Math.random, spoilers = true): string {
  const pool = mysteryPool(level, spoilers)
  return pool[Math.floor(rand() * pool.length)].id
}

export const dailyMystery = (day: string) => pickMystery('normal', seededRandom(`devine:${day}`), false)

// ─── Indices ──────────────────────────────────────────────────────────────────────────────

/** vert = identique, orange = proche, rouge = différent, gris = inconnu pour l'un des deux. */
export type Verdict = 'ok' | 'near' | 'no' | 'unknown'
export interface Clue {
  key: string
  label: string
  value: string
  verdict: Verdict
  arrow?: 'up' | 'down' // le mystère est plus haut / plus bas
}

// Groupes : les tags d'équipage et d'organisation.
const GROUP_TAGS: Tag[] = ['chapeau', 'roger', 'barbe-blanche', 'big-mom', 'kaido', 'barbe-noire', 'roux', 'heart', 'kid', 'donquixote', 'baroque', 'cp9', 'marine', 'revo', 'cross-guild', 'rocks', 'vinsmoke', 'soleil', 'grande-flotte']
const SHORT_GROUP: Partial<Record<Tag, string>> = {
  chapeau: 'Chapeau de paille', roger: 'Roger', 'barbe-blanche': 'Barbe Blanche', 'big-mom': 'Big Mom', kaido: 'Kaido',
  'barbe-noire': 'Barbe Noire', roux: 'Le Roux', heart: 'Heart', kid: 'Kid', donquixote: 'Donquixote', baroque: 'Baroque Works',
  cp9: 'CP9', marine: 'Marine', revo: 'Révolutionnaires', 'cross-guild': 'Cross Guild', rocks: 'Rocks', vinsmoke: 'Vinsmoke',
  soleil: 'Soleil', 'grande-flotte': 'Grande flotte',
}
const groupsOf = (c: Character) => GROUP_TAGS.filter((t) => c.tags.includes(t))

function compareSets(a: string[], b: string[]): Verdict {
  if (a.length === b.length && a.every((x) => b.includes(x))) return 'ok'
  return a.some((x) => b.includes(x)) ? 'near' : 'no'
}

function compareNumbers(guess: number | null, mystery: number | null, nearRatio: number): Pick<Clue, 'verdict' | 'arrow'> {
  if (guess === null || mystery === null) return { verdict: 'unknown' }
  if (guess === mystery) return { verdict: 'ok' }
  const near = Math.abs(guess - mystery) <= nearRatio * Math.max(guess, mystery)
  return { verdict: near ? 'near' : 'no', arrow: mystery > guess ? 'up' : 'down' }
}

const berrys = (n: number) =>
  n >= 1e9 ? `${(n / 1e9).toLocaleString('fr-FR', { maximumFractionDigits: 2 })} Md` : n >= 1e6 ? `${(n / 1e6).toLocaleString('fr-FR', { maximumFractionDigits: 1 })} M` : n.toLocaleString('fr-FR')

const HAKI_SHORT = { observation: 'Obs.', armement: 'Arm.', rois: 'Rois' } as const

export function clues(guessId: string, mysteryId: string): Clue[] {
  const g = characterById.get(guessId)!
  const m = characterById.get(mysteryId)!
  const gh = g.hints!
  const mh = m.hints!
  const out: Clue[] = []

  out.push({ key: 'gender', label: 'Genre', value: gh.gender ? (gh.gender === 'homme' ? 'Homme' : 'Femme') : '?', verdict: !gh.gender || !mh.gender ? 'unknown' : gh.gender === mh.gender ? 'ok' : 'no' })

  const gg = groupsOf(g)
  const mg = groupsOf(m)
  out.push({
    key: 'group',
    label: 'Groupe',
    value: gg.length ? gg.slice(0, 2).map((t) => SHORT_GROUP[t] ?? CRITERIA[t]).join(', ') + (gg.length > 2 ? '…' : '') : 'Aucun',
    verdict: compareSets(gg, mg),
  })

  const zoan = (f: string | null) => !!f && f.startsWith('Zoan')
  out.push({
    key: 'fruit',
    label: 'Fruit',
    value: gh.fruit ?? '?',
    verdict: !gh.fruit || !mh.fruit ? 'unknown' : gh.fruit === mh.fruit ? 'ok' : zoan(gh.fruit) && zoan(mh.fruit) ? 'near' : 'no',
  })

  out.push({
    key: 'haki',
    label: 'Haki',
    value: gh.haki ? gh.haki.map((h) => HAKI_SHORT[h]).join(' ') : '?',
    verdict: !gh.haki || !mh.haki ? 'unknown' : compareSets(gh.haki, mh.haki),
  })

  out.push({ key: 'bounty', label: 'Prime', value: gh.bounty === null ? '?' : berrys(gh.bounty), ...compareNumbers(gh.bounty, mh.bounty, 0.25) })
  out.push({ key: 'height', label: 'Taille', value: gh.height === null ? '?' : `${gh.height} cm`, ...compareNumbers(gh.height, mh.height, 0.1) })
  out.push({ key: 'sea', label: 'Origine', value: gh.sea ?? '?', verdict: !gh.sea || !mh.sea ? 'unknown' : gh.sea === mh.sea ? 'ok' : 'no' })

  // Race : « Cyborg / Humain » et « Humain » se recoupent (proche).
  const races = (r: string | null | undefined) => (r ? r.split(/\s*\/\s*/) : null)
  const gr = races(gh.race)
  const mr = races(mh.race)
  out.push({ key: 'race', label: 'Race', value: gh.race ?? '?', verdict: !gr || !mr ? 'unknown' : compareSets(gr, mr) })
  out.push({ key: 'age', label: 'Âge', value: gh.age == null ? '?' : `${gh.age} ans`, ...compareNumbers(gh.age ?? null, mh.age ?? null, 0.15) })
  out.push({ key: 'status', label: 'Statut', value: gh.dead ? 'Décédé' : 'En vie', verdict: gh.dead === mh.dead ? 'ok' : 'no' })

  const arc = compareNumbers(gh.chapter, mh.chapter, 0)
  out.push({
    key: 'arc',
    label: 'Apparition',
    value: gh.arc ?? (gh.chapter ? `ch. ${gh.chapter}` : '?'),
    verdict: arc.verdict === 'unknown' ? 'unknown' : gh.arc && gh.arc === mh.arc ? 'ok' : gh.saga && gh.saga === mh.saga ? 'near' : 'no',
    arrow: gh.arc && gh.arc === mh.arc ? undefined : arc.arrow,
  })
  return out
}

// ─── Indices bonus ────────────────────────────────────────────────────────────────────────

/** Après combien de propositions ratées chaque indice bonus se dévoile. */
export const BONUS_AFTER = [3, 5, 7] as const

export interface Bonus {
  after: number
  label: string
  value: string | null // null : pas encore dévoilé
}

/**
 * Indices sur le mystère lui-même, dévoilés au fil des erreurs : la saga de sa première apparition,
 * son fruit du démon, puis l'initiale de son nom. Ce sont des faits de la base, jamais inventés.
 */
export function bonusHints(mysteryId: string, misses: number): Bonus[] {
  const m = characterById.get(mysteryId)!
  const h = m.hints!
  const facts: [string, string][] = [
    ['Saga d’apparition', h.saga ?? (h.chapter ? `chapitre ${h.chapter}` : 'inconnue')],
    ['Fruit du démon', h.fruit === null ? 'inconnu' : h.fruit === 'Aucun' ? 'aucun' : h.fruit],
    ['Initiale du nom', m.name.trim()[0].toUpperCase()],
  ]
  return facts.map(([label, value], i) => ({ after: BONUS_AFTER[i], label, value: misses >= BONUS_AFTER[i] ? value : null }))
}

// ─── Partie à deux ────────────────────────────────────────────────────────────────────────

export interface DevineState {
  game: 'devine'
  mysteryId: string
  level: GridLevel
  guesses: { by: Seat; id: string }[]
  turn: Seat
  turnId: number
  starter: Seat
  winner: Seat | 'draw' | null
  names: Record<Seat, string>
  score: Record<Seat, number>
  last: { kind: 'pass' | 'timeout'; by: Seat } | null
  gid?: string
  /** Partie classée : le serveur garde le mystère (mysteryId vide) et envoie les indices déjà calculés. */
  hidden?: { clues: Clue[][]; bonus: Bonus[] }
}

export type DevineAction = { kind: 'guess'; characterId: string } | { kind: 'pass' } | { kind: 'timeout'; turnId: number }

const other = (s: Seat): Seat => (s === 'X' ? 'O' : 'X')

export function newDevine(names: Record<Seat, string>, starter: Seat, level: GridLevel, score: Record<Seat, number> = { X: 0, O: 0 }): DevineState {
  return { game: 'devine', gid: crypto.randomUUID(), mysteryId: pickMystery(level), level, guesses: [], turn: starter, turnId: 1, starter, winner: null, names, score, last: null }
}

export const rematchDevine = (s: DevineState) => newDevine(s.names, other(s.starter), s.level, s.score)

/**
 * Ce que le serveur envoie aux joueurs d'une partie classée : tant que personne n'a trouvé, le mystère
 * n'est pas dans les données, seulement les indices de chaque proposition et les indices bonus dévoilés.
 */
export function publicDevine(s: DevineState): DevineState {
  if (s.winner) return s
  return { ...s, mysteryId: '', hidden: { clues: s.guesses.map((g) => clues(g.id, s.mysteryId)), bonus: bonusHints(s.mysteryId, s.guesses.length) } }
}

export function applyDevine(s: DevineState, action: DevineAction, by: Seat): DevineState {
  if (s.winner || by !== s.turn) return s
  const next = { turn: other(s.turn), turnId: s.turnId + 1 }
  if (action.kind === 'pass') return { ...s, ...next, last: { kind: 'pass', by } }
  if (action.kind === 'timeout') return action.turnId === s.turnId ? { ...s, ...next, last: { kind: 'timeout', by } } : s
  const c = characterById.get(action.characterId)
  if (!c?.hints || s.guesses.some((g) => g.id === c.id)) return s
  const guesses = [...s.guesses, { by, id: c.id }]
  if (c.id === s.mysteryId) return { ...s, guesses, winner: by, score: { ...s.score, [by]: s.score[by] + 1 }, last: null }
  if (guesses.length >= DUO_MAX_GUESSES) return { ...s, guesses, winner: 'draw', last: null }
  return { ...s, ...next, guesses, last: null }
}
