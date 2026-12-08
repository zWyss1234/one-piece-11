import { useSyncExternalStore } from 'react'
import { loadProfile, subscribe, type Profile } from '../core/profile'

/** Le profil du joueur, mis à jour à chaque partie enregistrée ou réglage changé. */
export function useProfile(): Profile {
  return useSyncExternalStore(subscribe, loadProfile, loadProfile)
}
