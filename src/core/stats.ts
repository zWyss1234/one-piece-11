import type { ModeStats, Profile } from './profile'

/** Totaux tous modes confondus. */
export function totals(p: Profile) {
  const all = Object.values(p.stats)
  const sum = (k: keyof ModeStats) => all.reduce((n, s) => n + s[k], 0)
  const answers = sum('correct') + sum('wrong')
  return {
    played: sum('played'),
    wins: sum('wins'),
    rate: answers ? sum('correct') / answers : null,
    avgMs: sum('answers') ? sum('answerMs') / sum('answers') : null,
    bestStreak: Math.max(0, ...all.map((s) => s.bestStreak)),
  }
}

