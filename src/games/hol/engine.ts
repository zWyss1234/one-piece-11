// Plus ou moins : deux personnages, lequel a la plus grande valeur (prime, taille, chapitre de
// première apparition) ? On enchaîne tant qu'on a juste.
// Seules les valeurs connues sont utilisées (pas d'âge : la base ne le connaît pas de façon fiable).
// Égalités : deux personnages à valeur égale ne sont jamais opposés, il y a toujours une bonne réponse.

import { characters, hintsOn, type Character } from '../../data/characters'
import { seededRandom, type Rand } from '../../core/random'
import { dailySeed } from '../../core/day'
import type { GridLevel } from '../morpion/engine'
import { withoutSpoilers } from '../../core/spoiler'

export type HolCategory = 'prime' | 'taille' | 'apparition' | 'age'
export const CATEGORIES: { id: HolCategory; label: string; more: string; less: string; question: string }[] = [
  { id: 'prime', label: 'Prime', more: 'Plus élevée', less: 'Moins élevée', question: 'a une prime plus élevée ou moins élevée ?' },
  { id: 'taille', label: 'Taille', more: 'Plus grand', less: 'Plus petit', question: 'est plus grand ou plus petit ?' },
  { id: 'apparition', label: 'Première apparition', more: 'Plus tard', less: 'Plus tôt', question: 'apparaît plus tard ou plus tôt dans le manga ?' },
  // Âge le plus récent connu (après l'ellipse, ou à sa mort), d'après le wiki.
  { id: 'age', label: 'Âge', more: 'Plus âgé', less: 'Plus jeune', question: 'est plus âgé ou plus jeune ?' },
]
/** Catégories du défi du jour : l'âge n'en fait pas partie, pour garder la rotation d'origine. */
const DAILY_CATEGORIES: HolCategory[] = ['prime', 'taille', 'apparition']

/** Valeur d'un personnage ; `day` : défi du jour (les jours déjà publiés gardent les valeurs d'alors). */
export function valueOf(c: Character, cat: HolCategory, day: string | null = null): number | null {
  const h = hintsOn(c, day)
  if (!h) return null
  if (cat === 'prime') return h.bounty && h.bounty > 0 ? h.bounty : null
  if (cat === 'taille') return h.height && h.height > 0 ? h.height : null
  if (cat === 'age') return h.age && h.age > 0 ? h.age : null
  return h.chapter && h.chapter > 0 ? h.chapter : null
}

export function formatValue(v: number, cat: HolCategory): string {
  if (cat === 'taille') return `${v.toLocaleString('fr-FR')} cm`
  if (cat === 'apparition') return `chapitre ${v}`
  if (cat === 'age') return `${v} ans`
  return `${v.toLocaleString('fr-FR')} ฿`
}

const LEVEL_DIFF: Record<GridLevel, { pool: string[]; minRatio: number }> = {
  facile: { pool: ['facile', 'moyen'], minRatio: 0.3 }, // écarts d'au moins 30 %
  normal: { pool: ['facile', 'moyen', 'difficile'], minRatio: 0.1 },
  expert: { pool: ['facile', 'moyen', 'difficile', 'expert'], minRatio: 0 },
}

export function holPool(cat: HolCategory, level: GridLevel, spoilers = true, day: string | null = null): Character[] {
  return withoutSpoilers(characters, spoilers).filter((c) => c.image && c.difficulty && LEVEL_DIFF[level].pool.includes(c.difficulty) && valueOf(c, cat, day) !== null)
}

/** Deux valeurs assez différentes pour le niveau (jamais égales). */
export function fairPair(a: number, b: number, level: GridLevel): boolean {
  if (a === b) return false
  return Math.abs(a - b) / Math.max(a, b) >= LEVEL_DIFF[level].minRatio
}

export interface HolState {
  gid: string
  cat: HolCategory
  level: GridLevel
  daily: string | null
  seed: string
  current: string
  next: string
  used: string[]
  score: number
  over: boolean
  last: { ok: boolean; id: string } | null
  /** Réponses données, dans l'ordre (rejouées par le serveur pour vérifier un score du jour). */
  log?: ('more' | 'less')[]
}

/** Le personnage suivant : pas encore vu, et assez différent du courant. */
function draw(rand: Rand, cat: HolCategory, level: GridLevel, current: string | null, used: string[], spoilers: boolean, day: string | null): string | null {
  const pool = holPool(cat, level, spoilers, day).filter((c) => !used.includes(c.id))
  const cv = current ? valueOf(characters.find((c) => c.id === current)!, cat, day)! : null
  const ok = cv === null ? pool : pool.filter((c) => fairPair(cv, valueOf(c, cat, day)!, level))
  return ok.length ? ok[Math.floor(rand() * ok.length)].id : null
}

// Le hasard d'une partie est rejoué depuis sa graine à chaque tirage : l'état reste un simple objet
// (sauvegardable), et la partie du jour est la même pour tout le monde.
const randAt = (seed: string, step: number) => seededRandom(`${seed}:${step}`)

export function newHol(cat: HolCategory, level: GridLevel, daily: string | null = null): HolState {
  const seed = daily ? dailySeed(`hol-${cat}`, daily) : crypto.randomUUID()
  const lvl = daily ? 'normal' : level
  const current = draw(randAt(seed, 0), cat, lvl, null, [], !daily, daily)!
  const next = draw(randAt(seed, 1), cat, lvl, current, [current], !daily, daily)!
  return { gid: daily ? `hol:jour:${daily}:${cat}` : `hol:${seed}`, cat, level: lvl, daily, seed, current, next, used: [current, next], score: 0, over: false, last: null }
}

/** Catégorie du défi du jour : elle tourne chaque jour. */
export function dailyCategory(day: string): HolCategory {
  const n = Math.round(Date.parse(`${day}T00:00:00Z`) / 86_400_000)
  return DAILY_CATEGORIES[n % DAILY_CATEGORIES.length]
}

export function answer(s: HolState, choice: 'more' | 'less'): HolState {
  if (s.over) return s
  const byId = (id: string) => characters.find((c) => c.id === id)!
  const a = valueOf(byId(s.current), s.cat, s.daily)!
  const b = valueOf(byId(s.next), s.cat, s.daily)!
  const ok = choice === 'more' ? b > a : b < a
  const log = [...(s.log ?? []), choice]
  if (!ok) return { ...s, over: true, last: { ok: false, id: s.next }, log }
  const following = draw(randAt(s.seed, s.used.length), s.cat, s.level, s.next, s.used, !s.daily, s.daily)
  if (!following) return { ...s, score: s.score + 1, over: true, last: { ok: true, id: s.next }, log } // plus personne : partie gagnée
  return { ...s, score: s.score + 1, current: s.next, next: following, used: [...s.used, following], last: { ok: true, id: s.next }, log }
}
