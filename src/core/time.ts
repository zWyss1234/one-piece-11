/** Durée en minutes:secondes (« 2:05 »). */
export const mmss = (sec: number) => `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`

/** Temps écoulé d'une partie chronométrée, en secondes (null : pas de chrono). */
export const elapsedSec = (startedAt: number | undefined, endedAt: number | undefined, now = Date.now()) =>
  startedAt ? Math.max(0, Math.floor(((endedAt ?? now) - startedAt) / 1000)) : null
