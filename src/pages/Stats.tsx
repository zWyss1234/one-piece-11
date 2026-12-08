import { Empty, Section, Stat } from '../components/ui'
import { MODE_NAMES, type ModeId } from '../core/profile'
import { totals } from '../core/stats'
import { formatBerry } from '../core/rewards'
import { useProfile } from '../app/useProfile'

const pct = (n: number | null) => (n === null ? '—' : `${Math.round(n * 100)} %`)
const secs = (ms: number | null) => (ms === null ? '—' : `${(ms / 1000).toLocaleString('fr-FR', { maximumFractionDigits: 1 })} s`)
const OUTCOME = { win: 'Victoire', loss: 'Défaite', draw: 'Nul' } as const

export default function Stats() {
  const p = useProfile()
  const t = totals(p)
  return (
    <>
      <h1 className="page-title">Statistiques</h1>
      <div className="stats-row">
        <Stat label="Parties" value={t.played} />
        <Stat label="Victoires" value={t.wins} />
        <Stat label="Taux de réussite" value={pct(t.rate)} hint="Bonnes réponses / réponses" />
        <Stat label="Temps moyen" value={secs(t.avgMs)} hint="Modes chronométrés" />
        <Stat label="Meilleure série" value={t.bestStreak} hint="Bonnes réponses d’affilée" />
        <Stat label="Série quotidienne" value={p.daily.streak} />
      </div>

      <Section title="Par mode">
        {Object.keys(p.stats).length === 0 ? (
          <Empty>Aucune partie terminée pour l’instant.</Empty>
        ) : (
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr><th>Mode</th><th>Parties</th><th>Victoires</th><th>Nuls</th><th>Réussite</th><th>Meilleure série</th></tr>
              </thead>
              <tbody>
                {Object.entries(p.stats).map(([m, s]) => (
                  <tr key={m}>
                    <th scope="row">{MODE_NAMES[m as ModeId] ?? m}</th>
                    <td>{s.played}</td>
                    <td>{s.wins}</td>
                    <td>{s.draws}</td>
                    <td>{pct(s.correct + s.wrong ? s.correct / (s.correct + s.wrong) : null)}</td>
                    <td>{s.bestStreak}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Section>

      <Section title="Dernières parties">
        {p.history.length === 0 ? (
          <Empty>Tes parties apparaîtront ici.</Empty>
        ) : (
          <ul className="history">
            {[...p.history].reverse().slice(0, 30).map((h, i) => (
              <li key={i}>
                <span className={`outcome outcome-${h.outcome}`}>{OUTCOME[h.outcome]}</span>
                <span>{MODE_NAMES[h.mode]}{h.daily ? ' du jour' : ''}{h.multiplayer === 'online' ? ' · en ligne' : h.multiplayer === 'local' ? ' · même écran' : h.multiplayer === 'ai' ? ' · contre l’ordinateur' : ''}</span>
                <span className="muted">{h.correct} ✓ · {h.wrong} ✗</span>
                <span className="gain">+ {formatBerry(h.gained)}</span>
              </li>
            ))}
          </ul>
        )}
      </Section>

      <Section title="Historique des primes">
        {p.gains.length === 0 ? (
          <Empty>Aucun gain pour l’instant.</Empty>
        ) : (
          <ul className="history">
            {[...p.gains].reverse().map((g, i) => (
              <li key={i}>
                <span className="muted">{new Date(g.at).toLocaleDateString('fr-FR')}</span>
                <span>{g.reason}</span>
                <span className="gain">+ {formatBerry(g.amount)}</span>
              </li>
            ))}
          </ul>
        )}
      </Section>
    </>
  )
}
