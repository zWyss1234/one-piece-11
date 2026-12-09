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
import { chapterOf, inOrder, isOver, MAX_SCORE, newChrono, PER_ROUND, roundScore, ROUNDS, scoreOf, solution, submit, WIN_AT, type ChronoState } from './engine'

const KEY = (day: string) => `op11-chrono-${day}`
const nth = (n: number) => (n === 1 ? '1re' : `${n}e`)

function load(daily: boolean, level: GridLevel): ChronoState {
  if (!daily) return newChrono(level)
  const day = dayKey()
  const fresh = newChrono('normal', day)
  return loadDaily<ChronoState>(KEY(day), (s) => s.gid === fresh.gid && s.rounds.flat().join() === fresh.rounds.flat().join()) ?? fresh
}

export default function Chrono({ daily, level, onQuit, onRandom }: { daily: boolean; level: GridLevel; onQuit: () => void; onRandom: () => void }) {
  const p = useProfile()
  const [state, setState] = useState<ChronoState>(() => load(daily, level))
  const [order, setOrder] = useState<string[]>([])
  const [shown, setShown] = useState<number | null>(null) // manche dont on montre la correction
  const [copy, copied] = useCopy()
  const over = isOver(state) && shown === null
  const score = scoreOf(state)

  useEffect(() => {
    if (!isOver(state)) return
    submitDaily('chrono', state)
    recordGame({
      id: state.gid, mode: 'chrono', daily: state.daily, level: state.level, outcome: score >= WIN_AT ? 'win' : 'loss',
      correct: score, wrong: MAX_SCORE - score,
      characters: state.orders.flatMap((o) => inOrder(o)),
      score, recordKey: 'chrono',
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOver(state), state.gid])

  const levelLabel = GRID_LEVELS.find((l) => l.id === state.level)?.label
  const head = (
    <div className="solo-head">
      <div>
        <p className="label">{state.daily ? 'Défi du jour' : `Au hasard · ${levelLabel}`}{!over && ` · manche ${Math.min((shown ?? state.orders.length) + 1, ROUNDS)}/${ROUNDS}`}</p>
        <p className="solo-score" key={score}>{score}<span>/{MAX_SCORE}</span></p>
      </div>
      <div className="guesses">
        <p className="label">Record</p>
        <p className="bingo-left">{Math.max(p.records?.chrono ?? 0, isOver(state) ? score : 0)}</p>
      </div>
    </div>
  )

  function validate() {
    const next = submit(state, order)
    if (next === state) return
    const pts = roundScore(state.rounds[state.orders.length], order)
    play(pts === PER_ROUND ? 'ok' : pts === 0 ? 'wrong' : 'ok')
    setShown(state.orders.length)
    setOrder([])
    setState(next)
    if (next.daily) saveDaily(KEY(next.daily), next)
  }

  function toggle(id: string) {
    setOrder((o) => (o.includes(id) ? o.slice(0, o.indexOf(id)) : [...o, id]))
  }

  // Correction d'une manche : le bon ordre, avec les chapitres.
  if (shown !== null) {
    const ids = state.rounds[shown]
    const mine = state.orders[shown]
    const pts = roundScore(ids, mine)
    const kept = new Set(inOrder(mine))
    const last = shown === ROUNDS - 1
    return (
      <section className="quiz">
        {head}
        <p role="status" className="turn-text">{pts === PER_ROUND ? 'Parfait ! 4/4' : `${pts}/${PER_ROUND} dans le bon ordre`}</p>
        <ol className="chrono-list">
          {solution(ids).map((id, i) => {
            const c = characterById.get(id)!
            const ok = kept.has(id)
            return (
              <li key={id} className={`chrono-item ${ok ? 'ok' : 'wrong'}`}>
                <span className="chrono-rank">{i + 1}</span>
                <Photo character={c} className="chrono-photo" />
                <span className="chrono-name">{c.name}<span className="muted small">Chapitre {chapterOf(id)}</span></span>
                <span className="chrono-mark" aria-label={ok ? 'Dans le bon ordre' : `Mal placé : tu l’avais mis en ${nth(mine.indexOf(id) + 1)} position`}>{ok ? '✓' : `✗ ${nth(mine.indexOf(id) + 1)}`}</span>
              </li>
            )
          })}
        </ol>
        <div className="game-actions">
          <button className="primary" onClick={() => { setShown(null); if (last) play(score >= WIN_AT ? 'win' : 'wrong') }}>{last ? 'Voir mon score' : 'Manche suivante'}</button>
        </div>
      </section>
    )
  }

  if (over) {
    const title = state.daily ? `Chronologie du ${frDate(state.daily)}` : `Chronologie (${levelLabel})`
    const text = `One Piece 11 · ${title} : ${score}/${MAX_SCORE}\n${state.orders.map((o, i) => '🟩'.repeat(roundScore(state.rounds[i], o)) + '⬛'.repeat(PER_ROUND - roundScore(state.rounds[i], o))).join('\n')}\n${siteUrl()}`
    return (
      <section className="quiz">
        {head}
        <p role="status" className="turn-text over">{score === MAX_SCORE ? 'Sans faute : un vrai historien ! 📜' : score >= WIN_AT ? 'Belle mémoire !' : 'Relis tes tomes et reviens !'}</p>
        <div className="game-actions">
          <button className="primary" onClick={() => copy(text)}>{copied ? 'Copié !' : 'Copier mon score'}</button>
          {state.daily ? <button onClick={onRandom}>Au hasard</button> : <button onClick={() => { setState(newChrono(state.level)); setOrder([]) }}>Rejouer</button>}
          <button className="ghost" onClick={onQuit}>Retour</button>
        </div>
        {state.daily && <p className="muted center">Nouvelle chronologie demain.</p>}
      </section>
    )
  }

  const ids = state.rounds[state.orders.length]
  return (
    <section className="quiz">
      {head}
      <p className="turn-text">Touche les personnages du <strong>premier apparu</strong> au <strong>dernier apparu</strong> dans le manga.</p>
      <div className="quiz-options">
        {ids.map((id) => {
          const c = characterById.get(id)!
          const n = order.indexOf(id)
          return (
            <button key={id} className={`quiz-option ${n >= 0 ? 'picked' : ''}`} onClick={() => toggle(id)} aria-label={`${c.name}${n >= 0 ? `, position ${n + 1}` : ''}`}>
              <Photo character={c} className="quiz-photo" />
              <span className="quiz-name">{c.name}</span>
              {n >= 0 && <span className="quiz-mark" aria-hidden="true">{n + 1}</span>}
            </button>
          )
        })}
      </div>
      <div className="game-actions">
        <button className="primary" disabled={order.length !== PER_ROUND} onClick={validate}>Valider l’ordre</button>
        {order.length > 0 && <button onClick={() => setOrder([])}>Recommencer</button>}
        <button className="ghost" onClick={onQuit}>Retour</button>
      </div>
      <p className="muted small center">Touche un personnage déjà choisi pour le retirer. Chaque personnage dans le bon ordre par rapport aux autres rapporte un point.</p>
    </section>
  )
}
