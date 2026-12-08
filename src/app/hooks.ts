import { useEffect, useState } from 'react'
import { msUntilNextDay } from '../core/day'

/** Millisecondes avant les prochains défis du jour, mises à jour chaque seconde. */
export function useCountdownToNextDay(): number {
  const [ms, setMs] = useState(() => msUntilNextDay())
  useEffect(() => {
    const t = window.setInterval(() => setMs(msUntilNextDay()), 1000)
    return () => clearInterval(t)
  }, [])
  return ms
}

