// Survie : une question après l'autre (deux critères), trois vies. Chaque personnage ne sert qu'une fois.
// Une erreur ou une question passée coûte une vie. Les questions ont toujours une réponse encore libre.

import type { Tag } from '../../data/characters'
import { ALL_TAGS, answersOf, GRID_EXCLUDED, matchesAll } from '../../core/criteria'
import { seededRandom } from '../../core/random'
import { levelPool } from '../../core/pool'
import type { GridLevel } from '../morpion/engine'

export const LIVES = 3

/** Nombre minimal de réponses encore libres parmi les personnages du niveau. */
const MIN_ANSWERS: Record<GridLevel, number> = { facile: 3, normal: 2, expert: 1 }

export interface SurvieQuestion {
  tags: [Tag, Tag]
}

export interface SurvieState {
  gid: string
  level: GridLevel
  seed: string
  lives: number
  used: string[] // personnages déjà donnés (bonnes réponses)
  question: SurvieQuestion | null // null : plus aucune question possible
  history: { tags: [Tag, Tag]; id: string | null; ok: boolean }[]
}

const TAGS = ALL_TAGS.filter((t) => !GRID_EXCLUDED.includes(t))

function nextQuestion(seed: string, step: number, level: GridLevel, used: string[], prev: SurvieQuestion | null): SurvieQuestion | null {
  const rand = seededRandom(`${seed}:${step}`)
  const pool = levelPool(level).filter((c) => !used.includes(c.id))
  for (let attempt = 0; attempt < 400; attempt++) {
    const a = TAGS[Math.floor(rand() * TAGS.length)]
    const b = TAGS[Math.floor(rand() * TAGS.length)]
    if (a === b) continue
    if (prev && prev.tags.includes(a) && prev.tags.includes(b)) continue // pas deux fois la même question de suite
    if (answersOf([a, b], pool).length >= MIN_ANSWERS[level]) return { tags: [a, b] }
  }
  return null
}

export function newSurvie(level: GridLevel): SurvieState {
  const seed = crypto.randomUUID()
  return { gid: `survie:${seed}`, level, seed, lives: LIVES, used: [], question: nextQuestion(seed, 0, level, [], null), history: [] }
}

export const isOver = (s: SurvieState) => s.lives <= 0 || !s.question
export const scoreOf = (s: SurvieState) => s.used.length

/** Réponse (un personnage) ou question passée (null). */
export function respond(s: SurvieState, id: string | null): SurvieState {
  if (isOver(s) || !s.question) return s
  if (id && s.used.includes(id)) return s // déjà donné : la recherche ne le propose pas
  const ok = !!id && matchesAll(id, s.question.tags)
  const used = ok ? [...s.used, id!] : s.used
  const lives = ok ? s.lives : s.lives - 1
  const history = [...s.history, { tags: s.question.tags, id, ok }]
  const question = lives > 0 ? nextQuestion(s.seed, history.length, s.level, used, s.question) : s.question
  return { ...s, lives, used, history, question }
}

/** Quelques réponses possibles à une question (pour montrer après une erreur). */
export function examples(tags: readonly Tag[], used: string[], n = 3): string[] {
  return answersOf(tags).filter((c) => !used.includes(c.id)).slice(0, n).map((c) => c.name)
}
