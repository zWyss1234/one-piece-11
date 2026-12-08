import { Icon } from '../components/icons'
import { GRID_LEVELS, type GridLevel } from '../games/morpion/engine'
import { MODES } from '../app/modes'
import { navigate } from '../app/router'

export function LevelPicker({ level, setLevel }: { level: GridLevel; setLevel: (l: GridLevel) => void }) {
  return (
    <div className="level-picker">
      <p className="label" id="level-label">Niveau des parties au hasard et à deux</p>
      <div className="segmented" role="group" aria-labelledby="level-label">
        {GRID_LEVELS.map((l) => (
          <button key={l.id} aria-pressed={level === l.id} onClick={() => setLevel(l.id)}>{l.label}</button>
        ))}
      </div>
    </div>
  )
}

export default function Modes({ level, setLevel }: { level: GridLevel; setLevel: (l: GridLevel) => void }) {
  return (
    <>
      <h1 className="page-title">Modes de jeu</h1>
      <LevelPicker level={level} setLevel={setLevel} />
      <div className="mode-list">
        {MODES.map((m) => {
          const I = Icon[m.icon]
          return (
            <article key={m.id} className={`mode-row mode-${m.id}`}>
              <span className={`mode-glyph glyph-${m.id} big`}><I /></span>
              <div className="mode-row-text">
                <h2>{m.name}</h2>
                <p className="muted">{m.text}</p>
                <div className="row-actions">
                  {m.daily && <button className="primary" onClick={() => navigate(`/jouer/${m.id}/jour`)}>Défi du jour</button>}
                  {m.random && <button className={m.daily ? '' : 'primary'} onClick={() => navigate(`/jouer/${m.id}/hasard`)}>Au hasard</button>}
                  {m.duo && <button onClick={() => navigate('/multi')}>À deux</button>}
                </div>
              </div>
            </article>
          )
        })}
      </div>
    </>
  )
}
