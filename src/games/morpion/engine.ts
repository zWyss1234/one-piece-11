// Règles du morpion à critères. Aucun lien avec l'affichage ni le réseau :
// l'hôte applique les actions ici et envoie l'état obtenu à son ami.

import { characterById, characters, type Tag } from '../../data/characters'
import { withoutSpoilers } from '../../core/spoiler'
import { BROAD_TAGS, CRITERIA, FRUIT_TAGS, GRID_EXCLUDED, gridSolution } from '../../core/criteria'
import { seededRandom, shuffle, type Rand } from '../../core/random'

// Réexportés pour les modes qui les importaient d'ici.
export { CRITERIA, GRID_EXCLUDED, seededRandom, shuffle, type Rand }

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
  | { kind: 'ok'; by: Seat; cell: number; characterId: string; stole?: boolean }
  | { kind: 'wrong'; by: Seat; cell: number; characterId: string; stole?: boolean }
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
  gid?: string
  wrongs?: Record<Seat, number>
  /**
   * Mode conquête : on peut prendre une case de l'adversaire en citant un autre personnage valable.
   * Nombre de prises limité par joueur ; une case prise est verrouillée (personne ne peut la reprendre).
   */
  conquest?: { left: Record<Seat, number>; locked: number[] }
}

/** Prises par joueur et par partie en mode conquête. */
export const STEALS = 2

/** Une case que `by` peut tenter de prendre à l'adversaire. */
export function canSteal(s: MorpionState, cell: number, by: Seat): boolean {
  const c = s.cells[cell]
  return !!s.conquest && !!c?.owner && c.owner !== by && s.conquest.left[by] > 0 && !s.conquest.locked.includes(cell)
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

/**
 * Tire 3 critères en ligne et 3 en colonne : chaque case a au moins une bonne réponse, au plus
 * MAX_HARD_CELLS n'en ont qu'une, et la grille entière se remplit avec 9 personnages différents.
 */
/** `spoilers` : la grille doit pouvoir se remplir sans personnage apparu après le dernier chapitre lu. */
/** theme : critères imposés pour les trois lignes (grille à thème), sinon tous les critères. */
export function generateGrid(rand: Rand = Math.random, level: GridLevel = 'normal', spoilers = false, relaxed = false, theme: readonly Tag[] = []): { rows: Tag[]; cols: Tag[] } {
  const pool = withoutSpoilers(characters, spoilers)
  // Ce qu'une case doit respecter pour ce niveau.
  // Avec l'anti-spoiler, on ne compte que les personnages autorisés.
  const cellOk = (r: Tag, c: Tag) => {
    const n = spoilers ? countIn(pool, r, c) : answersFor(r, c)
    if (n < 1) return false
    if (relaxed) return true
    if (level === 'facile') return countIn(known, r, c) >= 2
    if (level === 'expert') return n <= 4 && countIn(known, r, c) <= 2
    return true
  }
  const all = (Object.keys(CRITERIA) as Tag[]).filter((t) => !GRID_EXCLUDED.includes(t))
  const count = (list: Tag[], among: Tag[]) => list.filter((t) => among.includes(t)).length
  for (let attempt = 0; attempt < 5000; attempt++) {
    // On tire 3 critères, puis on cherche ceux qui croisent bien les trois.
    const rows = shuffle(theme.length ? all.filter((t) => theme.includes(t)) : all, rand).slice(0, 3)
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
    const hard = rows.flatMap((r) => cols.map((c) => (spoilers ? countIn(pool, r, c) : answersFor(r, c)))).filter((n) => n === 1).length
    if (!relaxed && level !== 'expert' && hard > MAX_HARD_CELLS) continue
    // Chaque case a une réponse, mais il faut aussi pouvoir tout remplir avec 9 personnages différents.
    if (!gridSolution(rows, cols, pool)) continue
    // Les critères d'équipage tombent tantôt en ligne, tantôt en colonne (le thème reste en ligne).
    if (theme.length) return { rows, cols }
    return rand() < 0.5 ? { rows, cols } : { rows: cols, cols: rows }
  }
  // Tout début de l'histoire (anti-spoiler très tôt) : on assouplit le niveau avant de renoncer.
  if (spoilers && !relaxed) return generateGrid(rand, level, spoilers, true, theme)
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

export function newGame(names: Record<Seat, string>, starter: Seat, score: Record<Seat, number> = { X: 0, O: 0 }, level: GridLevel = 'normal', conquest = false): MorpionState {
  const { rows, cols } = generateGrid(Math.random, level, true)
  return {
    ...(conquest ? { conquest: { left: { X: STEALS, O: STEALS }, locked: [] } } : {}),
    gid: crypto.randomUUID(),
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
  return newGame(state.names, other(state.starter), state.score, state.level ?? 'normal', !!state.conquest)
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
  if (!Number.isInteger(cell) || cell < 0 || cell > 8 || state.used.includes(characterId) || !characterById.has(characterId)) return state
  const stole = !!state.cells[cell].owner
  if (stole && !canSteal(state, cell, by)) return state
  // Une tentative de prise (réussie ou non) consomme une prise.
  const conquest = stole && state.conquest
    ? { left: { ...state.conquest.left, [by]: state.conquest.left[by] - 1 }, locked: state.conquest.locked }
    : state.conquest

  const ok = matches(characterId, state.rows[Math.floor(cell / 3)], state.cols[cell % 3])
  if (!ok) {
    const wrongs = { X: state.wrongs?.X ?? 0, O: state.wrongs?.O ?? 0 }
    wrongs[by]++
    return { ...state, ...nextTurn, wrongs, ...(conquest ? { conquest } : {}), last: { kind: 'wrong', by, cell, characterId, ...(stole ? { stole } : {}) } }
  }

  const cells = state.cells.map((c, i) => (i === cell ? { owner: by, characterId } : c))
  const conquestAfter = stole && conquest ? { ...conquest, locked: [...conquest.locked, cell] } : conquest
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
    ...(conquestAfter ? { conquest: conquestAfter } : {}),
    last: { kind: 'ok', by, cell, characterId, ...(stole ? { stole } : {}) },
  }
}

/** Durée d'un tour dans une partie à deux (secondes). */
export const TURN_SECONDS = 45
