// Bandeau « nouvelle version disponible » (service worker) et « hors ligne ».
import { useEffect, useState } from 'react'

export default function UpdateBanner() {
  const [waiting, setWaiting] = useState<ServiceWorker | null>(null)
  const [online, setOnline] = useState(() => navigator.onLine)
  useEffect(() => {
    const onUpdate = (e: Event) => setWaiting((e as CustomEvent<ServiceWorker>).detail)
    const on = () => setOnline(true)
    const off = () => setOnline(false)
    window.addEventListener('op11-update', onUpdate)
    window.addEventListener('online', on)
    window.addEventListener('offline', off)
    return () => {
      window.removeEventListener('op11-update', onUpdate)
      window.removeEventListener('online', on)
      window.removeEventListener('offline', off)
    }
  }, [])
  if (!waiting && online) return null
  return (
    <div className="banner" role="status">
      {!online && <span>Hors ligne : les modes solo marchent, le jeu à deux attend le retour du réseau.</span>}
      {waiting && online && (
        <>
          <span>Une nouvelle version du jeu est prête.</span>
          <button className="primary small-btn" onClick={() => waiting.postMessage('SKIP_WAITING')}>Mettre à jour</button>
        </>
      )}
    </div>
  )
}
