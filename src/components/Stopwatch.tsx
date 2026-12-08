import { useEffect, useState } from 'react'
import { elapsedSec, mmss } from '../core/time'

/** Chrono d'une partie, mis à jour chaque seconde tant qu'elle dure. */
export default function Stopwatch({ startedAt, endedAt }: { startedAt: number; endedAt?: number }) {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    if (endedAt) return
    const t = window.setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(t)
  }, [endedAt])
  const sec = elapsedSec(startedAt, endedAt, now) ?? 0
  return (
    <div className="stopwatch" aria-label={`Temps : ${mmss(sec)}`}>
      <p className="label">Chrono</p>
      <p className="stopwatch-time">{mmss(sec)}</p>
    </div>
  )
}
