// L'hôte fait foi : il vérifie la forme de chaque action reçue de son ami avant de l'appliquer.
// Les règles (tour, case libre, personnage valide…) sont ensuite vérifiées par le moteur du jeu.

const isInt = (v: unknown, min: number, max: number) => typeof v === 'number' && Number.isInteger(v) && v >= min && v <= max
const isId = (v: unknown) => typeof v === 'string' && v.length > 0 && v.length <= 80

export type AnyAction =
  | { kind: 'play'; cell: number; characterId: string }
  | { kind: 'guess'; characterId: string }
  | { kind: 'place'; cell: number }
  | { kind: 'pass' }
  | { kind: 'timeout'; turnId: number }
  | { kind: 'resign' }

/** L'action nettoyée (sans champ en trop), ou null si elle est mal formée. */
export function parseAction(a: unknown): AnyAction | null {
  if (!a || typeof a !== 'object') return null
  const x = a as Record<string, unknown>
  switch (x.kind) {
    case 'play':
      return isInt(x.cell, 0, 8) && isId(x.characterId) ? { kind: 'play', cell: x.cell as number, characterId: x.characterId as string } : null
    case 'guess':
      return isId(x.characterId) ? { kind: 'guess', characterId: x.characterId as string } : null
    case 'place':
      return isInt(x.cell, 0, 24) ? { kind: 'place', cell: x.cell as number } : null
    case 'pass':
      return { kind: 'pass' }
    case 'resign':
      return { kind: 'resign' }
    case 'timeout':
      return isInt(x.turnId, 0, 1e9) ? { kind: 'timeout', turnId: x.turnId as number } : null
    default:
      return null
  }
}

/** Texte reçu de l'ami (pseudo, message) : sans caractères de contrôle et à longueur bornée. */
export function cleanText(v: unknown, max: number): string {
  // Caractères de contrôle retirés exprès (retours à la ligne, nul…).
  // oxlint-disable-next-line no-control-regex
  return typeof v === 'string' ? v.replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, max) : ''
}
