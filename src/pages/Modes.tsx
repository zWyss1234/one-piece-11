import { GRID_LEVELS, type GridLevel } from '../games/morpion/engine'
import { MODES } from '../app/modes'
import { navigate } from '../app/router'
import ModeCover from '../components/ModeCover'
import PageHero from '../components/PageHero'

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
      <PageHero title="Modes de jeu" text="Dix façons de tester ta connaissance de One Piece, seul, à deux ou contre l’ordinateur." faces={['franky', 'sanji', 'usopp', 'chopper']} />
      <LevelPicker level={level} setLevel={setLevel} />
      <div className="mode-list">
        {MODES.map((m) => {
          return (
            <article key={m.id} className={`mode-row mode-${m.id}`}>
              <ModeCover mode={m} size="sm" />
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
