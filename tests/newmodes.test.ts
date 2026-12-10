import { describe, expect, it } from 'vitest'
import { characterById } from '../src/data/characters'
import { matchesAll } from '../src/core/criteria'
import * as F from '../src/games/fruits/engine'
import * as C from '../src/games/chrono/engine'
import * as S from '../src/games/survie/engine'

const LEVELS = ['facile', 'normal', 'expert'] as const

describe('Fruits du démon', () => {
  it('a une liste de fruits propre (noms complets, détenteurs existants, pas d’artificiels)', () => {
    expect(F.FRUITS.length).toBeGreaterThan(50)
    for (const f of F.FRUITS) {
      expect(f.name).toMatch(/^\S+ \S+ no Mi/)
      expect(f.holders.length).toBeGreaterThan(0)
    }
    expect(F.fruitByName.get('Mera Mera no Mi')?.holders).toEqual(expect.arrayContaining(['ace', 'sabo']))
  })

  it.each(LEVELS)('génère 10 questions avec une seule bonne réponse proposée (%s)', (level) => {
    for (let n = 0; n < 30; n++) {
      const s = F.newFruits(level)
      expect(s.questions).toHaveLength(F.QUESTIONS)
      expect(new Set(s.questions.map((q) => q.fruit)).size).toBe(F.QUESTIONS)
      for (const q of s.questions) {
        expect(new Set(q.options).size).toBe(4)
        expect(q.options.filter((id) => F.isRight(q, id))).toHaveLength(1)
        q.options.forEach((id) => expect(characterById.get(id)?.image).toBeTruthy())
      }
    }
  })

  it('le défi du jour est le même pour tout le monde et se joue jusqu’au bout', () => {
    const a = F.newFruits('expert', '2026-12-08')
    expect(F.newFruits('facile', '2026-12-08')).toEqual(a)
    let s = a
    for (const q of a.questions) s = F.answer(s, q.options.find((id) => F.isRight(q, id))!)
    expect(F.isOver(s)).toBe(true)
    expect(F.scoreOf(s)).toBe(10)
    expect(F.answer(s, a.questions[0].options[0])).toBe(s)
  })

  it('refuse un personnage qui n’est pas proposé', () => {
    const s = F.newFruits('normal')
    const outsider = [...characterById.keys()].find((id) => !s.questions[0].options.includes(id))!
    expect(F.answer(s, outsider)).toBe(s)
  })
})

describe('Chronologie', () => {
  it.each(LEVELS)('5 manches de 4 personnages distincts, chapitres connus et différents (%s)', (level) => {
    for (let n = 0; n < 30; n++) {
      const s = C.newChrono(level)
      expect(s.rounds).toHaveLength(C.ROUNDS)
      expect(new Set(s.rounds.flat()).size).toBe(C.ROUNDS * C.PER_ROUND)
      for (const r of s.rounds) {
        const ch = r.map((id) => C.chapterOf(id))
        ch.forEach((x) => expect(x).toBeGreaterThan(0))
        expect(new Set(ch).size).toBe(C.PER_ROUND)
      }
    }
  })

  it('compte les personnages bien placés', () => {
    let s = C.newChrono('normal', '2026-12-08')
    expect(C.newChrono('expert', '2026-12-08')).toEqual(s)
    s = C.submit(s, C.solution(s.rounds[0]))
    expect(C.scoreOf(s)).toBe(4)
    const reversed = [...C.solution(s.rounds[1])].reverse()
    s = C.submit(s, reversed)
    expect(C.roundScore(s.rounds[1], reversed)).toBe(1) // un seul personnage reste « dans l’ordre »
    expect(C.submit(s, ['luffy'])).toBe(s) // pas une permutation de la manche
  })
})

describe('Survie', () => {
  it.each(LEVELS)('chaque question a une réponse encore libre (%s)', (level) => {
    let s = S.newSurvie(level)
    for (let i = 0; i < 25 && !S.isOver(s); i++) {
      const q = s.question!
      const answer = [...characterById.values()].find((c) => !s.used.includes(c.id) && matchesAll(c.id, q.tags))
      expect(answer).toBeTruthy()
      s = S.respond(s, answer!.id)
      expect(s.lives).toBe(S.LIVES)
    }
    expect(S.scoreOf(s)).toBeGreaterThan(0)
  })

  it('une erreur ou un passage coûte une vie ; trois et c’est fini', () => {
    let s = S.newSurvie('normal')
    const wrong = [...characterById.values()].find((c) => !matchesAll(c.id, s.question!.tags))!
    s = S.respond(s, wrong.id)
    expect(s.lives).toBe(2)
    s = S.respond(s, null)
    s = S.respond(s, null)
    expect(S.isOver(s)).toBe(true)
    expect(S.respond(s, null)).toBe(s)
  })

  it('un personnage déjà donné est refusé sans coûter de vie', () => {
    let s = S.newSurvie('expert')
    const first = [...characterById.values()].find((c) => matchesAll(c.id, s.question!.tags))!
    s = S.respond(s, first.id)
    expect(S.respond(s, first.id)).toBe(s)
  })
})

describe('Chronologie : une erreur ne coûte qu’un point', () => {
  it('Robin, Amande, Augur, Hattori (Amande trop tôt) vaut 3 sur 4', () => {
    const order = ['robin', 'amande', 'van-augur', 'hattori']
    expect(C.inOrder(order)).toEqual(['robin', 'van-augur', 'hattori'])
    expect(C.roundScore(order, order)).toBe(3)
    expect(C.roundScore(order, ['robin', 'van-augur', 'hattori', 'amande'])).toBe(4)
  })
})

describe('Devine : nouveaux indices', () => {
  it('compare race, âge et statut', async () => {
    const D = await import('../src/games/devine/engine')
    const ks = D.clues('zoro', 'luffy').map((c) => c.key)
    expect(ks).toEqual(expect.arrayContaining(['race', 'age', 'status']))
    const race = D.clues('zoro', 'luffy').find((c) => c.key === 'race')!
    expect(race.verdict).toBe('ok') // deux humains
    const st = D.clues('ace', 'luffy').find((c) => c.key === 'status')!
    expect(st).toMatchObject({ value: 'Décédé', verdict: 'no' })
  })
  it('dévoile les indices bonus à 3, 5 et 7 erreurs', async () => {
    const D = await import('../src/games/devine/engine')
    expect(D.bonusHints('luffy', 2).every((b) => b.value === null)).toBe(true)
    const all = D.bonusHints('luffy', 7)
    expect(all.map((b) => b.value)).toEqual([expect.any(String), 'Zoan mythique', 'M'])
  })
  it('les données de race et d’âge du site suivent la base', async () => {
    const base = (await import('../data/personnages.json')).default as { id: string; race: string | null; age: number | null }[]
    const { characterById } = await import('../src/data/characters')
    const { AGE_AT_DEATH, HINT_FIXES } = await import('../src/data/fixes') // corrections vérifiées, prioritaires sur la base
    for (const b of base) {
      const h = characterById.get(b.id)?.hints
      const fix = { ...HINT_FIXES[b.id], ...AGE_AT_DEATH[b.id] }
      if (h) expect([h.race, h.age]).toEqual([fix.race !== undefined ? fix.race : b.race, fix.age !== undefined ? fix.age : b.age])
    }
  })
})
