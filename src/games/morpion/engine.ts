// Règles du morpion à critères. Aucun lien avec l'affichage ni le réseau :
// l'hôte applique les actions ici et envoie l'état obtenu à son ami.

import { characterById, characters, type Tag } from '../../data/characters'

export const CRITERIA: Record<Tag, string> = {
  chapeau: 'Équipage du Chapeau de paille',
  roger: 'Équipage de Roger',
  'barbe-blanche': 'Équipage de Barbe Blanche',
  'big-mom': 'Équipage de Big Mom',
  kaido: 'Équipage aux Cent Bêtes',
  'barbe-noire': 'Équipage de Barbe Noire',
  roux: 'Équipage du Roux',
  heart: 'Équipage du Heart',
  kid: 'Équipage de Kid',
  donquixote: 'Famille Donquixote',
  baroque: 'Baroque Works',
  cp9: 'CP9',
  marine: 'Marine (ancien ou actuel)',
  revo: 'Armée révolutionnaire',
  'cross-guild': 'Cross Guild',
  rocks: 'Pirates de Rocks',
  vinsmoke: 'Famille Vinsmoke',
  soleil: 'Pirates du Soleil',
  'grande-flotte': 'Grande flotte du Chapeau de paille',
  corsaire: 'Grand Corsaire (ancien ou actuel)',
  yonko: 'Empereur (ancien ou actuel)',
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

/** Critères qui existent mais ne sortent pas dans les grilles : trop peu de personnages (famille de 7). */
export const GRID_EXCLUDED: Tag[] = ['vinsmoke']

const FRUIT_TAGS: Tag[] = ['paramecia', 'zoan', 'logia', 'sans-fruit']
// Critères très larges : un seul par grille, sinon ils reviennent tout le temps.
const BROAD_TAGS: Tag[] = ['haki-rois', 'prime-1md', 'paramecia', 'sans-fruit', 'haki-armement', 'haki-observation', 'prime-500m', 'apres-ellipse']
const MAX_HARD_CELLS = 2 // cases n'ayant qu'une seule bonne réponse

/**
 * Niveau d'une grille.
 * - facile : chaque case a au moins 2 réponses parmi les personnages connus (niveaux facile et moyen).
 * - normal : la grille habituelle.
 * - expert : chaque case a au plus 4 réponses, et peu parmi les personnages connus.
 * Toute bonne réponse reste acceptée, quel que soit son niveau.
 */
export type GridLevel = 'facile' | 'normal' | 'expert'
export const GRID_LEVELS: { id: GridLevel; label: string }[] = [
  { id: 'facile', label: 'Facile' },
  { id: 'normal', label: 'Normal' },
  { id: 'expert', label: 'Expert' },
]
const known = characters.filter((c) => c.difficulty === 'facile' || c.difficulty === 'moyen')
const countIn = (pool: typeof characters, row: Tag, col: Tag) => pool.filter((c) => c.tags.includes(row) && c.tags.includes(col)).length

export type Seat = 'X' | 'O'
export const other = (s: Seat): Seat => (s === 'X' ? 'O' : 'X')

export interface Cell {
  owner: Seat | null
  characterId?: string
}

export type LastEvent =
  | { kind: 'ok'; by: Seat; cell: number; characterId: string }
  | { kind: 'wrong'; by: Seat; cell: number; characterId: string }
  | { kind: 'pass' | 'timeout'; by: Seat }

export interface MorpionState {
  level?: GridLevel
  rows: Tag[]
  cols: Tag[]
  cells: Cell[]
  turn: Seat
  turnId: number // change à chaque changement de tour (sert au chrono)
  starter: Seat
  winner: Seat | 'draw' | null
  winLine: number[] | null
  used: string[]
  last: LastEvent | null
  names: Record<Seat, string>
  score: Record<Seat, number>
}

export type Action =
  | { kind: 'play'; cell: number; characterId: string }
  | { kind: 'pass' }
  | { kind: 'timeout'; turnId: number }

export function matches(characterId: string, row: Tag, col: Tag): boolean {
  const c = characterById.get(characterId)
  return !!c && c.tags.includes(row) && c.tags.includes(col)
}

export function answersFor(row: Tag, col: Tag): number {
  return characters.filter((c) => c.tags.includes(row) && c.tags.includes(col)).length
}

export type Rand = () => number

/** Hasard reproductible : la même graine donne toujours la même suite (grille du jour). */
export function seededRandom(seed: string): Rand {
  let h = 1779033703 ^ seed.length
  for (let i = 0; i < seed.length; i++) {
    h = Math.imul(h ^ seed.charCodeAt(i), 3432918353)
    h = (h << 13) | (h >>> 19)
  }
  let a = h >>> 0
  return () => {
    // mulberry32
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export function shuffle<T>(list: T[], rand: Rand): T[] {
  const a = [...list]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

/** Tire 3 critères en ligne et 3 en colonne : chaque case a au moins une bonne réponse, et au plus MAX_HARD_CELLS n'en ont qu'une. */
export function generateGrid(rand: Rand = Math.random, level: GridLevel = 'normal'): { rows: Tag[]; cols: Tag[] } {
  // Ce qu'une case doit respecter pour ce niveau.
  const cellOk = (r: Tag, c: Tag) => {
    const n = answersFor(r, c)
    if (n < 1) return false
    if (level === 'facile') return countIn(known, r, c) >= 2
    if (level === 'expert') return n <= 4 && countIn(known, r, c) <= 2
    return true
  }
  const all = (Object.keys(CRITERIA) as Tag[]).filter((t) => !GRID_EXCLUDED.includes(t))
  const count = (list: Tag[], among: Tag[]) => list.filter((t) => among.includes(t)).length
  for (let attempt = 0; attempt < 5000; attempt++) {
    // On tire 3 critères, puis on cherche ceux qui croisent bien les trois.
    const rows = shuffle(all, rand).slice(0, 3)
    if (count(rows, FRUIT_TAGS) > 1 || count(rows, BROAD_TAGS) > 1) continue
    const candidates = shuffle(all.filter((t) => !rows.includes(t) && rows.every((r) => cellOk(r, t))), rand)
    const cols: Tag[] = []
    for (const t of candidates) {
      const grid = [...rows, ...cols]
      // Au plus deux critères de fruit dans toute la grille, sinon elle devient trop pauvre.
      if (FRUIT_TAGS.includes(t) && count(grid, FRUIT_TAGS) >= 2) continue
      if (BROAD_TAGS.includes(t) && count(grid, BROAD_TAGS) >= 1) continue
      cols.push(t)
      if (cols.length === 3) break
    }
    if (cols.length < 3) continue
    const hard = rows.flatMap((r) => cols.map((c) => answersFor(r, c))).filter((n) => n === 1).length
    if (level !== 'expert' && hard > MAX_HARD_CELLS) continue
    // Les critères d'équipage tombent tantôt en ligne, tantôt en colonne.
    return rand() < 0.5 ? { rows, cols } : { rows: cols, cols: rows }
  }
  throw new Error('Impossible de générer une grille : la base de personnages est trop petite.')
}

const LINES = [
  [0, 1, 2], [3, 4, 5], [6, 7, 8],
  [0, 3, 6], [1, 4, 7], [2, 5, 8],
  [0, 4, 8], [2, 4, 6],
]

function findWinner(cells: Cell[]): { winner: Seat; line: number[] } | null {
  for (const line of LINES) {
    const [a, b, c] = line.map((i) => cells[i].owner)
    if (a && a === b && b === c) return { winner: a, line }
  }
  return null
}

export function newGame(names: Record<Seat, string>, starter: Seat, score: Record<Seat, number> = { X: 0, O: 0 }, level: GridLevel = 'normal'): MorpionState {
  const { rows, cols } = generateGrid(Math.random, level)
  return {
    level,
    rows,
    cols,
    cells: Array.from({ length: 9 }, () => ({ owner: null })),
    turn: starter,
    turnId: 1,
    starter,
    winner: null,
    winLine: null,
    used: [],
    last: null,
    names,
    score,
  }
}

/** Partie suivante : nouvelle grille, l'autre joueur commence, le score est conservé. */
export function rematch(state: MorpionState): MorpionState {
  return newGame(state.names, other(state.starter), state.score, state.level ?? 'normal')
}

/** Applique l'action d'un joueur. Renvoie l'état inchangé si l'action n'est pas permise. */
export function apply(state: MorpionState, action: Action, by: Seat): MorpionState {
  if (state.winner || by !== state.turn) return state
  const nextTurn = { turn: other(state.turn), turnId: state.turnId + 1 }

  if (action.kind === 'pass') return { ...state, ...nextTurn, last: { kind: 'pass', by } }
  if (action.kind === 'timeout') {
    if (action.turnId !== state.turnId) return state
    return { ...state, ...nextTurn, last: { kind: 'timeout', by } }
  }

  const { cell, characterId } = action
  if (cell < 0 || cell > 8 || state.cells[cell].owner || state.used.includes(characterId) || !characterById.has(characterId)) {
    return state
  }

  const ok = matches(characterId, state.rows[Math.floor(cell / 3)], state.cols[cell % 3])
  if (!ok) return { ...state, ...nextTurn, last: { kind: 'wrong', by, cell, characterId } }

  const cells = state.cells.map((c, i) => (i === cell ? { owner: by, characterId } : c))
  const used = [...state.used, characterId]
  const win = findWinner(cells)
  const full = cells.every((c) => c.owner)
  const winner = win ? win.winner : full ? 'draw' : null
  const score = win ? { ...state.score, [win.winner]: state.score[win.winner] + 1 } : state.score

  return {
    ...state,
    ...(winner ? {} : nextTurn),
    cells,
    used,
    winner,
    winLine: win?.line ?? null,
    score,
    last: { kind: 'ok', by, cell, characterId },
  }
}
