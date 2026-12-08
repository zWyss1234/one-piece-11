import { useState } from 'react'
import type { Character } from '../data/characters'

/** Photo d'un personnage, avec ses initiales si l'image manque ou ne charge pas. */
export default function Photo({ character, className = '', lazy = false }: { character: Character; className?: string; lazy?: boolean }) {
  // L'échec est lié au personnage : une autre photo affichée au même endroit retente sa chance.
  const [failedId, setFailedId] = useState<string | null>(null)
  const failed = failedId === character.id
  if (!character.image || failed) {
    return (
      <span className={`photo photo-fallback ${className}`} aria-hidden="true">
        {initials(character.name)}
      </span>
    )
  }
  return (
    <img
      key={character.id} // nouvel élément : jamais l'ancienne photo sous le nouveau nom
      className={`photo ${className}`}
      src={character.image}
      alt=""
      loading={lazy ? 'lazy' : 'eager'}
      decoding="async"
      onError={() => setFailedId(character.id)}
    />
  )
}

function initials(name: string): string {
  const words = name.split(/\s+/).filter((w) => /^\p{L}/u.test(w))
  const first = words[0] ?? name
  const last = words.length > 1 ? words[words.length - 1] : ''
  return (Array.from(first)[0] + (last ? Array.from(last)[0] : '')).toUpperCase()
}
