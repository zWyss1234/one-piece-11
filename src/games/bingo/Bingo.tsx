import { submitDaily } from '../../app/account'
import { useEffect, useState } from 'react'
import { recordBingoSolo } from '../../app/record'
import Stopwatch from '../../components/Stopwatch'
import { GRID_THEMES, type GridTheme } from '../../core/criteria'
import { elapsedSec, mmss } from '../../core/time'
import { play } from '../../app/sound'
import { characterById, shortName } from '../../data/characters'
import { todayKey } from '../grille/engine'
import { useCountdown } from '../../components/useCountdown'
import { CRITERIA, GRID_LEVELS, type Seat } from '../morpion/engine'
import Photo from '../../components/Photo'
import ReportButton from '../../components/ReportButton'
import {
  applyBingo, cardsLeft, completeLines, currentCard, filled, newBingoSolo, sideOf, SIDES,
  type BingoAction, type BingoState,
} from './engine'

// ─── Pièces communes ──────────────────────────────────────────────────────────────────────

/** Le personnage tiré : à poser sur une case de la carte, ou à passer. */
function Draw({ state }: { state: BingoState }) {
  const id = currentCard(state)
  const c = id ? characterById.get(id) : null
  if (!c) return null
  // La photo du personnage suivant se charge à l'avance : la carte d'après s'affiche sans attendre.
  const next = characterById.get(state.deck[state.pos + 1] ?? '')
  return (
    <div className="bingo-draw" key={state.pos}>
      <Photo character={c} className="bingo-draw-photo" />
      <div className="bingo-draw-text">
        <p className="label">Carte {state.pos + 1} / {state.deck.length}</p>
        <p className="bingo-draw-name">{c.name}</p>
        <p className="muted bingo-draw-help">Pose-le sur une case dont il remplit le critère.</p>
      </div>
      {next?.image && <img src={next.image} alt="" hidden />}
    </div>
  )
}

function Board({ state, seat, canPlay, onPlace, small = false }: {
  state: BingoState
  seat: Seat
  canPlay: boolean
  onPlace?: (cell: number) => void
  small?: boolean
}) {
  const card = state.cards[seat]
  const last = state.last
  return (
    <div className={`bingo-board bingo-side-${sideOf(state)} ${small ? 'bingo-board-small' : ''}`} role="grid" key={state.criteria.join()}>
      {state.criteria.map((t, i) => {
        const id = card[i]
        const c = id ? characterById.get(id) : null
        const flash = last && last.kind === 'wrong' && last.by === seat && last.cell === i
        const fresh = last && last.kind === 'ok' && last.by === seat && last.cell === i
        return (
          <button
            key={t}
            role="gridcell"
            className={['cell', 'bingo-cell', c ? 'owned solo-found' : '', flash ? 'flash-wrong' : '', fresh ? 'bingo-fresh' : ''].join(' ')}
            disabled={!canPlay || !!c}
            onClick={() => onPlace?.(i)}
            aria-label={`${CRITERIA[t]}${c ? ` : ${c.name}` : ''}`}
          >
            {c ? (
              <>
                <Photo character={c} className="cell-photo" />
                <span className="cell-name" title={c.name}>{shortName(c)}</span>
              </>
            ) : (
              <span className="bingo-crit">{CRITERIA[t]}</span>
            )}
          </button>
        )
      })}
    </div>
  )
}

/** Réponse refusée : le joueur peut la signaler s'il pense que c'est une erreur de la base. */
function BingoReport({ state }: { state: BingoState }) {
  const l = state.last
  if (!l || l.kind !== 'wrong') return null
  return <ReportButton key={`${state.pos}:${l.characterId}`} mode="bingo" character={l.characterId} criteria={[state.criteria[l.cell]]} day={state.daily} />
}

function lastText(state: BingoState, who: (s: Seat) => string): { text: string; tone: '' | 'ok' | 'wrong' } | null {
  const l = state.last
  if (!l) return null
  const c = characterById.get(l.characterId)
  const name = c?.name ?? '?'
  const by = state.solo ? '' : `${who(l.by)} : `
  if (l.kind === 'ok') return { text: `✓ ${by}${name} · ${CRITERIA[state.criteria[l.cell]]}`, tone: 'ok' }
  if (l.kind === 'wrong') return { text: `✗ ${by}${name} n’est pas « ${CRITERIA[state.criteria[l.cell]]} ». Une carte de pénalité.`, tone: 'wrong' }
  if (l.kind === 'pass') return { text: `${by}${name} passé.`, tone: '' }
  return { text: `Temps écoulé pour ${who(l.by)} : ${name} passé.`, tone: '' }
}

// ─── Solo ─────────────────────────────────────────────────────────────────────────────────

const STORAGE_PREFIX = 'op11-bingo-'

const SIDE_KEY = 'op11-bingo-side'
function readSide(): number {
  try {
    const n = Number(localStorage.getItem(SIDE_KEY))
    return (SIDES as readonly number[]).includes(n) ? n : 3
  } catch {
    return 3
  }
}

const pref = (k: string) => {
  try {
    return localStorage.getItem(k)
  } catch {
    return null
  }
}
const setPref = (k: string, v: string) => {
  try {
    localStorage.setItem(k, v)
  } catch {
    /* préférence non gardée */
  }
}
const readTheme = (): GridTheme => {
  const t = pref('op11-bingo-theme')
  return t && t in GRID_THEMES ? (t as GridTheme) : 'tous'
}
const readTimed = () => pref('op11-bingo-chrono') === '1'

function loadSolo(daily: boolean, level: BingoState['level'], side = readSide()): BingoState {
  if (!daily) return newBingoSolo(level, null, side, { theme: readTheme(), timed: readTimed() })
  const day = todayKey()
  const fresh = newBingoSolo('normal', day)
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_PREFIX + day) ?? 'null') as BingoState | null
    if (saved && saved.game === 'bingo' && saved.deck.join() === fresh.deck.join()) return saved
  } catch {
    /* sauvegarde abîmée : nouvelle partie */
  }
  return fresh
}

function shareSolo(s: BingoState): string {
  const n = filled(s.cards.X)
  const side = sideOf(s)
  const total = side * side
  const grid = Array.from({ length: side }, (_, r) => s.cards.X.slice(r * side, r * side + side).map((id) => (id ? '🟩' : '⬛')).join('')).join('\n')
  const title = s.daily ? `Bingo du ${s.daily.split('-').reverse().join('/')}` : `Bingo ${side}×${side} au hasard (${s.level}${s.theme ? `, ${GRID_THEMES[s.theme].label}` : ''})`
  const time = elapsedSec(s.startedAt, s.endedAt)
  return `One Piece 11 · ${title} · ${n}/${total}${n === total ? ` avec ${s.pos} cartes` : ''}${time !== null && s.endedAt ? ` en ${mmss(time)}` : ''}\n${grid}\n${location.origin}${location.pathname}`
}

function endText(n: number, total: number, used: number): string {
  if (n === total) return `Bingo ! Carte pleine en ${used} cartes 👑`
  if (n >= total - 2) return `${n}/${total} : presque, moussaillon !`
  return `${n}/${total} : le paquet est vide.`
}

export function BingoSolo({ daily, level, onQuit, onRandom }: { daily: boolean; level: BingoState['level']; onQuit: () => void; onRandom: () => void }) {
  const [state, setState] = useState<BingoState>(() => loadSolo(daily, level))
  const [copied, setCopied] = useState(false)
  const over = !!state.winner
  const n = filled(state.cards.X)
  const side = sideOf(state)
  const total = state.criteria.length
  const lines = completeLines(state.cards.X, side)
  function changeSide(next: number) {
    try {
      localStorage.setItem(SIDE_KEY, String(next))
    } catch {
      /* préférence non gardée */
    }
    setState(loadSolo(false, state.level, next))
  }

  // Partie finie : elle compte dans le profil (une seule fois).
  useEffect(() => {
    if (over) recordBingoSolo(state)
    if (over) submitDaily('bingo', state)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [over, state.gid])

  function act(a: BingoAction) {
    let next = applyBingo(state, a, 'X')
    if (next === state) return
    if (next.winner && next.startedAt && !next.endedAt) next = { ...next, endedAt: Date.now() }
    if (!next.winner && next.last && (next.last.kind === 'ok' || next.last.kind === 'wrong')) play(next.last.kind)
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
      await navigator.clipboard.writeText(shareSolo(state))
      setCopied(true)
      setTimeout(() => setCopied(false), 1500)
    } catch {
      /* copie refusée */
    }
  }

  const levelLabel = GRID_LEVELS.find((l) => l.id === state.level)?.label
  const last = lastText(state, () => '')
  return (
    <section className="bingo">
      <div className="solo-head">
        <div>
          <p className="label">{state.daily ? 'Bingo du jour' : `Bingo ${side}×${side} au hasard · ${levelLabel}${state.theme ? ` · ${GRID_THEMES[state.theme].label}` : ''}`}</p>
          <p className="solo-score" key={n}>{n}<span>/{total}</span></p>
          <p className="muted small">{lines} ligne{lines > 1 ? 's' : ''} complète{lines > 1 ? 's' : ''}{lines > 0 ? ' · prime à la fin' : ''}</p>
        </div>
        {state.startedAt && <Stopwatch startedAt={state.startedAt} endedAt={state.endedAt} />}
        <div className="guesses">
          <p className="label">Cartes restantes</p>
          <p className="bingo-left">{cardsLeft(state)}</p>
        </div>
      </div>

      <div className="turn" aria-live="polite">
        {last ? <p className={`last ${last.tone}`}>{last.text}</p> : <p className="last muted">Une erreur coûte la carte et la suivante. Tu peux passer une carte.</p>}
        <BingoReport state={state} />
        <p className={`turn-text ${over ? 'over' : ''}`}>{over ? endText(n, total, state.pos) : 'Où poser ce personnage ?'}</p>
      </div>

      {!state.daily && (state.pos === 0 || over) && (
        <div className="segmented center-row" role="group" aria-label="Taille de la carte">
          {SIDES.map((sd) => (
            <button key={sd} className={sd === side ? 'active' : ''} aria-pressed={sd === side} onClick={() => sd !== side && changeSide(sd)}>{sd}×{sd}</button>
          ))}
        </div>
      )}
      {!state.daily && state.pos === 0 && (
        <div className="grille-options">
          <label className="field compact">
            <span>Thème de la carte</span>
            <select value={state.theme ?? 'tous'} onChange={(e) => { setPref('op11-bingo-theme', e.target.value); setState(loadSolo(false, state.level, side)) }}>
              {(Object.keys(GRID_THEMES) as GridTheme[]).map((t) => <option key={t} value={t}>{GRID_THEMES[t].label}</option>)}
            </select>
          </label>
          <label className="check">
            <input type="checkbox" checked={!!state.startedAt} onChange={(e) => { setPref('op11-bingo-chrono', e.target.checked ? '1' : '0'); setState(loadSolo(false, state.level, side)) }} />
            <span>Chrono</span>
          </label>
        </div>
      )}

      {!over && <Draw state={state} />}
      <Board state={state} seat="X" canPlay={!over} onPlace={(cell) => act({ kind: 'place', cell })} />

      <div className="game-actions">
        {!over && <button onClick={() => act({ kind: 'pass' })}>Passer cette carte</button>}
        {over && <button className="primary" onClick={share}>{copied ? 'Copié !' : 'Copier mon résultat'}</button>}
        {over && !state.daily && <button onClick={() => setState(loadSolo(false, state.level, side))}>Nouveau bingo</button>}
        {over && state.daily && <button onClick={onRandom}>Bingo au hasard</button>}
        <button className="ghost" onClick={onQuit}>Retour</button>
      </div>
      {over && state.daily && <p className="muted center">Nouveau bingo du jour demain.</p>}
    </section>
  )
}

// ─── À deux ───────────────────────────────────────────────────────────────────────────────

export function BingoDuo({ state, mySeats, deadline, onAction, onRematch, onQuit, rematchLabel }: {
  state: BingoState
  mySeats: Seat[]
  deadline: number | null
  onAction: (a: BingoAction) => void
  onRematch: () => void
  /** Texte du bouton de revanche (partie classée : nouvelle recherche). */
  rematchLabel?: string
  onQuit: () => void
}) {
  const local = mySeats.length === 2
  const myTurn = !state.winner && mySeats.includes(state.turn)
  const remaining = useCountdown(deadline)
  const who = (s: Seat) => (local ? state.names[s] : mySeats.includes(s) ? 'Toi' : state.names[s])
  // Carte affichée en grand : la mienne en ligne ; celle du joueur dont c'est le tour sur le même écran.
  const seat: Seat = local ? state.turn : mySeats[0]
  const rival: Seat = seat === 'X' ? 'O' : 'X'

  let text: string
  if (state.winner === 'draw') text = 'Paquet vide : match nul !'
  else if (state.winner) {
    const full = filled(state.cards[state.winner]) === 9
    text = who(state.winner) === 'Toi' ? (full ? 'Bingo ! Tu as gagné !' : 'Tu as gagné !') : `${state.names[state.winner]} gagne${full ? ' : bingo !' : ' !'}`
  } else if (local) text = `Au tour de ${state.names[state.turn]}`
  else text = myTurn ? 'À toi : où poser ce personnage ?' : `Au tour de ${state.names[state.turn]}…`

  const last = lastText(state, who)
  return (
    <section className="bingo">
      <div className="scoreboard">
        {(['X', 'O'] as Seat[]).map((s) => (
          <div key={s} className={`player seat-${s} ${state.turn === s && !state.winner ? 'active' : ''}`}>
            <span className="mark">{s === 'X' ? '✕' : '◯'}</span>
            <span className="pname" title={state.names[s]}>{who(s)}</span>
            {state.score.X + state.score.O > 0 && <span className="bingo-wins" aria-label={`${state.score[s]} victoires`}>🏆 {state.score[s]}</span>}
            <span className="pscore" aria-label={`${filled(state.cards[s])} cases sur 9`}>{filled(state.cards[s])}<span className="bingo-of">/9</span></span>
          </div>
        ))}
      </div>

      <div className="turn" aria-live="polite">
        <p className={`last ${last?.tone ?? 'muted'}`}>{last?.text ?? `Premier à remplir sa carte · niveau ${GRID_LEVELS.find((l) => l.id === state.level)?.label} · ${state.deck.length} cartes`}</p>
        <BingoReport state={state} />
        <p className={`turn-text ${state.winner ? 'over' : ''}`}>
          {text}
          {remaining !== null && !state.winner && <span className={`timer ${remaining <= 10 ? 'low' : ''}`} aria-hidden="true">{remaining} s</span>}
          {remaining === 10 && !state.winner && <span className="sr-only">Plus que 10 secondes.</span>}
        </p>
      </div>

      {!state.winner && <Draw state={state} />}
      {!state.winner && <p className="label center">{local ? `Carte de ${state.names[seat]}` : 'Ta carte'} · {cardsLeft(state)} cartes restantes</p>}
      {state.winner && <p className="label center">{local ? `Carte de ${state.names[seat]}` : 'Ta carte'}</p>}
      <Board state={state} seat={seat} canPlay={myTurn} onPlace={(cell) => onAction({ kind: 'place', cell })} />
      {state.winner && (
        <>
          <p className="label center bingo-rival-title">Carte de {local ? state.names[rival] : who(rival)}</p>
          <Board state={state} seat={rival} canPlay={false} small />
        </>
      )}

      <div className="game-actions">
        {myTurn && <button onClick={() => onAction({ kind: 'pass' })}>Passer cette carte</button>}
        {state.winner && <button className="primary" onClick={onRematch}>{rematchLabel ?? 'Nouveau bingo'}</button>}
        <button className="ghost" onClick={onQuit}>Quitter</button>
      </div>
    </section>
  )
}
