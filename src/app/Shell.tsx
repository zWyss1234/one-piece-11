// Cadre commun à toutes les pages : en-tête (logo, prime, réglages), navigation, pied de page.
import type { ReactNode } from 'react'
import { Icon, type IconName } from '../components/icons'
import { RankBadge } from '../components/ui'
import { formatBerry, rankOf } from '../core/rewards'
import { navigate, useRoute } from './router'
import { useProfile } from './useProfile'
import UpdateBanner from './UpdateBanner'

const NAV: { path: string; label: string; icon: IconName; mobile?: boolean }[] = [
  { path: '/', label: 'Accueil', icon: 'home', mobile: true },
  { path: '/modes', label: 'Jouer', icon: 'modes', mobile: true },
  { path: '/defis', label: 'Défis', icon: 'daily', mobile: true },
  { path: '/multi', label: 'Multijoueur', icon: 'multi', mobile: true },
  { path: '/classements', label: 'Classements', icon: 'ranking' },
  { path: '/collection', label: 'Collection', icon: 'collection' },
  { path: '/stats', label: 'Statistiques', icon: 'stats' },
  { path: '/profil', label: 'Profil', icon: 'profile', mobile: true },
]

function Link({ path, children, className, label }: { path: string; children: ReactNode; className?: string; label?: string }) {
  const route = useRoute()
  const active = path === '/' ? route === '/' : route.startsWith(path)
  return (
    <a href={`#${path}`} className={`${className ?? ''} ${active ? 'active' : ''}`} aria-current={active ? 'page' : undefined} aria-label={label}>
      {children}
    </a>
  )
}

export default function Shell({ children, game = false }: { children: ReactNode; game?: boolean }) {
  const p = useProfile()
  const rank = rankOf(p.bounty)
  return (
    <div className={`shell ${game ? 'shell-game' : ''}`}>
      <a href="#contenu" className="skip-link" onClick={(e) => { e.preventDefault(); const m = document.getElementById('contenu'); m?.focus(); m?.scrollIntoView() }}>Aller au contenu</a>
      <header className="topbar">
        <a href="#/" className="logo" aria-label="One Piece 11, accueil">
          <img src="./icon.svg" alt="" width="32" height="32" />
          <span>One Piece <b>11</b></span>
        </a>
        <nav className="topnav" aria-label="Navigation principale">
          {NAV.map((n) => (
            <Link key={n.path} path={n.path} className="topnav-link">{n.label}</Link>
          ))}
        </nav>
        <div className="topbar-right">
          <button className="bounty-pill" onClick={() => navigate('/profil')} title="Ta prime et ton rang">
            <RankBadge rank={rank} />
            <span>{formatBerry(p.bounty)}</span>
          </button>
          <Link path="/reglages" className="icon-btn" label="Paramètres"><Icon.settings /></Link>
        </div>
      </header>
      <UpdateBanner />
      <main className="page" id="contenu" tabIndex={-1}>{children}</main>
      <footer className="footer">
        One Piece 11 · jeu de fans non officiel et sans but commercial. One Piece appartient à Eiichirō Oda, Shūeisha et Toei Animation. Photos affichées depuis le One Piece Wiki.
      </footer>
      <nav className="bottomnav" aria-label="Navigation">
        {NAV.filter((n) => n.mobile).map((n) => {
          const I = Icon[n.icon]
          return (
            <Link key={n.path} path={n.path} className="bottomnav-link">
              <I />
              <span>{n.label}</span>
            </Link>
          )
        })}
      </nav>
    </div>
  )
}
