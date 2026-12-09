import { useEffect, useState } from 'react'
import { api, ApiError, type GrilleStats } from '../../net/api'
import { onScoreSent, useAccount } from '../../app/account'
import { characterById } from '../../data/characters'
import { CRITERIA } from '../../core/criteria'
import type { GrilleState } from './engine'

const pct = (n: number, total: number) => (total ? Math.round((n / total) * 100) : 0)

/**
 * Rareté d'une grille du jour : pour chaque case, la part des joueurs (scores vérifiés par le serveur)
 * qui ont donné la même réponse. Score de rareté = somme des 9 pourcentages (case vide : 100).
 * Plus il est bas, plus les réponses sont originales.
 */
export default function GrilleRarity({ state }: { state: GrilleState }) {
  const day = state.daily ?? state.archive ?? null
  const a = useAccount()
  const [stats, setStats] = useState<GrilleStats | null>(null)
  const [locked, setLocked] = useState<string | null>(null)
  const [error, setError] = useState('')
  const [tick, setTick] = useState(0)

  // Le score du jour part au serveur à la fin de la partie : on recharge quand il est enregistré.
  useEffect(() => onScoreSent((mode, d) => { if (mode === 'grille' && d === day) setTick((t) => t + 1) }), [day])

  useEffect(() => {
    if (!day) return
    let live = true
    api.grilleStats(day, a.token)
      .then((s) => { if (live) { setStats(s); setLocked(null); setError('') } })
      .catch((e: Error) => {
        if (!live) return
        if (e instanceof ApiError && e.status === 403) setLocked(e.message)
        else setError(e.message)
      })
    return () => { live = false }
  }, [day, a.token, tick])

  if (!day) return null
  if (locked) {
    return (
      <div className="rarity card">
        <h2>Rareté de tes réponses</h2>
        <p className="muted small">{a.token ? 'Envoi de ton score au serveur…' : 'Crée un compte (page Profil) et finis la grille du jour pour voir ce qu’ont répondu les autres joueurs.'}</p>
      </div>
    )
  }
  if (error) return <p className="error small" role="alert">Rareté indisponible : {error}</p>
  if (!stats) return <p className="muted small" role="status">Chargement de la rareté…</p>
  if (!stats.players) {
    return (
      <div className="rarity card">
        <h2>Rareté de tes réponses</h2>
        <p className="muted small">Pas encore de données pour cette grille : personne n’a encore envoyé de score vérifié.</p>
      </div>
    )
  }

  const cells = state.cells.map((id, i) => {
    const counts = stats.cells[i] ?? {}
    const top = Object.entries(counts).sort((x, y) => y[1] - x[1])[0]
    return { id, mine: id ? pct(counts[id] ?? 0, stats.players) : 100, top: top ? { id: top[0], p: pct(top[1], stats.players) } : null }
  })
  const rarity = cells.reduce((n, c) => n + c.mine, 0)
  return (
    <div className="rarity card">
      <h2>Rareté de tes réponses</h2>
      <p className="rarity-score"><strong>{rarity}</strong> <span className="muted small">points de rareté · {stats.players} joueur{stats.players > 1 ? 's' : ''} classé{stats.players > 1 ? 's' : ''}</span></p>
      <p className="muted small">Pour chaque case, la part des joueurs qui ont donné la même réponse que toi (case vide : 100). Plus le total est bas, plus tes réponses sont originales.</p>
      <ul className="rarity-list">
        {cells.map((c, i) => (
          <li key={i}>
            <span className="rarity-crit">{CRITERIA[state.rows[Math.floor(i / 3)]]} × {CRITERIA[state.cols[i % 3]]}</span>
            <span className="rarity-mine">{c.id ? `${characterById.get(c.id)?.name} · ${c.mine} %` : 'Case vide'}</span>
            {c.top && c.top.id !== c.id && <span className="muted small">Le plus cité : {characterById.get(c.top.id)?.name} ({c.top.p} %)</span>}
          </li>
        ))}
      </ul>
    </div>
  )
}
