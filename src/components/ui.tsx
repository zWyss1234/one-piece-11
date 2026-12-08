// Petits composants d'interface communs à toutes les pages.
import type { ReactNode } from 'react'
import { RANKS, formatBerry, nextRank, rankOf, type Rank } from '../core/rewards'

/** Badge de rang : un écusson avec le nombre d'étoiles du rang. */
export function RankBadge({ rank, size = 'sm' }: { rank: Rank; size?: 'sm' | 'lg' }) {
  const level = RANKS.findIndex((r) => r.id === rank.id)
  return (
    <span className={`rank-badge rank-${rank.id} rank-badge-${size}`} title={rank.name} role="img" aria-label={`Rang : ${rank.name}`}>
      <svg viewBox="0 0 40 44" aria-hidden="true">
        <path d="M20 2 L37 9 V22 C37 32 29 39 20 42 C11 39 3 32 3 22 V9 Z" className="rank-shield" />
        <text x="20" y="28" textAnchor="middle" className="rank-num">{level + 1}</text>
      </svg>
    </span>
  )
}

/** Prime, rang et barre de progression vers le rang suivant. */
export function BountyProgress({ bounty, compact = false }: { bounty: number; compact?: boolean }) {
  const rank = rankOf(bounty)
  const next = nextRank(bounty)
  return (
    <div className={`bounty-progress ${compact ? 'compact' : ''}`}>
      <div className="bounty-line">
        <RankBadge rank={rank} />
        <div>
          <p className="bounty-rank">{rank.name}</p>
          <p className="bounty-amount">{formatBerry(bounty)}</p>
        </div>
      </div>
      {next ? (
        <>
          <div className="bar" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(next.progress * 100)} aria-label={`Progression vers ${next.rank.name}`}>
            <span style={{ transform: `scaleX(${Math.max(0.02, next.progress)})` }} />
          </div>
          <p className="muted small">Encore {formatBerry(next.missing)} pour devenir {next.rank.name}</p>
        </>
      ) : (
        <p className="muted small">Rang maximal atteint.</p>
      )}
    </div>
  )
}

export function Section({ title, action, children, className = '' }: { title: string; action?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={`section ${className}`}>
      <div className="section-head">
        <h2>{title}</h2>
        {action}
      </div>
      {children}
    </section>
  )
}

export function Stat({ label, value, hint }: { label: string; value: ReactNode; hint?: string }) {
  return (
    <div className="stat">
      <p className="stat-value">{value}</p>
      <p className="stat-label">{label}</p>
      {hint && <p className="muted small">{hint}</p>}
    </div>
  )
}

export function Empty({ children }: { children: ReactNode }) {
  return <p className="empty">{children}</p>
}
