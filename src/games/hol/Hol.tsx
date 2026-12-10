import { submitDaily } from '../../app/account'
import { useEffect, useState } from 'react'
import Photo from '../../components/Photo'
import { characterById, type Character } from '../../data/characters'
import { dayKey } from '../../core/day'
import { loadProfile, recordGame } from '../../core/profile'
import { play } from '../../app/sound'
import { useProfile } from '../../app/useProfile'
import { GRID_LEVELS, type GridLevel } from '../morpion/engine'
import { answer, CATEGORIES, dailyCategory, formatValue, newHol, valueOf, type HolCategory, type HolState } from './engine'

const STORAGE_PREFIX = 'op11-hol-'

function loadDaily(): HolState {
  const day = dayKey()
  const fresh = newHol(dailyCategory(day), 'normal', day)
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_PREFIX + day) ?? 'null') as HolState | null
    if (saved && saved.gid === fresh.gid && saved.used.every((id) => characterById.has(id))) return saved
  } catch {
    /* sauvegarde abîmée : nouvelle partie */
  }
  return fresh
}

function Card({ c, value, hidden, reveal }: { c: Character; value: string; hidden: boolean; reveal?: 'ok' | 'wrong' }) {
  return (
    <div className={`hol-card ${reveal ? `hol-${reveal}` : ''}`}>
      <Photo character={c} className="hol-photo" />
      <p className="hol-name">{c.name}</p>
      <p className="hol-value" aria-live="polite">{hidden ? '?' : value}</p>
      {/* Pas seulement la couleur du cadre : un signe lisible aussi. */}
      {reveal && <span className={`hol-verdict hol-verdict-${reveal}`}>{reveal === 'ok' ? '✓ Bonne réponse' : '✗ Raté'}</span>}
    </div>
  )
}

export default function Hol({ daily, level, onQuit, onRandom }: { daily: boolean; level: GridLevel; onQuit: () => void; onRandom: () => void }) {
  const p = useProfile()
  const [cat, setCat] = useState<HolCategory | null>(daily ? dailyCategory(dayKey()) : null)
  const [state, setState] = useState<HolState | null>(() => (daily ? loadDaily() : null))
  const [reveal, setReveal] = useState<{ id: string; ok: boolean } | null>(null)
  const [copied, setCopied] = useState(false)

  const info = CATEGORIES.find((c) => c.id === (state?.cat ?? cat))!
  const recordKey = state ? `hol:${state.cat}` : ''
  const best = state ? Math.max(p.records?.[recordKey] ?? 0, 0) : 0

  // Partie finie : elle compte dans le profil (une seule fois).
  useEffect(() => {
    if (!state?.over) return
    submitDaily('hol', state)
    recordGame({
      id: state.gid, mode: 'hol', daily: state.daily, level: state.level, outcome: state.score >= 10 ? 'win' : 'loss',
      correct: state.score, wrong: state.last && !state.last.ok ? 1 : 0, characters: [],
      score: state.score, recordKey: `hol:${state.cat}`,
    })
    play(state.score >= 10 ? 'win' : 'wrong')
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state?.over, state?.gid])

  if (!state) {
    return (
      <section className="hol">
        <h1 className="page-title">Plus ou moins</h1>
        <p className="muted">Choisis ce qu’on compare. Seules les valeurs connues sont utilisées, et deux personnages à égalité ne sont jamais opposés.</p>
        <div className="hol-cats">
          {CATEGORIES.map((c) => (
            <button key={c.id} className="hol-cat" onClick={() => { setCat(c.id); setState(newHol(c.id, level)) }}>
              <strong>{c.label}</strong>
              <span className="muted small">Record : {loadProfile().records?.[`hol:${c.id}`] ?? 0}</span>
            </button>
          ))}
        </div>
        <p className="muted small">Niveau : {GRID_LEVELS.find((l) => l.id === level)?.label}. En Facile, les écarts sont toujours d’au moins 30 %.</p>
      </section>
    )
  }

  const cur = characterById.get(state.current)!
  const next = characterById.get(state.next)!
  // Après une erreur, on montre la paire perdue (le personnage proposé est le dernier de la liste).
  const shownNext = state.over && state.last && !state.last.ok ? characterById.get(state.last.id)! : next

  function choose(choice: 'more' | 'less') {
    if (!state || state.over || reveal) return
    const after = answer(state, choice)
    const ok = !after.over || after.last?.ok === true
    setReveal({ id: state.next, ok })
    play(ok ? 'ok' : 'wrong')
    // Le temps de voir la valeur révélée, puis on avance.
    window.setTimeout(() => {
      setReveal(null)
      setState(after)
      if (after.daily) {
        try {
          localStorage.setItem(STORAGE_PREFIX + after.daily, JSON.stringify(after))
        } catch {
          /* pas de sauvegarde */
        }
      }
    }, 900)
  }

  async function share() {
    const text = `One Piece 11 · Plus ou moins${state!.daily ? ` du ${state!.daily.split('-').reverse().join('/')}` : ''} (${info.label}) : ${state!.score} 🔥\n${location.origin}${location.pathname}`
    try {
      await navigator.clipboard.writeText(text)
      setCopied(true)
      setTimeout(() => setCopied(false), 1500)
    } catch {
      /* copie refusée */
    }
  }

  const value = (c: Character) => formatValue(valueOf(c, state.cat, state.daily)!, state.cat)
  return (
    <section className="hol">
      <div className="solo-head">
        <div>
          <p className="label">{state.daily ? 'Défi du jour' : `Au hasard · ${GRID_LEVELS.find((l) => l.id === state.level)?.label}`} · {info.label}</p>
          <p className="solo-score" key={state.score}>{state.score}</p>
        </div>
        <div className="guesses">
          <p className="label">Record</p>
          <p className="bingo-left">{Math.max(best, state.score)}</p>
        </div>
      </div>

      <p className="turn-text hol-question">
        {state.over ? (state.last?.ok ? 'Plus personne à comparer : bravo !' : `Perdu ! Série de ${state.score}.`) : <>{next.name} {info.question}</>}
      </p>

      <div className="hol-duel">
        <Card c={cur} value={value(cur)} hidden={false} />
        <span className="hol-vs" aria-hidden="true">VS</span>
        <Card c={shownNext} value={value(shownNext)} hidden={!state.over && reveal?.id !== shownNext.id} reveal={reveal ? (reveal.ok ? 'ok' : 'wrong') : state.over && state.last && !state.last.ok ? 'wrong' : undefined} />
      </div>

      {!state.over && (
        <div className="hol-choices">
          <button className="primary big" disabled={!!reveal} onClick={() => choose('more')}>▲ {info.more}</button>
          <button className="big" disabled={!!reveal} onClick={() => choose('less')}>▼ {info.less}</button>
        </div>
      )}

      <div className="game-actions">
        {state.over && <button className="primary" onClick={share}>{copied ? 'Copié !' : 'Copier mon score'}</button>}
        {state.over && !state.daily && <button onClick={() => setState(newHol(state.cat, state.level))}>Rejouer</button>}
        {state.over && state.daily && <button onClick={onRandom}>Au hasard</button>}
        <button className="ghost" onClick={onQuit}>Retour</button>
      </div>
      {state.over && state.daily && <p className="muted center">Nouveau défi demain, avec une autre catégorie.</p>}
      <p className="muted small center">Classement mondial : il arrivera avec les comptes. Ton record reste sur cet appareil.</p>
    </section>
  )
}
