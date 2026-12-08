import { useEffect, useState } from 'react'
import { recordGrille } from '../../app/record'
import { play } from '../../app/sound'
import { characterById, shortName } from '../../data/characters'
import { CRITERIA, GRID_LEVELS, type GridLevel } from '../morpion/engine'
import { GUESSES, buyHint, guess, isOver, newGrille, score, shareText, todayKey, type GrilleState } from './engine'
import Photo from '../../components/Photo'
import CharacterPicker from '../../components/CharacterPicker'
import Solutions from '../../components/Solutions'

const STORAGE_PREFIX = 'op11-grille-'

/** La grille du jour reprend là où on l'a laissée (même après avoir fermé la page). */
function loadDaily(): GrilleState {
  const key = todayKey()
  try {
    const saved = localStorage.getItem(STORAGE_PREFIX + key)
    if (saved) {
      const s = JSON.parse(saved) as GrilleState
      if (s.daily === key && s.cells.every((c) => c === null || characterById.has(c))) {
        // Sauvegarde d'avant la nouvelle règle : on rend les essais dépensés en bonnes réponses.
        if (!s.freeHits) return { ...s, freeHits: true, guessesLeft: Math.min(GUESSES, s.guessesLeft + score(s)) }
        return s
      }
    }
  } catch {
    /* stockage indisponible ou abîmé : nouvelle grille */
  }
  return newGrille(key)
}

function saveDaily(s: GrilleState) {
  if (!s.daily) return
  try {
    localStorage.setItem(STORAGE_PREFIX + s.daily, JSON.stringify(s))
  } catch {
    /* pas grave : la partie continue sans sauvegarde */
  }
}

export default function Grille({ daily, level = 'normal', onQuit, onRandom }: { daily: boolean; level?: GridLevel; onQuit: () => void; onRandom: () => void }) {
  const [state, setState] = useState<GrilleState>(() => (daily ? loadDaily() : newGrille(null, level)))
  const [pick, setPick] = useState<{ cell: number; query: string } | null>(null)
  const [copied, setCopied] = useState(false)
  const over = isOver(state)

  // Partie finie : elle compte dans le profil (une seule fois, même si on revient sur la page).
  useEffect(() => {
    if (over) recordGrille(state)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [over, state.gid])

  function update(next: GrilleState) {
    if (next.last && next.last !== state.last && !isOver(next)) play(next.last.ok ? 'ok' : 'wrong')
    setState(next)
    saveDaily(next)
  }

  function onPick(characterId: string) {
    if (!pick) return
    update(guess(state, pick.cell, characterId))
    setPick(null)
  }

  async function share() {
    try {
      await navigator.clipboard.writeText(shareText(state))
      setCopied(true)
      setTimeout(() => setCopied(false), 1500)
    } catch {
      /* copie refusée : rien à faire */
    }
  }

  const last = state.last
  const lastChar = last ? characterById.get(last.characterId) : null

  return (
    <section className="morpion grille-solo">
      <div className="solo-head">
        <div>
          <p className="label">{state.daily ? 'Grille du jour' : `Grille au hasard · ${GRID_LEVELS.find((l) => l.id === (state.level ?? 'normal'))?.label}`}</p>
          <p className="solo-score">{score(state)}<span>/9</span></p>
        </div>
        <div className="guesses" aria-label={`${state.guessesLeft} essais restants sur ${GUESSES}`}>
          <p className="label">Essais</p>
          <div className="pips">
            {Array.from({ length: GUESSES }, (_, i) => (
              <span key={i} className={i < state.guessesLeft ? 'pip on' : 'pip'} />
            ))}
          </div>
        </div>
      </div>

      <div className="turn">
        {last && lastChar ? (
          <p className={`last ${last.ok ? 'ok' : 'wrong'}`}>
            {last.ok ? `✓ ${lastChar.name}` : `✗ ${lastChar.name} ne remplit pas les deux critères.`}
          </p>
        ) : (
          <p className="last muted">Seules les mauvaises réponses coûtent un essai.</p>
        )}
        <p className={`turn-text ${over ? 'over' : ''}`}>
          {over ? endText(score(state)) : 'Choisis une case.'}
        </p>
      </div>

      <div className="board" role="grid" key={state.rows.join() + state.cols.join()}>
        <div className="corner" />
        {state.cols.map((c) => (
          <div key={c} className="crit col">{CRITERIA[c]}</div>
        ))}
        {state.rows.map((r, ri) => (
          <div key={r} className="board-row" role="row">
            <div className="crit row">{CRITERIA[r]}</div>
            {state.cols.map((_, ci) => {
              const i = ri * 3 + ci
              const id = state.cells[i]
              const char = id ? characterById.get(id) : null
              const flash = last && !last.ok && last.cell === i
              return (
                <button
                  key={i}
                  role="gridcell"
                  className={['cell', char ? 'owned solo-found' : '', pick?.cell === i ? 'selected' : '', flash ? 'flash-wrong' : ''].join(' ')}
                  disabled={over || !!char}
                  onClick={() => setPick({ cell: i, query: '' })}
                  aria-label={`${CRITERIA[r]} et ${CRITERIA[state.cols[ci]]}${char ? ` : ${char.name}` : ''}`}
                >
                  {char && (
                    <>
                      <Photo character={char} className="cell-photo" />
                      <span className="cell-name" title={char.name}>{shortName(char)}</span>
                    </>
                  )}
                </button>
              )
            })}
          </div>
        ))}
      </div>

      {!over && pick && (
        <div className="hint-row">
          {state.hints?.[pick.cell] ? (
            <p className="hint-text">Indice : une réponse commence par « <strong>{state.hints[pick.cell]}</strong> »</p>
          ) : (
            <button className="ghost" disabled={state.guessesLeft <= 1} onClick={() => update(buyHint(state, pick.cell))}>
              Indice (coûte 1 essai)
            </button>
          )}
        </div>
      )}
      {!over && pick && (
        <CharacterPicker
          row={state.rows[Math.floor(pick.cell / 3)]}
          col={state.cols[pick.cell % 3]}
          query={pick.query}
          onQuery={(q) => setPick({ ...pick, query: q })}
          used={state.used}
          onPick={onPick}
          onClose={() => setPick(null)}
        />
      )}

      <div className="game-actions">
        {over && <button className="primary" onClick={share}>{copied ? 'Copié !' : 'Copier mon résultat'}</button>}
        {over && !state.daily && <button onClick={() => { setState(newGrille(null, state.level ?? 'normal')); setPick(null) }}>Nouvelle grille</button>}
        {over && state.daily && <button onClick={onRandom}>Grille au hasard</button>}
        <button className="ghost" onClick={onQuit}>Retour</button>
      </div>

      {over && state.daily && <p className="muted center">Nouvelle grille du jour demain. Envoie ton résultat à ton ami pour comparer !</p>}
      {over && <Solutions rows={state.rows} cols={state.cols} filled={state.cells.map((c) => c !== null)} />}
    </section>
  )
}

function endText(n: number): string {
  if (n === 9) return 'Grille parfaite ! Roi des pirates 👑'
  if (n >= 7) return `${n}/9 : digne d'un Empereur !`
  if (n >= 4) return `${n}/9 : pas mal, moussaillon.`
  return `${n}/9 : retourne réviser sur East Blue !`
}
