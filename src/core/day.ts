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

export type Period = 'week' | 'month' | 'season'
const SEASON_NAMES = ['hiver', 'printemps', 'été', 'automne'] as const
const MONTHS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre']
const utc = (y: number, m: number, d: number) => dayKey(Date.UTC(y, m, d))

/**
 * Période de classement contenant ce jour (UTC) : semaine (lundi → dimanche), mois, ou saison de
 * 3 mois (hiver = décembre à février, printemps = mars à mai, été = juin à août, automne = septembre à novembre).
 */
export function periodRange(kind: Period, day: string): { from: string; to: string; label: string } {
  const [y, m] = day.split('-').map(Number)
  if (kind === 'week') {
    const from = weekKey(Date.parse(`${day}T00:00:00Z`))
    const to = dayKey(Date.parse(`${from}T00:00:00Z`) + 6 * 86_400_000)
    return { from, to, label: `Semaine du ${from.split('-').reverse().join('/')}` }
  }
  if (kind === 'month') return { from: utc(y, m - 1, 1), to: utc(y, m, 0), label: `${MONTHS[m - 1][0].toUpperCase()}${MONTHS[m - 1].slice(1)} ${y}` }
  const winter = m === 12 || m <= 2
  const startMonth = winter ? 12 : m - (m % 3) // mois (1-12) où commence la saison
  const startYear = m <= 2 ? y - 1 : y
  const from = utc(startYear, startMonth - 1, 1)
  const to = utc(startYear, startMonth + 2, 0)
  const s = SEASON_NAMES[winter ? 0 : startMonth / 3]
  return { from, to, label: winter ? `Saison hiver ${startYear}-${startYear + 1}` : `Saison ${s} ${startYear}` }
}

/** Premier jour des classements en ligne (mise en ligne des comptes). */
export const ONLINE_SINCE = '2026-12-08'
/** Nombre de places récompensées par un badge à la fin de chaque saison. */
export const SEASON_BADGE_TOP = 10

/** Les saisons entièrement terminées depuis firstDay, de la plus ancienne à la plus récente. */
export function finishedSeasons(today: string, firstDay = ONLINE_SINCE): { from: string; to: string; label: string }[] {
  const out: { from: string; to: string; label: string }[] = []
  let r = periodRange('season', firstDay)
  while (r.to < today) {
    out.push(r)
    const next = new Date(`${r.to}T12:00:00Z`)
    next.setUTCDate(next.getUTCDate() + 1)
    r = periodRange('season', next.toISOString().slice(0, 10))
  }
  return out
}
