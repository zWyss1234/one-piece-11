// Routeur par hash (#/profil) : marche sur GitHub Pages sans configuration serveur.
import { useSyncExternalStore } from 'react'

const read = () => location.hash.replace(/^#/, '') || '/'

export function useRoute(): string {
  return useSyncExternalStore(
    (cb) => {
      window.addEventListener('hashchange', cb)
      return () => window.removeEventListener('hashchange', cb)
    },
    read,
    () => '/',
  )
}

// Chaque changement de page repart du haut, y compris par les liens des barres de navigation
// (ils changent l'adresse sans passer par navigate()).
if (typeof window !== 'undefined') window.addEventListener('hashchange', () => window.scrollTo({ top: 0 }))

export function navigate(path: string) {
  if (read() === path) return
  location.hash = path
  window.scrollTo({ top: 0 })
}
