import { useState } from 'react'
import { useCountdown } from '../../components/useCountdown'
import { characterById, shortName } from '../../data/characters'
import { canSteal, CRITERIA, type Action, type MorpionState, type Seat } from './engine'
import Photo from '../../components/Photo'
import CharacterPicker from '../../components/CharacterPicker'
import Solutions from '../../components/Solutions'
import ReportButton from '../../components/ReportButton'


interface Props {
  state: MorpionState
  /** Places que ce navigateur contrôle : une en ligne, les deux sur le même écran. */
  mySeats: Seat[]
  /** Moment (Date.now()) où le tour en cours se termine, ou null sans chrono. */
  deadline: number | null
  onAction: (action: Action) => void
  onRematch: () => void
  /** Texte du bouton de revanche (partie classée : nouvelle recherche). */
  rematchLabel?: string
  onQuit: () => void
}

export default function Morpion({ state, mySeats, deadline, onAction, onRematch, onQuit, rematchLabel }: Props) {
  // La case choisie et la recherche valent pour un tour : elles disparaissent dès que le tour change.
  const [pickState, setPickState] = useState<{ turnId: number; cell: number; query: string } | null>(null)
  const current = pickState && pickState.turnId === state.turnId && !state.winner ? pickState : null
  const selected = current?.cell ?? null
  const query = current?.query ?? ''
  const setSelected = (cell: number | null) => setPickState(cell === null ? null : { turnId: state.turnId, cell, query: '' })
  const setQuery = (q: string) => current && setPickState({ ...current, query: q })
  const myTurn = !state.winner && mySeats.includes(state.turn)
  const local = mySeats.length === 2
  const remaining = useCountdown(deadline)

  function pick(characterId: string) {
    if (selected === null) return
    onAction({ kind: 'play', cell: selected, characterId })
  }

  const who = (s: Seat) => (local ? state.names[s] : mySeats.includes(s) ? 'Toi' : state.names[s])

  return (
    <section className="morpion">
      <div className="scoreboard">
        {(['X', 'O'] as Seat[]).map((s) => (
          <div key={s} className={`player seat-${s} ${state.turn === s && !state.winner ? 'active' : ''}`}>
            <span className="mark">{s === 'X' ? '✕' : '◯'}</span>
            <span className="pname" title={state.names[s]}>{who(s)}</span>
            {state.conquest && <span className="steals" title="Prises restantes" aria-label={`${state.conquest.left[s]} prise${state.conquest.left[s] > 1 ? 's' : ''} restante${state.conquest.left[s] > 1 ? 's' : ''}`}>⚔ {state.conquest.left[s]}</span>}
            <span className="pscore">{state.score[s]}</span>
          </div>
        ))}
      </div>

      <TurnBanner state={state} myTurn={myTurn} local={local} who={who} remaining={remaining} />

      {/* key : une nouvelle grille remonte le plateau, ce qui rejoue son entrée. */}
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
              const cell = state.cells[i]
              const char = cell.characterId ? characterById.get(cell.characterId) : null
              const flash = state.last && 'cell' in state.last && state.last.cell === i ? state.last.kind : ''
              const stealable = myTurn && canSteal(state, i, state.turn)
              const locked = !!state.conquest?.locked.includes(i)
              return (
                <button
                  key={i}
                  role="gridcell"
                  className={[
                    'cell',
                    cell.owner ? `owned seat-${cell.owner}` : '',
                    selected === i ? 'selected' : '',
                    state.winLine?.includes(i) ? 'win' : '',
                    flash === 'wrong' ? 'flash-wrong' : '',
                    stealable ? 'stealable' : '',
                    locked ? 'locked' : '',
                  ].join(' ')}
                  style={state.winLine?.includes(i) ? ({ '--win-i': state.winLine.indexOf(i) } as React.CSSProperties) : undefined}
                  disabled={!myTurn || (!!cell.owner && !stealable)}
                  onClick={() => setSelected(i)}
                  aria-label={`${CRITERIA[r]} et ${CRITERIA[state.cols[ci]]}${char ? ` : ${char.name}` : ''}${stealable ? ', case à prendre' : ''}${locked ? ', verrouillée' : ''}`}
                >
                  {char && (
                    <>
                      <Photo character={char} className="cell-photo" />
                      <span className="cell-mark">{cell.owner === 'X' ? '✕' : '◯'}</span>
                      <span className="cell-name" title={char.name}>{shortName(char)}</span>
                      {locked && <span className="cell-lock" aria-hidden="true">🔒</span>}
                    </>
                  )}
                </button>
              )
            })}
          </div>
        ))}
      </div>

      {myTurn && selected !== null && (
        <CharacterPicker
          row={state.rows[Math.floor(selected / 3)]}
          col={state.cols[selected % 3]}
          query={query}
          onQuery={setQuery}
          used={state.used}
          onPick={pick}
          onClose={() => setSelected(null)}
        />
      )}

      <div className="game-actions">
        {myTurn && <button onClick={() => onAction({ kind: 'pass' })}>Passer mon tour</button>}
        {state.winner && <button className="primary" onClick={onRematch}>{rematchLabel ?? 'Nouvelle grille'}</button>}
        <button className="ghost" onClick={onQuit}>Quitter</button>
      </div>

      {state.conquest && !state.winner && <p className="muted small center">Conquête : touche une case de l’adversaire et cite un autre personnage qui convient pour la prendre. Une tentative ratée compte aussi ; une case prise est verrouillée.</p>}

      {state.winner && <Solutions rows={state.rows} cols={state.cols} filled={state.cells.map((c) => !!c.owner)} />}
    </section>
  )
}

function TurnBanner({ state, myTurn, local, who, remaining }: {
  state: MorpionState
  myTurn: boolean
  local: boolean
  who: (s: Seat) => string
  remaining: number | null
}) {
  let text: string
  if (state.winner === 'draw') text = 'Match nul !'
  else if (state.winner) text = who(state.winner) === 'Toi' ? 'Tu as gagné !' : `${state.names[state.winner]} gagne la partie !`
  else if (local) text = `Au tour de ${state.names[state.turn]} : choisis une case.`
  else text = myTurn ? 'À toi : choisis une case.' : `Au tour de ${state.names[state.turn]}…`

  return (
    <div className="turn" aria-live="polite">
      <LastEventText state={state} who={who} />
      <p className={`turn-text ${state.winner ? 'over' : ''}`}>
        {text}
        {remaining !== null && !state.winner && <span className={`timer ${remaining <= 10 ? 'low' : ''}`} aria-hidden="true">{remaining} s</span>}
          {remaining === 10 && !state.winner && <span className="sr-only">Plus que 10 secondes.</span>}
      </p>
    </div>
  )
}

function LastEventText({ state, who }: { state: MorpionState; who: (s: Seat) => string }) {
  const e = state.last
  if (!e) return <p className="last muted">La partie commence !</p>
  const name = who(e.by)
  switch (e.kind) {
    case 'ok':
      return <p className="last ok">{e.stole ? '⚔' : '✓'} {name} : {characterById.get(e.characterId)?.name}{e.stole ? ' prend la case !' : ''}</p>
    case 'wrong':
      return (
        <>
          <p className="last wrong">✗ {name} : {characterById.get(e.characterId)?.name} ne remplit pas les deux critères.{e.stole ? ' Prise ratée.' : ''}</p>
          <ReportButton key={`${e.cell}:${e.characterId}:${state.turnId}`} mode="morpion" character={e.characterId}
            criteria={[state.rows[Math.floor(e.cell / 3)], state.cols[e.cell % 3]]} />
        </>
      )
    case 'pass':
      return <p className="last muted">{name} passe son tour.</p>
    case 'timeout':
      return <p className="last muted">Temps écoulé pour {name}.</p>
  }
}
