// Bingo : une carte de 9 critères et un paquet de personnages tirés un par un.
// On pose chaque personnage sur une case dont il remplit le critère, ou on passe.
// Une erreur coûte la carte posée et la suivante. Solo : remplir la carte avant la fin du paquet.
// À deux : chacun sa carte (mêmes critères), un paquet commun, chacun son tour ; le premier qui remplit
// sa carte gagne, sinon celui qui a rempli le plus de cases quand le paquet est vide.

import { characterById, characters, type Character, type Tag } from '../../data/characters'
import { CRITERIA, GRID_EXCLUDED, GRID_THEMES, type GridTheme } from '../../core/criteria'
import { perfectMatching } from '../../core/matching'
import { seededRandom, shuffle, type Rand } from '../../core/random'
import type { GridLevel, Seat } from '../morpion/engine'
import { withoutSpoilers } from '../../core/spoiler'

export const SOLO_DECK = 16
/** Paquet solo selon la taille de la carte (3×3, 4×4, 5×5). */
export const SOLO_DECKS: Record<number, number> = { 3: SOLO_DECK, 4: 26, 5: 38 }
export const SIDES = [3, 4, 5] as const
export const DUO_DECK = 30

/** Personnages du paquet selon le niveau : les plus connus en facile, tout le monde en expert. */
function deckPool(level: GridLevel, spoilers: boolean): Character[] {
  const ok: Record<GridLevel, string[]> = {
    facile: ['facile', 'moyen'],
    normal: ['facile', 'moyen', 'difficile'],
    expert: ['facile', 'moyen', 'difficile', 'expert'],
  }
  return withoutSpoilers(characters.filter((c) => c.image && c.difficulty && ok[level].includes(c.difficulty)), spoilers)
}

// Critères très larges : deux au plus par carte, sinon presque tout le paquet tombe dedans.
const BROAD: Tag[] = ['sans-fruit', 'paramecia', 'haki-armement', 'haki-observation', 'apres-ellipse', 'marine', 'prime-500m', 'femme']

export function matchesCriterion(characterId: string, tag: Tag): boolean {
  return !!characterById.get(characterId)?.tags.includes(tag)
}

/** Vrai si on peut remplir toutes les cases avec des personnages différents du paquet. */
export function solvable(criteria: Tag[], deck: string[]): boolean {
  return perfectMatching(criteria.map((t) => deck.filter((id) => matchesCriterion(id, t)))) !== null
}

/** Tire une carte et un paquet qui permet de la remplir entièrement (en jouant parfaitement). */
/** theme : critères choisis en priorité (carte à thème), puis complétés par les autres. */
export function generateBingo(rand: Rand, level: GridLevel, size: number, count = 9, spoilers = true, theme: readonly Tag[] = []): { criteria: Tag[]; deck: string[] } {
  for (let i = 0; i < 50; i++) {
    const b = drawBingo(rand, level, size, count, spoilers, theme)
    if (b.criteria.length === count && solvable(b.criteria, b.deck)) return b
  }
  return drawBingo(rand, level, size, count, spoilers, theme)
}

/** Tire `count` critères et un paquet où chaque critère a au moins `perCriterion` personnages. */
function drawBingo(rand: Rand, level: GridLevel, size: number, count: number, spoilers: boolean, theme: readonly Tag[] = []): { criteria: Tag[]; deck: string[] } {
  const pool = shuffle(deckPool(level, spoilers), rand)
  // Grandes cartes : une réponse garantie par critère (le paquet reste à sa taille), le reste au hasard.
  const perCriterion = count > 9 ? 1 : size >= DUO_DECK ? 4 : 2
  const eligible = (Object.keys(CRITERIA) as Tag[]).filter((t) => !GRID_EXCLUDED.includes(t) && pool.filter((c) => c.tags.includes(t)).length >= perCriterion + 2)
  const tags = theme.length
    ? [...shuffle(eligible.filter((t) => theme.includes(t)), rand), ...shuffle(eligible.filter((t) => !theme.includes(t)), rand)]
    : shuffle(eligible, rand)
  const criteria: Tag[] = []
  for (const t of tags) {
    if (criteria.length === count) break
    // Deux critères larges au plus sur une carte 3×3 ; un peu plus sur les grandes cartes.
    if (BROAD.includes(t) && criteria.filter((c) => BROAD.includes(c)).length >= Math.max(2, Math.ceil(count / 5))) continue
    criteria.push(t)
  }

  const deck: string[] = []
  for (const t of criteria) {
    const have = deck.filter((id) => matchesCriterion(id, t)).length
    const extra = pool.filter((c) => c.tags.includes(t) && !deck.includes(c.id)).slice(0, Math.max(0, perCriterion - have))
    deck.push(...extra.map((c) => c.id))
  }
  for (const c of pool) {
    if (deck.length >= size) break
    if (!deck.includes(c.id)) deck.push(c.id)
  }
  return { criteria, deck: shuffle(deck, rand) }
}

// ─── État de la partie (solo et à deux) ───────────────────────────────────────────────────

export type BingoEvent =
  | { kind: 'ok' | 'wrong'; by: Seat; cell: number; characterId: string }
  | { kind: 'pass' | 'timeout'; by: Seat; characterId: string }

export interface BingoState {
  game: 'bingo'
  level: GridLevel
  criteria: Tag[]
  deck: string[]
  pos: number // carte en cours dans le paquet
  cards: Record<Seat, (string | null)[]>
  solo: boolean
  daily: string | null
  turn: Seat
  turnId: number
  starter: Seat
  winner: Seat | 'draw' | null
  names: Record<Seat, string>
  score: Record<Seat, number>
  last: BingoEvent | null
  /** Erreurs de chaque joueur (absent dans les parties d'avant). */
  wrongs?: Record<Seat, number>
  /** Identifiant unique de la partie (pour ne la compter qu'une fois dans le profil). */
  gid?: string
  /** Côté de la carte (3 par défaut ; 4 ou 5 en solo). */
  side?: number
  /** Solo au hasard : carte à thème, chrono (facultatif). */
  theme?: GridTheme
  startedAt?: number
  endedAt?: number
  /** Solo : coups joués (case posée, ou -1 pour passer), rejoués par le serveur pour vérifier un score du jour. */
  log?: number[]
}

export type BingoAction = { kind: 'place'; cell: number } | { kind: 'pass' } | { kind: 'timeout'; turnId: number }

const other = (s: Seat): Seat => (s === 'X' ? 'O' : 'X')
const empty = (n = 9) => Array<string | null>(n).fill(null)
export const sideOf = (s: Pick<BingoState, 'side'>) => s.side ?? 3
export const filled = (card: (string | null)[]) => card.filter(Boolean).length
export const currentCard = (s: BingoState): string | null => (s.pos < s.deck.length ? s.deck[s.pos] : null)
export const cardsLeft = (s: BingoState) => Math.max(0, s.deck.length - s.pos)

export function newBingoSolo(level: GridLevel, daily: string | null = null, side = 3, opts: { theme?: GridTheme; timed?: boolean; now?: number } = {}): BingoState {
  const rand = daily ? seededRandom(`bingo:${daily}`) : Math.random
  const n = daily ? 3 : side // le bingo du jour reste en 3×3 (même défi pour tout le monde)
  const theme = !daily && opts.theme && opts.theme !== 'tous' ? opts.theme : undefined
  const { criteria, deck } = generateBingo(rand, daily ? 'normal' : level, SOLO_DECKS[n] ?? SOLO_DECK, n * n, !daily, theme ? GRID_THEMES[theme].tags : [])
  return {
    ...(n !== 3 ? { side: n } : {}),
    ...(theme ? { theme } : {}),
    ...(!daily && opts.timed ? { startedAt: opts.now ?? Date.now() } : {}),
    game: 'bingo', level: daily ? 'normal' : level, criteria, deck, pos: 0, cards: { X: empty(n * n), O: empty(n * n) }, solo: true, daily, gid: daily ? `bingo:jour:${daily}` : `bingo:${crypto.randomUUID()}`, wrongs: { X: 0, O: 0 },
    turn: 'X', turnId: 1, starter: 'X', winner: null, names: { X: 'Toi', O: '' }, score: { X: 0, O: 0 }, last: null,
  }
}

export function newBingo(names: Record<Seat, string>, starter: Seat, level: GridLevel, score: Record<Seat, number> = { X: 0, O: 0 }): BingoState {
  const { criteria, deck } = generateBingo(Math.random, level, DUO_DECK)
  return { game: 'bingo', gid: crypto.randomUUID(), wrongs: { X: 0, O: 0 }, level, criteria, deck, pos: 0, cards: { X: empty(), O: empty() }, solo: false, daily: null, turn: starter, turnId: 1, starter, winner: null, names, score, last: null }
}

export const rematchBingo = (s: BingoState) => newBingo(s.names, other(s.starter), s.level, s.score)

/** Fin de partie : carte pleine, ou paquet vide. En solo, `winner` vaut 'X' si la carte est pleine. */
function settle(s: BingoState, by: Seat): BingoState {
  const full = filled(s.cards[by]) === s.criteria.length
  if (s.solo) return full || s.pos >= s.deck.length ? { ...s, winner: full ? 'X' : 'draw' } : s
  let winner: BingoState['winner'] = null
  if (full) winner = by
  else if (s.pos >= s.deck.length) {
    const x = filled(s.cards.X)
    const o = filled(s.cards.O)
    winner = x === o ? 'draw' : x > o ? 'X' : 'O'
  }
  if (!winner) return { ...s, turn: other(s.turn), turnId: s.turnId + 1 }
  return { ...s, winner, score: winner === 'draw' ? s.score : { ...s.score, [winner]: s.score[winner] + 1 } }
}

export function applyBingo(s: BingoState, action: BingoAction, by: Seat): BingoState {
  const next = step(s, action, by)
  if (next === s || !s.solo) return next
  return { ...next, log: [...(s.log ?? []), action.kind === 'place' ? action.cell : -1] }
}

function step(s: BingoState, action: BingoAction, by: Seat): BingoState {
  const id = currentCard(s)
  if (s.winner || by !== s.turn || !id) return s
  const turnId = s.turnId + (s.solo ? 1 : 0) // en solo, turnId sert juste à rejouer l'animation de la carte
  if (action.kind === 'timeout') {
    if (action.turnId !== s.turnId) return s
    return settle({ ...s, pos: s.pos + 1, turnId, last: { kind: 'timeout', by, characterId: id } }, by)
  }
  if (action.kind === 'pass') return settle({ ...s, pos: s.pos + 1, turnId, last: { kind: 'pass', by, characterId: id } }, by)
  const { cell } = action
  if (!Number.isInteger(cell) || cell < 0 || cell >= s.criteria.length || s.cards[by][cell]) return s
  if (!matchesCriterion(id, s.criteria[cell])) {
    // Erreur : la carte est perdue, et la suivante aussi.
    const wrongs = { X: s.wrongs?.X ?? 0, O: s.wrongs?.O ?? 0 }
    wrongs[by]++
    return settle({ ...s, pos: s.pos + 2, turnId, wrongs, last: { kind: 'wrong', by, cell, characterId: id } }, by)
  }
  const card = [...s.cards[by]]
  card[cell] = id
  return settle({ ...s, pos: s.pos + 1, turnId, cards: { ...s.cards, [by]: card }, last: { kind: 'ok', by, cell, characterId: id } }, by)
}

/** Lignes complètes d'une carte (lignes, colonnes et les deux diagonales). */
export function completeLines(card: (string | null)[], side: number): number {
  const idx = Array.from({ length: side }, (_, i) => i)
  const lines = [
    ...idx.map((r) => idx.map((c) => r * side + c)),
    ...idx.map((c) => idx.map((r) => r * side + c)),
    idx.map((i) => i * side + i),
    idx.map((i) => i * side + side - 1 - i),
  ]
  return lines.filter((l) => l.every((i) => card[i])).length
}
