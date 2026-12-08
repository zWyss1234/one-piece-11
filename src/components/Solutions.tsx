import { useMemo, useState } from 'react'
import { characters, type Tag } from '../data/characters'
import { CRITERIA } from '../games/morpion/engine'

/** En fin de partie : les bonnes réponses possibles pour chaque case restée libre. */
export default function Solutions({ rows, cols, filled }: { rows: Tag[]; cols: Tag[]; filled: boolean[] }) {
  const [open, setOpen] = useState(false)
  const all = useMemo(
    () =>
      filled.flatMap((isFilled, i) => {
        if (isFilled) return []
        const r = rows[Math.floor(i / 3)]
        const c = cols[i % 3]
        const names = characters.filter((ch) => ch.tags.includes(r) && ch.tags.includes(c)).map((ch) => ch.name)
        return [{ label: `${CRITERIA[r]} × ${CRITERIA[c]}`, names }]
      }),
    [rows, cols, filled],
  )
  if (all.length === 0) return null
  return (
    <div className="solutions">
      <button className="ghost" onClick={() => setOpen(!open)}>{open ? 'Masquer' : 'Voir'} les réponses des cases libres</button>
      {open && (
        <ul>
          {all.map((s) => (
            <li key={s.label}><strong>{s.label}</strong> : {s.names.join(', ')}</li>
          ))}
        </ul>
      )}
    </div>
  )
}
