// Personnages jouables selon le niveau, commun aux modes à questions.
import { characters, type Character } from '../data/characters'
import type { GridLevel } from '../games/morpion/engine'
import { withoutSpoilers } from './spoiler'

const LEVEL_POOL: Record<GridLevel, string[]> = {
  facile: ['facile', 'moyen'],
  normal: ['facile', 'moyen', 'difficile'],
  expert: ['facile', 'moyen', 'difficile', 'expert'],
}

/** Personnages avec photo, assez connus pour le niveau ; sans spoilers si `spoilers` (pas pour les défis du jour). */
export function levelPool(level: GridLevel, spoilers = true): Character[] {
  return withoutSpoilers(characters.filter((c) => c.image && c.difficulty && LEVEL_POOL[level].includes(c.difficulty)), spoilers)
}
