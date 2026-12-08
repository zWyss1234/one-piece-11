// Personnages jouables selon le niveau, commun aux modes à questions.
import { characters, type Character } from '../data/characters'
import type { GridLevel } from '../games/morpion/engine'

const LEVEL_POOL: Record<GridLevel, string[]> = {
  facile: ['facile', 'moyen'],
  normal: ['facile', 'moyen', 'difficile'],
  expert: ['facile', 'moyen', 'difficile', 'expert'],
}

/** Personnages avec photo, assez connus pour le niveau. */
export function levelPool(level: GridLevel): Character[] {
  return characters.filter((c) => c.image && c.difficulty && LEVEL_POOL[level].includes(c.difficulty))
}
