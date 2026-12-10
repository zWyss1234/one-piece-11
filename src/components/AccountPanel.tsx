import { useEffect, useState, type FormEvent } from 'react'
import { deleteAccount, login, logout, register, resolveConflict, useAccount } from '../app/account'
import { formatBerry } from '../core/rewards'
import { toast } from '../app/toast'
import { api, type SeasonBadge } from '../net/api'
import { finishedSeasons, ONLINE_SINCE, periodRange, SEASON_BADGE_TOP, dayKey } from '../core/day'

/** Compte en ligne : créer un compte, se connecter, sauvegarde du profil, suppression. */
export default function AccountPanel() {
  const a = useAccount()
  if (a.conflict) return <ConflictChoice bounty={a.conflict.server.bounty} games={a.conflict.server.history.length} />
  return a.name ? <SignedIn /> : <SignInForm />
}

function SignInForm() {
  const [mode, setMode] = useState<'register' | 'login'>('register')
  const [name, setName] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function submit(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    setError(null)
    try {
      await (mode === 'register' ? register(name, password) : login(name, password))
      setPassword('')
      toast(mode === 'register' ? 'Compte créé' : 'Connecté', 'Ta progression est sauvegardée en ligne.', 'gold')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erreur')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="card account">
      <div className="segmented" role="group" aria-label="Compte">
        <button type="button" aria-pressed={mode === 'register'} onClick={() => setMode('register')}>Créer un compte</button>
        <button type="button" aria-pressed={mode === 'login'} onClick={() => setMode('login')}>Se connecter</button>
      </div>
      <form onSubmit={submit} className="account-form">
        <label className="field">
          <span>Pseudo du compte</span>
          <input value={name} onChange={(e) => setName(e.target.value)} autoComplete="username" autoCapitalize="none" autoCorrect="off" maxLength={20} required minLength={3} />
        </label>
        <label className="field">
          <span>Mot de passe{mode === 'register' ? ' (8 caractères au moins)' : ''}</span>
          <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete={mode === 'register' ? 'new-password' : 'current-password'} minLength={8} maxLength={200} required />
        </label>
        {error && <p className="error" role="alert">{error}</p>}
        <button className="primary" disabled={busy}>{busy ? '…' : mode === 'register' ? 'Créer mon compte' : 'Me connecter'}</button>
      </form>
      <ul className="account-notes muted small">
        <li>Ta progression est sauvegardée et tu la retrouves sur tous tes appareils.</li>
        <li>Tes défis du jour comptent dans les classements, après vérification par le serveur.</li>
        <li>Public : ton pseudo et tes scores des défis du jour. Ta prime, ta collection et tes statistiques restent privées.</li>
        <li>Aucun e-mail demandé, donc un mot de passe oublié ne peut pas être récupéré : garde-le bien.</li>
      </ul>
    </div>
  )
}

function SignedIn() {
  const a = useAccount()
  const [confirming, setConfirming] = useState(false)
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)

  async function remove(e: FormEvent) {
    e.preventDefault()
    setError(null)
    try {
      await deleteAccount(password)
      toast('Compte supprimé', 'Ton pseudo et tes scores ont été effacés du serveur. Ta progression reste sur cet appareil.')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erreur')
    }
  }

  return (
    <div className="card account">
      <p className="account-who">Connecté en tant que <strong>{a.name}</strong></p>
      <p className="muted small" role="status">
        {a.error ? `Sauvegarde en attente : ${a.error}` : a.syncing ? 'Synchronisation…' : a.lastSync ? `Progression sauvegardée en ligne (${new Date(a.lastSync).toLocaleString('fr-FR', { dateStyle: 'short', timeStyle: 'short' })}).` : 'Progression sauvegardée en ligne.'}
      </p>
      {a.token && <SeasonBadges token={a.token} />}
      <div className="row-actions">
        <button onClick={() => void logout()}>Se déconnecter</button>
        {!confirming && <button className="danger" onClick={() => setConfirming(true)}>Supprimer mon compte</button>}
      </div>
      {confirming && (
        <form onSubmit={remove} className="account-form account-delete">
          <p className="small">Ton compte, ton pseudo et tes scores seront effacés du serveur, sans retour possible. Ta progression reste sur cet appareil.</p>
          <label className="field">
            <span>Mot de passe, pour confirmer</span>
            <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" required />
          </label>
          {error && <p className="error" role="alert">{error}</p>}
          <div className="row-actions">
            <button className="danger">Supprimer définitivement</button>
            <button type="button" onClick={() => setConfirming(false)}>Annuler</button>
          </div>
        </form>
      )}
    </div>
  )
}

function ConflictChoice({ bounty, games }: { bounty: number; games: number }) {
  return (
    <div className="card account">
      <p className="account-who"><strong>Ce compte a déjà une progression.</strong></p>
      <p className="muted">Laquelle garder ? L’autre sera remplacée.</p>
      <div className="row-actions">
        <button className="primary" onClick={() => void resolveConflict('account')}>Celle du compte ({formatBerry(bounty)}, {games} partie{games > 1 ? 's' : ''})</button>
        <button onClick={() => void resolveConflict('device')}>Celle de cet appareil</button>
      </div>
    </div>
  )
}

/** Badges de fin de saison, calculés par le serveur à partir des scores vérifiés. */
function SeasonBadges({ token }: { token: string }) {
  const [badges, setBadges] = useState<SeasonBadge[] | null>(null)
  useEffect(() => {
    let live = true
    api.me(token).then((r) => live && setBadges(r.seasons ?? []), () => live && setBadges(null))
    return () => { live = false }
  }, [token])
  if (badges === null) return null
  if (badges.length === 0) {
    const firstEnd = periodRange('season', ONLINE_SINCE).to
    const pending = finishedSeasons(dayKey()).length === 0
    return (
      <p className="muted small">
        Badges de saison : le top {SEASON_BADGE_TOP} de chaque saison (points des défis du jour) en reçoit un.
        {pending && ` La première saison se termine le ${new Date(`${firstEnd}T12:00:00Z`).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' })}.`}
      </p>
    )
  }
  return (
    <ul className="season-badges" aria-label="Badges de saison">
      {badges.map((b) => (
        <li key={b.label} className={b.position <= 3 ? 'podium' : ''}>
          <strong>{b.position === 1 ? '🏆' : b.position <= 3 ? '🥇' : '🎖️'} {b.position}{b.position === 1 ? 'er' : 'e'}</strong> · {b.label} · {b.points} points
        </li>
      ))}
    </ul>
  )
}
