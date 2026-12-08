import { useEffect, useRef, useState } from 'react'
import { Room, normalizeCode, type Message, type Status } from './net/room'

const MODES = [
  { title: 'Morpion à critères', text: 'Une grille 3×3, un critère par ligne et par colonne. Pose ton pion en citant le bon pirate.' },
  { title: 'Devine le personnage', text: 'Un personnage mystère, des indices à chaque essai. Le premier qui trouve gagne.' },
  { title: 'Bingo', text: 'Remplis ta grille de critères plus vite que ton ami.' },
]

const STATUS_TEXT: Record<Status, string> = {
  idle: '',
  connecting: 'Connexion au serveur…',
  waiting: 'En attente de ton ami…',
  connected: 'Connecté !',
  closed: 'Ton ami a quitté la partie.',
  error: 'Erreur',
}

function readJoinCode(): string {
  return normalizeCode(new URLSearchParams(location.search).get('join') ?? '')
}

export default function App() {
  const [name, setName] = useState(() => safeGet('op11-name') ?? '')
  const [joinCode, setJoinCode] = useState(readJoinCode)
  const [room, setRoom] = useState<Room | null>(null)
  const [status, setStatus] = useState<Status>('idle')
  const [error, setError] = useState('')
  const [friend, setFriend] = useState('')
  const [chat, setChat] = useState<Array<{ name: string; text: string }>>([])
  const [draft, setDraft] = useState('')
  const [copied, setCopied] = useState(false)
  const roomRef = useRef<Room | null>(null)

  useEffect(() => () => roomRef.current?.leave(), [])

  const myName = name.trim() || 'Pirate'

  function start(make: (events: Parameters<typeof Room.host>[0]) => Room) {
    safeSet('op11-name', name.trim())
    setError('')
    setChat([])
    setFriend('')
    const r = make({
      onStatus: (s, detail) => {
        setStatus(s)
        if (s === 'error') setError(detail ?? '')
        if (s === 'connected') r.send({ type: 'hello', name: myName })
      },
      onMessage: (msg: Message) => {
        if (msg.type === 'hello') setFriend(msg.name)
        if (msg.type === 'chat') setChat((c) => [...c, { name: msg.name, text: msg.text }])
      },
    })
    roomRef.current = r
    setRoom(r)
  }

  function leave() {
    room?.leave()
    roomRef.current = null
    setRoom(null)
    setStatus('idle')
    setError('')
    history.replaceState(null, '', location.pathname)
  }

  function sendChat(e: React.FormEvent) {
    e.preventDefault()
    const text = draft.trim()
    if (!text || !room) return
    room.send({ type: 'chat', name: myName, text })
    setChat((c) => [...c, { name: myName, text }])
    setDraft('')
  }

  const inviteLink = room ? `${location.origin}${location.pathname}?join=${room.code}` : ''

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(inviteLink)
      setCopied(true)
      setTimeout(() => setCopied(false), 1500)
    } catch {
      /* le lien reste affiché, on peut le copier à la main */
    }
  }

  return (
    <main className="page">
      <header className="hero">
        <p className="kicker">Le quiz des pirates</p>
        <h1>One Piece 11</h1>
        <p className="sub">Affronte ton ami en ligne sur ta connaissance de l'univers de One Piece.</p>
      </header>

      {!room && (
        <section className="card">
          <label className="field">
            <span>Ton pseudo</span>
            <input value={name} maxLength={20} placeholder="Ex. Chapeau de paille" onChange={(e) => setName(e.target.value)} />
          </label>

          <div className="actions">
            <div className="action">
              <h2>Créer une partie</h2>
              <p>Tu obtiens un code à envoyer à ton ami.</p>
              <button className="primary" onClick={() => start((ev) => Room.host(ev))}>Créer</button>
            </div>
            <div className="action">
              <h2>Rejoindre</h2>
              <p>Entre le code reçu de ton ami.</p>
              <form
                className="join"
                onSubmit={(e) => {
                  e.preventDefault()
                  if (joinCode) start((ev) => Room.join(joinCode, ev))
                }}
              >
                <input
                  value={joinCode}
                  placeholder="CODE"
                  aria-label="Code de la partie"
                  maxLength={8}
                  onChange={(e) => setJoinCode(normalizeCode(e.target.value))}
                />
                <button className="primary" disabled={!joinCode}>Rejoindre</button>
              </form>
            </div>
          </div>
        </section>
      )}

      {room && (
        <section className="card">
          <div className="lobby-head">
            <div>
              <p className="label">Code de la partie</p>
              <p className="code">{room.code}</p>
            </div>
            <button className="ghost" onClick={leave}>Quitter</button>
          </div>

          {room.role === 'host' && status !== 'connected' && status !== 'error' && (
            <div className="invite">
              <p>Envoie ce lien à ton ami :</p>
              <div className="invite-row">
                <input readOnly value={inviteLink} onFocus={(e) => e.target.select()} />
                <button onClick={copyLink}>{copied ? 'Copié !' : 'Copier'}</button>
              </div>
            </div>
          )}

          <p className={`status status-${status}`}>
            {status === 'connected' && friend ? `Connecté avec ${friend} !` : STATUS_TEXT[status]}
          </p>
          {error && <p className="error">{error}</p>}

          {status === 'connected' && (
            <div className="chat">
              <ul>
                {chat.length === 0 && <li className="muted">Envoie un message pour tester la connexion.</li>}
                {chat.map((m, i) => (
                  <li key={i}>
                    <strong>{m.name} :</strong> {m.text}
                  </li>
                ))}
              </ul>
              <form onSubmit={sendChat}>
                <input value={draft} maxLength={200} placeholder="Message…" onChange={(e) => setDraft(e.target.value)} />
                <button className="primary">Envoyer</button>
              </form>
            </div>
          )}
        </section>
      )}

      <section className="modes">
        <h2>Modes de jeu</h2>
        <div className="mode-grid">
          {MODES.map((m) => (
            <article key={m.title} className="mode">
              <h3>{m.title}</h3>
              <p>{m.text}</p>
              <span className="soon">Bientôt</span>
            </article>
          ))}
        </div>
      </section>

      <footer>Jeu de fans, non officiel et sans but commercial.</footer>
    </main>
  )
}

function safeGet(key: string): string | null {
  try {
    return localStorage.getItem(key)
  } catch {
    return null
  }
}

function safeSet(key: string, value: string) {
  try {
    localStorage.setItem(key, value)
  } catch {
    /* stockage indisponible : pas grave */
  }
}
