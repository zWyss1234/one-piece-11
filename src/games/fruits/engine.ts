// Fruits du démon : un fruit, quatre personnages, qui l'a mangé ?
// Un fruit mangé par plusieurs personnages (Mera Mera : Ace puis Sabo) accepte chacun d'eux,
// et aucun autre détenteur n'est proposé comme leurre : il n'y a toujours qu'une bonne réponse affichée.

import fruitsData from '../../data/generated/fruits.json'
import type { FruitEntry } from '../../data/characterInfo'
import { characterById } from '../../data/characters'
import { seededRandom, shuffle } from '../../core/random'
import { dailySeed } from '../../core/day'
import { levelPool } from '../../core/pool'
import type { GridLevel } from '../morpion/engine'

export const FRUITS = fruitsData as FruitEntry[]
export const QUESTIONS = 10

export interface FruitQuestion {
  fruit: string
  type: string | null
  options: string[] // 4 personnages, dont un seul a mangé le fruit
}

export interface FruitsState {
  gid: string
  level: GridLevel
  daily: string | null
  questions: FruitQuestion[]
  answers: string[] // personnage choisi à chaque question
}

/** Fruits jouables au niveau : au moins un détenteur connu du niveau, avec photo. */
export function playableFruits(level: GridLevel, spoilers = true): { fruit: FruitEntry; holders: string[] }[] {
  const pool = new Set(levelPool(level, spoilers).map((c) => c.id))
  return FRUITS.map((fruit) => ({ fruit, holders: fruit.holders.filter((id) => pool.has(id)) })).filter((f) => f.holders.length > 0)
}

export function newFruits(level: GridLevel, daily: string | null = null): FruitsState {
  const lvl = daily ? 'normal' : level
  const seed = daily ? dailySeed('fruits', daily) : crypto.randomUUID()
  const rand = seededRandom(seed)
  const pool = levelPool(lvl, !daily)
  // Les leurres ont tous mangé un fruit : « celui qui a un fruit » ne suffit pas à trouver.
  const users = pool.filter((c) => c.tags.some((t) => t === 'paramecia' || t === 'zoan' || t === 'logia'))
  const picked = shuffle(playableFruits(lvl, !daily), rand).slice(0, QUESTIONS)
  const questions = picked.map(({ fruit, holders }) => {
    const answer = holders[Math.floor(rand() * holders.length)]
    const decoys = shuffle(users.filter((c) => !fruit.holders.includes(c.id)), rand).slice(0, 3).map((c) => c.id)
    return { fruit: fruit.name, type: fruit.type, options: shuffle([answer, ...decoys], rand) }
  })
  return { gid: daily ? `fruits:jour:${daily}` : `fruits:${seed}`, level: lvl, daily, questions, answers: [] }
}

export const fruitByName = new Map(FRUITS.map((f) => [f.name, f]))
export const isRight = (q: FruitQuestion, id: string) => !!fruitByName.get(q.fruit)?.holders.includes(id)
export const isOver = (s: FruitsState) => s.answers.length >= s.questions.length
export const scoreOf = (s: FruitsState) => s.answers.filter((id, i) => isRight(s.questions[i], id)).length

export function answer(s: FruitsState, id: string): FruitsState {
  if (isOver(s)) return s
  const q = s.questions[s.answers.length]
  if (!q.options.includes(id) || !characterById.has(id)) return s
  return { ...s, answers: [...s.answers, id] }
}
