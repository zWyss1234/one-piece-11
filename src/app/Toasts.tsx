// Notifications discrètes (gains de prime, succès, messages) et annonce de changement de rang.
import { useEffect, useState } from 'react'
import { achievementById, onGameRecorded } from '../core/profile'
import { RARITY_LABEL } from '../core/achievements'
import { formatBerry, type Rank } from '../core/rewards'
import { play } from './sound'
import { RankBadge } from '../components/ui'

import { setToastHandler, toast, type Toast } from './toast'

export default function Toasts() {
  const [list, setList] = useState<Toast[]>([])
  const [rank, setRank] = useState<Rank | null>(null)

  useEffect(() => {
    let n = 0
    setToastHandler((t) => {
      const id = ++n
      setList((l) => [...l.slice(-2), { ...t, id }])
      setTimeout(() => setList((l) => l.filter((x) => x.id !== id)), 4200)
    })
    const off = onGameRecorded((s) => {
      if (s.gained > 0) toast(`+ ${formatBerry(s.gained)}`, s.lines.slice(0, 3).map((l) => l.reason).join(' · '), 'gold')
      for (const id of s.achievements) {
        const a = achievementById.get(id)
        if (a) toast(`Succès ${RARITY_LABEL[a.rarity].toLowerCase()} : ${a.name}`, a.text, 'gold')
      }
      if (s.rankUp) {
        setRank(s.rankUp)
        play('rank')
      }
    })
    return () => {
      setToastHandler(null)
      off()
    }
  }, [])

  return (
    <>
      <div className="toasts" role="status" aria-live="polite">
        {list.map((t) => (
          <div key={t.id} className={`toast toast-${t.tone}`}>
            <strong>{t.title}</strong>
            {t.text && <span>{t.text}</span>}
          </div>
        ))}
      </div>
      {rank && (
        <div className="rankup" role="dialog" aria-modal="true" aria-labelledby="rankup-title" onClick={() => setRank(null)}>
          <div className="rankup-card" onClick={(e) => e.stopPropagation()}>
            <p className="kicker">Nouveau rang</p>
            <RankBadge rank={rank} size="lg" />
            <h2 id="rankup-title">{rank.name}</h2>
            <p className="muted">Ta prime dépasse {formatBerry(rank.min)}.</p>
            <button className="primary" autoFocus onClick={() => setRank(null)}>Continuer</button>
          </div>
        </div>
      )}
    </>
  )
}
