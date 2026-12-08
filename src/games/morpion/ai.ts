// Adversaire ordinateur du morpion. Il respecte les règles comme un joueur : il ne propose que des
// personnages qu'il « connaît » (selon son niveau), jamais un personnage déjà utilisé, et passe s'il
// ne trouve rien. Il ne modifie jamais l'état lui-même : il renvoie une action, appliquée par apply().
//
// - facile : ne connaît que les personnages faciles ; choisit souvent sa case au hasard.
// - normal : connaît les faciles et moyens ; gagne s'il peut, bloque sinon, préfère centre et coins.
// - expert : connaît tout le monde ; en plus, choisit le personnage qui gêne le plus l'adversaire
//   (celui qui est aussi une des rares réponses d'une case dont l'adversaire a besoin).

import { characters, type Character } from '../../data/characters'
import type { Rand } from '../../core/random'
import { canSteal, type Action, type GridLevel, type MorpionState, type Seat } from './engine'

const KNOWS: Record<GridLevel, string[]> = { facile: ['facile'], normal: ['facile', 'moyen'], expert: ['facile', 'moyen', 'difficile', 'expert'] }
const LINES = [[0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 3, 6], [1, 4, 7], [2, 5, 8], [0, 4, 8], [2, 4, 6]]
const PREF = [4, 0, 2, 6, 8, 1, 3, 5, 7] // centre, coins, bords

const knownBy = new Map<GridLevel, Character[]>()
function known(level: GridLevel): Character[] {
  if (!knownBy.has(level)) knownBy.set(level, characters.filter((c) => c.difficulty && KNOWS[level].includes(c.difficulty)))
  return knownBy.get(level)!
}

function answers(s: MorpionState, cell: number, pool: Character[]): Character[] {
  const r = s.rows[Math.floor(cell / 3)]
  const c = s.cols[cell % 3]
  return pool.filter((x) => !s.used.includes(x.id) && x.tags.includes(r) && x.tags.includes(c))
}

/** Case qui complète une ligne pour `seat`, parmi celles qu'on sait remplir. */
function finishing(s: MorpionState, seat: Seat, playable: number[]): number | undefined {
  return playable.find((cell) => LINES.some((l) => l.includes(cell) && l.every((i) => i === cell || s.cells[i].owner === seat)))
}

export function aiAction(s: MorpionState, seat: Seat, level: GridLevel, rand: Rand = Math.random): Action {
  const pool = known(level)
  const opp: Seat = seat === 'X' ? 'O' : 'X'
  const empty = s.cells.map((c, i) => (c.owner ? -1 : i)).filter((i) => i >= 0)
  const options = new Map(empty.map((cell) => [cell, answers(s, cell, pool)]))
  const playable = empty.filter((cell) => options.get(cell)!.length > 0)

  // Mode conquête (normal et expert) : prendre une case adverse pour gagner, ou pour casser une
  // ligne adverse presque finie qu'on ne peut pas bloquer en jouant sur la case vide.
  if (s.conquest && level !== 'facile') {
    const stealable = s.cells.map((_, i) => i).filter((i) => canSteal(s, i, seat) && answers(s, i, pool).length > 0)
    const steal = (cell: number): Action => ({ kind: 'play', cell, characterId: answers(s, cell, pool)[0].id })
    const winBySteal = stealable.find((cell) => LINES.some((l) => l.includes(cell) && l.every((i) => i === cell || s.cells[i].owner === seat)))
    if (finishing(s, seat, playable) === undefined && winBySteal !== undefined) return steal(winBySteal)
    const threats = LINES.filter((l) => l.filter((i) => s.cells[i].owner === opp).length === 2 && l.some((i) => !s.cells[i].owner))
    const unblockable = threats.filter((l) => !l.some((i) => playable.includes(i)))
    if (finishing(s, seat, playable) === undefined && unblockable.length) {
      const breaker = stealable.find((cell) => unblockable.some((l) => l.includes(cell)))
      if (breaker !== undefined) return steal(breaker)
    }
  }
  if (!playable.length) return { kind: 'pass' }

  let cell: number
  if (level === 'facile' && rand() < 0.6) cell = playable[Math.floor(rand() * playable.length)]
  else cell = finishing(s, seat, playable) ?? finishing(s, opp, playable) ?? PREF.find((i) => playable.includes(i))!

  const choices = options.get(cell)!
  let pick = choices[Math.floor(rand() * choices.length)]
  if (level === 'expert') {
    // Le personnage qui retire le plus de réponses aux cases encore libres (toutes réponses comptées).
    const all = characters
    const scarce = empty.filter((i) => i !== cell).map((i) => answers(s, i, all).map((x) => x.id))
    const harm = (id: string) => scarce.reduce((n, list) => n + (list.includes(id) ? 1 / list.length : 0), 0)
    pick = [...choices].sort((a, b) => harm(b.id) - harm(a.id))[0]
  }
  return { kind: 'play', cell, characterId: pick.id }
}
