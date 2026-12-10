import { submitDaily } from '../../app/account'
import { useEffect, useState } from 'react'
import Photo from '../../components/Photo'
import { characterById } from '../../data/characters'
import { dayKey } from '../../core/day'
import { recordGame } from '../../core/profile'
import { formatBerry } from '../../core/rewards'
import { play } from '../../app/sound'
import { useProfile } from '../../app/useProfile'
import { frDate, loadDaily, saveDaily, siteUrl, useCopy } from '../../app/share'
import { GRID_LEVELS, type GridLevel } from '../morpion/engine'
import { bestOf, bestPicks, bestTotal, bountyOf, isOver, newDraft, percent, pick, total, type DraftState } from './engine'

const KEY = (day: string) => `op11-draft-${day}`
const WIN_AT = 80 // % du meilleur équipage possible

function load(daily: boolean, level: GridLevel): DraftState {
  if (!daily) return newDraft(level)
  const day = dayKey()
  const fresh = newDraft('normal', day)
  return loadDaily<DraftState>(KEY(day), (s) => s.gid === fresh.gid && s.rounds.flat().join() === fresh.rounds.flat().join()) ?? fresh
}

export default function Draft({ daily, level, onQuit, onRandom }: { daily: boolean; level: GridLevel; onQuit: () => void; onRandom: () => void }) {
  const p = useProfile()
  const [state, setState] = useState<DraftState>(() => load(daily, level))
  const [copy, copied] = useCopy()
  const over = isOver(state)
  const pct = percent(state)

  useEffect(() => {
    if (!over || !state.rounds.length) return
    const good = bestPicks(state)
    submitDaily('draft', state)
    recordGame({
      id: state.gid, mode: 'draft', daily: state.daily, level: state.level, outcome: pct >= WIN_AT ? 'win' : 'loss',
      correct: good, wrong: state.picks.length - good, characters: state.picks, score: pct, recordKey: 'draft',
    })
    play(pct >= WIN_AT ? 'win' : 'wrong')
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [over, state.gid])

  function choose(id: string) {
    const next = pick(state, id)
    if (next === state) return
    setState(next)
    if (next.daily) saveDaily(KEY(next.daily), next)
  }

  const levelLabel = GRID_LEVELS.find((l) => l.id === state.level)?.label
  const crew = (
    <div className="draft-crew" aria-label="Ton équipage">
      {state.rounds.map((_, i) => {
        const id = state.picks[i]
        const c = id ? characterById.get(id) : null
        return (
          <div key={i} className={`draft-slot ${c ? 'filled' : ''}`}>
            {c ? <Photo character={c} className="draft-slot-photo" /> : <span aria-hidden="true">?</span>}
            {c && <span className="sr-only">{c.name}</span>}
          </div>
        )
      })}
    </div>
  )

  if (over) {
    const title = state.daily ? `Draft du ${frDate(state.daily)}` : `Draft de primes (${levelLabel})`
    return (
      <section className="quiz">
        <div className="solo-head">
          <div>
            <p className="label">{state.daily ? 'Défi du jour' : `Au hasard · ${levelLabel}`}</p>
            <p className="solo-score">{pct}<span> %</span></p>
          </div>
          <div className="guesses">
            <p className="label">Record</p>
            <p className="bingo-left">{Math.max(p.records?.draft ?? 0, pct)} %</p>
          </div>
        </div>
        <p role="status" className="turn-text over">
          Ton équipage : {formatBerry(total(state.picks, state.daily))} sur {formatBerry(bestTotal(state))} possibles.
        </p>
        {crew}
        <ol className="quiz-recap">
          {state.rounds.map((round, i) => {
            const mine = state.picks[i]
            const best = bestOf(round, state.daily)
            return (
              <li key={i} className={mine === best ? 'ok' : 'wrong'}>
                <span className="recap-mark" aria-label={mine === best ? 'Meilleur choix' : 'Pas le meilleur choix'}>{mine === best ? '✓' : '✗'}</span>{' '}
                {round.map((id) => (
                  <span key={id} className={`draft-recap ${id === mine ? 'mine' : ''}`}>
                    {characterById.get(id)?.name} <span className="muted">{formatBerry(bountyOf(id, state.daily)!)}</span>{id === best ? ' 👑' : ''}
                  </span>
                ))}
              </li>
            )
          })}
        </ol>
        <p className="muted small center">👑 : la plus grosse prime du tour. En gras : ton choix.</p>
        <div className="game-actions">
          <button className="primary" onClick={() => copy(`One Piece 11 · ${title} : ${pct} % (${bestPicks(state)}/${state.rounds.length} 👑)\n${siteUrl()}`)}>{copied ? 'Copié !' : 'Copier mon score'}</button>
          {state.daily ? <button onClick={onRandom}>Au hasard</button> : <button onClick={() => setState(newDraft(state.level))}>Rejouer</button>}
          <button className="ghost" onClick={onQuit}>Retour</button>
        </div>
      </section>
    )
  }

  const i = state.picks.length
  return (
    <section className="quiz">
      <div className="solo-head">
        <div>
          <p className="label">{state.daily ? 'Défi du jour' : `Au hasard · ${levelLabel}`} · recrue {i + 1}/{state.rounds.length}</p>
          <p className="solo-score">Draft</p>
        </div>
      </div>
      <p className="turn-text">Recrute celui qui a la <strong>plus grosse prime</strong>. Les primes sont cachées jusqu’à la fin.</p>
      <div className="quiz-options draft-options">
        {state.rounds[i].map((id) => {
          const c = characterById.get(id)!
          return (
            <button key={id} className="quiz-option" onClick={() => choose(id)} aria-label={`Recruter ${c.name}`}>
              <Photo character={c} className="quiz-photo" />
              <span className="quiz-name">{c.name}</span>
            </button>
          )
        })}
      </div>
      {crew}
      <div className="game-actions"><button className="ghost" onClick={onQuit}>Retour</button></div>
    </section>
  )
}
