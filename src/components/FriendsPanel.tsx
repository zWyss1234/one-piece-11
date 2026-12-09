import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { api, type Friends } from '../net/api'
import { useAccount } from '../app/account'
import { toast } from '../app/toast'

/**
 * Amis : ajout par pseudo, demandes reçues et envoyées. Une amitié n'existe que si les deux l'acceptent.
 * Elle sert au classement « Amis » des défis du jour. Rien d'autre n'est partagé.
 */
export default function FriendsPanel() {
  const a = useAccount()
  const [data, setData] = useState<Friends | null>(null)
  const [name, setName] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const load = useCallback(async () => {
    if (!a.token) return
    try {
      setData(await api.friends(a.token))
    } catch (e) {
      setError((e as Error).message)
    }
  }, [a.token])

  useEffect(() => {
    // Chargement depuis le serveur (système externe) à l'ouverture du panneau.
    // eslint-disable-next-line react/set-state-in-effect
    void load()
    // Nouvelles demandes reçues entre-temps : rechargées quand on revient sur l'onglet.
    const onFocus = () => { if (document.visibilityState === 'visible') void load() }
    document.addEventListener('visibilitychange', onFocus)
    return () => document.removeEventListener('visibilitychange', onFocus)
  }, [load])

  if (!a.token) return <p className="muted">Crée un compte (plus haut) pour ajouter des amis et comparer vos scores du jour.</p>

  async function run(fn: () => Promise<unknown>) {
    setBusy(true)
    setError('')
    try {
      await fn()
      await load()
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setBusy(false)
    }
  }

  function add(e: FormEvent) {
    e.preventDefault()
    const n = name.trim()
    if (!n) return
    void run(async () => {
      const r = await api.addFriend(a.token!, n)
      toast(r.status === 'friends' ? `${r.name} et toi êtes amis` : `Demande envoyée à ${r.name}`, r.status === 'friends' ? 'Vous apparaissez dans le classement « Amis ».' : 'Il ou elle doit l’accepter depuis sa page Profil.')
      setName('')
    })
  }

  const remove = (n: string) => run(() => api.removeFriend(a.token!, n))
  const accept = (n: string) => run(() => api.addFriend(a.token!, n))

  return (
    <div className="friends">
      <form className="join" onSubmit={add}>
        <input value={name} maxLength={20} placeholder="Pseudo d’un ami" aria-label="Pseudo d’un ami" autoComplete="off" autoCapitalize="none" spellCheck={false}
          enterKeyHint="send" onChange={(e) => setName(e.target.value)} />
        <button className="primary" disabled={busy || !name.trim()}>Ajouter</button>
      </form>
      {error && <p className="error small" role="alert">{error}</p>}
      {!data ? <p className="muted small" role="status">Chargement…</p> : (
        <>
          {data.incoming.length > 0 && (
            <>
              <h3 className="friends-title">Demandes reçues</h3>
              <ul className="friends-list">
                {data.incoming.map((n) => (
                  <li key={n}>
                    <span className="friend-name">{n}</span>
                    <button className="primary small" disabled={busy} onClick={() => accept(n)}>Accepter</button>
                    <button className="ghost small" disabled={busy} onClick={() => remove(n)}>Refuser</button>
                  </li>
                ))}
              </ul>
            </>
          )}
          <h3 className="friends-title">Tes amis ({data.friends.length})</h3>
          {data.friends.length ? (
            <ul className="friends-list">
              {data.friends.map((n) => (
                <li key={n}>
                  <span className="friend-name">{n}</span>
                  <button className="ghost small" disabled={busy} onClick={() => remove(n)} aria-label={`Retirer ${n} de tes amis`}>Retirer</button>
                </li>
              ))}
            </ul>
          ) : <p className="muted small">Pas encore d’ami. Ajoute un pseudo : la personne doit accepter.</p>}
          {data.outgoing.length > 0 && (
            <>
              <h3 className="friends-title">En attente</h3>
              <ul className="friends-list">
                {data.outgoing.map((n) => (
                  <li key={n}>
                    <span className="friend-name">{n}</span>
                    <button className="ghost small" disabled={busy} onClick={() => remove(n)} aria-label={`Annuler la demande à ${n}`}>Annuler</button>
                  </li>
                ))}
              </ul>
            </>
          )}
        </>
      )}
      <p className="muted small">Vos scores des défis du jour apparaissent dans le classement « Amis ». Rien d’autre n’est partagé.</p>
    </div>
  )
}
