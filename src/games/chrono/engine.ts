// Chronologie : remettre des personnages dans l'ordre de leur première apparition dans le manga.
// 5 manches de 4 personnages ; une manche rapporte 1 point par personnage déjà dans le bon ordre par
// rapport aux autres (la plus longue suite bien ordonnée) : une seule erreur ne coûte qu'un point.
// Seuls les chapitres connus servent, et jamais deux personnages du même chapitre dans une manche.

import { characterById, type Character } from '../../data/characters'
import { seededRandom, shuffle, type Rand } from '../../core/random'
import { dailySeed } from '../../core/day'
import { levelPool } from '../../core/pool'
import type { GridLevel } from '../morpion/engine'

export const ROUNDS = 5
export const PER_ROUND = 4
export const MAX_SCORE = ROUNDS * PER_ROUND
export const WIN_AT = 16

/** Écart minimal entre deux chapitres d'une même manche. */
const MIN_GAP: Record<GridLevel, number> = { facile: 100, normal: 30, expert: 1 }

export const chapterOf = (id: string) => characterById.get(id)?.hints?.chapter ?? null

export interface ChronoState {
  gid: string
  level: GridLevel
  daily: string | null
  rounds: string[][] // chaque manche, dans l'ordre d'affichage (mélangé)
  orders: string[][] // l'ordre proposé par le joueur pour chaque manche terminée
}

function pickRound(rand: Rand, pool: Character[], minGap: number, used: Set<string>): string[] {
  // Avec peu de personnages (anti-spoiler au début de l'histoire), l'écart exigé diminue jusqu'à 1 chapitre.
  for (let attempt = 0, gap = minGap; attempt < 200; attempt++, gap = attempt % 20 === 0 ? Math.max(1, Math.floor(gap / 2)) : gap) {
    const chosen: Character[] = []
    for (const c of shuffle(pool, rand)) {
      if (used.has(c.id)) continue
      const ch = c.hints!.chapter!
      if (chosen.every((o) => Math.abs(o.hints!.chapter! - ch) >= gap)) chosen.push(c)
      if (chosen.length === PER_ROUND) return chosen.map((x) => x.id)
    }
  }
  throw new Error('Pas assez de personnages pour une manche de Chronologie')
}

export function chronoPool(level: GridLevel, spoilers = true): Character[] {
  return levelPool(level, spoilers).filter((c) => (c.hints?.chapter ?? 0) > 0)
}

export function newChrono(level: GridLevel, daily: string | null = null): ChronoState {
  const lvl = daily ? 'normal' : level
  const seed = daily ? dailySeed('chrono', daily) : crypto.randomUUID()
  const rand = seededRandom(seed)
  const pool = chronoPool(lvl, !daily)
  const used = new Set<string>()
  const rounds: string[][] = []
  for (let r = 0; r < ROUNDS; r++) {
    const ids = pickRound(rand, pool, MIN_GAP[lvl], used)
    ids.forEach((id) => used.add(id))
    rounds.push(ids)
  }
  return { gid: daily ? `chrono:jour:${daily}` : `chrono:${seed}`, level: lvl, daily, rounds, orders: [] }
}

/** Le bon ordre d'une manche (du plus ancien au plus récent). */
export const solution = (ids: string[]) => [...ids].sort((a, b) => chapterOf(a)! - chapterOf(b)!)

/**
 * Personnages « bien placés » : la plus longue suite de l'ordre proposé qui respecte la chronologie.
 * Ex. Robin, Amande, Augur, Hattori (Amande trop tôt) → Robin, Augur, Hattori : 3 sur 4.
 */
export function inOrder(order: string[]): string[] {
  const ch = order.map((id) => chapterOf(id) ?? 0)
  const best: number[][] = ch.map(() => [])
  for (let i = 0; i < ch.length; i++) {
    best[i] = [i]
    for (let j = 0; j < i; j++) if (ch[j] < ch[i] && best[j].length + 1 > best[i].length) best[i] = [...best[j], i]
  }
  return best.reduce<number[]>((a, b) => (b.length > a.length ? b : a), []).map((i) => order[i])
}

export const roundScore = (_ids: string[], order: string[]) => inOrder(order).length
export const isOver = (s: ChronoState) => s.orders.length >= s.rounds.length
export const scoreOf = (s: ChronoState) => s.orders.reduce((n, o, i) => n + roundScore(s.rounds[i], o), 0)

/** Valide l'ordre proposé pour la manche en cours (une permutation exacte de ses personnages). */
export function submit(s: ChronoState, order: string[]): ChronoState {
  if (isOver(s)) return s
  const ids = s.rounds[s.orders.length]
  if (order.length !== ids.length || [...order].sort().join() !== [...ids].sort().join()) return s
  return { ...s, orders: [...s.orders, order] }
}
