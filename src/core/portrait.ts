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
  const group = profile.affiliations[0]
  const job = profile.occupations.find(value => !value.endsWith(' (ancien)'))
  const affiliation = Object.hasOwn(affiliations, group) ? affiliations[group as keyof typeof affiliations] : null
  let role: string | null = null
  if (job && Object.hasOwn(occupations, job)) {
    const key = job as keyof typeof occupations
    role = (profile.gender === 'femme' && feminine[key]) || occupations[key]
  }
  return [affiliation, role].filter(Boolean).join(' · ')
}
