import { useEffect, useState } from 'react'
import Shell from './app/Shell'
import Toasts from './app/Toasts'
import { navigate, useRoute } from './app/router'
import { useProfile } from './app/useProfile'
import { isBingo, isDevine, readJoinCode, useMultiplayer } from './app/useMultiplayer'
import { updateProfile } from './core/profile'
import Morpion from './games/morpion/Morpion'
import Grille from './games/grille/Grille'
import { DevineDuo, DevineSolo } from './games/devine/Devine'
import { BingoDuo, BingoSolo } from './games/bingo/Bingo'
import Hol from './games/hol/Hol'
import type { GridLevel } from './games/morpion/engine'
import Home from './pages/Home'
import Modes from './pages/Modes'
import Daily from './pages/Daily'
import Multi, { Chat } from './pages/Multi'
import Ranking from './pages/Ranking'
import Collection from './pages/Collection'
import Stats from './pages/Stats'
import Profile from './pages/Profile'
import Settings from './pages/Settings'
import { Icon } from './components/icons'

const readLevel = (): GridLevel => {
  try {
    const v = localStorage.getItem('op11-level')
    return v === 'facile' || v === 'expert' ? v : 'normal'
  } catch {
    return 'normal'
  }
}

export default function App() {
  const route = useRoute()
  const profile = useProfile()
  const [level, setLevelState] = useState<GridLevel>(readLevel)
  const setLevel = (l: GridLevel) => {
    setLevelState(l)
    try {
      localStorage.setItem('op11-level', l)
    } catch {
      /* stockage indisponible */
    }
  }
  const name = profile.name
  const setName = (n: string) => updateProfile((p) => ({ ...p, name: n.slice(0, 20) }))
  const myName = name.trim() || 'Pirate'
  const mp = useMultiplayer(myName, level)
  const [joinCode] = useState(readJoinCode)

  // Lien d'invitation (?join=CODE) : on ouvre directement la page multijoueur.
  useEffect(() => {
    if (joinCode) navigate('/multi')
  }, [joinCode])

  // Une partie à deux en cours prend tout l'écran.
  const game = mp.game
  if (game && (mp.mode === 'local' || mp.mode === 'ai' || mp.status === 'connected')) {
    const props = { mySeats: mp.mySeats, deadline: mp.deadline, onAction: mp.act, onRematch: mp.rematch, onQuit: mp.quitGame }
    return (
      <Shell game>
        {mp.mode === 'online' && mp.room && <p className="game-sub">Partie {mp.room.code} · avec {mp.friend || 'ton ami'}</p>}
        {isBingo(game) ? <BingoDuo state={game} {...props} /> : isDevine(game) ? <DevineDuo state={game} {...props} /> : <Morpion state={game} {...props} />}
        {mp.mode === 'online' && <Chat chat={mp.chat} onSend={mp.sendChat} />}
        <Toasts />
      </Shell>
    )
  }

  // Parties solo : #/jouer/<mode>/<jour|hasard>
  const play = route.match(/^\/jouer\/(grille|devine|bingo|hol)\/(jour|hasard)$/)
  if (play) {
    const [, m, v] = play
    const daily = v === 'jour'
    const props = { daily, level, onQuit: () => history.length > 1 ? history.back() : navigate('/'), onRandom: () => navigate(`/jouer/${m}/hasard`) }
    return (
      <Shell game>
        <button className="ghost back" onClick={props.onQuit}><Icon.back /> Retour</button>
        {m === 'grille' && <Grille key={route} {...props} />}
        {m === 'devine' && <DevineSolo key={route} {...props} />}
        {m === 'bingo' && <BingoSolo key={route} {...props} />}
        {m === 'hol' && <Hol key={route} {...props} />}
        <Toasts />
      </Shell>
    )
  }

  let page: React.ReactNode
  switch (route) {
    case '/modes': page = <Modes level={level} setLevel={setLevel} />; break
    case '/defis': page = <Daily />; break
    case '/multi': page = <Multi mp={mp} name={name} setName={setName} level={level} setLevel={setLevel} initialCode={joinCode} />; break
    case '/classements': page = <Ranking />; break
    case '/collection': page = <Collection />; break
    case '/stats': page = <Stats />; break
    case '/profil': page = <Profile />; break
    case '/reglages': page = <Settings />; break
    default: page = <Home onOnline={() => { navigate('/multi'); mp.host() }} />
  }
  return (
    <Shell>
      <div className="page-enter" key={route}>{page}</div>
      <Toasts />
    </Shell>
  )
}
