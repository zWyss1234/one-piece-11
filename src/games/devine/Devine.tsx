import { submitDaily } from '../../app/account'
import { useEffect, useMemo, useRef, useState } from 'react'
import { recordDevineSolo } from '../../app/record'
import { play } from '../../app/sound'
import { characterById, searchCharacters, type Character } from '../../data/characters'
import { todayKey } from '../grille/engine'
import { useCountdown } from '../../components/useCountdown'
import { GRID_LEVELS, type GridLevel, type Seat } from '../morpion/engine'
import Photo from '../../components/Photo'
import { bonusHints, clues, dailyMystery, pickMystery, SOLO_GUESSES, type Bonus, type Clue, type DevineAction, type DevineState } from './engine'

// ─── Pièces communes ──────────────────────────────────────────────────────────────────────

/** Champ de recherche : seuls les personnages qui ont des indices sont proposés. */
function GuessSearch({ exclude, onPick }: { exclude: string[]; onPick: (id: string) => void }) {
  const [query, setQuery] = useState('')
  const inputRef = useRef<HTMLInputElement>(null)
  useEffect(() => inputRef.current?.focus(), [])
  const excluded = useMemo(() => new Set(exclude), [exclude])
  const results = useMemo(() => searchCharacters(query, excluded, 40).filter((c) => c.hints).slice(0, 6), [query, excluded])

  function pick(id: string) {
    onPick(id)
    setQuery('')
  }

  return (
    <div className="picker devine-search">
      <input
        ref={inputRef}
        value={query}
        placeholder="Propose un personnage…"
        aria-label="Propose un personnage"
        autoComplete="off"
        autoCorrect="off"
        autoCapitalize="none"
        spellCheck={false}
        enterKeyHint="go"
        onChange={(e) => setQuery(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && results[0]) pick(results[0].id)
        }}
      />
      {results.length > 0 && (
        <ul className="results">
          {results.map((c) => (
            <li key={c.id}>
              <button onClick={() => pick(c.id)}>
                <Photo character={c} className="result-photo" lazy />
                <span className="result-text">{c.name}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
      {query.trim().length >= 2 && results.length === 0 && <p className="muted">Aucun personnage trouvé (ou déjà proposé).</p>}
    </div>
  )
}

const VERDICT_TEXT = { ok: 'identique', near: 'proche', no: 'différent', unknown: 'inconnu' } as const
/** Signe visible en plus de la couleur (lisible aussi sans distinguer les couleurs). */
const VERDICT_MARK = { ok: '✓', near: '≈', no: '✗', unknown: '?' } as const

function ClueChip({ clue }: { clue: Clue }) {
  const arrow = clue.arrow === 'up' ? '↑' : clue.arrow === 'down' ? '↓' : ''
  const arrowText = clue.arrow === 'up' ? ', le mystère est au-dessus' : clue.arrow === 'down' ? ', le mystère est en dessous' : ''
  return (
    <div className={`clue clue-${clue.verdict}`} aria-label={`${clue.label} : ${clue.value}, ${VERDICT_TEXT[clue.verdict]}${arrowText}`}>
      <span className="clue-label"><span className="clue-mark" aria-hidden="true">{VERDICT_MARK[clue.verdict]}</span> {clue.label}</span>
      <span className="clue-value">
        {clue.value}
        {arrow && <span className="clue-arrow" aria-hidden="true"> {arrow}</span>}
      </span>
    </div>
  )
}

declare const __PORTRAITS__: Record<string, string>

/** Les propositions, de la plus récente à la plus ancienne. */
function GuessRows({ guesses, mysteryId, known, tagFor }: { guesses: string[]; mysteryId: string; known?: Clue[][]; tagFor?: (i: number) => React.ReactNode }) {
  return (
    <ol className="guess-list" reversed>
      {guesses
        .map((id, i) => ({ id, i }))
        .reverse()
        .map(({ id, i }) => {
          const c = characterById.get(id)!
          const found = id === mysteryId
          const detail = __PORTRAITS__[id]
          return (
            <li key={id} className={`guess ${found ? 'guess-found' : ''}`}>
              <div className="guess-who">
                <Photo character={c} className="guess-photo" />
                <span className="guess-name">
                  {c.name}
                  {detail && <small className="guess-detail">{detail}</small>}
                </span>
                {tagFor?.(i)}
              </div>
              {found ? <p className="guess-win">Trouvé ! 🎉</p> : <div className="clues">{(known?.[i] ?? clues(id, mysteryId)).map((k) => <ClueChip key={k.key} clue={k} />)}</div>}
            </li>
          )
        })}
    </ol>
  )
}

/** Indices sur le mystère, dévoilés au fil des erreurs. */
function BonusHints({ mysteryId, misses, known }: { mysteryId: string; misses: number; known?: Bonus[] }) {
  return (
    <ul className="bonus-hints" aria-label="Indices bonus">
      {(known ?? bonusHints(mysteryId, misses)).map((b) => (
        <li key={b.label} className={b.value ? 'open' : ''}>
          <span className="label">{b.label}</span>
          <strong>{b.value ?? `après ${b.after} erreurs`}</strong>
        </li>
      ))}
    </ul>
  )
}

function Reveal({ mystery }: { mystery: Character }) {
  return (
    <div className="reveal">
      <Photo character={mystery} className="reveal-photo" />
      <div>
        <p className="label">Le personnage mystère</p>
        <p className="reveal-name">{mystery.name}</p>
      </div>
    </div>
  )
}

function Legend() {
  return (
    <p className="legend muted">
      <span className="dot clue-ok" /> ✓ identique <span className="dot clue-near" /> ≈ proche <span className="dot clue-no" /> ✗ différent{' '}
      <span className="dot clue-unknown" /> ? inconnu · ↑↓ : le mystère est au-dessus / en dessous
    </p>
  )
}

// ─── Solo ─────────────────────────────────────────────────────────────────────────────────

interface SoloState {
  gid?: string
  mysteryId: string
  guesses: string[]
  daily: string | null
  level: GridLevel
}

const STORAGE_PREFIX = 'op11-devine-'

function loadSolo(daily: boolean, level: GridLevel): SoloState {
  if (!daily) return { gid: `devine:${crypto.randomUUID()}`, mysteryId: pickMystery(level), guesses: [], daily: null, level }
  const day = todayKey()
  const fresh: SoloState = { gid: `devine:jour:${day}`, mysteryId: dailyMystery(day), guesses: [], daily: day, level: 'normal' }
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_PREFIX + day) ?? 'null') as SoloState | null
    if (saved && saved.mysteryId === fresh.mysteryId && saved.guesses.every((g) => characterById.get(g)?.hints)) return saved
  } catch {
    /* sauvegarde abîmée : nouvelle partie */
  }
  return fresh
}

function shareSolo(s: SoloState, won: boolean): string {
  const emoji = { ok: '🟩', near: '🟧', no: '🟥', unknown: '⬜' } as const
  const lines = s.guesses.map((g) => (g === s.mysteryId ? '🎯' : clues(g, s.mysteryId).map((c) => emoji[c.verdict]).join('')))
  const title = s.daily ? `Perso du ${s.daily.split('-').reverse().join('/')}` : `Perso au hasard (${s.level})`
  return `One Piece 11 · ${title} · ${won ? `${s.guesses.length}/${SOLO_GUESSES}` : `X/${SOLO_GUESSES}`}\n${lines.join('\n')}\n${location.origin}${location.pathname}`
}

export function DevineSolo({ daily, level, onQuit, onRandom }: { daily: boolean; level: GridLevel; onQuit: () => void; onRandom: () => void }) {
  const [state, setState] = useState<SoloState>(() => loadSolo(daily, level))
  const [copied, setCopied] = useState(false)
  const mystery = characterById.get(state.mysteryId)!
  const won = state.guesses.includes(state.mysteryId)
  const over = won || state.guesses.length >= SOLO_GUESSES
  const startRef = useRef(0)
  useEffect(() => {
    startRef.current = Date.now()
  }, [state.gid])

  // Partie finie : elle compte dans le profil (une seule fois).
  useEffect(() => {
    if (over) recordDevineSolo(state, startRef.current ? [Date.now() - startRef.current] : [])
    if (over) submitDaily('devine', state)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [over, state.gid])

  function guess(id: string) {
    if (over || state.guesses.includes(id)) return
    if (id !== state.mysteryId && state.guesses.length + 1 < SOLO_GUESSES) play('wrong')
    const next = { ...state, guesses: [...state.guesses, id] }
    setState(next)
    if (next.daily) {
      try {
        localStorage.setItem(STORAGE_PREFIX + next.daily, JSON.stringify(next))
      } catch {
        /* pas de sauvegarde : la partie continue */
      }
    }
  }

  async function share() {
    try {
      await navigator.clipboard.writeText(shareSolo(state, won))
      setCopied(true)
      setTimeout(() => setCopied(false), 1500)
    } catch {
      /* copie refusée */
    }
  }

  const left = SOLO_GUESSES - state.guesses.length
  const levelLabel = GRID_LEVELS.find((l) => l.id === state.level)?.label
  return (
    <section className="devine">
      <div className="solo-head">
        <div>
          <p className="label">{state.daily ? 'Perso du jour' : `Perso au hasard · ${levelLabel}`}</p>
          <p className="solo-score">{state.guesses.length}<span>/{SOLO_GUESSES}</span></p>
        </div>
        <div className="guesses" aria-label={`${left} essais restants sur ${SOLO_GUESSES}`}>
          <p className="label">Essais</p>
          <div className="pips">
            {Array.from({ length: SOLO_GUESSES }, (_, i) => <span key={i} className={i < left ? 'pip on' : 'pip'} />)}
          </div>
        </div>
      </div>

      <div className="turn" aria-live="polite">
        <p className={`turn-text ${over ? 'over' : ''}`}>
          {won ? `Trouvé en ${state.guesses.length} essai${state.guesses.length > 1 ? 's' : ''} !` : over ? 'Perdu !' : 'Qui est le personnage mystère ?'}
        </p>
      </div>

      {over && <Reveal mystery={mystery} />}
      {!over && <BonusHints mysteryId={state.mysteryId} misses={state.guesses.length} />}
      {!over && <GuessSearch exclude={state.guesses} onPick={guess} />}
      {state.guesses.length === 0 ? <Legend /> : <GuessRows guesses={state.guesses} mysteryId={state.mysteryId} />}
      {state.guesses.length > 0 && <Legend />}

      <div className="game-actions">
        {over && <button className="primary" onClick={share}>{copied ? 'Copié !' : 'Copier mon résultat'}</button>}
        {over && !state.daily && <button onClick={() => setState(loadSolo(false, state.level))}>Nouveau perso</button>}
        {over && state.daily && <button onClick={onRandom}>Perso au hasard</button>}
        <button className="ghost" onClick={onQuit}>Retour</button>
      </div>
      {over && state.daily && <p className="muted center">Nouveau perso du jour demain.</p>}
    </section>
  )
}

// ─── À deux ───────────────────────────────────────────────────────────────────────────────

export function DevineDuo({ state, mySeats, deadline, onAction, onRematch, onQuit, rematchLabel }: {
  state: DevineState
  mySeats: Seat[]
  deadline: number | null
  onAction: (a: DevineAction) => void
  onRematch: () => void
  /** Texte du bouton de revanche (partie classée : nouvelle recherche). */
  rematchLabel?: string
  onQuit: () => void
}) {
  const local = mySeats.length === 2
  const myTurn = !state.winner && mySeats.includes(state.turn)
  const remaining = useCountdown(deadline)
  const who = (s: Seat) => (local ? state.names[s] : mySeats.includes(s) ? 'Toi' : state.names[s])
  const mystery = characterById.get(state.mysteryId)
  const ids = state.guesses.map((g) => g.id)

  let text: string
  if (state.winner === 'draw') text = 'Personne n’a trouvé : match nul !'
  else if (state.winner) text = who(state.winner) === 'Toi' ? 'Tu as trouvé !' : `${state.names[state.winner]} a trouvé !`
  else if (local) text = `Au tour de ${state.names[state.turn]} : propose un personnage.`
  else text = myTurn ? 'À toi : propose un personnage.' : `Au tour de ${state.names[state.turn]}…`

  const lastText = state.last ? (state.last.kind === 'pass' ? `${who(state.last.by)} passe son tour.` : `Temps écoulé pour ${who(state.last.by)}.`) : null

  return (
    <section className="devine">
      <div className="scoreboard">
        {(['X', 'O'] as Seat[]).map((s) => (
          <div key={s} className={`player seat-${s} ${state.turn === s && !state.winner ? 'active' : ''}`}>
            <span className="mark">{s === 'X' ? '✕' : '◯'}</span>
            <span className="pname" title={state.names[s]}>{who(s)}</span>
            <span className="pscore">{state.score[s]}</span>
          </div>
        ))}
      </div>

      <div className="turn" aria-live="polite">
        <p className="last muted">{lastText ?? `Le même personnage mystère pour vous deux · niveau ${GRID_LEVELS.find((l) => l.id === state.level)?.label}`}</p>
        <p className={`turn-text ${state.winner ? 'over' : ''}`}>
          {text}
          {remaining !== null && !state.winner && <span className={`timer ${remaining <= 10 ? 'low' : ''}`} aria-hidden="true">{remaining} s</span>}
          {remaining === 10 && !state.winner && <span className="sr-only">Plus que 10 secondes.</span>}
        </p>
      </div>

      {state.winner && mystery && <Reveal mystery={mystery} />}
      {!state.winner && <BonusHints mysteryId={state.mysteryId} misses={ids.length} known={state.hidden?.bonus} />}
      {myTurn && <GuessSearch key={state.turnId} exclude={ids} onPick={(id) => onAction({ kind: 'guess', characterId: id })} />}
      {ids.length > 0 && (
        <GuessRows guesses={ids} mysteryId={state.mysteryId} known={state.hidden?.clues} tagFor={(i) => <span className={`guess-by seat-${state.guesses[i].by}`}>{state.guesses[i].by === 'X' ? '✕' : '◯'}</span>} />
      )}
      <Legend />

      <div className="game-actions">
        {myTurn && <button onClick={() => onAction({ kind: 'pass' })}>Passer mon tour</button>}
        {state.winner && <button className="primary" onClick={onRematch}>{rematchLabel ?? 'Nouveau perso'}</button>}
        <button className="ghost" onClick={onQuit}>Quitter</button>
      </div>
    </section>
  )
}
