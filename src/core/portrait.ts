import { affiliations } from './affiliations.ts'
import { occupations, feminine } from './occupations.ts'

interface Profile {
  affiliations: string[]
  occupations: string[]
  gender: string | null
}

// Une seule mention par rubrique pour la ligne sous le nom dans Devine.
// Si le wiki introduit une valeur inconnue, ne pas afficher le texte anglais.
export function portrait(profile: Profile): string {
  const group = profile.affiliations[0] as keyof typeof affiliations
  const job = profile.occupations.find(value => !value.endsWith(' (ancien)')) as keyof typeof occupations
  const role = profile.gender === 'femme' ? feminine[job] ?? occupations[job] : occupations[job]
  return [affiliations[group], role].filter(Boolean).join(' · ')
}
