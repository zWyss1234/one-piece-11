import { useCallback, useEffect, useRef, useState } from 'react'
import { Room, normalizeCode, type Message, type Status } from './net/room'
import { cleanText, parseAction } from './net/validate'
import Morpion, { TURN_SECONDS } from './games/morpion/Morpion'
import Grille from './games/grille/Grille'
import { apply, GRID_LEVELS, newGame, rematch, type Action, type GridLevel, type MorpionState, type Seat } from './games/morpion/engine'
import { DevineDuo, DevineSolo } from './games/devine/Devine'
import { applyDevine, newDevine, rematchDevine, type DevineAction, type DevineState } from './games/devine/engine'
import { BingoDuo, BingoSolo } from './games/bingo/Bingo'
import { applyBingo, newBingo, rematchBingo, type BingoAction, type BingoState } from './games/bingo/engine'

/** Partie à deux en cours : morpion, « Devine le personnage » ou bingo. */
type DuoState = MorpionState | DevineState | BingoState
type DuoAction = Action | DevineAction | BingoAction
type DuoGame = 'morpion' | 'devine' | 'bingo'
const isDevine = (s: DuoState): s is DevineState => 'game' in s && s.game === 'devine'
const isBingo = (s: DuoState): s is BingoState => 'game' in s && s.game === 'bingo'
/** Change à chaque nouvelle manche (nouvelle grille, nouveau mystère ou nouveau paquet). */
const roundOf = (s: DuoState) => (isDevine(s) ? s.mysteryId : isBingo(s) ? s.deck.join() : s.rows.join())

function applyDuo(s: DuoState, a: DuoAction, by: Seat): DuoState {
  if (isDevine(s)) return a.kind === 'play' || a.kind === 'place' ? s : applyDevine(s, a, by)
  if (isBingo(s)) return a.kind === 'play' || a.kind === 'guess' ? s : applyBingo(s, a, by)
  return a.kind === 'guess' || a.kind === 'place' ? s : apply(s, a, by)
}
const rematchDuo = (s: DuoState): DuoState => (isDevine(s) ? rematchDevine(s) : isBingo(s) ? rematchBingo(s) : rematch(s))
function newDuo(kind: DuoGame, names: Record<Seat, string>, starter: Seat, level: GridLevel): DuoState {
  if (kind === 'devine') return newDevine(names, starter, level)
  if (kind === 'bingo') return newBingo(names, starter, level)
  return newGame(names, starter, undefined, level)
}
const readLevel = (): GridLevel => {
  const v = safeGet('op11-level')
  return v === 'facile' || v === 'expert' ? v : 'normal'
}

const MODES = [
  { title: 'Grille solo', text: 'Remplis les 9 cases, avec 9 essais pour les mauvaises réponses. Une nouvelle grille du jour chaque jour, la même pour tout le monde.', ready: true },
  { title: 'Morpion à critères', text: 'Une grille 3×3, un critère par ligne et par colonne. Pose ton pion en citant le bon pirate.', ready: true },
  { title: 'Devine le personnage', text: 'Un personnage mystère, des indices à chaque essai. Seul (perso du jour) ou à deux : le premier qui trouve gagne.', ready: true },
  { title: 'Bingo', text: 'Un personnage tiré à chaque tour : pose-le sur le bon critère. Seul (bingo du jour) ou à deux : le premier qui remplit sa carte gagne.', ready: true },
]

const STATUS_TEXT: Record<Status, string> = {
  idle: '',
  connecting: 'Connexion au serveur…',
  waiting: 'En attente de ton ami…',
  connected: 'Connecté !',
  closed: 'Ton ami a quitté la partie.',
  error: 'Erreur',
}

/** Ce que les deux navigateurs s'échangent pendant une partie. L'hôte fait foi : il applique les règles. */
type GamePayload =
  | { kind: 'state'; state: DuoState; remainingMs: number | null }
  | { kind: 'action'; action: DuoAction }
  | { kind: 'rematch' }
  | { kind: 'end' }

type Mode = 'menu' | 'online' | 'local' | 'solo-daily' | 'solo-random' | 'devine-daily' | 'devine-random' | 'bingo-daily' | 'bingo-random'

function readJoinCode(): string {
  return normalizeCode(new URLSearchParams(location.search).get('join') ?? '')
}

export default function App() {
  const [name, setName] = useState(() => safeGet('op11-name') ?? '')
  const [name2, setName2] = useState(() => safeGet('op11-name2') ?? '')
  const [joinCode, setJoinCode] = useState(readJoinCode)
  const [mode, setMode] = useState<Mode>('menu')
  const [room, setRoom] = useState<Room | null>(null)
  const [status, setStatus] = useState<Status>('idle')
  const [error, setError] = useState('')
  const [friend, setFriend] = useState('')
  const [chat, setChat] = useState<Array<{ name: string; text: string }>>([])
  const [draft, setDraft] = useState('')
  const [copied, setCopied] = useState(false)
  const [game, setGame] = useState<DuoState | null>(null)
  const [level, setLevelState] = useState<GridLevel>(readLevel)
  const setLevel = (l: GridLevel) => {
    setLevelState(l)
    safeSet('op11-level', l)
  }
  const [deadline, setDeadline] = useState<number | null>(null)

  const roomRef = useRef<Room | null>(null)
  const gameRef = useRef<DuoState | null>(null)
  const deadlineRef = useRef<number | null>(null)

  useEffect(() => () => roomRef.current?.leave(), [])

  const myName = name.trim() || 'Pirate'
  const isHost = mode === 'local' || room?.role === 'host'

  // --- État de la partie (côté hôte ou sur le même écran) -------------------------------

  /** L'hôte remplace l'état, relance le chrono si le tour a changé, et l'envoie à son ami. */
  const commit = useCallback((next: DuoState | null) => {
    const prev = gameRef.current
    gameRef.current = next
    setGame(next)
    if (!next) {
      deadlineRef.current = null
      setDeadline(null)
      roomRef.current?.send({ type: 'game', payload: { kind: 'end' } satisfies GamePayload })
      return
    }
    if (!prev || prev.turnId !== next.turnId || roundOf(prev) !== roundOf(next) || next.winner) {
      deadlineRef.current = next.winner ? null : Date.now() + TURN_SECONDS * 1000
      setDeadline(deadlineRef.current)
    }
    const remainingMs = deadlineRef.current === null ? null : deadlineRef.current - Date.now()
    roomRef.current?.send({ type: 'game', payload: { kind: 'state', state: next, remainingMs } satisfies GamePayload })
  }, [])

  const hostAct = useCallback(
    (action: DuoAction, by: Seat) => {
      const cur = gameRef.current
      if (!cur) return
      const next = applyDuo(cur, action, by)
      if (next !== cur) commit(next)
    },
    [commit],
  )

  // Chrono : à la fin du temps, l'hôte fait passer le tour.
  useEffect(() => {
    if (!isHost || !game || game.winner || deadline === null) return
    const { turnId, turn } = game
    const t = window.setTimeout(() => hostAct({ kind: 'timeout', turnId }, turn), Math.max(0, deadline - Date.now()))
    return () => clearTimeout(t)
  }, [isHost, game, deadline, hostAct])

  // --- Réseau -----------------------------------------------------------------------

  function onGamePayload(p: GamePayload, role: 'host' | 'guest') {
    if (role === 'guest') {
      if (p.kind === 'state') {
        gameRef.current = p.state
        setGame(p.state)
        setDeadline(p.remainingMs === null ? null : Date.now() + p.remainingMs)
      }
      if (p.kind === 'end') {
        gameRef.current = null
        setGame(null)
      }
      return
    }
    // Hôte : l'ami joue toujours les ◯.
    if (p.kind === 'action') {
      const action = parseAction(p.action)
      if (action) hostAct(action, 'O')
    }
    if (p.kind === 'rematch' && gameRef.current?.winner) commit(rematchDuo(gameRef.current))
  }

  function connect(make: (events: Parameters<typeof Room.host>[0]) => Room) {
    safeSet('op11-name', name.trim())
    setError('')
    setChat([])
    setFriend('')
    setMode('online')
    const r = make({
      onStatus: (s, detail) => {
        setStatus(s)
        if (s === 'error') setError(detail ?? '')
        if (s === 'connected') {
          r.send({ type: 'hello', name: myName })
          // L'ami arrive (ou revient) en pleine partie : on lui renvoie l'état.
          if (r.role === 'host' && gameRef.current) commit(gameRef.current)
        }
      },
      onMessage: (msg: Message) => {
        if (msg.type === 'hello') setFriend(cleanText(msg.name, 20))
        if (msg.type === 'chat') {
          const text = cleanText(msg.text, 200)
          if (text) setChat((c) => [...c.slice(-99), { name: cleanText(msg.name, 20) || 'Pirate', text }])
        }
        if (msg.type === 'game') onGamePayload(msg.payload as GamePayload, r.role)
      },
    })
    roomRef.current = r
    setRoom(r)
  }

  function backToMenu() {
    room?.leave()
    roomRef.current = null
    gameRef.current = null
    setRoom(null)
    setGame(null)
    setDeadline(null)
    setStatus('idle')
    setError('')
    setMode('menu')
    history.replaceState(null, '', location.pathname)
  }

  function startOnline(kind: DuoGame) {
    const names = { X: myName, O: friend || 'Ton ami' }
    const starter = Math.random() < 0.5 ? 'X' : 'O'
    commit(newDuo(kind, names, starter, level))
  }

  function startLocal(kind: DuoGame) {
    safeSet('op11-name', name.trim())
    safeSet('op11-name2', name2.trim())
    setMode('local')
    const names = { X: myName, O: name2.trim() || 'Joueur 2' }
    const starter = Math.random() < 0.5 ? 'X' : 'O'
    commit(newDuo(kind, names, starter, level))
  }

  // Actions venant de l'écran de jeu.
  function onAction(action: DuoAction) {
    const cur = gameRef.current
    if (!cur) return
    if (isHost) hostAct(action, cur.turn) // sur le même écran, c'est le joueur dont c'est le tour
    else room?.send({ type: 'game', payload: { kind: 'action', action } satisfies GamePayload })
  }

  function onRematch() {
    if (isHost) {
      if (gameRef.current) commit(rematchDuo(gameRef.current))
    } else room?.send({ type: 'game', payload: { kind: 'rematch' } satisfies GamePayload })
  }

  function onQuitGame() {
    if (mode === 'local') return backToMenu()
    if (isHost) commit(null)
    else backToMenu()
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

  // --- Affichage --------------------------------------------------------------------

  if (mode === 'solo-daily' || mode === 'solo-random') {
    return (
      <main className="page page-game">
        <header className="hero hero-small">
          <h1>One Piece 11</h1>
          <p className="sub">Partie solo</p>
        </header>
        <Grille key={mode} daily={mode === 'solo-daily'} level={level} onQuit={() => setMode('menu')} onRandom={() => setMode('solo-random')} />
      </main>
    )
  }

  if (mode === 'devine-daily' || mode === 'devine-random') {
    return (
      <main className="page page-game">
        <header className="hero hero-small">
          <h1>One Piece 11</h1>
          <p className="sub">Devine le personnage</p>
        </header>
        <DevineSolo key={mode} daily={mode === 'devine-daily'} level={level} onQuit={() => setMode('menu')} onRandom={() => setMode('devine-random')} />
      </main>
    )
  }

  if (mode === 'bingo-daily' || mode === 'bingo-random') {
    return (
      <main className="page page-game">
        <header className="hero hero-small">
          <h1>One Piece 11</h1>
          <p className="sub">Bingo</p>
        </header>
        <BingoSolo key={mode} daily={mode === 'bingo-daily'} level={level} onQuit={() => setMode('menu')} onRandom={() => setMode('bingo-random')} />
      </main>
    )
  }

  if (game && (mode === 'local' || status === 'connected')) {
    return (
      <main className="page page-game">
        <header className="hero hero-small">
          <h1>One Piece 11</h1>
          {mode === 'online' && room && <p className="sub">Partie {room.code} · avec {friend || 'ton ami'}</p>}
        </header>
        {isBingo(game) ? (
          <BingoDuo state={game} mySeats={mode === 'local' ? ['X', 'O'] : isHost ? ['X'] : ['O']} deadline={deadline} onAction={onAction} onRematch={onRematch} onQuit={onQuitGame} />
        ) : isDevine(game) ? (
          <DevineDuo state={game} mySeats={mode === 'local' ? ['X', 'O'] : isHost ? ['X'] : ['O']} deadline={deadline} onAction={onAction} onRematch={onRematch} onQuit={onQuitGame} />
        ) : (
          <Morpion
            state={game}
            mySeats={mode === 'local' ? ['X', 'O'] : isHost ? ['X'] : ['O']}
            deadline={deadline}
            onAction={onAction}
            onRematch={onRematch}
            onQuit={onQuitGame}
          />
        )}
        {mode === 'online' && <Chat chat={chat} draft={draft} setDraft={setDraft} onSend={sendChat} />}
      </main>
    )
  }

  return (
    <main className="page">
      <header className="hero">
        <p className="kicker">Le quiz des pirates</p>
        <h1>One Piece 11</h1>
        <p className="sub">Joue seul ou affronte ton ami sur ta connaissance de l'univers de One Piece.</p>
      </header>

      {mode === 'menu' && (
        <div className="level-picker">
          <p className="label" id="level-label">Niveau des parties au hasard et à deux</p>
          <div className="segmented" role="group" aria-labelledby="level-label">
            {GRID_LEVELS.map((l) => (
              <button key={l.id} aria-pressed={level === l.id} onClick={() => setLevel(l.id)}>{l.label}</button>
            ))}
          </div>
        </div>
      )}

      {mode === 'menu' && (
        <section className="card solo-card">
          <div>
            <h2>Jouer seul</h2>
            <p>Remplis la grille (9 erreurs permises), trouve le personnage mystère en 8 essais, ou complète ton bingo. Puis compare ton score avec ton ami.</p>
          </div>
          <div className="solo-group">
            <p className="label">Grille</p>
            <div className="solo-buttons">
              <button className="primary" onClick={() => setMode('solo-daily')}>Grille du jour</button>
              <button onClick={() => setMode('solo-random')}>Au hasard</button>
            </div>
            <p className="label">Devine le personnage</p>
            <div className="solo-buttons">
              <button className="primary" onClick={() => setMode('devine-daily')}>Perso du jour</button>
              <button onClick={() => setMode('devine-random')}>Au hasard</button>
            </div>
            <p className="label">Bingo</p>
            <div className="solo-buttons">
              <button className="primary" onClick={() => setMode('bingo-daily')}>Bingo du jour</button>
              <button onClick={() => setMode('bingo-random')}>Au hasard</button>
            </div>
          </div>
        </section>
      )}

      {mode === 'menu' && (
        <section className="card">
          <h2 className="card-title">Jouer à deux</h2>
          <label className="field">
            <span>Ton pseudo</span>
            <input value={name} maxLength={20} placeholder="Ex. Chapeau de paille" autoComplete="nickname" enterKeyHint="done" onChange={(e) => setName(e.target.value)} />
          </label>

          <div className="actions">
            <div className="action">
              <h2>Créer une partie</h2>
              <p>Tu obtiens un lien à envoyer à ton ami.</p>
              <button className="primary" onClick={() => connect((ev) => Room.host(ev))}>Créer</button>
            </div>
            <div className="action">
              <h2>Rejoindre</h2>
              <p>Entre le code reçu de ton ami.</p>
              <form
                className="join"
                onSubmit={(e) => {
                  e.preventDefault()
                  if (joinCode) connect((ev) => Room.join(joinCode, ev))
                }}
              >
                <input
                  className="code-input"
                  value={joinCode}
                  placeholder="CODE"
                  aria-label="Code de la partie"
                  maxLength={8}
                  autoCapitalize="characters"
                  autoCorrect="off"
                  autoComplete="off"
                  spellCheck={false}
                  enterKeyHint="go"
                  onChange={(e) => setJoinCode(normalizeCode(e.target.value))}
                />
                <button className="primary" disabled={!joinCode}>Rejoindre</button>
              </form>
            </div>
          </div>

          <details className="local">
            <summary>Ou jouer à deux sur le même écran</summary>
            <form
              className="join local-form"
              onSubmit={(e) => {
                e.preventDefault()
                startLocal('morpion')
              }}
            >
              <input value={name2} maxLength={20} placeholder="Pseudo du joueur 2" aria-label="Pseudo du joueur 2" onChange={(e) => setName2(e.target.value)} />
              <button className="primary">Morpion</button>
              <button type="button" onClick={() => startLocal('devine')}>Devine le perso</button>
              <button type="button" onClick={() => startLocal('bingo')}>Bingo</button>
            </form>
          </details>
        </section>
      )}

      {mode === 'online' && room && (
        <section className="card">
          <div className="lobby-head">
            <div>
              <p className="label">Code de la partie</p>
              <p className="code">{room.code}</p>
            </div>
            <button className="ghost" onClick={backToMenu}>Quitter</button>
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
            <div className="start">
              {room.role === 'host' ? (
                <div className="solo-buttons">
                  <button className="primary big" onClick={() => startOnline('morpion')}>Lancer le morpion</button>
                  <button className="big" onClick={() => startOnline('devine')}>Lancer Devine le perso</button>
                  <button className="big" onClick={() => startOnline('bingo')}>Lancer le bingo</button>
                </div>
              ) : (
                <p className="muted">{friend || "L'hôte"} va lancer la partie…</p>
              )}
            </div>
          )}

          {status === 'connected' && <Chat chat={chat} draft={draft} setDraft={setDraft} onSend={sendChat} />}
        </section>
      )}

      <section className="modes">
        <h2>Modes de jeu</h2>
        <div className="mode-grid">
          {MODES.map((m) => (
            <article key={m.title} className="mode">
              <h3>{m.title}</h3>
              <p>{m.text}</p>
              <span className={m.ready ? 'soon ready' : 'soon'}>{m.ready ? 'Disponible' : 'Bientôt'}</span>
            </article>
          ))}
        </div>
      </section>

      <footer>Jeu de fans, non officiel et sans but commercial.</footer>
    </main>
  )
}

function Chat({ chat, draft, setDraft, onSend }: {
  chat: Array<{ name: string; text: string }>
  draft: string
  setDraft: (s: string) => void
  onSend: (e: React.FormEvent) => void
}) {
  const listRef = useRef<HTMLUListElement>(null)
  useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight })
  }, [chat])
  return (
    <div className="chat">
      <ul ref={listRef}>
        {chat.length === 0 && <li className="muted">Le chat est vide. Dis bonjour !</li>}
        {chat.map((m, i) => (
          <li key={i}>
            <strong>{m.name} :</strong> {m.text}
          </li>
        ))}
      </ul>
      <form onSubmit={onSend}>
        <input value={draft} maxLength={200} placeholder="Message…" aria-label="Message" enterKeyHint="send" autoComplete="off" onChange={(e) => setDraft(e.target.value)} />
        <button className="primary">Envoyer</button>
      </form>
    </div>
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
