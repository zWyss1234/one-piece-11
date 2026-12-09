import { submitDaily } from '../../app/account'
import { useEffect, useState } from 'react'
import Photo from '../../components/Photo'
import { characterById } from '../../data/characters'
import { dayKey } from '../../core/day'
import { recordGame } from '../../core/profile'
import { play } from '../../app/sound'
import { useProfile } from '../../app/useProfile'
import { frDate, loadDaily, saveDaily, siteUrl, useCopy } from '../../app/share'
import { GRID_LEVELS, type GridLevel } from '../morpion/engine'
import { answer, fruitByName, isOver, isRight, newFruits, scoreOf, type FruitsState } from './engine'

const KEY = (day: string) => `op11-fruits-${day}`

function load(daily: boolean, level: GridLevel): FruitsState {
  if (!daily) return newFruits(level)
  const day = dayKey()
  const fresh = newFruits('normal', day)
  return loadDaily<FruitsState>(KEY(day), (s) => s.gid === fresh.gid && s.questions.length === fresh.questions.length) ?? fresh
}

export default function Fruits({ daily, level, onQuit, onRandom }: { daily: boolean; level: GridLevel; onQuit: () => void; onRandom: () => void }) {
  const p = useProfile()
  const [state, setState] = useState<FruitsState>(() => load(daily, level))
  const [reveal, setReveal] = useState<string | null>(null) // personnage choisi, montré avant la question suivante
  const [copy, copied] = useCopy()
  const over = isOver(state)
  // 10 fruits d'habitude ; moins si l'anti-spoiler en écarte. Gagné à partir de 70 %.
  const QUESTIONS = state.questions.length
  const WIN_AT = Math.ceil(QUESTIONS * 0.7)
  const score = scoreOf(state)

  useEffect(() => {
    if (!over) return
    submitDaily('fruits', state)
    recordGame({
      id: state.gid, mode: 'fruits', daily: state.daily, level: state.level, outcome: score >= WIN_AT ? 'win' : 'loss',
      correct: score, wrong: QUESTIONS - score,
      characters: state.answers.filter((id, i) => isRight(state.questions[i], id)),
      score, recordKey: 'fruits',
    })
    play(score >= WIN_AT ? 'win' : 'wrong')
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [over, state.gid])

  const index = state.answers.length
  const q = state.questions[Math.min(index, state.questions.length - 1)]

  function choose(id: string) {
    if (over || reveal) return
    setReveal(id)
    play(isRight(q, id) ? 'ok' : 'wrong')
    window.setTimeout(() => {
      setReveal(null)
      setState((s) => {
        const next = answer(s, id)
        if (next.daily) saveDaily(KEY(next.daily), next)
        return next
      })
    }, 1100)
  }

  const title = state.daily ? `Fruits du jour (${frDate(state.daily)})` : `Fruits du démon (${state.level})`
  const shareText = () => `One Piece 11 · ${title} : ${score}/${QUESTIONS}\n${state.answers.map((id, i) => (isRight(state.questions[i], id) ? '🍇' : '⬛')).join('')}\n${siteUrl()}`

  if (over) {
    return (
      <section className="quiz">
        <div className="solo-head">
          <div>
            <p className="label">{state.daily ? 'Défi du jour' : `Au hasard · ${GRID_LEVELS.find((l) => l.id === state.level)?.label}`}</p>
            <p className="solo-score" key={score}>{score}<span>/{QUESTIONS}</span></p>
          </div>
          <div className="guesses">
            <p className="label">Record</p>
            <p className="bingo-left">{Math.max(p.records?.fruits ?? 0, score)}</p>
          </div>
        </div>
        <p className="turn-text over">{score === QUESTIONS && QUESTIONS > 0 ? 'Sans faute : un vrai botaniste ! 🍇' : score >= WIN_AT ? 'Bien joué !' : 'La mer est vaste : retente ta chance.'}</p>
        <ol className="quiz-recap">
          {state.questions.map((qq, i) => {
            const ok = isRight(qq, state.answers[i])
            const holders = fruitByName.get(qq.fruit)!.holders.map((id) => characterById.get(id)?.name).filter(Boolean).join(' ou ')
            return (
              <li key={qq.fruit} className={ok ? 'ok' : 'wrong'}>
                <span aria-label={ok ? 'Juste' : 'Faux'}>{ok ? '✓' : '✗'}</span> <strong>{qq.fruit}</strong> : {holders}
                {!ok && <span className="muted"> (tu as dit {characterById.get(state.answers[i])?.name})</span>}
              </li>
            )
          })}
        </ol>
        <div className="game-actions">
          <button className="primary" onClick={() => copy(shareText())}>{copied ? 'Copié !' : 'Copier mon score'}</button>
          {state.daily ? <button onClick={onRandom}>Au hasard</button> : <button onClick={() => setState(newFruits(state.level))}>Rejouer</button>}
          <button className="ghost" onClick={onQuit}>Retour</button>
        </div>
        {state.daily && <p className="muted center">Nouveaux fruits demain.</p>}
      </section>
    )
  }

  return (
    <section className="quiz">
      <div className="solo-head">
        <div>
          <p className="label">{state.daily ? 'Défi du jour' : `Au hasard · ${GRID_LEVELS.find((l) => l.id === state.level)?.label}`} · fruit {index + 1}/{QUESTIONS}</p>
          <p className="solo-score" key={score}>{score}<span>/{QUESTIONS}</span></p>
        </div>
      </div>
      <div className="fruit-card">
        <p className="label">{q.type ?? 'Fruit du démon'}</p>
        <p className="fruit-name">{q.fruit}</p>
        <p className="muted">Qui a mangé ce fruit ?</p>
      </div>
      <div className="quiz-options">
        {q.options.map((id) => {
          const c = characterById.get(id)!
          const state_ = reveal ? (isRight(q, id) ? 'ok' : id === reveal ? 'wrong' : 'dim') : ''
          return (
            <button key={id} className={`quiz-option ${state_}`} disabled={!!reveal} onClick={() => choose(id)} aria-label={c.name}>
              <Photo character={c} className="quiz-photo" />
              <span className="quiz-name">{c.name}</span>
              {state_ === 'ok' && <span className="quiz-mark" aria-hidden="true">✓</span>}
              {state_ === 'wrong' && <span className="quiz-mark" aria-hidden="true">✗</span>}
            </button>
          )
        })}
      </div>
      <p className="muted small center" aria-live="polite">{reveal ? (isRight(q, reveal) ? 'Bonne réponse !' : 'Raté !') : 'Les quatre ont mangé un fruit du démon.'}</p>
      <div className="game-actions"><button className="ghost" onClick={onQuit}>Retour</button></div>
    </section>
  )
}
