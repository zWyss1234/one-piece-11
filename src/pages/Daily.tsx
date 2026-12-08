import { Icon } from '../components/icons'
import { Section, Stat } from '../components/ui'
import { formatCountdown } from '../core/day'
import { REWARDS, formatBerry } from '../core/rewards'
import { useProfile } from '../app/useProfile'
import { DailyList } from './Home'
import { useCountdownToNextDay } from '../app/hooks'

export default function Daily() {
  const p = useProfile()
  const ms = useCountdownToNextDay()
  const last = p.daily.days.slice(-28)
  return (
    <>
      <h1 className="page-title">Défis du jour</h1>
      <section className="hero-daily parchment">
        <p className="muted">Les mêmes défis pour tout le monde, renouvelés à minuit UTC. Prochains dans <strong className="countdown">{formatCountdown(ms)}</strong>.</p>
        <DailyList />
      </section>
      <Section title="Ta série">
        <div className="stats-row">
          <Stat label="Série en cours" value={<><Icon.flame /> {p.daily.streak}</>} />
          <Stat label="Meilleure série" value={p.daily.best} />
          <Stat label="Jours de repos" value={p.daily.freezes} hint="Un tous les 7 jours de série : il rattrape un jour manqué." />
        </div>
        {last.length > 0 && (
          <p className="muted small">Derniers jours joués : {last.map((d) => d.split('-').reverse().slice(0, 2).join('/')).join(', ')}</p>
        )}
      </Section>
      <Section title="Récompenses">
        <ul className="plain-list">
          <li>Chaque défi du jour terminé : <strong>{formatBerry(REWARDS.daily)}</strong> (une fois par mode et par jour).</li>
          <li>Bonus de série : <strong>{formatBerry(REWARDS.streakPerDay)}</strong> par jour de série, jusqu’à {REWARDS.streakMaxDays} jours.</li>
          <li>Partage ton résultat sans dévoiler les réponses, avec le bouton « Copier mon résultat » à la fin de chaque défi.</li>
        </ul>
      </Section>
    </>
  )
}
