// Notifications discrètes : n'importe quel écran peut en afficher une, Toasts.tsx les montre.
export interface Toast {
  id: number
  title: string
  text?: string
  tone: 'gold' | 'info' | 'error'
}

let handler: ((t: Omit<Toast, 'id'>) => void) | null = null
export function setToastHandler(h: typeof handler) {
  handler = h
}

/** Affiche une notification discrète (elle disparaît seule). */
export function toast(title: string, text?: string, tone: Toast['tone'] = 'info') {
  handler?.({ title, text, tone })
}
