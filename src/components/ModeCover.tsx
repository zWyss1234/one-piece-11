import Photo from './Photo'
import { Icon } from './icons'
import { characterById } from '../data/characters'
import type { ModeInfo } from '../app/modes'

/** Bandeau illustré d'un mode : sa couleur, son icône et trois personnages qui l'incarnent. */
export default function ModeCover({ mode, size = 'md' }: { mode: ModeInfo; size?: 'sm' | 'md' }) {
  const I = Icon[mode.icon]
  return (
    <div className={`mode-cover mode-cover-${size} cover-${mode.id}`} aria-hidden="true">
      <span className="mode-cover-glyph"><I /></span>
      <div className="mode-cover-faces">
        {mode.faces.map((id) => {
          const c = characterById.get(id)
          return c ? <Photo key={id} character={c} className="mode-cover-face" lazy /> : null
        })}
      </div>
    </div>
  )
}
