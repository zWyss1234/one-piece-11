import Photo from './Photo'
import Waves from './Waves'
import { characterById } from '../data/characters'

/** En-tête illustré des pages : titre, phrase d'accroche et quelques portraits. */
export default function PageHero({ title, text, faces, tone = 'navy' }: { title: string; text: string; faces: string[]; tone?: 'navy' | 'red' | 'green' | 'gold' }) {
  return (
    <header className={`page-hero page-hero-${tone}`}>
      <div className="page-hero-text">
        <h1>{title}</h1>
        <p>{text}</p>
      </div>
      <div className="page-hero-faces" aria-hidden="true">
        {faces.map((id) => {
          const c = characterById.get(id)
          return c ? <Photo key={id} character={c} className="page-hero-face" /> : null
        })}
      </div>
      <Waves />
    </header>
  )
}
