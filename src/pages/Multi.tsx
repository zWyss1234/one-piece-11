import { useEffect, useRef, useState } from 'react'
import { normalizeCode, type Status } from '../net/room'
import { Section } from '../components/ui'
import { STEALS, type GridLevel } from '../games/morpion/engine'
import type { ChatLine, Multiplayer } from '../app/useMultiplayer'
import { toast } from '../app/toast'
import { LevelPicker } from './Modes'
import { useProfile } from '../app/useProfile'
import type { Rival } from '../core/profile'
import PageHero from '../components/PageHero'
import QrCode from '../components/QrCode'
import { HostTools, PublicLobbies, RankedSection } from '../components/MultiExtras'
import { RANKED_LABEL } from '../core/ranked'
import { useAccount } from '../app/account'

const plural = (n: number, w: string) => `${n} ${w}${n > 1 ? 's' : ''}`
/** « 3 victoires · 1 défaite · 1 nul » */
const rivalSummary = (r: Rival) =>
  [plural(r.win, 'victoire'), plural(r.loss, 'défaite'), r.draw ? plural(r.draw, 'nul') : ''].filter(Boolean).join(' · ')

/** Bilan contre chaque ami et contre l'ordinateur, du plus récent au plus ancien. */
function Rivals() {
  const rivals = Object.values(useProfile().rivals ?? {}).sort((a, b) => b.last - a.last).slice(0, 10)
  if (!rivals.length) return null
  return (
    <Section title="Tes confrontations">
      <ul className="card rivals">
        {rivals.map((r) => (
          <li key={r.name + r.last}>
            <span className="rival-name" title={r.name}>{r.name}</span>
            <span className="rival-score">{rivalSummary(r)}</span>
          </li>
        ))}
      </ul>
    </Section>
  )
}

const STATUS_TEXT: Record<Status, string> = {
  idle: '',
  connecting: 'Connexion au serveur…',
  waiting: 'En attente de ton ami…',
  connected: 'Connecté !',
  reconnecting: 'Connexion perdue, reconnexion…',
  closed: 'Ton ami a quitté la partie.',
  error: 'Erreur',
}

export function Chat({ chat, onSend }: { chat: ChatLine[]; onSend: (text: string) => void }) {
  const [draft, setDraft] = useState('')
  const listRef = useRef<HTMLUListElement>(null)
  useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight })
  }, [chat])
  return (
    <div className="chat">
      <ul ref={listRef}>
        {chat.length === 0 && <li className="muted">Le chat est vide. Dis bonjour !</li>}
        {chat.map((m, i) => (
          <li key={i}><strong>{m.name} :</strong> {m.text}</li>
        ))}
      </ul>
      <form onSubmit={(e) => { e.preventDefault(); onSend(draft); setDraft('') }}>
        <input value={draft} maxLength={200} placeholder="Message…" aria-label="Message" enterKeyHint="send" autoComplete="off" onChange={(e) => setDraft(e.target.value)} />
        <button className="primary">Envoyer</button>
      </form>
    </div>
  )
}

export default function Multi({ mp, name, setName, level, setLevel, initialCode }: {
  mp: Multiplayer
  name: string
  setName: (s: string) => void
  level: GridLevel
  setLevel: (l: GridLevel) => void
  initialCode: string
}) {
  const [joinCode, setJoinCode] = useState(initialCode)
  const [name2, setName2] = useState(() => localStorage.getItem('op11-name2') ?? '')
  const [conquest, setConquest] = useState(false)
  const [copied, setCopied] = useState(false)
  const account = useAccount()
  const room = mp.room
  const inviteLink = room ? `${location.origin}${location.pathname}?join=${room.code}` : ''

  async function shareLink() {
    const data = { title: 'One Piece 11', text: `Rejoins ma partie One Piece 11 (code ${room?.code})`, url: inviteLink }
    if (navigator.share) {
      try {
        await navigator.share(data)
        return
      } catch {
        /* partage annulé : on copie */
      }
    }
    try {
      await navigator.clipboard.writeText(inviteLink)
      setCopied(true)
      setTimeout(() => setCopied(false), 1500)
    } catch {
      toast('Copie impossible', 'Sélectionne le lien pour le copier.', 'error')
    }
  }

  if (mp.mode === 'online' && mp.publicMatch && !room) {
    const rankedMode = mp.lastRanked
    return (
      <>
        <h1 className="page-title">{rankedMode ? `Partie classée · ${RANKED_LABEL[rankedMode]}` : 'Partie rapide'}</h1>
        <section className="card">
          <p className="status" role="status">{mp.error ? '' : rankedMode ? 'Recherche d’un adversaire classé… Garde cette page ouverte.' : 'Recherche d’un adversaire…'}</p>
          {mp.error && <p className="error" role="alert">{mp.error}</p>}
          <div className="row-actions">
            {mp.error && <button className="primary" onClick={() => (rankedMode && account.token ? mp.rankedStart(rankedMode, account.token) : mp.quick())}>Réessayer</button>}
            <button className="ghost" onClick={mp.leave}>Annuler</button>
          </div>
        </section>
      </>
    )
  }

  if (mp.mode === 'online' && room && mp.isRanked) {
    const r = mp.ranked
    return (
      <>
        <h1 className="page-title">Partie classée{r ? ` · ${RANKED_LABEL[r.mode]}` : ''}</h1>
        <section className="card">
          {r && <p>Contre <strong>{r.opponent}</strong> (Elo {r.opponentRating}) · toi : {r.rating}</p>}
          <p className={`status status-${mp.status}`} role="status">
            {mp.status === 'error' ? '' : mp.status === 'connected' ? 'Adversaire connecté, la partie commence…' : 'En attente de ton adversaire… La partie est annulée s’il n’arrive pas dans la minute.'}
          </p>
          {mp.error && <p className="error" role="alert">{mp.error}</p>}
          <div className="row-actions"><button className="ghost" onClick={mp.leave}>{mp.status === 'error' ? 'Retour' : 'Quitter'}</button></div>
        </section>
      </>
    )
  }

  if (mp.mode === 'online' && room) {
    const waitingText = mp.publicMatch ? 'Recherche d’un adversaire… Garde cette page ouverte.' : STATUS_TEXT[mp.status]
    return (
      <>
        <h1 className="page-title">{mp.publicMatch ? 'Partie publique' : 'Partie en ligne'}</h1>
        <section className="card">
          <div className="lobby-head">
            <div>
              <p className="label">Code de la partie</p>
              <p className="code">{room.code}</p>
            </div>
            <button className="ghost" onClick={mp.leave}>Quitter</button>
          </div>
          {!mp.publicMatch && room.role === 'host' && mp.status !== 'connected' && mp.status !== 'error' && (
            <div className="invite">
              <p>Envoie ce lien à ton ami :</p>
              <div className="invite-row">
                <input readOnly value={inviteLink} onFocus={(e) => e.target.select()} aria-label="Lien d’invitation" />
                <button onClick={shareLink}>{copied ? 'Copié !' : 'Partager'}</button>
              </div>
              <div className="invite-qr">
                <QrCode value={inviteLink} label={`QR code pour rejoindre la partie ${room.code}`} />
                <p>Ou fais scanner ce QR code avec l’appareil photo de son téléphone : il rejoint la partie directement.</p>
              </div>
            </div>
          )}
          {room.role === 'host' && mp.status === 'waiting' && <HostTools mp={mp} name={name.trim() || 'Pirate'} />}
          <p className={`status status-${mp.status}`} role="status">
            {mp.status === 'connected' && mp.peer === 'away' ? `${mp.friend || 'Ton ami'} s’est déconnecté. Il peut revenir avec le même lien.`
              : mp.status === 'connected' && mp.friend ? mp.publicMatch ? `Adversaire trouvé : ${mp.friend} !` : `Connecté avec ${mp.friend} !`
              : mp.status === 'waiting' || (mp.publicMatch && mp.status === 'connecting') ? waitingText
              : mp.status === 'connected' && mp.publicMatch ? 'Adversaire trouvé !' : STATUS_TEXT[mp.status]}
          </p>
          {mp.error && <p className="error" role="alert">{mp.error}</p>}
          {mp.status === 'connected' && (
            <div className="start">
              {room.role === 'host' ? (
                <>
                  <LevelPicker level={level} setLevel={setLevel} />
                  <div className="solo-buttons">
                    <button className="primary big" onClick={() => mp.startOnline('morpion')}>Lancer le morpion</button>
                    <button className="big" onClick={() => mp.startOnline('conquete')}>Morpion conquête</button>
                    <button className="big" onClick={() => mp.startOnline('devine')}>Lancer Devine le perso</button>
                    <button className="big" onClick={() => mp.startOnline('bingo')}>Lancer le bingo</button>
                  </div>
                </>
              ) : (
                <p className="muted">{mp.friend || "L'hôte"} va lancer la partie…</p>
              )}
            </div>
          )}
          {mp.status === 'connected' && !mp.publicMatch && <Chat chat={mp.chat} onSend={mp.sendChat} />}
          {mp.status === 'connected' && mp.publicMatch && <p className="muted small">Partie contre un joueur inconnu : pas de chat, seul ton pseudo de jeu est visible.</p>}
        </section>
      </>
    )
  }

  return (
    <>
      <PageHero title="Multijoueur" text="Affronte un joueur au hasard, défie un ami avec un code, jouez sur le même écran ou contre l’ordinateur." faces={['luffy', 'kid', 'law']} tone="green" />
      <section className="card">
        <label className="field">
          <span>Ton pseudo</span>
          <input value={name} maxLength={20} placeholder="Ex. Chapeau de paille" autoComplete="nickname" enterKeyHint="done" onChange={(e) => setName(e.target.value)} />
        </label>
        <div className="actions">
          <div className="action">
            <h2>Partie rapide</h2>
            <p>Affronte un joueur au hasard qui cherche aussi une partie.</p>
            <button className="primary" onClick={mp.quick}>Trouver un adversaire</button>
          </div>
          <div className="action">
            <h2>Créer une partie</h2>
            <p>Tu obtiens un code et un lien à envoyer à ton ami.</p>
            <button className="primary" onClick={mp.host}>Créer</button>
          </div>
          <div className="action">
            <h2>Rejoindre</h2>
            <p>Entre le code reçu de ton ami.</p>
            <form className="join" onSubmit={(e) => { e.preventDefault(); if (joinCode) mp.join(joinCode) }}>
              <input className="code-input" value={joinCode} placeholder="CODE" aria-label="Code de la partie" maxLength={8}
                autoCapitalize="characters" autoCorrect="off" autoComplete="off" spellCheck={false} enterKeyHint="go"
                onChange={(e) => setJoinCode(normalizeCode(e.target.value))} />
              <button className="primary" disabled={!joinCode}>Rejoindre</button>
            </form>
          </div>
        </div>
      </section>

      <RankedSection mp={mp} />
      <PublicLobbies mp={mp} />

      <Section title="Contre l’ordinateur">
        <div className="card">
          <p>Un morpion contre l’ordinateur. Il respecte les mêmes règles que toi : il ne propose que des personnages valides, et plus il est fort, plus il en connaît.</p>
          <label className="check">
            <input type="checkbox" checked={conquest} onChange={(e) => setConquest(e.target.checked)} />
            <span>Mode conquête : chacun peut prendre {STEALS} cases à l’autre</span>
          </label>
          <div className="row-actions">
            <button onClick={() => mp.startAI('facile', conquest)}>Facile</button>
            <button className="primary" onClick={() => mp.startAI('normal', conquest)}>Normal</button>
            <button onClick={() => mp.startAI('expert', conquest)}>Expert</button>
          </div>
        </div>
      </Section>

      <Section title="Sur le même écran">
        <div className="card">
          <LevelPicker level={level} setLevel={setLevel} />
          <form className="join local-form" onSubmit={(e) => { e.preventDefault(); localStorage.setItem('op11-name2', name2.trim()); mp.startLocal('morpion', name2) }}>
            <input value={name2} maxLength={20} placeholder="Pseudo du joueur 2" aria-label="Pseudo du joueur 2" onChange={(e) => setName2(e.target.value)} />
            <button className="primary">Morpion</button>
            <button type="button" onClick={() => mp.startLocal('conquete', name2)}>Morpion conquête</button>
            <button type="button" onClick={() => mp.startLocal('devine', name2)}>Devine le perso</button>
            <button type="button" onClick={() => mp.startLocal('bingo', name2)}>Bingo</button>
          </form>
          <p className="muted small">Morpion conquête : tu peux prendre une case de l’adversaire en citant un autre personnage qui convient ({STEALS} prises par partie ; une case prise ne peut plus être reprise). Les parties sur le même écran comptent dans tes statistiques, sans prime de victoire.</p>
        </div>
      </Section>
      <Rivals />
    </>
  )
}
