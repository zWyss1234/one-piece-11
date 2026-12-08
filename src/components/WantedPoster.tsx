// Avis de recherche du joueur : affiché en HTML, et dessiné dans une image pour le partager.
import Photo from './Photo'
import type { Character } from '../data/characters'
import { formatBerry, rankOf } from '../core/rewards'

export function WantedPoster({ name, bounty, title, avatar }: { name: string; bounty: number; title: string | null; avatar: Character | null }) {
  return (
    <figure className="wanted" aria-label={`Avis de recherche de ${name || 'Pirate'} : ${formatBerry(bounty)}`}>
      <p className="wanted-head">WANTED</p>
      <div className="wanted-photo">
        {avatar ? <Photo character={avatar} className="wanted-img" /> : <span className="wanted-img wanted-empty" aria-hidden="true">?</span>}
      </div>
      <p className="wanted-dead">DEAD OR ALIVE</p>
      <p className="wanted-name">{name || 'Pirate inconnu'}</p>
      <p className="wanted-bounty">฿ {bounty.toLocaleString('fr-FR')}</p>
      <p className="wanted-title">{title ?? rankOf(bounty).name}</p>
    </figure>
  )
}

