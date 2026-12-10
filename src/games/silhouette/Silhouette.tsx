import { submitDaily } from '../../app/account'
import { useEffect, useState } from 'react'
import CharacterPicker from '../../components/CharacterPicker'
import { characterById } from '../../data/characters'
import { dayKey } from '../../core/day'
import { recordGame } from '../../core/profile'
import { play } from '../../app/sound'
import { useProfile } from '../../app/useProfile'
import { frDate, loadDaily, saveDaily, siteUrl, useCopy } from '../../app/share'
import { GRID_LEVELS, type GridLevel } from '../morpion/engine'
import {
  currentRound, guess, isOver, isRoundDone, MAX_SCORE, newSilhouette, nextRound, REVEAL, roundPoints, scoreOf, TRIES, WIN_AT,
  type SilhouetteState,
} from './engine'

const KEY = (day: string) => `op11-silhouette-${day}`

function load(daily: boolean, level: GridLevel): SilhouetteState {
  if (!daily) return newSilhouette(level)
  const day = dayKey()
  const fresh = newSilhouette('normal', day)
  return loadDaily<SilhouetteState>(KEY(day), (s) => s.gid === fresh.gid && s.ids.join() === fresh.ids.join()) ?? fresh
}

export default function Silhouette({ daily, level, onQuit, onRandom }: { daily: boolean; level: GridLevel; onQuit: () => void; onRandom: () => void }) {
  const p = useProfile()
  const [state, setState] = useState<SilhouetteState>(() => load(daily, level))
  const [query, setQuery] = useState('')
  const [copy, copied] = useCopy()
  const over = isOver(state)
  const score = scoreOf(state)

  useEffect(() => {
    if (!over || !state.ids.length) return
    submitDaily('silhouette', state)
    recordGame({
      id: state.gid, mode: 'silhouette', daily: state.daily, level: state.level, outcome: score >= WIN_AT ? 'win' : 'loss',
      correct: state.ids.filter((_, i) => roundPoints(state, i) > 0).length,
      wrong: state.guesses.flat().filter((id) => !state.ids.includes(id)).length,
      characters: state.ids.filter((_, i) => roundPoints(state, i) > 0),
      score, recordKey: 'silhouette',
    })
    play(score >= WIN_AT ? 'win' : 'wrong')
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [over, state.gid])

  function update(next: SilhouetteState) {
    setState(next)
    if (next.daily) saveDaily(KEY(next.daily), next)
  }

  function onGuess(id: string) {
    const next = guess(state, id)
    if (next === state) return
    setQuery('')
    const i = next.guesses.length - 1
    if (!isOver(next)) play(next.guesses[i].includes(next.ids[i]) ? 'ok' : 'wrong')
    update(next)
  }

  const levelLabel = GRID_LEVELS.find((l) => l.id === state.level)?.label
  const head = (
    <div className="solo-head">
      <div>
        <p className="label">{state.daily ? 'Défi du jour' : `Au hasard · ${levelLabel}`}{!over && ` · personnage ${state.guesses.length}/${state.ids.length}`}</p>
        <p className="solo-score" key={score}>{score}<span>/{MAX_SCORE}</span></p>
      </div>
      <div className="guesses">
        <p className="label">Record</p>
        <p className="bingo-left">{Math.max(p.records?.silhouette ?? 0, over ? score : 0)}</p>
      </div>
    </div>
  )

  if (over) {
    const title = state.daily ? `Qui se cache ? du ${frDate(state.daily)}` : `Qui se cache ? (${levelLabel})`
    const line = state.ids.map((_, i) => ['⬛', '🟥', '🟧', '🟨', '🟩'][roundPoints(state, i)]).join('')
    return (
      <section className="quiz">
        {head}
        <p className="turn-text over">{score === MAX_SCORE ? 'Tous du premier coup : quel œil ! 👁️' : score >= WIN_AT ? 'Bien vu !' : 'Ils se cachaient bien…'}</p>
        <ol className="quiz-recap">
          {state.ids.map((id, i) => {
            const pts = roundPoints(state, i)
            return (
              <li key={id} className={pts ? 'ok' : 'wrong'}>
                <span className="recap-mark" aria-label={pts ? 'Trouvé' : 'Pas trouvé'}>{pts ? '✓' : '✗'}</span> <strong>{characterById.get(id)?.name}</strong> : {pts ? `trouvé en ${TRIES - pts + 1} essai${TRIES - pts > 0 ? 's' : ''} (${pts} pt${pts > 1 ? 's' : ''})` : 'pas trouvé'}
              </li>
            )
          })}
        </ol>
        <div className="game-actions">
          <button className="primary" onClick={() => copy(`One Piece 11 · ${title} : ${score}/${MAX_SCORE}\n${line}\n${siteUrl()}`)}>{copied ? 'Copié !' : 'Copier mon score'}</button>
          {state.daily ? <button onClick={onRandom}>Au hasard</button> : <button onClick={() => setState(newSilhouette(state.level))}>Rejouer</button>}
          <button className="ghost" onClick={onQuit}>Retour</button>
        </div>
        {state.daily && <p className="muted center">Nouveaux personnages demain.</p>}
      </section>
    )
  }

  const i = currentRound(state)
  const target = characterById.get(state.ids[i])!
  const tries = state.guesses[i]
  const done = isRoundDone(state, i)
  const found = tries.includes(target.id)
  const step = REVEAL[Math.min(tries.length, REVEAL.length - 1)]
  return (
    <section className="quiz">
      {head}
      <div className="sil-frame" aria-label={done ? `Photo de ${target.name}` : 'Photo cachée à deviner'}>
        <img
          key={target.id}
          className="sil-photo"
          src={target.image}
          alt=""
          style={done ? undefined : { transform: `scale(${step.zoom})`, filter: `blur(${step.blur}px)` }}
        />
      </div>
      <p className={`last ${done ? (found ? 'ok' : 'wrong') : ''}`} aria-live="polite">
        {done
          ? found ? `✓ C’est bien ${target.name} ! +${roundPoints(state, i)} pt${roundPoints(state, i) > 1 ? 's' : ''}` : `✗ C’était ${target.name}.`
          : tries.length
            ? `✗ Pas ${characterById.get(tries[tries.length - 1])?.name}. Encore ${TRIES - tries.length} essai${TRIES - tries.length > 1 ? 's' : ''}, la photo se précise.`
            : `Qui se cache derrière cette photo ? ${TRIES} essais.`}
      </p>
      {done ? (
        <div className="game-actions">
          <button className="primary" onClick={() => update(nextRound(state))}>Personnage suivant</button>
        </div>
      ) : (
        <CharacterPicker title="Ton idée" query={query} onQuery={setQuery} used={tries} onPick={onGuess} onClose={() => setQuery('')} />
      )}
      <div className="game-actions"><button className="ghost" onClick={onQuit}>Retour</button></div>
    </section>
  )
}
