// Anti-spoiler : le joueur indique le dernier chapitre du manga qu'il a lu. Les parties au hasard ne
// montrent alors que des personnages apparus jusqu'à ce chapitre.
// - Les défis du jour ne sont pas filtrés : ils doivent rester les mêmes pour tout le monde.
// - Un personnage dont le chapitre d'apparition est inconnu est gardé.
// - Les critères décrivent la situation actuelle (« Empereur », « Mort dans l'histoire ») : ils
//   peuvent encore révéler des choses, ce que la page Paramètres dit clairement.

import type { Character } from '../data/characters'

/** En dessous, trop peu de personnages pour composer des grilles : le filtre démarre à ce chapitre. */
export const MIN_SPOILER_CHAPTER = 100

let limit: number | null = null

/** Réglé par l'application à partir des paramètres du joueur (null : pas de filtre). */
export function setSpoilerLimit(chapter: number | null) {
  limit = chapter && chapter > 0 ? Math.max(MIN_SPOILER_CHAPTER, Math.floor(chapter)) : null
}

export const spoilerLimit = () => limit

export function spoilerSafe(c: Character): boolean {
  if (!limit) return true
  const ch = c.hints?.chapter
  return ch == null || ch <= limit
}

/** La liste sans les personnages apparus après le dernier chapitre lu (si `active`). */
export function withoutSpoilers<T extends Character>(list: readonly T[], active = true): T[] {
  return active && limit ? list.filter(spoilerSafe) : [...list]
}
