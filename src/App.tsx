import { lazy, Suspense, useEffect, useState } from 'react'
import Shell from './app/Shell'
import Toasts from './app/Toasts'
import { navigate, useRoute } from './app/router'
import { useProfile } from './app/useProfile'
import { isBingo, isDevine, readJoinCode, useMultiplayer } from './app/useMultiplayer'
import { MODE_NAMES, rivalKey, updateProfile, type ModeId } from './core/profile'
import type { GridLevel } from './games/morpion/engine'
import { Icon } from './components/icons'
import Home from './pages/Home'
import Modes from './pages/Modes'
import Multi, { Chat } from './pages/Multi'
import { InviteBanner } from './components/MultiExtras'
import { RANKED_LABEL } from './core/ranked'
import { useAccount } from './app/account'
import { siteUrl, useCopy } from './app/share'

// Chargés à la demande : on ne télécharge un mode ou une page que quand on l'ouvre.
const Morpion = lazy(() => import('./games/morpion/Morpion'))
const Grille = lazy(() => import('./games/grille/Grille'))
const DevineSolo = lazy(() => import('./games/devine/Devine').then((m) => ({ default: m.DevineSolo })))
const DevineDuo = lazy(() => import('./games/devine/Devine').then((m) => ({ default: m.DevineDuo })))
const BingoSolo = lazy(() => import('./games/bingo/Bingo').then((m) => ({ default: m.BingoSolo })))
const BingoDuo = lazy(() => import('./games/bingo/Bingo').then((m) => ({ default: m.BingoDuo })))
const Hol = lazy(() => import('./games/hol/Hol'))
const Fruits = lazy(() => import('./games/fruits/Fruits'))
const Chrono = lazy(() => import('./games/chrono/Chrono'))
const Survie = lazy(() => import('./games/survie/Survie'))
const Silhouette = lazy(() => import('./games/silhouette/Silhouette'))
const Draft = lazy(() => import('./games/draft/Draft'))
const Daily = lazy(() => import('./pages/Daily'))
const Ranking = lazy(() => import('./pages/Ranking'))
const Collection = lazy(() => import('./pages/Collection'))
const Stats = lazy(() => import('./pages/Stats'))
const Profile = lazy(() => import('./pages/Profile'))
const Settings = lazy(() => import('./pages/Settings'))
const Reports = lazy(() => import('./pages/Reports'))

/** Pendant le chargement d'un écran : un squelette discret. */
function Loading() {
  return (
    <div className="skeleton" role="status" aria-label="Chargement">
      <span /><span /><span />
    </div>
  )
}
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
  const account = useAccount()
  const [joinCode] = useState(readJoinCode)

  // Lien d'invitation (?join=CODE) : on ouvre directement la page multijoueur.
  useEffect(() => {
    if (joinCode) navigate('/multi')
  }, [joinCode])

  // Une partie à deux en cours prend tout l'écran.
  const game = mp.game
  if (game && (mp.mode === 'local' || mp.mode === 'ai' || mp.status === 'connected' || mp.status === 'reconnecting')) {
    const rk = mp.isRanked ? mp.ranked : null
    // Partie classée : pas de revanche, une nouvelle recherche d'adversaire (même jeu).
    const again = rk && account.token ? () => { const m = rk.mode, t = account.token!; mp.leave(); mp.rankedStart(m, t) } : mp.rematch
    const props = { mySeats: mp.mySeats, deadline: mp.deadline, onAction: mp.act, onRematch: again, onQuit: mp.quitGame, rematchLabel: rk ? 'Nouvelle partie classée' : undefined }
    const opp = game.names[mp.mySeats[0] === 'X' ? 'O' : 'X']
    const rival = mp.mode === 'online' ? profile.rivals?.[rivalKey('online', opp)] : null
    const loser = game.resigned ? (mp.mode !== 'local' && mp.mySeats.includes(game.resigned) ? 'Tu as' : `${game.names[game.resigned]} a`) : ''
    return (
      <Shell game>
        <h1 className="sr-only">Partie à deux</h1>
        <div className="duo-bar">
          {mp.isRanked && <p className="game-sub">Partie classée{rk ? ` · ${RANKED_LABEL[rk.mode]} · Elo ${rk.rating} contre ${rk.opponentRating}` : ''}</p>}
          {mp.mode === 'online' && mp.room && !mp.isRanked && <p className="game-sub">Partie {mp.room.code} · avec {mp.friend || (mp.publicMatch ? 'ton adversaire' : 'ton ami')}{rival ? ` · bilan : ${rival.win}–${rival.loss}` : ''}</p>}
          {!game.winner && <ResignButton onResign={mp.resign} who={mp.mode === 'local' ? game.names[game.turn] : null} />}
        </div>
        {mp.status === 'reconnecting' && <p className="duo-alert" role="status">Connexion perdue, reconnexion en cours… La partie reprendra où elle en était.</p>}
        {mp.status === 'connected' && mp.peer === 'away' && (
          <p className="duo-alert" role="status">{mp.isRanked
            ? `${mp.friend || 'Ton adversaire'} s’est déconnecté. Le chrono continue ; sans retour d’ici une minute, il perd la partie.`
            : `${mp.friend || 'Ton ami'} s’est déconnecté. Le chrono est en pause en attendant son retour.`}</p>
        )}
        {loser && <p className="duo-alert resigned" role="status">{loser} abandonné la manche.</p>}
        {rk && game.winner && (
          <p className="elo-change" role="status">
            {rk.change === null ? 'Classement Elo en cours de mise à jour…'
              : `Classement Elo : ${rk.rating + rk.change} (${rk.change >= 0 ? '+' : '−'}${Math.abs(rk.change)})`}
            {rk.change !== null && <ShareElo mode={RANKED_LABEL[rk.mode]} rating={rk.rating + rk.change} change={rk.change} won={mp.mySeats.includes(game.winner as 'X')} />}
          </p>
        )}
        <Suspense fallback={<Loading />}>
          {isBingo(game) ? <BingoDuo state={game} {...props} /> : isDevine(game) ? <DevineDuo state={game} {...props} /> : <Morpion state={game} {...props} />}
        </Suspense>
        {mp.mode === 'online' && !mp.publicMatch && <Chat chat={mp.chat} onSend={mp.sendChat} />}
        <Toasts />
      </Shell>
    )
  }

  // Grille d'un jour passé (#/jouer/grille/archive/AAAA-MM-JJ) ou de la semaine (#/jouer/grille/semaine)
  const past = route.match(/^\/jouer\/grille\/(?:archive\/(\d{4}-\d{2}-\d{2})|(semaine))$/)
  if (past) {
    const onQuit = () => (history.length > 1 ? history.back() : navigate('/'))
    return (
      <Shell game>
        <button className="ghost back" onClick={onQuit}><Icon.back /> Retour</button>
        <h1 className="sr-only">{past[2] ? 'Grille de la semaine' : 'Grille d’un jour passé'}</h1>
        <Suspense fallback={<Loading />}>
          <Grille key={route} daily={false} archive={past[1]} weekly={!!past[2]} level="normal" onQuit={onQuit} onRandom={() => navigate('/jouer/grille/hasard')} />
        </Suspense>
        <Toasts />
      </Shell>
    )
  }

  // Parties solo : #/jouer/<mode>/<jour|hasard>
  const play = route.match(/^\/jouer\/(grille|devine|bingo|hol|fruits|chrono|survie|silhouette|draft)\/(jour|hasard)$/)
  if (play) {
    const [, m, v] = play
    const daily = v === 'jour'
    const props = { daily, level, onQuit: () => history.length > 1 ? history.back() : navigate('/'), onRandom: () => navigate(`/jouer/${m}/hasard`) }
    return (
      <Shell game>
        <button className="ghost back" onClick={props.onQuit}><Icon.back /> Retour</button>
        <h1 className="sr-only">{MODE_NAMES[m as ModeId]}{daily ? ' · défi du jour' : ''}</h1>
        <Suspense fallback={<Loading />}>
          {m === 'grille' && <Grille key={route} {...props} />}
          {m === 'devine' && <DevineSolo key={route} {...props} />}
          {m === 'bingo' && <BingoSolo key={route} {...props} />}
          {m === 'hol' && <Hol key={route} {...props} />}
          {m === 'fruits' && <Fruits key={route} {...props} />}
          {m === 'chrono' && <Chrono key={route} {...props} />}
          {m === 'survie' && <Survie key={route} {...props} />}
          {m === 'silhouette' && <Silhouette key={route} {...props} />}
          {m === 'draft' && <Draft key={route} {...props} />}
        </Suspense>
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
    case '/signalements': page = <Reports />; break
    case '/': page = <Home onOnline={() => { navigate('/multi'); mp.host() }} />; break
    default: page = <NotFound />
  }
  return (
    <Shell>
      <InviteBanner mp={mp} onJoin={() => navigate('/multi')} />
      <div className="page-enter" key={route}>
        <Suspense fallback={<Loading />}>{page}</Suspense>
      </div>
      <Toasts />
    </Shell>
  )
}

/** Abandon de la manche, en deux temps pour éviter un appui par erreur. */
/** Partager le résultat d'une partie classée : seulement des chiffres calculés par le serveur. */
function ShareElo({ mode, rating, change, won }: { mode: string; rating: number; change: number; won: boolean }) {
  const [copy, copied] = useCopy()
  const text = `One Piece 11 · ${mode} classé : ${won ? 'victoire' : change === 0 ? 'match nul' : 'défaite'}, Elo ${rating} (${change >= 0 ? '+' : '−'}${Math.abs(change)})\n${siteUrl()}#/multi`
  async function share() {
    if (navigator.share) {
      try { await navigator.share({ text }); return } catch { /* partage annulé : on copie */ }
    }
    await copy(text)
  }
  return <button className="small share-elo" onClick={() => void share()}>{copied ? 'Copié !' : 'Partager'}</button>
}

function ResignButton({ onResign, who }: { onResign: () => void; who: string | null }) {
  const [sure, setSure] = useState(false)
  useEffect(() => {
    if (!sure) return
    const t = window.setTimeout(() => setSure(false), 4000)
    return () => clearTimeout(t)
  }, [sure])
  return (
    <button className={`ghost small resign ${sure ? 'sure' : ''}`} onClick={() => (sure ? onResign() : setSure(true))}>
      {sure ? 'Confirmer l’abandon' : who ? `${who} abandonne` : 'Abandonner'}
    </button>
  )
}

/** Adresse inconnue (lien ancien ou mal copié) : on le dit, au lieu d'afficher l'accueil sans prévenir. */
function NotFound() {
  return (
    <section className="not-found">
      <h1 className="page-title">Page introuvable</h1>
      <p className="muted">Ce lien ne mène à aucune page du jeu. Il est peut-être ancien ou mal copié.</p>
      <div className="row-actions">
        <button className="primary" onClick={() => navigate('/modes')}>Voir les modes de jeu</button>
        <button onClick={() => navigate('/')}>Accueil</button>
      </div>
    </section>
  )
}
