import { useEffect, useState } from 'react'
import { api, type Board, type EloBoard, type RankedGame, type Scope, type WeekBoard } from '../net/api'
import { formatScore, RANKED_LABEL, RANKED_MODES, type RankedMode } from '../core/ranked'
import { MODE_NAMES } from '../core/profile'
import { dayKey, previousDay } from '../core/day'
import { useAccount } from '../app/account'

const ordinal = (n: number) => (n === 1 ? '1er' : `${n}e`)

type Tab = 'day' | 'week' | 'month' | 'season' | 'elo'

/** Classements en ligne : défis du jour (par mode), semaine, mois, saison, et Elo des parties classées. Seuls des résultats vérifiés par le serveur. */
export default function OnlineBoards() {
  const a = useAccount()
  const [tab, setTab] = useState<Tab>('day')
  const [game, setGame] = useState<RankedGame>('morpion')
  const [mode, setMode] = useState<RankedMode>('grille')
  const [yesterday, setYesterday] = useState(false)
  const [picked, setScope] = useState<Scope>('all')
  const scope: Scope = a.token ? picked : 'all'
  const [data, setData] = useState<{ key: string; board?: Board; week?: WeekBoard; elo?: EloBoard; error?: string } | null>(null)
  const day = yesterday ? previousDay(dayKey()) : dayKey()
  const key = tab === 'day' ? `${mode}:${day}:${a.token}:${scope}` : tab === 'elo' ? `elo:${game}:${a.token}` : `${tab}:${a.token}:${scope}`

  useEffect(() => {
    let live = true
    const req = tab === 'day' ? api.board(mode, day, a.token, scope).then((board) => ({ key, board }))
      : tab === 'elo' ? api.elo(game, a.token).then((elo) => ({ key, elo }))
      : api.period(tab, dayKey(), a.token, scope).then((week) => ({ key, week }))
    req.catch((e: Error) => ({ key, error: e.message })).then((r) => live && setData(r))
    return () => { live = false }
  }, [key, tab, mode, day, game, a.token, scope])

  const loading = data?.key !== key
  return (
    <div className="boards">
      {!a.name && (
        <p className="notice small">Crée un compte (page <a href="#/profil" className="link">Profil</a>) pour apparaître dans les classements.</p>
      )}
      <div className="boards-controls">
        <div className="segmented" role="group" aria-label="Classement">
          <button aria-pressed={tab === 'day'} onClick={() => setTab('day')}>Défis du jour</button>
          <button aria-pressed={tab === 'week'} onClick={() => setTab('week')}>Semaine</button>
          <button aria-pressed={tab === 'month'} onClick={() => setTab('month')}>Mois</button>
          <button aria-pressed={tab === 'season'} onClick={() => setTab('season')}>Saison</button>
          <button aria-pressed={tab === 'elo'} onClick={() => setTab('elo')}>Elo</button>
        </div>
        {tab === 'elo' && (
          <div className="segmented" role="group" aria-label="Jeu classé">
            {(['morpion', 'bingo'] as RankedGame[]).map((g) => <button key={g} aria-pressed={game === g} onClick={() => setGame(g)}>{RANKED_LABEL[g]}</button>)}
          </div>
        )}
        {a.token && tab !== 'elo' && (
          <div className="segmented" role="group" aria-label="Joueurs">
            <button aria-pressed={scope === 'all'} onClick={() => setScope('all')}>Tous</button>
            <button aria-pressed={scope === 'friends'} onClick={() => setScope('friends')}>Amis</button>
          </div>
        )}
        {tab === 'day' && (
          <>
            <select value={mode} onChange={(e) => setMode(e.target.value as RankedMode)} aria-label="Défi">
              {RANKED_MODES.map((m) => <option key={m} value={m}>{MODE_NAMES[m]}</option>)}
            </select>
            <div className="segmented" role="group" aria-label="Jour">
              <button aria-pressed={!yesterday} onClick={() => setYesterday(false)}>Aujourd’hui</button>
              <button aria-pressed={yesterday} onClick={() => setYesterday(true)}>Hier</button>
            </div>
          </>
        )}
      </div>
      {loading ? <p className="muted" role="status">Chargement…</p>
        : data?.error ? <p className="error" role="alert">{data.error}</p>
        : data?.board ? <DayTable b={data.board} friends={scope === 'friends'} />
        : data?.week ? <WeekTable w={data.week} friends={scope === 'friends'} />
        : data?.elo ? <EloTable b={data.elo} /> : null}
    </div>
  )
}

const NO_FRIEND = <p className="empty">Aucun score de tes amis ni de toi pour l’instant. Ajoute des amis depuis la page <a href="#/profil" className="link">Profil</a>.</p>

function DayTable({ b, friends }: { b: Board; friends: boolean }) {
  if (!b.entries.length) return friends ? NO_FRIEND : <p className="empty">Personne n’a encore de score vérifié pour ce défi.</p>
  return (
    <>
      <p className="muted small">{b.total} joueur{b.total > 1 ? 's' : ''}{b.me ? ` · tu es ${ordinal(b.me.position)}` : ''}</p>
      <ol className="board-list">
        {b.entries.map((e) => (
          <li key={e.position} className={e.me ? 'me' : ''}>
            <span className="board-pos">{e.position}</span>
            <span className="board-name">{e.name}</span>
            <span className="board-score">{formatScore(b.mode, e.score)}</span>
          </li>
        ))}
      </ol>
      {b.me && b.me.position > b.entries.length && <p className="muted small">Toi : {ordinal(b.me.position)}, {formatScore(b.mode, b.me.score)}</p>}
    </>
  )
}

function WeekTable({ w, friends }: { w: WeekBoard; friends: boolean }) {
  const label = w.label ?? `Semaine du ${w.week.split('-').reverse().join('/')}`
  if (!w.entries.length) return friends ? NO_FRIEND : <p className="empty">Pas encore de score pour cette période ({label}).</p>
  return (
    <>
      <p className="muted small">{label} · jusqu’à 100 points par défi du jour · {w.total} joueur{w.total > 1 ? 's' : ''}{w.me ? ` · tu es ${ordinal(w.me.position)}` : ''}</p>
      <ol className="board-list">
        {w.entries.map((e) => (
          <li key={e.position} className={e.me ? 'me' : ''}>
            <span className="board-pos">{e.position}</span>
            <span className="board-name">{e.name}</span>
            <span className="board-score">{e.points} pts <span className="muted small">· {e.games} défi{e.games > 1 ? 's' : ''}</span></span>
          </li>
        ))}
      </ol>
      {w.me && w.me.position > w.entries.length && <p className="muted small">Toi : {ordinal(w.me.position)}, {w.me.points} pts</p>}
    </>
  )
}

function EloTable({ b }: { b: EloBoard }) {
  if (!b.entries.length) return <p className="empty">Personne n’a encore joué de partie classée à ce jeu. Lance-toi depuis la page <a href="#/multi" className="link">Multijoueur</a>.</p>
  return (
    <>
      <p className="muted small">Parties classées arbitrées par le serveur · départ à 1000 · {b.total} joueur{b.total > 1 ? 's' : ''}{b.me ? ` · tu es ${ordinal(b.me.position)}` : ''}</p>
      <ol className="board-list">
        {b.entries.map((e) => (
          <li key={e.position} className={e.me ? 'me' : ''}>
            <span className="board-pos">{e.position}</span>
            <span className="board-name">{e.name}</span>
            <span className="board-score">{e.rating} <span className="muted small">· {e.wins}/{e.games} victoire{e.wins > 1 ? 's' : ''}</span></span>
          </li>
        ))}
      </ol>
      {b.me && b.me.position > b.entries.length && <p className="muted small">Toi : {ordinal(b.me.position)}, {b.me.rating}</p>}
    </>
  )
}
