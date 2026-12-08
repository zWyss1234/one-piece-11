// Référence de temps commune à tous les défis du jour : minuit UTC.
// Deux joueurs dans des fuseaux différents ont le même défi au même moment.

export const DAILY_VERSION = 'v1' // à changer seulement si la génération des défis change

/** Jour UTC au format AAAA-MM-JJ. */
export function dayKey(now = Date.now()): string {
  return new Date(now).toISOString().slice(0, 10)
}

/** Le jour d'avant (AAAA-MM-JJ). */
export function previousDay(day: string): string {
  return dayKey(Date.parse(`${day}T00:00:00Z`) - 86_400_000)
}

/** Nombre de jours entre deux jours (b - a). */
export function daysBetween(a: string, b: string): number {
  return Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 86_400_000)
}

/** Millisecondes avant le prochain défi (minuit UTC). */
export function msUntilNextDay(now = Date.now()): number {
  const next = Date.parse(`${dayKey(now)}T00:00:00Z`) + 86_400_000
  return next - now
}

/** Semaine (lundi UTC) au format AAAA-MM-JJ, pour les défis de la semaine. */
export function weekKey(now = Date.now()): string {
  const d = new Date(now)
  const monday = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()) - ((d.getUTCDay() + 6) % 7) * 86_400_000
  return dayKey(monday)
}

/** Graine d'un défi : versionnée, pour que tout le monde ait le même. */
export const dailySeed = (mode: string, day: string) => `${DAILY_VERSION}:${mode}:${day}`

export function formatCountdown(ms: number): string {
  const s = Math.max(0, Math.floor(ms / 1000))
  const h = Math.floor(s / 3600)
  const m = Math.floor((s % 3600) / 60)
  const sec = s % 60
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}`
}
