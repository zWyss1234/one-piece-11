import { useState } from 'react'

/** Copier un texte de partage : renvoie la fonction et l'état « Copié ! » (1,5 s). */
export function useCopy(): [(text: string) => Promise<void>, boolean] {
  const [copied, setCopied] = useState(false)
  async function copy(text: string) {
    try {
      await navigator.clipboard.writeText(text)
      setCopied(true)
      setTimeout(() => setCopied(false), 1500)
    } catch {
      /* copie refusée par le navigateur */
    }
  }
  return [copy, copied]
}

export const siteUrl = () => `${location.origin}${location.pathname}`
export const frDate = (day: string) => day.split('-').reverse().join('/')

/** Sauvegarde d'un défi du jour sur l'appareil (ignorée si le stockage est indisponible). */
export function saveDaily(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value))
  } catch {
    /* pas de sauvegarde : la partie continue */
  }
}

export function loadDaily<T>(key: string, isValid: (saved: T) => boolean): T | null {
  try {
    const saved = JSON.parse(localStorage.getItem(key) ?? 'null') as T | null
    return saved && isValid(saved) ? saved : null
  } catch {
    return null
  }
}
