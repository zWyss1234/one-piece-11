import { useEffect, useState } from 'react'
import CharacterPicker from '../../components/CharacterPicker'
import { characterById } from '../../data/characters'
import { recordGame } from '../../core/profile'
import { play } from '../../app/sound'
import { useProfile } from '../../app/useProfile'
import { siteUrl, useCopy } from '../../app/share'
import { GRID_LEVELS, type GridLevel } from '../morpion/engine'
import ReportButton from '../../components/ReportButton'
import { examples, isOver, LIVES, newSurvie, respond, scoreOf, type SurvieState } from './engine'

export default function Survie({ level, onQuit }: { daily: boolean; level: GridLevel; onQuit: () => void; onRandom: () => void }) {
  const p = useProfile()
  const [state, setState] = useState<SurvieState>(() => newSurvie(level))
  const [query, setQuery] = useState('')
  const [copy, copied] = useCopy()
  const over = isOver(state)
  const score = scoreOf(state)
  const best = Math.max(p.records?.survie ?? 0, over ? score : 0)

  useEffect(() => {
    if (!over) return
    recordGame({
      id: state.gid, mode: 'survie', daily: null, level: state.level, outcome: score >= 15 ? 'win' : 'loss',
      correct: score, wrong: LIVES - state.lives, characters: state.used, score, recordKey: 'survie',
    })
    play(score >= 15 ? 'win' : 'wrong')
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [over, state.gid])

  function act(id: string | null) {
    const next = respond(state, id)
    if (next === state) return
    if (!isOver(next)) play(next.history.at(-1)!.ok ? 'ok' : 'wrong')
    setQuery('')
    setState(next)
  }

  const last = state.history.at(-1)
  const levelLabel = GRID_LEVELS.find((l) => l.id === state.level)?.label
  return (
    <section className="quiz">
      <div className="solo-head">
        <div>
          <p className="label">Survie · {levelLabel}</p>
          <p className="solo-score" key={score}>{score}</p>
        </div>
        <div className="guesses">
          <p className="label">Vies</p>
          <p className="survie-lives" aria-label={`${state.lives} vie${state.lives > 1 ? 's' : ''} sur ${LIVES}`}>
            {Array.from({ length: LIVES }, (_, i) => <span key={i} className={i < state.lives ? 'on' : 'off'}>♥</span>)}
          </p>
        </div>
      </div>

      {last && (
        <p className={`last ${last.ok ? 'ok' : 'wrong'}`} aria-live="polite">
          {last.ok
            ? `✓ ${characterById.get(last.id!)?.name}`
            : `✗ ${last.id ? `${characterById.get(last.id)?.name} ne convient pas.` : 'Question passée.'} Il fallait par exemple : ${examples(last.tags, state.used).join(', ')}.`}
        </p>
      )}
      {last && !last.ok && last.id && (
        <ReportButton key={`${state.used.length}:${last.id}:${state.lives}`} mode="survie" character={last.id} criteria={last.tags} />
      )}

      {over ? (
        <>
          <p className="turn-text over">{state.question ? `Plus de vies ! ${score} bonne${score > 1 ? 's' : ''} réponse${score > 1 ? 's' : ''}.` : 'Plus aucune question possible : tu as tout donné !'}</p>
          <p className="muted center">Record : {best}</p>
          <div className="game-actions">
            <button className="primary" onClick={() => copy(`One Piece 11 · Survie (${levelLabel}) : ${score} bonnes réponses ❤️\n${siteUrl()}`)}>{copied ? 'Copié !' : 'Copier mon score'}</button>
            <button onClick={() => setState(newSurvie(state.level))}>Rejouer</button>
            <button className="ghost" onClick={onQuit}>Retour</button>
          </div>
        </>
      ) : (
        <>
          <p className="label center">Question {state.history.length + 1} · cite un personnage qui remplit les deux critères</p>
          <CharacterPicker
            row={state.question!.tags[0]}
            col={state.question!.tags[1]}
            query={query}
            onQuery={setQuery}
            used={state.used}
            onPick={(id) => act(id)}
            onClose={() => setQuery('')}
          />
          <div className="game-actions">
            <button onClick={() => act(null)}>Passer (−1 vie)</button>
            <button className="ghost" onClick={onQuit}>Abandonner</button>
          </div>
          <p className="muted small center">Record : {best} · chaque personnage ne sert qu’une fois.</p>
        </>
      )}
    </section>
  )
}
