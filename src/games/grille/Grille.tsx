import { submitDaily } from '../../app/account'
import { useEffect, useState } from 'react'
import { recordGrille } from '../../app/record'
import { play } from '../../app/sound'
import { characterById, shortName } from '../../data/characters'
import { CRITERIA, GRID_LEVELS, type GridLevel } from '../morpion/engine'
import Stopwatch from '../../components/Stopwatch'
import { weekKey } from '../../core/day'
import { GUESSES, weeklyGrille, archiveGrille, buyHint, guess, isOver, newGrille, score, shareText, todayKey, type GrilleState } from './engine'
import { GRID_THEMES, type GridTheme } from '../../core/criteria'
import { previousDay } from '../../core/day'
import { navigate } from '../../app/router'
import Photo from '../../components/Photo'
import CharacterPicker from '../../components/CharacterPicker'
import Solutions from '../../components/Solutions'
import ReportButton from '../../components/ReportButton'
import GrilleRarity from './GrilleRarity'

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

/** Grille d'un jour passé : celle jouée ce jour-là si elle existe, sinon une partie rejouée (sauvegardée aussi). */
function loadArchive(day: string): GrilleState {
  for (const key of [STORAGE_PREFIX + day, STORAGE_PREFIX + 'archive-' + day]) {
    try {
      const s = JSON.parse(localStorage.getItem(key) ?? 'null') as GrilleState | null
      if (s && s.cells.every((c) => c === null || characterById.has(c))) return s
    } catch {
      /* sauvegarde abîmée : on l'ignore */
    }
  }
  return archiveGrille(day)
}

function loadWeekly(): GrilleState {
  const fresh = weeklyGrille(weekKey())
  try {
    const s = JSON.parse(localStorage.getItem(STORAGE_PREFIX + 'semaine-' + fresh.weekly) ?? 'null') as GrilleState | null
    if (s && s.gid === fresh.gid && s.rows.join() === fresh.rows.join()) return s
  } catch {
    /* sauvegarde abîmée : nouvelle partie */
  }
  return fresh
}

function saveDaily(s: GrilleState) {
  const key = s.daily ?? (s.archive ? 'archive-' + s.archive : s.weekly ? 'semaine-' + s.weekly : null)
  if (!key) return
  try {
    localStorage.setItem(STORAGE_PREFIX + key, JSON.stringify(s))
  } catch {
    /* pas grave : la partie continue sans sauvegarde */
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
const savedTheme = (): GridTheme => {
  const t = pref('op11-grille-theme')
  return t && t in GRID_THEMES ? (t as GridTheme) : 'tous'
}

export default function Grille({ daily, archive, weekly, level = 'normal', onQuit, onRandom }: { daily: boolean; archive?: string; weekly?: boolean; level?: GridLevel; onQuit: () => void; onRandom: () => void }) {
  const [theme, setTheme] = useState<GridTheme>(savedTheme)
  const [timed, setTimed] = useState(() => pref('op11-grille-chrono') === '1')
  const [state, setState] = useState<GrilleState>(() =>
    weekly ? loadWeekly() : archive ? loadArchive(archive) : daily ? loadDaily() : newGrille(null, level, { theme: savedTheme(), timed: pref('op11-grille-chrono') === '1' }))
  const fresh = !state.daily && !state.archive && !state.weekly && state.used.length === 0 && state.wrong.length === 0 && !state.hints
  const [pick, setPick] = useState<{ cell: number; query: string } | null>(null)
  const [copied, setCopied] = useState(false)
  const over = isOver(state)

  // Partie finie : elle compte dans le profil (une seule fois, même si on revient sur la page).
  useEffect(() => {
    if (over) recordGrille(state)
    if (over) submitDaily('grille', state)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [over, state.gid])

  function update(next: GrilleState) {
    if (next.startedAt && !next.endedAt && isOver(next)) next = { ...next, endedAt: Date.now() }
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

  /** Nouvelle grille au hasard avec ces réglages (thème, chrono). */
  function restart(t = theme, c = timed) {
    setState(newGrille(null, state.level ?? 'normal', { theme: t, timed: c }))
    setPick(null)
  }

  const last = state.last
  const lastChar = last ? characterById.get(last.characterId) : null
  const title = state.weekly ? `Grille de la semaine · ${state.theme ? GRID_THEMES[state.theme].label : ''} · Expert` : state.daily ? 'Grille du jour' : state.archive ? `Grille du ${frDay(state.archive)}`
    : `Grille au hasard · ${GRID_LEVELS.find((l) => l.id === (state.level ?? 'normal'))?.label}${state.theme ? ` · ${GRID_THEMES[state.theme].label}` : ''}`

  return (
    <section className="morpion grille-solo">
      <div className="solo-head">
        <div>
          <p className="label">{title}</p>
          <p className="solo-score" key={score(state)}>{score(state)}<span>/9</span></p>
        </div>
        {state.startedAt && <Stopwatch startedAt={state.startedAt} endedAt={state.endedAt} />}
        <div className="guesses" aria-label={`${state.guessesLeft} essais restants sur ${GUESSES}`}>
          <p className="label">Essais</p>
          <div className="pips">
            {Array.from({ length: GUESSES }, (_, i) => (
              <span key={i} className={i < state.guessesLeft ? 'pip on' : 'pip'} />
            ))}
          </div>
        </div>
      </div>

      {fresh && (
        <div className="grille-options">
          <label className="field compact">
            <span>Thème</span>
            <select value={theme} onChange={(e) => { const t = e.target.value as GridTheme; setTheme(t); setPref('op11-grille-theme', t); restart(t) }}>
              {(Object.keys(GRID_THEMES) as GridTheme[]).map((t) => <option key={t} value={t}>{GRID_THEMES[t].label}</option>)}
            </select>
          </label>
          <label className="check">
            <input type="checkbox" checked={timed} onChange={(e) => { setTimed(e.target.checked); setPref('op11-grille-chrono', e.target.checked ? '1' : '0'); restart(theme, e.target.checked) }} />
            <span>Chrono</span>
          </label>
        </div>
      )}

      <div className="turn" aria-live="polite">
        {last && lastChar ? (
          <>
          <p className={`last ${last.ok ? 'ok' : 'wrong'}`}>
            {last.ok ? `✓ ${lastChar.name}` : `✗ ${lastChar.name} ne remplit pas les deux critères.`}
          </p>
          {!last.ok && (
            <ReportButton key={`${last.cell}:${last.characterId}:${state.wrong.length}`} mode="grille" character={last.characterId}
              criteria={[state.rows[Math.floor(last.cell / 3)], state.cols[last.cell % 3]]} day={state.daily ?? state.archive ?? null} />
          )}
          </>
        ) : (
          <p className="last muted">Seules les mauvaises réponses coûtent un essai.</p>
        )}
        <p className={`turn-text ${over ? 'over' : ''}`}>
          {over ? endText(score(state)) : 'Choisis une case.'}
        </p>
      </div>

      <div className={`board ${score(state) === 9 ? 'perfect' : ''}`} role="grid" key={state.rows.join() + state.cols.join()}>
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

      {/* Pendant la partie, le « Retour » du haut suffit ; à la fin, on en remet un sous les résultats. */}
      {over && <div className="game-actions">
        <button className="primary" onClick={share}>{copied ? 'Copié !' : 'Copier mon résultat'}</button>
        {!state.daily && !state.archive && !state.weekly && <button onClick={() => restart()}>Nouvelle grille</button>}
        {state.daily && <button onClick={onRandom}>Grille au hasard</button>}
        <button className="ghost" onClick={onQuit}>Retour</button>
      </div>}

      {over && state.daily && <p className="muted center">Nouvelle grille du jour demain. Envoie ton résultat à ton ami pour comparer !</p>}
      {over && (state.daily || state.archive) && <GrilleRarity state={state} />}
      {over && <Solutions rows={state.rows} cols={state.cols} filled={state.cells.map((c) => c !== null)} />}
      {over && (state.daily || state.archive) && <Archive current={state.daily ?? state.archive!} />}
    </section>
  )
}

const frDay = (d: string) => d.split('-').reverse().join('/')

const ARCHIVE_DAYS = 14

/** Les grilles des jours précédents, à rejouer (elles ne comptent pas comme défi du jour). */
function Archive({ current }: { current: string }) {
  const days: string[] = []
  for (let d = previousDay(todayKey()); days.length < ARCHIVE_DAYS; d = previousDay(d)) days.push(d)
  const result = (d: string) => {
    for (const key of [STORAGE_PREFIX + d, STORAGE_PREFIX + 'archive-' + d]) {
      try {
        const s = JSON.parse(localStorage.getItem(key) ?? 'null') as GrilleState | null
        if (s) return isOver(s) ? `${score(s)}/9` : 'en cours'
      } catch {
        /* ignorée */
      }
    }
    return null
  }
  return (
    <section className="grille-archive">
      <h2>Grilles précédentes</h2>
      <ul>
        {days.filter((d) => d !== current).map((d) => {
          const r = result(d)
          return (
            <li key={d}>
              <button className="ghost" onClick={() => navigate(`/jouer/grille/archive/${d}`)}>
                <span>{frDay(d)}</span>
                <span className="muted">{r ?? 'à jouer'}</span>
              </button>
            </li>
          )
        })}
      </ul>
    </section>
  )
}

function endText(n: number): string {
  if (n === 9) return 'Grille parfaite ! Roi des pirates 👑'
  if (n >= 7) return `${n}/9 : digne d'un Empereur !`
  if (n >= 4) return `${n}/9 : pas mal, moussaillon.`
  return `${n}/9 : retourne réviser sur East Blue !`
}
