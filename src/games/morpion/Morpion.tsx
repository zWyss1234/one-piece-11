import { useEffect, useMemo, useRef, useState } from 'react'
import { characterById, searchCharacters, shortName } from '../../data/characters'
import { CRITERIA, type Action, type MorpionState, type Seat } from './engine'
import Photo from '../../components/Photo'

export const TURN_SECONDS = 45

interface Props {
  state: MorpionState
  /** Places que ce navigateur contrôle : une en ligne, les deux sur le même écran. */
  mySeats: Seat[]
  /** Moment (Date.now()) où le tour en cours se termine, ou null sans chrono. */
  deadline: number | null
  onAction: (action: Action) => void
  onRematch: () => void
  onQuit: () => void
}

export default function Morpion({ state, mySeats, deadline, onAction, onRematch, onQuit }: Props) {
  // La case choisie et la recherche valent pour un tour : elles disparaissent dès que le tour change.
  const [pickState, setPickState] = useState<{ turnId: number; cell: number; query: string } | null>(null)
  const current = pickState && pickState.turnId === state.turnId && !state.winner ? pickState : null
  const selected = current?.cell ?? null
  const query = current?.query ?? ''
  const setSelected = (cell: number | null) => setPickState(cell === null ? null : { turnId: state.turnId, cell, query: '' })
  const setQuery = (q: string) => current && setPickState({ ...current, query: q })
  const inputRef = useRef<HTMLInputElement>(null)
  const myTurn = !state.winner && mySeats.includes(state.turn)
  const local = mySeats.length === 2
  const remaining = useCountdown(deadline)

  useEffect(() => {
    if (selected !== null) inputRef.current?.focus()
  }, [selected])

  const used = useMemo(() => new Set(state.used), [state.used])
  const results = useMemo(() => searchCharacters(query, used), [query, used])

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
                  ].join(' ')}
                  style={state.winLine?.includes(i) ? ({ '--win-i': state.winLine.indexOf(i) } as React.CSSProperties) : undefined}
                  disabled={!myTurn || !!cell.owner}
                  onClick={() => setSelected(i)}
                  aria-label={`${CRITERIA[r]} et ${CRITERIA[state.cols[ci]]}${char ? ` : ${char.name}` : ''}`}
                >
                  {char && (
                    <>
                      <Photo character={char} className="cell-photo" />
                      <span className="cell-mark">{cell.owner === 'X' ? '✕' : '◯'}</span>
                      <span className="cell-name" title={char.name}>{shortName(char)}</span>
                    </>
                  )}
                </button>
              )
            })}
          </div>
        ))}
      </div>

      {myTurn && selected !== null && (
        <div className="picker">
          <p className="picker-title">
            <strong>{CRITERIA[state.rows[Math.floor(selected / 3)]]}</strong> et{' '}
            <strong>{CRITERIA[state.cols[selected % 3]]}</strong>
          </p>
          <input
            ref={inputRef}
            value={query}
            placeholder="Nom du personnage…"
            aria-label="Nom du personnage"
            autoComplete="off"
            autoCorrect="off"
            autoCapitalize="none"
            spellCheck={false}
            enterKeyHint="go"
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && results[0]) pick(results[0].id)
              if (e.key === 'Escape') setSelected(null)
            }}
          />
          {results.length > 0 && (
            <ul className="results">
              {results.map((c) => (
                <li key={c.id}>
                  <button onClick={() => pick(c.id)}>
                    <Photo character={c} className="result-photo" lazy />
                    <span className="result-text">
                      {c.name}
                      {c.aliases?.[0] && !c.name.includes(c.aliases[0]) ? <span className="alias"> · {c.aliases[0]}</span> : null}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
          {query.trim().length >= 2 && results.length === 0 && <p className="muted">Aucun personnage trouvé (ou déjà utilisé).</p>}
        </div>
      )}

      <div className="game-actions">
        {myTurn && <button onClick={() => onAction({ kind: 'pass' })}>Passer mon tour</button>}
        {state.winner && <button className="primary" onClick={onRematch}>Nouvelle grille</button>}
        <button className="ghost" onClick={onQuit}>Quitter</button>
      </div>

      {state.winner && <Solutions state={state} />}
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
    <div className="turn">
      <LastEventText state={state} who={who} />
      <p className={`turn-text ${state.winner ? 'over' : ''}`}>
        {text}
        {remaining !== null && !state.winner && <span className={`timer ${remaining <= 10 ? 'low' : ''}`}>{remaining} s</span>}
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
      return <p className="last ok">✓ {name} : {characterById.get(e.characterId)?.name}</p>
    case 'wrong':
      return <p className="last wrong">✗ {name} : {characterById.get(e.characterId)?.name} ne remplit pas les deux critères.</p>
    case 'pass':
      return <p className="last muted">{name} passe son tour.</p>
    case 'timeout':
      return <p className="last muted">Temps écoulé pour {name}.</p>
  }
}

/** En fin de partie : les bonnes réponses possibles pour chaque case libre. */
function Solutions({ state }: { state: MorpionState }) {
  const [open, setOpen] = useState(false)
  const all = useMemo(() => {
    return state.cells.map((cell, i) => {
      if (cell.owner) return null
      const r = state.rows[Math.floor(i / 3)]
      const c = state.cols[i % 3]
      const names = [...characterById.values()].filter((ch) => ch.tags.includes(r) && ch.tags.includes(c)).map((ch) => ch.name)
      return { label: `${CRITERIA[r]} × ${CRITERIA[c]}`, names }
    }).filter((x) => x !== null)
  }, [state])
  if (all.length === 0) return null
  return (
    <div className="solutions">
      <button className="ghost" onClick={() => setOpen(!open)}>{open ? 'Masquer' : 'Voir'} les réponses des cases libres</button>
      {open && (
        <ul>
          {all.map((s) => (
            <li key={s.label}><strong>{s.label}</strong> : {s.names.join(', ')}</li>
          ))}
        </ul>
      )}
    </div>
  )
}

function useCountdown(deadline: number | null): number | null {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    if (deadline === null) return
    const t = window.setInterval(() => setNow(Date.now()), 250)
    return () => clearInterval(t)
  }, [deadline])
  if (deadline === null) return null
  return Math.max(0, Math.ceil((deadline - now) / 1000))
}
