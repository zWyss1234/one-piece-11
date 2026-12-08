import { Icon } from '../components/icons'
import { BountyProgress, Section, Stat } from '../components/ui'
import { dayKey, formatCountdown } from '../core/day'
import { useCountdownToNextDay } from '../app/hooks'
import { DAILY_MODES, MODE_NAMES } from '../core/profile'
import { characters } from '../data/characters'
import { MODES } from '../app/modes'
import { NEWS } from '../app/news'
import { navigate } from '../app/router'
import { useProfile } from '../app/useProfile'
import { totals } from '../core/stats'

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
            <span className={`mode-glyph glyph-${m}`}><I /></span>
            <span className="daily-name">{MODE_NAMES[m]} du jour</span>
            {done ? (
              <span className="daily-state">✓ Terminé</span>
            ) : (
              <button className="primary small-btn" onClick={() => navigate(`/jouer/${m}/jour`)}>Jouer</button>
            )}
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
      <section className="hero-daily parchment">
        <div className="hero-daily-head">
          <div>
            <p className="kicker">Défis du jour</p>
            <h1>{doneToday === DAILY_MODES.length ? 'Tous les défis sont faits !' : 'Les défis du jour t’attendent'}</h1>
            <p className="muted">Les mêmes pour tous les joueurs. Prochains défis dans <strong className="countdown">{formatCountdown(ms)}</strong></p>
          </div>
          <div className="streak" aria-label={`Série : ${p.daily.streak} jours`}>
            <Icon.flame />
            <strong>{p.daily.streak}</strong>
            <span>jour{p.daily.streak > 1 ? 's' : ''} de série</span>
          </div>
        </div>
        <DailyList />
      </section>

      <Section title="Ta prime" action={<a href="#/profil" className="link">Mon avis de recherche</a>}>
        <div className="card"><BountyProgress bounty={p.bounty} /></div>
      </Section>

      <Section title="Modes de jeu" action={<a href="#/modes" className="link">Tous les modes</a>}>
        <div className="mode-cards">
          {MODES.map((m) => {
            const I = Icon[m.icon]
            return (
              <article key={m.id} className={`mode-card mode-${m.id}`}>
                <span className={`mode-glyph glyph-${m.id}`}><I /></span>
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
            <p className="muted">Tes records personnels et, bientôt, les classements en ligne.</p>
            <button onClick={() => navigate('/classements')}>Voir les classements</button>
          </div>
        </Section>
      </div>
    </>
  )
}
