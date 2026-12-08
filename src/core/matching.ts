// Couplage biparti (algorithme des chemins augmentants de Kuhn).
// Sert à vérifier qu'une grille ou une carte de bingo a une solution complète avec des
// personnages tous différents : vérifier chaque case séparément ne suffit pas, deux cases
// peuvent n'avoir qu'une seule et même réponse possible.

/**
 * Pour chaque case, la liste des réponses possibles. Renvoie une réponse distincte par case
 * (dans l'ordre des cases), ou null si c'est impossible.
 */
export function perfectMatching(options: readonly (readonly string[])[]): string[] | null {
  const owner = new Map<string, number>() // réponse → case
  const tryCell = (cell: number, seen: Set<string>): boolean => {
    for (const id of options[cell]) {
      if (seen.has(id)) continue
      seen.add(id)
      const prev = owner.get(id)
      if (prev === undefined || tryCell(prev, seen)) {
        owner.set(id, cell)
        return true
      }
    }
    return false
  }
  // Les cases les plus contraintes d'abord : moins de retours en arrière.
  const order = options.map((_, i) => i).sort((a, b) => options[a].length - options[b].length)
  for (const cell of order) if (!tryCell(cell, new Set())) return null
  const out: string[] = Array(options.length)
  for (const [id, cell] of owner) out[cell] = id
  return out
}
