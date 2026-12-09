import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { api, type Report } from '../net/api'
import { CRITERIA } from '../core/criteria'
import { characterById, type Tag } from '../data/characters'
import { MODE_NAMES } from '../core/profile'

const KEY = 'op11-admin-token'
const date = (t: number) => new Date(t).toLocaleString('fr-FR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })

/**
 * Signalements d'erreurs envoyés par les joueurs. Page réservée à l'administrateur : le serveur
 * demande le jeton ADMIN_TOKEN (secret Cloudflare). Le jeton est gardé sur cet appareil seulement.
 */
export default function Reports() {
  const [token, setToken] = useState(() => localStorage.getItem(KEY) ?? '')
  const [input, setInput] = useState('')
  const [status, setStatus] = useState<'open' | 'done' | 'all'>('open')
  const [list, setList] = useState<Report[] | null>(null)
  const [error, setError] = useState('')

  const load = useCallback(async () => {
    if (!token) return
    setError('')
    try {
      setList((await api.adminReports(token, status)).reports)
    } catch (e) {
      setList(null)
      setError((e as Error).message)
    }
  }, [token, status])

  useEffect(() => {
    // Chargement depuis le serveur (système externe).
    // eslint-disable-next-line react/set-state-in-effect
    void load()
  }, [load])

  function save(e: FormEvent) {
    e.preventDefault()
    localStorage.setItem(KEY, input.trim())
    setToken(input.trim())
    setInput('')
  }

  function forget() {
    localStorage.removeItem(KEY)
    setToken('')
    setList(null)
  }

  async function mark(r: Report, s: 'open' | 'done') {
    try {
      await api.adminSetReport(token, r.id, s)
      await load()
    } catch (e) {
      setError((e as Error).message)
    }
  }

  if (!token) {
    return (
      <>
        <h1 className="page-title">Signalements</h1>
        <form className="card account-form" onSubmit={save}>
          <p>Page réservée à l’administrateur du site.</p>
          <label className="field">
            <span>Jeton administrateur</span>
            <input type="password" value={input} autoComplete="off" onChange={(e) => setInput(e.target.value)} />
          </label>
          <button className="primary" disabled={!input.trim()}>Ouvrir</button>
          <p className="muted small">Le jeton reste sur cet appareil. Il n’est écrit nulle part dans le site.</p>
        </form>
      </>
    )
  }

  return (
    <>
      <h1 className="page-title">Signalements</h1>
      <div className="boards-controls">
        <div className="segmented" role="group" aria-label="Statut">
          <button aria-pressed={status === 'open'} onClick={() => setStatus('open')}>À traiter</button>
          <button aria-pressed={status === 'done'} onClick={() => setStatus('done')}>Traités</button>
          <button aria-pressed={status === 'all'} onClick={() => setStatus('all')}>Tous</button>
        </div>
        <button className="ghost small" onClick={() => void load()}>Actualiser</button>
        <button className="ghost small" onClick={forget}>Oublier le jeton</button>
      </div>
      {error && <p className="error" role="alert">{error}</p>}
      {!list ? (!error && <p className="muted" role="status">Chargement…</p>) : !list.length ? <p className="empty">Aucun signalement.</p> : (
        <ul className="reports-list">
          {list.map((r) => {
            const c = characterById.get(r.character)
            return (
              <li key={r.id} className="card">
                <p><strong>{c?.name ?? r.character}</strong> <span className="muted small">({r.character})</span> · signalé {r.count} fois</p>
                <ul className="small">
                  {r.criteria.map((t) => (
                    <li key={t}>{CRITERIA[t as Tag] ?? t} : le jeu dit <strong>{c?.tags.includes(t as Tag) ? 'oui' : 'non'}</strong></li>
                  ))}
                </ul>
                <p className="muted small">
                  {MODE_NAMES[r.mode as keyof typeof MODE_NAMES] ?? r.mode}{r.day ? ` · défi du ${r.day}` : ''} · {date(r.first_at)}{r.last_at !== r.first_at ? ` → ${date(r.last_at)}` : ''}
                </p>
                {r.notes.length > 0 && <ul className="report-notes small">{r.notes.map((n, i) => <li key={i}>« {n} »</li>)}</ul>}
                <div className="row-actions">
                  {r.status === 'open'
                    ? <button className="primary small" onClick={() => void mark(r, 'done')}>Marquer comme traité</button>
                    : <button className="ghost small" onClick={() => void mark(r, 'open')}>Rouvrir</button>}
                </div>
              </li>
            )
          })}
        </ul>
      )}
      <p className="muted small">Pour corriger la base : src/data/fixes.ts, puis npm run audit et npm run check.</p>
    </>
  )
}
