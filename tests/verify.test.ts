import { describe, expect, it } from 'vitest'
import { characters } from '../src/data/characters'
import { verifyDaily } from '../src/core/verify'
import { movesOf } from '../src/core/ranked'
import { guess, isOver, newGrille, score } from '../src/games/grille/engine'
import { applyBingo, currentCard, filled, matchesCriterion, newBingoSolo } from '../src/games/bingo/engine'
import { answer, dailyCategory, newHol, valueOf } from '../src/games/hol/engine'
import { answer as fruitAnswer, isRight, newFruits, scoreOf as fruitsScore } from '../src/games/fruits/engine'
import { newChrono, scoreOf as chronoScore, solution, submit } from '../src/games/chrono/engine'
import { guess as silGuess, nextRound, newSilhouette, scoreOf as silScore } from '../src/games/silhouette/engine'
import { bestOf, newDraft, percent, pick } from '../src/games/draft/engine'
import { dailyMystery } from '../src/games/devine/engine'
import { characterById } from '../src/data/characters'

const DAY = '2026-12-09'

describe('vérification des scores du jour (partie rejouée par le serveur)', () => {
  it('grille : une vraie partie donne le même score, une partie trafiquée est refusée', () => {
    let s = newGrille(DAY)
    for (let cell = 0; cell < 9; cell++) {
      for (const c of characters) {
        const t = guess(s, cell, c.id)
        if (t.cells[cell]) { s = t; break }
      }
    }
    expect(isOver(s)).toBe(true)
    const v = verifyDaily('grille', DAY, movesOf('grille', s))
    expect(v?.score).toBe(score(s))
    // Prétendre avoir posé un personnage qui ne convient pas : la case reste vide, la partie n'est pas finie.
    const fake = [...(s.log ?? [])]
    fake[0] = [fake[0][0], 'personne-inconnue']
    expect(verifyDaily('grille', DAY, fake)).toBeNull()
    expect(verifyDaily('grille', DAY, 'n’importe quoi')).toBeNull()
    expect(verifyDaily('grille', DAY, [[42, 'luffy']])).toBeNull()
  })

  it('devine : trouvé au 3e essai = 6 points, rien après la bonne réponse', () => {
    const mystery = dailyMystery(DAY)
    const others = characters.filter((c) => c.hints && c.id !== mystery).slice(0, 2).map((c) => c.id)
    const v = verifyDaily('devine', DAY, [...others, mystery])
    expect(v).toEqual({ score: 3, rank: 6, points: 75 })
    expect(verifyDaily('devine', DAY, [mystery, others[0]])).toBeNull()
    expect(verifyDaily('devine', DAY, others)).toBeNull() // pas fini
    expect(characterById.get(mystery)?.hints).toBeTruthy()
  })

  it('bingo : les cases posées sont recomptées', () => {
    let s = newBingoSolo('normal', DAY)
    while (!s.winner) {
      const id = currentCard(s)!
      const cell = s.criteria.findIndex((t, i) => !s.cards.X[i] && matchesCriterion(id, t))
      s = applyBingo(s, cell < 0 ? { kind: 'pass' } : { kind: 'place', cell }, 'X')
    }
    expect(verifyDaily('bingo', DAY, movesOf('bingo', s))?.score).toBe(filled(s.cards.X))
  })

  it('plus ou moins : la série est rejouée, une série inventée est refusée', () => {
    let s = newHol(dailyCategory(DAY), 'normal', DAY)
    const byId = (id: string) => characterById.get(id)!
    for (let i = 0; i < 5; i++) {
      const more = valueOf(byId(s.next), s.cat)! > valueOf(byId(s.current), s.cat)!
      s = answer(s, more ? 'more' : 'less')
    }
    const wrong = valueOf(byId(s.next), s.cat)! > valueOf(byId(s.current), s.cat)! ? 'less' : 'more'
    s = answer(s, wrong)
    expect(s.over).toBe(true)
    expect(verifyDaily('hol', DAY, movesOf('hol', s))?.score).toBe(s.score)
    expect(verifyDaily('hol', DAY, [])).toBeNull() // partie pas finie
    expect(verifyDaily('hol', DAY, ['plus'])).toBeNull()
    // Une série ne peut pas être plus longue que les bonnes réponses données.
    const v = verifyDaily('hol', DAY, ['more', 'more', 'more', 'more', 'more', 'more', 'more', 'more'])
    expect(v === null || v.score < 8).toBe(true)
  })

  it('fruits, chronologie, qui se cache, draft : même score que le jeu', () => {
    let f = newFruits('normal', DAY)
    for (const q of f.questions) f = fruitAnswer(f, q.options.find((o) => isRight(q, o))!)
    expect(verifyDaily('fruits', DAY, movesOf('fruits', f))?.score).toBe(fruitsScore(f))

    let c = newChrono('normal', DAY)
    for (const r of c.rounds) c = submit(c, solution(r))
    expect(verifyDaily('chrono', DAY, movesOf('chrono', c))?.score).toBe(chronoScore(c))
    expect(chronoScore(c)).toBe(20)

    let si = newSilhouette('normal', DAY)
    si.ids.forEach((id, i) => {
      if (i > 0) si = nextRound(si)
      si = silGuess(si, id)
    })
    expect(verifyDaily('silhouette', DAY, movesOf('silhouette', si))?.score).toBe(silScore(si))

    let d = newDraft('normal', DAY)
    for (const r of d.rounds) d = pick(d, bestOf(r))
    expect(verifyDaily('draft', DAY, movesOf('draft', d))?.score).toBe(percent(d))
    expect(percent(d)).toBe(100)
    // Un pirate qui n'était pas proposé ne compte pas : la partie n'avance pas.
    expect(verifyDaily('draft', DAY, ['luffy', 'luffy', 'luffy', 'luffy', 'luffy', 'luffy'])).toBeNull()
  })

  it('un autre jour donne une autre partie : les coups d’hier ne valent pas pour aujourd’hui', () => {
    let c = newChrono('normal', DAY)
    for (const r of c.rounds) c = submit(c, solution(r))
    const other = verifyDaily('chrono', '2026-12-08', movesOf('chrono', c))
    expect(other === null || other.score < 20).toBe(true)
  })
})
