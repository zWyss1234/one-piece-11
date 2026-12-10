import { useEffect, useState } from 'react'
import { api, type EloStats, type Invite, type Lobby, type RankedGame } from '../net/api'
import { useAccount } from '../app/account'
import { toast } from '../app/toast'
import type { Multiplayer } from '../app/useMultiplayer'
import { Section } from './ui'
import { RANKED_LABEL } from '../core/ranked'


/** Rafraîchit une donnée du serveur à intervalle régulier, seulement quand l'onglet est visible. */
function usePoll<T>(load: (() => Promise<T>) | null, everyMs: number): T | null {
  const [data, setData] = useState<T | null>(null)
  useEffect(() => {
    if (!load) return
    let live = true
    const run = () => {
      if (document.visibilityState !== 'visible') return
      load().then((d) => live && setData(d)).catch(() => {})
    }
    run()
    const t = window.setInterval(run, everyMs)
    document.addEventListener('visibilitychange', run)
    return () => {
      live = false
      clearInterval(t)
      document.removeEventListener('visibilitychange', run)
    }
  }, [load, everyMs])
  return load ? data : null
}

// ─── Parties classées ────────────────────────────────────────────────────────────────────

/** Parties classées : arbitrées par le serveur, elles font varier l'Elo (un par jeu). */
export function RankedSection({ mp }: { mp: Multiplayer }) {
  const a = useAccount()
  const [ratings, setRatings] = useState<Record<RankedGame, EloStats> | null>(null)
  useEffect(() => {
    if (!a.token) return
    let live = true
    api.rankedMe(a.token).then((r) => live && setRatings(r.ratings)).catch(() => {})
    return () => { live = false }
  }, [a.token])

  return (
    <Section title="Partie classée">
      <div className="card ranked">
        <p>Le serveur fait l’arbitre : il tire la grille, vérifie chaque réponse et tient le chrono. Une victoire fait monter ton classement Elo, une défaite le fait baisser.</p>
        {!a.token ? (
          <p className="muted">Crée un compte (page <a href="#/profil" className="link">Profil</a>) pour jouer en classé.</p>
        ) : (
          <div className="ranked-games">
            {(['morpion', 'bingo'] as RankedGame[]).map((g) => {
              const r = ratings?.[g]
              return (
                <div key={g} className="ranked-game">
                  <h3>{RANKED_LABEL[g]}</h3>
                  <p className="ranked-elo"><strong>{r ? r.rating : '…'}</strong> <span className="muted small">Elo{r && r.games > 0 ? ` · ${r.wins} V · ${r.losses} D${r.draws ? ` · ${r.draws} N` : ''}` : ' · pas encore classé'}</span></p>
                  <button className="primary" onClick={() => mp.rankedStart(g, a.token!)}>Chercher un adversaire</button>
                </div>
              )
            })}
          </div>
        )}
        <p className="muted small">Niveau normal, 45 s par tour, une seule manche. Quitter la partie ou rester déconnecté plus d’une minute compte comme un abandon. Devine le perso n’est pas proposé en classé : le personnage mystère serait lisible dans les données de la partie.</p>
      </div>
    </Section>
  )
}

// ─── Salons publics ──────────────────────────────────────────────────────────────────────

const loadLobbies = () => api.lobbies().then((r) => r.lobbies)

/** Parties ouvertes par d'autres joueurs, à rejoindre d'un appui. */
export function PublicLobbies({ mp, onJoin }: { mp: Multiplayer; onJoin?: () => void }) {
  const lobbies = usePoll<Lobby[]>(loadLobbies, 5000)
  return (
    <Section title="Salons publics">
      <div className="card">
        {!lobbies ? <p className="muted small" role="status">Chargement…</p>
          : !lobbies.length ? <p className="muted small">Aucun salon ouvert pour l’instant. Crée une partie et rends-la publique pour qu’un autre joueur la rejoigne.</p>
          : (
            <ul className="lobby-list">
              {lobbies.map((l) => (
                <li key={l.code}>
                  <span className="lobby-name">{l.name}</span>
                  <span className="muted small">{l.code}</span>
                  <button className="primary small" onClick={() => { onJoin?.(); mp.join(l.code, true) }} aria-label={`Rejoindre la partie de ${l.name}`}>Rejoindre</button>
                </li>
              ))}
            </ul>
          )}
        <p className="muted small">Avec un joueur inconnu, il n’y a pas de chat : seul le pseudo de jeu est visible.</p>
      </div>
    </Section>
  )
}

// ─── Outils de l'hôte : inviter un ami, rendre la partie publique ───────────────────────

export function HostTools({ mp, name }: { mp: Multiplayer; name: string }) {
  const a = useAccount()
  const room = mp.room!
  const [friends, setFriends] = useState<string[] | null>(null)
  const [sent, setSent] = useState<string[]>([])
  const [isPublic, setIsPublic] = useState(false)

  useEffect(() => {
    if (!a.token) return
    let live = true
    api.friends(a.token).then((f) => live && setFriends(f.friends)).catch(() => {})
    return () => { live = false }
  }, [a.token])

  // Salon public : l'hôte confirme qu'il attend toujours ; retiré dès que quelqu'un arrive ou qu'il part.
  const waiting = mp.status === 'waiting'
  useEffect(() => {
    if (!isPublic || !waiting) return
    const code = room.code
    const open = () => void api.openLobby(code, name).catch((e: Error) => toast('Salon public', e.message, 'error'))
    open()
    const t = window.setInterval(open, 10_000)
    return () => {
      clearInterval(t)
      void api.closeLobby(code).catch(() => {})
    }
  }, [isPublic, waiting, room.code, name])

  async function invite(friend: string) {
    try {
      await api.invite(a.token!, friend, room.code)
      setSent((s) => [...s, friend])
      toast(`Invitation envoyée à ${friend}`, 'Elle s’affiche chez ton ami s’il a le site ouvert, pendant 10 minutes.')
    } catch (e) {
      toast('Invitation impossible', (e as Error).message, 'error')
    }
  }

  return (
    <div className="host-tools">
      {a.token && friends && friends.length > 0 && (
        <div>
          <p className="label">Inviter un ami</p>
          <ul className="friends-list">
            {friends.map((f) => (
              <li key={f}>
                <span className="friend-name">{f}</span>
                <button className="small" disabled={sent.includes(f)} onClick={() => void invite(f)}>{sent.includes(f) ? 'Invité' : 'Inviter'}</button>
              </li>
            ))}
          </ul>
        </div>
      )}
      <label className="check">
        <input type="checkbox" checked={isPublic} onChange={(e) => { setIsPublic(e.target.checked); if (e.target.checked) mp.goPublic() }} />
        <span>Afficher la partie dans les salons publics (n’importe qui peut la rejoindre, sans chat)</span>
      </label>
    </div>
  )
}

// ─── Invitations reçues ──────────────────────────────────────────────────────────────────

/** Invitations de tes amis à rejoindre leur partie. Affichées en haut de chaque page (hors partie). */
export function InviteBanner({ mp, onJoin }: { mp: Multiplayer; onJoin: () => void }) {
  const a = useAccount()
  const [load, setLoad] = useState<(() => Promise<Invite[]>) | null>(null)
  const [hidden, setHidden] = useState<string[]>([])
  useEffect(() => {
    // Nouvelle fonction de chargement quand le compte change (le poll la suit).
    // eslint-disable-next-line react/set-state-in-effect
    setLoad(a.token ? () => () => api.invites(a.token!).then((r) => r.invites) : null)
  }, [a.token])
  const invites = usePoll<Invite[]>(mp.mode === 'none' ? load : null, 20_000)
  const shown = (invites ?? []).filter((i) => !hidden.includes(i.code))
  if (!shown.length) return null
  const i = shown[0]
  const drop = () => {
    setHidden((h) => [...h, i.code])
    void api.dropInvite(a.token!, i.name).catch(() => {})
  }
  return (
    <div className="invite-banner" role="status">
      <p><strong>{i.name}</strong> t’invite à jouer.</p>
      <div className="row-actions">
        <button className="primary small" onClick={() => { drop(); onJoin(); mp.join(i.code) }} aria-label={`Rejoindre la partie de ${i.name}`}>Rejoindre</button>
        <button className="ghost small" onClick={drop}>Plus tard</button>
      </div>
    </div>
  )
}
