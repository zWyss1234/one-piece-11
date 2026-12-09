import { mmss } from '../games/grille/engine'
import { Section, Stat } from '../components/ui'
import { MODE_NAMES, type ModeId } from '../core/profile'
import { formatBerry, rankOf } from '../core/rewards'
import { useProfile } from '../app/useProfile'
import PageHero from '../components/PageHero'
import OnlineBoards from '../components/OnlineBoards'

export default function Ranking() {
  const p = useProfile()
  const devineBest = p.history.filter((h) => h.mode === 'devine' && h.outcome === 'win').reduce<number | null>((b, h) => (b === null ? h.correct + h.wrong : Math.min(b, h.correct + h.wrong)), null)
  return (
    <>
      <PageHero title="Classements" text="Les défis du jour de tous les joueurs, puis tes records personnels." faces={['whitebeard', 'kaido', 'big-mom']} tone="red" />
      <Section title="En ligne">
        <OnlineBoards />
        <p className="muted small boards-note">Seuls les défis du jour comptent, une fois par jour. Le serveur rejoue chaque partie à partir des coups joués : un score impossible est refusé.</p>
      </Section>
      <Section title="Tes records">
        <div className="stats-row">
          <Stat label="Prime" value={formatBerry(p.bounty)} hint={rankOf(p.bounty).name} />
          <Stat label="Meilleure série quotidienne" value={p.daily.best} />
          <Stat label="Devine : record" value={devineBest === null ? '—' : `${devineBest} essai${devineBest > 1 ? 's' : ''}`} />
          <Stat label="Victoires en ligne" value={p.onlineWins} />
          <Stat label="Plus ou moins : série" value={Math.max(0, ...Object.entries(p.records ?? {}).filter(([k]) => k.startsWith('hol:')).map(([, v]) => v))} />
          <Stat label="Fruits du démon" value={`${p.records?.fruits ?? 0}/10`} />
          <Stat label="Chronologie" value={`${p.records?.chrono ?? 0}/20`} />
          <Stat label="Survie" value={p.records?.survie ?? 0} />
          <Stat label="Draft" value={`${p.records?.draft ?? 0} %`} />
          <Stat label="Qui se cache ?" value={`${p.records?.silhouette ?? 0}/20`} />
          <Stat label="Grille parfaite chronométrée" value={p.records?.['grille-chrono'] !== undefined ? mmss(p.records['grille-chrono']) : '—'} />
          {[3, 4, 5].map((n) => p.records?.[`bingo-chrono-${n}`] !== undefined && (
            <Stat key={n} label={`Bingo ${n}×${n} chronométré`} value={mmss(p.records[`bingo-chrono-${n}`])} />
          ))}
        </div>
      </Section>
      <Section title="Victoires par mode">
        <div className="stats-row">
          {(Object.keys(MODE_NAMES) as ModeId[]).map((m) => (
            <Stat key={m} label={MODE_NAMES[m]} value={p.stats[m]?.wins ?? 0} />
          ))}
        </div>
      </Section>
    </>
  )
}
