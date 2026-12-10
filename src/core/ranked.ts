// Modes classés en ligne (défis du jour) : liste, coups à envoyer au serveur, affichage du score.
// Sans dépendance vers les jeux, pour rester léger dans le fichier principal du site.

export const RANKED_MODES = ['grille', 'devine', 'bingo', 'hol', 'fruits', 'chrono', 'silhouette', 'draft'] as const
export type RankedMode = (typeof RANKED_MODES)[number]
export const isRankedMode = (m: unknown): m is RankedMode => RANKED_MODES.includes(m as RankedMode)

/** Les coups d'une partie du jour finie, tels que le serveur les attend (null si le jeu ne les a pas notés). */
export function movesOf(mode: string, state: unknown): unknown[] | null {
  const s = state as Record<string, unknown>
  const pickField = (k: string) => (Array.isArray(s[k]) ? (s[k] as unknown[]) : null)
  switch (mode) {
    case 'grille': case 'bingo': case 'hol': return pickField('log')
    case 'devine': case 'silhouette': return pickField('guesses')
    case 'fruits': return pickField('answers')
    case 'chrono': return pickField('orders')
    case 'draft': return pickField('picks')
    default: return null
  }
}

/** Texte du score affiché dans les classements. */
export function formatScore(mode: RankedMode, score: number): string {
  switch (mode) {
    case 'grille': return `${score}/9`
    case 'devine': return score ? `trouvé en ${score}` : 'pas trouvé'
    case 'bingo': return `${score}/9`
    case 'hol': return `${score} d’affilée`
    case 'fruits': return `${score}/10`
    case 'chrono': case 'silhouette': return `${score}/20`
    case 'draft': return `${score} %`
  }
}

/** Jeux à deux des parties classées (arbitrées par le serveur, avec un Elo chacun). */
export const RANKED_LABEL: Record<'morpion' | 'bingo' | 'devine', string> = { morpion: 'Morpion', bingo: 'Bingo', devine: 'Devine le perso' }
export const RANKED_GAMES_LIST = ['morpion', 'bingo', 'devine'] as const
