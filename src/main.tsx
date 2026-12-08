import { StrictMode, lazy, Suspense } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import { startSettings } from './app/settings'

startSettings() // thème et animations choisis par le joueur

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

// Site installable comme une appli : le service worker garde une copie pour ouvrir sans réseau.
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => navigator.serviceWorker.register('./sw.js').catch(() => {}))
}
