// Primes et rangs : toutes les règles de gain sont ici, faciles à rééquilibrer.
// La prime est cosmétique : elle ne donne aucun avantage en jeu.

export interface Rank {
  id: string
  name: string
  min: number // prime minimale, en Berrys
}

export const RANKS: Rank[] = [
  { id: 'rookie', name: 'Rookie', min: 0 },
  { id: 'pirate', name: 'Pirate', min: 10_000_000 },
  { id: 'capitaine', name: 'Capitaine', min: 50_000_000 },
  { id: 'supernova', name: 'Supernova', min: 100_000_000 },
  { id: 'commandant', name: 'Commandant', min: 500_000_000 },
  { id: 'empereur', name: 'Empereur', min: 1_000_000_000 },
  { id: 'roi', name: 'Roi des pirates', min: 5_000_000_000 },
]

export function rankOf(bounty: number): Rank {
  return [...RANKS].reverse().find((r) => bounty >= r.min) ?? RANKS[0]
}

/** Rang suivant et progression vers lui (0 à 1), ou null au rang maximal. */
export function nextRank(bounty: number): { rank: Rank; progress: number; missing: number } | null {
  const cur = rankOf(bounty)
  const next = RANKS[RANKS.indexOf(cur) + 1]
  if (!next) return null
  return { rank: next, progress: (bounty - cur.min) / (next.min - cur.min), missing: next.min - bounty }
}

export const REWARDS = {
  correct: 300_000, // par bonne réponse
  win: 2_000_000, // partie gagnée (solo réussi ou victoire contre un adversaire)
  draw: 600_000,
  played: 200_000, // partie terminée, même perdue
  perfect: 1_500_000, // sans aucune erreur
  line: 400_000, // bingo : par ligne complète (ligne, colonne ou diagonale)
  daily: 2_500_000, // défi du jour terminé (une fois par mode et par jour)
  streakPerDay: 400_000, // bonus de série quotidienne, par jour de série…
  streakMaxDays: 10, // … plafonné à 10 jours
  speedMax: 0.2, // jusqu'à +20 % quand le mode est chronométré et les réponses rapides
  level: { facile: 0.7, normal: 1, expert: 1.6 } as Record<string, number>,
  achievement: { commun: 1_000_000, rare: 3_000_000, epique: 8_000_000, legendaire: 20_000_000 } as Record<string, number>,
  // Anti-farming : au-delà d'un certain nombre de parties récompensées dans la journée, les gains baissent.
  fullGamesPerDay: 20,
  reducedGamesPerDay: 50,
  reducedFactor: 0.25,
  // Parties sur le même écran : pas de prime de victoire (on pourrait jouer contre soi-même).
  localWins: false,
} as const

export function formatBerry(n: number): string {
  if (n >= 1e9) return `${(n / 1e9).toLocaleString('fr-FR', { maximumFractionDigits: 2 })} Md ฿`
  if (n >= 1e6) return `${(n / 1e6).toLocaleString('fr-FR', { maximumFractionDigits: 1 })} M ฿`
  return `${n.toLocaleString('fr-FR')} ฿`
}
