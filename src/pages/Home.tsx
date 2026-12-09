import { Icon } from '../components/icons'
import { BountyProgress, Section, Stat } from '../components/ui'
import { dayKey, formatCountdown } from '../core/day'
import { useCountdownToNextDay } from '../app/hooks'
import { DAILY_MODES, MODE_NAMES } from '../core/profile'
import { characterById, characters } from '../data/characters'
import { MODES } from '../app/modes'
import { NEWS } from '../app/news'
import { navigate } from '../app/router'
import { useProfile } from '../app/useProfile'
import { totals } from '../core/stats'
import Photo from '../components/Photo'
import ModeCover from '../components/ModeCover'
import Waves from '../components/Waves'

/** Les affiches du bandeau d'accueil (photos du wiki, comme partout sur le site). */
const POSTERS = ['zoro', 'nami', 'luffy', 'law', 'shanks']

function HomeHero({ doneToday }: { doneToday: number }) {
  return (
    <section className="home-hero">
      <div className="home-hero-text">
        <p className="kicker">Quiz et mini-jeux One Piece</p>
        <h1>Prouve que tu connais <span>tout l’équipage.</span></h1>
        <p className="home-hero-sub">Grilles, devinettes, bingo, duels en ligne : {characters.length} personnages du manga, de nouveaux défis chaque jour.</p>
        <div className="row-actions">
          <button className="primary big" onClick={() => navigate('/jouer/grille/jour')}>{doneToday ? 'Continuer les défis' : 'Grille du jour'}</button>
          <button className="big" onClick={() => navigate('/modes')}>Tous les modes</button>
        </div>
      </div>
      <div className="home-hero-posters" aria-hidden="true">
        {POSTERS.map((id, i) => {
          const c = characterById.get(id)
          return c ? (
            <figure key={id} className={`hero-poster hero-poster-${i}`}>
              <span className="hero-poster-wanted">WANTED</span>
              <Photo character={c} className="hero-poster-photo" />
              <figcaption>{c.aliases?.[0] && c.aliases[0].length < c.name.length ? c.aliases[0] : c.name}</figcaption>
            </figure>
          ) : null
        })}
      </div>
      <Waves />
    </section>
  )
}

export function DailyList() {
  const p = useProfile()
  const today = dayKey()
  return (
    <ul className="daily-list">
      {DAILY_MODES.map((m) => {
        const done = p.daily.done[m] === today
        const I = Icon[m]
        return (
          <li key={m} className={done ? 'done' : ''}>
            <button className="daily-tile" onClick={() => navigate(`/jouer/${m}/jour`)}>
              <span className={`mode-glyph glyph-${m}`}><I /></span>
              <span className="daily-name">{MODE_NAMES[m]}</span>
              <span className={done ? 'daily-state' : 'daily-go'}>{done ? '✓ Fait' : 'Jouer'}</span>
            </button>
          </li>
        )
      })}
    </ul>
  )
}

export default function Home({ onOnline }: { onOnline: () => void }) {
  const p = useProfile()
  const ms = useCountdownToNextDay()
  const t = totals(p)
  const collected = Object.keys(p.collection).length
  const doneToday = DAILY_MODES.filter((m) => p.daily.done[m] === dayKey()).length
  return (
    <>
      <HomeHero doneToday={doneToday} />
      <section className="hero-daily parchment">
        <div className="hero-daily-head">
          <div>
            <p className="kicker">Défis du jour · {doneToday}/{DAILY_MODES.length} faits</p>
            <h2>{doneToday === DAILY_MODES.length ? 'Tous les défis sont faits !' : 'Les défis du jour t’attendent'}</h2>
            <p className="muted">Les mêmes pour tous les joueurs. Prochains défis dans <strong className="countdown">{formatCountdown(ms)}</strong></p>
          </div>
          <div className="streak" aria-label={`Série : ${p.daily.streak} jours`}>
            <Icon.flame />
            <strong>{p.daily.streak}</strong>
            <span>jour{p.daily.streak > 1 ? 's' : ''} de série</span>
          </div>
        </div>
        <div className="daily-progress" role="progressbar" aria-label="Défis du jour faits" aria-valuemin={0} aria-valuemax={DAILY_MODES.length} aria-valuenow={doneToday}>
          <span style={{ transform: `scaleX(${doneToday / DAILY_MODES.length})` }} />
        </div>
        <DailyList />
      </section>

      <Section title="Ta prime" action={<a href="#/profil" className="link">Mon avis de recherche</a>}>
        <div className="card"><BountyProgress bounty={p.bounty} /></div>
      </Section>

      <Section title="Modes de jeu" action={<a href="#/modes" className="link">Tous les modes</a>}>
        <div className="mode-cards">
          {MODES.map((m) => {
            return (
              <article key={m.id} className={`mode-card mode-${m.id}`}>
                <ModeCover mode={m} />
                <h3>{m.name}</h3>
                <p className="muted">{m.tagline}</p>
                <div className="mode-card-actions">
                  {m.random && <button className="primary" onClick={() => navigate(`/jouer/${m.id}/hasard`)}>Jouer</button>}
                  {m.duo && <button onClick={() => navigate('/multi')}>À deux</button>}
                </div>
              </article>
            )
          })}
        </div>
      </Section>

      <Section title="Multijoueur">
        <div className="card multi-teaser">
          <p>Défie un ami en ligne avec un code ou un lien, ou jouez à deux sur le même écran : morpion, Devine le perso et Bingo.</p>
          <div className="row-actions">
            <button className="primary" onClick={onOnline}>Créer une partie</button>
            <button onClick={() => navigate('/multi')}>Rejoindre ou jouer sur le même écran</button>
          </div>
        </div>
      </Section>

      <Section title="Tes statistiques" action={<a href="#/stats" className="link">Détails</a>}>
        <div className="stats-row">
          <Stat label="Parties" value={t.played} />
          <Stat label="Victoires" value={t.wins} />
          <Stat label="Réussite" value={t.rate === null ? '—' : `${Math.round(t.rate * 100)} %`} />
          <Stat label="Collection" value={`${collected}/${characters.length}`} />
        </div>
      </Section>

      <div className="two-cols">
        <Section title="Nouveautés">
          <ul className="news">
            {NEWS.map((n) => (
              <li key={n.title}>
                <strong>{n.title}</strong>
                <span className="muted">{n.text}</span>
              </li>
            ))}
          </ul>
        </Section>
        <Section title="Classements">
          <div className="card">
            <p className="muted">Les défis du jour de tous les joueurs, vérifiés par le serveur, et tes records.</p>
            <button onClick={() => navigate('/classements')}>Voir les classements</button>
          </div>
        </Section>
      </div>
    </>
  )
}
