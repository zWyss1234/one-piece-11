// État des parties à deux (en ligne ou sur le même écran). L'hôte applique les règles et envoie
// l'état à son ami ; l'ami envoie seulement ses actions, vérifiées par l'hôte.
import { useCallback, useEffect, useRef, useState } from 'react'
import { Room, normalizeCode, type Message, type Status } from '../net/room'
import { cleanText, parseAction } from '../net/validate'
import { TURN_SECONDS } from '../games/morpion/engine'
import { apply, newGame, rematch, type Action, type GridLevel, type MorpionState, type Seat } from '../games/morpion/engine'
import { applyDevine, newDevine, rematchDevine, type DevineAction, type DevineState } from '../games/devine/engine'
import { applyBingo, newBingo, rematchBingo, type BingoAction, type BingoState } from '../games/bingo/engine'
import { recordDuo } from './record'
import { aiAction } from '../games/morpion/ai'

export type DuoState = MorpionState | DevineState | BingoState
export type DuoAction = Action | DevineAction | BingoAction
export type DuoGame = 'morpion' | 'conquete' | 'devine' | 'bingo'
export const isDevine = (s: DuoState): s is DevineState => 'game' in s && s.game === 'devine'
export const isBingo = (s: DuoState): s is BingoState => 'game' in s && s.game === 'bingo'
/** Change à chaque nouvelle manche (nouvelle grille, nouveau mystère ou nouveau paquet). */
export const roundOf = (s: DuoState) => (isDevine(s) ? s.mysteryId : isBingo(s) ? s.deck.join() : s.rows.join())

function applyDuo(s: DuoState, a: DuoAction, by: Seat): DuoState {
  if (isDevine(s)) return a.kind === 'play' || a.kind === 'place' ? s : applyDevine(s, a, by)
  if (isBingo(s)) return a.kind === 'play' || a.kind === 'guess' ? s : applyBingo(s, a, by)
  return a.kind === 'guess' || a.kind === 'place' ? s : apply(s, a, by)
}
const rematchDuo = (s: DuoState): DuoState => (isDevine(s) ? rematchDevine(s) : isBingo(s) ? rematchBingo(s) : rematch(s))
function newDuo(kind: DuoGame, names: Record<Seat, string>, starter: Seat, level: GridLevel): DuoState {
  if (kind === 'devine') return newDevine(names, starter, level)
  if (kind === 'bingo') return newBingo(names, starter, level)
  return newGame(names, starter, undefined, level, kind === 'conquete')
}

/** Ce que les deux navigateurs s'échangent pendant une partie. L'hôte fait foi. */
type GamePayload =
  | { kind: 'state'; state: DuoState; remainingMs: number | null }
  | { kind: 'action'; action: DuoAction }
  | { kind: 'rematch' }
  | { kind: 'end' }

export type ChatLine = { name: string; text: string }

export function readJoinCode(): string {
  return normalizeCode(new URLSearchParams(location.search).get('join') ?? '')
}

export function useMultiplayer(myName: string, level: GridLevel) {
  const [mode, setMode] = useState<'none' | 'online' | 'local' | 'ai'>('none')
  const [room, setRoom] = useState<Room | null>(null)
  const [status, setStatus] = useState<Status>('idle')
  const [error, setError] = useState('')
  const [friend, setFriend] = useState('')
  const [chat, setChat] = useState<ChatLine[]>([])
  const [game, setGame] = useState<DuoState | null>(null)
  const [deadline, setDeadline] = useState<number | null>(null)

  const roomRef = useRef<Room | null>(null)
  const gameRef = useRef<DuoState | null>(null)
  const deadlineRef = useRef<number | null>(null)
  useEffect(() => () => roomRef.current?.leave(), [])

  const isHost = mode === 'local' || mode === 'ai' || room?.role === 'host'
  const mySeats: Seat[] = mode === 'local' ? ['X', 'O'] : mode === 'ai' ? ['X'] : isHost ? ['X'] : ['O']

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

  function leave() {
    room?.leave()
    roomRef.current = null
    gameRef.current = null
    setRoom(null)
    setGame(null)
    setDeadline(null)
    setStatus('idle')
    setError('')
    setMode('none')
    if (location.search) history.replaceState(null, '', location.pathname + location.hash)
  }

  return {
    mode, room, status, error, friend, chat, game, deadline, isHost, mySeats,
    host: () => connect((ev) => Room.host(ev)),
    join: (code: string) => connect((ev) => Room.join(code, ev)),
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
    rematch() {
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
      if (!t || !room) return
      room.send({ type: 'chat', name: myName, text: t })
      setChat((c) => [...c, { name: myName, text: t }])
    },
    leave,
  }
}
export type Multiplayer = ReturnType<typeof useMultiplayer>
