import { StrictMode, lazy, Suspense } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import { startSettings } from './app/settings'
import { startAccount } from './app/account'

startSettings() // thème et animations choisis par le joueur
startAccount() // compte en ligne, s'il y en a un sur cet appareil

// En développement, ?data=worst ou ?data=fin affiche l'écran de jeu avec des données extrêmes.
// import.meta.env.DEV vaut false dans le site en ligne : ce code n'y est pas inclus.
const DevPreview = import.meta.env.DEV ? lazy(() => import('./dev/DevPreview')) : null
const showDev = DevPreview && new URLSearchParams(location.search).has('data')

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    {showDev && DevPreview ? (
      <Suspense>
        <DevPreview />
      </Suspense>
    ) : (
      <App />
    )}
  </StrictMode>,
)

// Site installable comme une appli : le service worker garde une copie pour jouer sans réseau.
// Quand une nouvelle version est prête, l'application propose de la charger (événement op11-update).
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', async () => {
    try {
      const reg = await navigator.serviceWorker.register('./sw.js')
      const announce = (w: ServiceWorker) => window.dispatchEvent(new CustomEvent('op11-update', { detail: w }))
      if (reg.waiting && navigator.serviceWorker.controller) announce(reg.waiting)
      reg.addEventListener('updatefound', () => {
        const w = reg.installing
        w?.addEventListener('statechange', () => {
          if (w.state === 'installed' && navigator.serviceWorker.controller) announce(w)
        })
      })
      let reloaded = false
      navigator.serviceWorker.addEventListener('controllerchange', () => {
        if (!reloaded) {
          reloaded = true
          location.reload()
        }
      })
      // Vérifie les mises à jour quand on revient sur l'appli.
      document.addEventListener('visibilitychange', () => document.visibilityState === 'visible' && reg.update().catch(() => {}))
    } catch {
      /* pas de mode hors ligne : le site marche quand même */
    }
  })
}
