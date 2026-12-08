import { Icon } from '../components/icons'
import { Section, Stat } from '../components/ui'
import { formatCountdown } from '../core/day'
import { REWARDS, formatBerry } from '../core/rewards'
import { useProfile } from '../app/useProfile'
import { DailyList } from './Home'
import { useCountdownToNextDay } from '../app/hooks'
import { claimMission, missionStatus, msUntilNextWeek, rankChange } from '../core/missions'
import { loadProfile, saveProfile } from '../core/profile'
import { weekKey } from '../core/day'
import { weeklyTheme } from '../games/grille/engine'
import { GRID_THEMES } from '../core/criteria'
import { navigate } from '../app/router'
import { toast } from '../app/toast'
import PageHero from '../components/PageHero'

function claim(id: string) {
  const before = loadProfile()
  const after = claimMission(before, id)
  if (after === before) return
  saveProfile(after)
  const up = rankChange(before, after)
  toast('Mission accomplie !', `+${formatBerry(after.bounty - before.bounty)}${up ? ` · nouveau rang : ${up.name}` : ''}`, 'gold')
}

/** Grille de la semaine et missions, renouvelées le lundi à 00:00 UTC. */
function Weekly({ ms }: { ms: number }) {
  const p = useProfile()
  const missions = missionStatus(p)
  const week = weekKey()
  const days = Math.floor(ms / 86_400_000)
  return (
    <Section title="Défis de la semaine">
      <div className="card weekly">
        <p className="muted small">Renouvelés le lundi à minuit UTC · encore {days > 0 ? `${days} j ` : ''}{formatCountdown(ms % 86_400_000)}</p>
        <button className="weekly-grid" onClick={() => navigate('/jouer/grille/semaine')}>
          <strong>Grille de la semaine</strong>
          <span className="muted small">Expert · thème {GRID_THEMES[weeklyTheme(week)].label}</span>
        </button>
        <ul className="missions">
          {missions.map((m) => (
            <li key={m.id} className={m.claimed ? 'claimed' : m.done ? 'done' : ''}>
              <div className="mission-text">
                <span>{m.label}</span>
                <span className="muted small">{m.progress}/{m.goal} · {formatBerry(m.reward)}</span>
                <div className="bar" role="progressbar" aria-label={m.label} aria-valuemin={0} aria-valuemax={m.goal} aria-valuenow={m.progress}>
                  <span style={{ transform: `scaleX(${Math.max(0.02, m.progress / m.goal)})` }} />
                </div>
              </div>
              {m.claimed ? <span className="mission-state">✓</span>
                : <button className={m.done ? 'primary small-btn' : 'small-btn'} disabled={!m.done} onClick={() => claim(m.id)}>{m.done ? 'Réclamer' : 'En cours'}</button>}
            </li>
          ))}
        </ul>
      </div>
    </Section>
  )
}

export default function Daily() {
  const p = useProfile()
  const ms = useCountdownToNextDay()
  const weekMs = msUntilNextWeek() // recalculé à chaque seconde avec le compte à rebours du jour
  const last = p.daily.days.slice(-28)
  return (
    <>
      <PageHero title="Défis du jour" text="Huit défis par jour et une grille par semaine, les mêmes pour tous les joueurs." faces={['nami', 'robin', 'vivi']} tone="red" />
      <section className="hero-daily parchment">
        <p className="muted">Les mêmes défis pour tout le monde, renouvelés à minuit UTC. Prochains dans <strong className="countdown">{formatCountdown(ms)}</strong>.</p>
        <DailyList />
      </section>
      <Weekly ms={weekMs} />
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
