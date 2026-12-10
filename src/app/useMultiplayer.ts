// État des parties à deux (en ligne ou sur le même écran). L'hôte applique les règles et envoie
// l'état à son ami ; l'ami envoie seulement ses actions, vérifiées par l'hôte.
import { useCallback, useEffect, useRef, useState } from 'react'
import { Room, normalizeCode, savedRoom, type Message, type Peer, type Status } from '../net/room'
import { cleanText, parseAction } from '../net/validate'
import { TURN_SECONDS, newGame, type GridLevel, type Seat } from '../games/morpion/engine'
import { applyDuo, isBingo, isDevine, newDuo, rematchDuo, roundOf, type DuoAction, type DuoGame, type DuoState } from '../games/duo'
import { recordDuo } from './record'
import { api, type RankedGame } from '../net/api'
import { aiAction } from '../games/morpion/ai'

export { isBingo, isDevine, resign, roundOf, type DuoAction, type DuoGame, type DuoState } from '../games/duo'

/** Ce que les deux navigateurs s'échangent pendant une partie. L'hôte fait foi. */
type GamePayload =
  | { kind: 'state'; state: DuoState; remainingMs: number | null }
  | { kind: 'action'; action: DuoAction }
  | { kind: 'rematch' }
  | { kind: 'end' }
  | { kind: 'elo'; change: number } // partie classée : variation de l'Elo annoncée par le serveur

export type ChatLine = { name: string; text: string }

// L'hôte garde la partie en cours pour l'onglet : s'il recharge la page, elle reprend où elle en était.
const DUO_KEY = 'op11-duo'
function saveDuo(code: string, state: DuoState | null) {
  try {
    if (state) sessionStorage.setItem(DUO_KEY, JSON.stringify({ code, state }))
    else sessionStorage.removeItem(DUO_KEY)
  } catch {
    /* stockage indisponible */
  }
}
function loadDuo(code: string): DuoState | null {
  try {
    const d = JSON.parse(sessionStorage.getItem(DUO_KEY) ?? 'null') as { code: string; state: DuoState } | null
    return d && d.code === code && d.state && typeof d.state === 'object' ? d.state : null
  } catch {
    return null
  }
}

export function readJoinCode(): string {
  return normalizeCode(new URLSearchParams(location.search).get('join') ?? '')
}

export function useMultiplayer(myName: string, level: GridLevel) {
  const [mode, setMode] = useState<'none' | 'online' | 'local' | 'ai'>('none')
  const [room, setRoom] = useState<Room | null>(null)
  const [status, setStatus] = useState<Status>('idle')
  const [error, setError] = useState('')
  const [friend, setFriend] = useState('')
  const [peer, setPeer] = useState<Peer>('none')
  const [chat, setChat] = useState<ChatLine[]>([])
  /** Partie rapide contre un inconnu : pas de chat, pas de lien d'invitation. */
  const [publicMatch, setPublicMatch] = useState(false)
  const [searching, setSearching] = useState(false)
  const matchRef = useRef<{ ticket: string; keep: number | null; watch: number | null; tries: number } | null>(null)
  const peerRef = useRef<Peer>('none')
  const publicRef = useRef(false)
  const setPublic = (v: boolean) => { publicRef.current = v; setPublicMatch(v) }
  /** Partie classée (arbitrée par le serveur) : jeu, adversaire, Elo avant la partie et variation. */
  const [ranked, setRanked] = useState<{ mode: RankedGame; opponent: string; rating: number; opponentRating: number; change: number | null } | null>(null)
  const rankedSearch = useRef<{ stop: boolean; token: string } | null>(null)
  /** Jeu de la dernière recherche classée (pour « Réessayer » et « Nouvelle partie classée »). */
  const [lastRanked, setLastRanked] = useState<RankedGame | null>(null)
  // Page rechargée en pleine partie : on reprend la place (et, pour l'hôte, la partie).
  const [resume] = useState(() => {
    const saved = savedRoom()
    return saved ? { saved, kept: saved.role === 'host' ? loadDuo(saved.code) : null } : null
  })
  const [game, setGame] = useState<DuoState | null>(resume?.kept ?? null)
  const [deadline, setDeadline] = useState<number | null>(null)

  const roomRef = useRef<Room | null>(null)
  const gameRef = useRef<DuoState | null>(resume?.kept ?? null)
  const deadlineRef = useRef<number | null>(null)

  // Retour sur l'onglet ou réseau revenu : on retente la connexion tout de suite.
  useEffect(() => {
    const wake = () => document.visibilityState === 'visible' && roomRef.current?.wake()
    document.addEventListener('visibilitychange', wake)
    window.addEventListener('online', wake)
    return () => {
      document.removeEventListener('visibilitychange', wake)
      window.removeEventListener('online', wake)
    }
  }, [])

  const isHost = mode === 'local' || mode === 'ai' || room?.role === 'host'
  const mySeats: Seat[] = mode === 'local' ? ['X', 'O'] : mode === 'ai' ? ['X'] : room?.seat ? [room.seat] : isHost ? ['X'] : ['O']

  /** L'hôte remplace l'état, relance le chrono si le tour a changé, et l'envoie à son ami. */
  const commit = useCallback((next: DuoState | null, restartClock = false) => {
    const prev = gameRef.current
    gameRef.current = next
    setGame(next)
    const r = roomRef.current
    if (r?.role === 'host') saveDuo(r.code, next)
    if (!next) {
      deadlineRef.current = null
      setDeadline(null)
      roomRef.current?.send({ type: 'game', payload: { kind: 'end' } satisfies GamePayload })
      return
    }
    if (restartClock || !prev || prev.turnId !== next.turnId || roundOf(prev) !== roundOf(next) || next.winner) {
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

  // Chrono : à la fin du temps, l'hôte fait passer le tour. En pause si l'ami est déconnecté.
  const paused = mode === 'online' && peer !== 'here'
  useEffect(() => {
    if (!isHost || paused || !game || game.winner || deadline === null) return
    const { turnId, turn } = game
    const t = window.setTimeout(() => hostAct({ kind: 'timeout', turnId }, turn), Math.max(0, deadline - Date.now()))
    return () => clearTimeout(t)
  }, [isHost, paused, game, deadline, hostAct])

  // Contre l'ordinateur : il joue les ◯ après un court temps de réflexion.
  useEffect(() => {
    if (mode !== 'ai' || !game || game.winner || game.turn !== 'O' || isDevine(game) || isBingo(game)) return
    const t = window.setTimeout(() => hostAct(aiAction(game, 'O', game.level ?? 'normal'), 'O'), 900 + Math.random() * 900)
    return () => clearTimeout(t)
  }, [mode, game, hostAct])

  // Fin de manche : la partie compte dans le profil de ce navigateur.
  useEffect(() => {
    if (game?.winner && mode !== 'none') recordDuo(game, mySeats, mode)
    // mySeats dépend seulement de mode et du rôle
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [game?.winner, mode])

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
      if (p.kind === 'elo' && typeof p.change === 'number') setRanked((r) => (r ? { ...r, change: p.change } : r))
      return
    }
    // Hôte : l'ami joue toujours les ◯, et ses actions sont vérifiées avant d'être appliquées.
    if (p.kind === 'action') {
      const action = parseAction(p.action)
      if (action) hostAct(action, 'O')
    }
    if (p.kind === 'rematch' && gameRef.current?.winner) commit(rematchDuo(gameRef.current))
  }

  function connect(make: (events: Parameters<typeof Room.host>[0]) => Room) {
    setError('')
    setChat([])
    setFriend('')
    setPeer('none')
    setMode('online')
    const r = make({
      onStatus: (s, detail) => {
        setStatus(s)
        if (s === 'error') setError(detail ?? '')
      },
      onPeer: (p) => {
        setPeer(p)
        peerRef.current = p
        if (p === 'here') endSearch()
        if (p === 'here') {
          r.send({ type: 'hello', name: myName })
          // L'ami arrive (ou revient) en pleine partie : on lui renvoie l'état, avec un tour complet.
          if (r.role === 'host' && gameRef.current) commit(gameRef.current, true)
        } else if (p === 'away') {
          deadlineRef.current = null
          setDeadline(null)
        }
      },
      onMessage: (msg: Message) => {
        if (msg.type === 'hello') setFriend(cleanText(msg.name, 20))
        if (msg.type === 'chat' && !publicRef.current) {
          const text = cleanText(msg.text, 200)
          if (text) setChat((c) => [...c.slice(-99), { name: cleanText(msg.name, 20) || 'Pirate', text }])
        }
        if (msg.type === 'game') onGamePayload(msg.payload as GamePayload, r.role)
      },
    })
    roomRef.current = r
    setRoom(r)
  }

  useEffect(() => {
    // Ouvre la connexion au relais (système externe) ; ses réglages d'état initial sont voulus.
    // eslint-disable-next-line react/set-state-in-effect
    if (resume?.saved.seat) setPublic(true) // partie classée reprise : pas de chat
    if (resume) connect((ev) => Room.resume(resume.saved, ev))
    // une seule fois, au chargement
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  /** Adversaire trouvé (ou recherche abandonnée) : on retire la demande du serveur. */
  function endSearch() {
    const m = matchRef.current
    if (!m) return
    if (m.keep) clearInterval(m.keep)
    if (m.watch) clearTimeout(m.watch)
    void api.matchCancel(m.ticket).catch(() => {})
    matchRef.current = null
    setSearching(false)
  }

  /** Partie rapide : le serveur associe deux joueurs qui cherchent en même temps. */
  async function quick(tries = 0) {
    endSearch()
    setPublic(true)
    setSearching(true)
    setMode('online')
    setStatus('connecting')
    setError('')
    const ticket = Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, '0')).join('')
    let r: { code: string; role: 'host' | 'guest' }
    try {
      r = await api.match(ticket)
    } catch (e) {
      setSearching(false)
      setStatus('error')
      setError((e as Error).message)
      return
    }
    const m = { ticket, keep: null as number | null, watch: null as number | null, tries }
    matchRef.current = m
    peerRef.current = 'none'
    if (r.role === 'host') {
      connect((ev) => Room.hostCode(r.code, ev))
      // Tant qu'on attend, on confirme au serveur qu'on est toujours là.
      m.keep = window.setInterval(() => void api.matchKeep(ticket).catch(() => {}), 5_000)
    } else {
      connect((ev) => Room.join(r.code, ev))
      // L'hôte a pu partir juste avant : sans lui au bout de 12 s, on cherche un autre adversaire.
      m.watch = window.setTimeout(() => {
        if (peerRef.current === 'here' || matchRef.current !== m) return
        roomRef.current?.leave()
        if (tries < 2) void quick(tries + 1)
        else { endSearch(); setStatus('error'); setError('Aucun adversaire trouvé. Réessaie dans un moment.') }
      }, 12_000)
    }
  }

  /** Partie classée : le serveur réunit deux comptes qui cherchent le même jeu, puis arbitre la partie. */
  async function rankedStart(gameMode: RankedGame, token: string) {
    endSearch()
    stopRanked()
    setPublic(true)
    setSearching(true)
    setRanked(null)
    setMode('online')
    setStatus('connecting')
    setError('')
    const me = { stop: false, token }
    rankedSearch.current = me
    setLastRanked(gameMode)
    // Une demande toutes les 3 s pendant 3 minutes (plusieurs joueurs peuvent partager une adresse : wifi, école).
    for (let i = 0; i < 60 && !me.stop; i++) {
      try {
        const r = await api.rankedQueue(token, gameMode)
        if (me.stop) return
        if ('code' in r) {
          rankedSearch.current = null
          setSearching(false)
          setRanked({ mode: gameMode, opponent: r.opponent, rating: r.rating, opponentRating: r.opponentRating, change: null })
          connect((ev) => Room.ranked(r.code, r.seat, r.key, ev))
          return
        }
      } catch (e) {
        rankedSearch.current = null
        setSearching(false)
        setStatus('error')
        setError((e as Error).message)
        return
      }
      await new Promise((res) => setTimeout(res, 3000))
    }
    if (me.stop) return
    rankedSearch.current = null
    void api.rankedLeave(token).catch(() => {})
    setSearching(false)
    setStatus('error')
    setError('Aucun adversaire classé trouvé pour l’instant. Réessaie plus tard, ou invite un ami à jouer en classé en même temps que toi.')
  }

  function stopRanked() {
    const r = rankedSearch.current
    if (!r) return
    r.stop = true
    rankedSearch.current = null
    void api.rankedLeave(r.token).catch(() => {})
  }

  function leave() {
    endSearch()
    stopRanked()
    setRanked(null)
    setPublic(false)
    const r = roomRef.current
    if (r?.role === 'host') saveDuo(r.code, null)
    r?.leave()
    setLastRanked(null)
    roomRef.current = null
    gameRef.current = null
    setRoom(null)
    setGame(null)
    setDeadline(null)
    setStatus('idle')
    setError('')
    setPeer('none')
    setMode('none')
    if (location.search) history.replaceState(null, '', location.pathname + location.hash)
  }

  return {
    mode, room, status, error, friend, peer, chat, game, deadline, isHost, mySeats, publicMatch, searching, ranked,
    isRanked: !!room?.seat, lastRanked,
    host: () => { setPublic(false); setLastRanked(null); connect((ev) => Room.host(ev)) },
    /** stranger : salon public (joueur inconnu), sans chat. */
    join: (code: string, stranger = false) => { setPublic(stranger); connect((ev) => Room.join(code, ev)) },
    /** L'hôte affiche sa partie dans les salons publics : le chat est alors coupé. */
    goPublic: () => setPublic(true),
    rankedStart: (gameMode: RankedGame, token: string) => void rankedStart(gameMode, token),
    quick: () => { setLastRanked(null); void quick() },
    startOnline(kind: DuoGame) {
      const starter = Math.random() < 0.5 ? 'X' : 'O'
      commit(newDuo(kind, { X: myName, O: friend || 'Ton ami' }, starter, level))
    },
    startLocal(kind: DuoGame, name2: string) {
      setMode('local')
      const starter = Math.random() < 0.5 ? 'X' : 'O'
      commit(newDuo(kind, { X: myName, O: name2.trim() || 'Joueur 2' }, starter, level))
    },
    startAI(aiLevel: GridLevel, conquest = false) {
      setMode('ai')
      commit(newGame({ X: myName, O: `Ordinateur (${aiLevel})` }, Math.random() < 0.5 ? 'X' : 'O', undefined, aiLevel, conquest))
    },
    act(action: DuoAction) {
      const cur = gameRef.current
      if (!cur) return
      if (isHost) hostAct(action, cur.turn) // sur le même écran, c'est le joueur dont c'est le tour
      else room?.send({ type: 'game', payload: { kind: 'action', action } satisfies GamePayload })
    },
    /** Abandonne la manche (sur le même écran : le joueur dont c'est le tour). */
    resign() {
      const cur = gameRef.current
      if (!cur || cur.winner) return
      if (isHost) hostAct({ kind: 'resign' }, mode === 'local' ? cur.turn : mySeats[0])
      else room?.send({ type: 'game', payload: { kind: 'action', action: { kind: 'resign' } } satisfies GamePayload })
    },
    rematch() {
      if (room?.seat) return // pas de revanche en classé : une nouvelle recherche
      if (isHost) {
        if (gameRef.current) commit(rematchDuo(gameRef.current))
      } else room?.send({ type: 'game', payload: { kind: 'rematch' } satisfies GamePayload })
    },
    quitGame() {
      if (mode === 'local' || mode === 'ai') return leave()
      if (isHost) commit(null)
      else leave()
    },
    sendChat(text: string) {
      const t = text.trim()
      if (!t || !room || publicMatch) return
      room.send({ type: 'chat', name: myName, text: t })
      setChat((c) => [...c, { name: myName, text: t }])
    },
    leave,
  }
}
export type Multiplayer = ReturnType<typeof useMultiplayer>
