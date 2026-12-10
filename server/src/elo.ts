// Classement Elo des parties classées (sans dépendance à Cloudflare, testé dans tests/periods-elo.test.ts).

export const ELO_START = 1000
export const ELO_K = 32

/** Variation de l'Elo du joueur X. sx : 1 si X gagne, 0,5 en cas de nul, 0 s'il perd. O reçoit l'opposé. */
export function eloChange(rx: number, ro: number, sx: 0 | 0.5 | 1, k = ELO_K): number {
  const expected = 1 / (1 + 10 ** ((ro - rx) / 400))
  return Math.round(k * (sx - expected))
}
