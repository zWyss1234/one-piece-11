// Service worker de One Piece 11.
// - À l'installation : met en cache tout le site (liste dans asset-manifest.json), pour jouer hors ligne.
// - Ensuite : réseau d'abord, copie en cache si le réseau manque.
// - Nouvelle version : elle attend que le joueur accepte la mise à jour (message SKIP_WAITING),
//   puis les anciens caches sont supprimés.
// Les photos du wiki et le relais de jeu à deux ne passent pas par ici.
const PREFIX = 'op11-'

async function manifest() {
  try {
    const res = await fetch('./asset-manifest.json', { cache: 'no-store' })
    if (res.ok) return await res.json()
  } catch {
    /* hors ligne pendant l'installation */
  }
  return { version: 'dev', files: [] }
}

self.addEventListener('install', (e) => {
  e.waitUntil(
    (async () => {
      const m = await manifest()
      const cache = await caches.open(PREFIX + m.version)
      await cache.addAll(['./', './manifest.webmanifest', './icon-192.png', './icon.svg', './fonts/roboto-slab-latin.woff2', './fonts/roboto-slab-latin-ext.woff2', ...m.files.map((f) => './' + f)])
      // Première installation : rien à remplacer, on s'active tout de suite.
      if (!self.registration.active) self.skipWaiting()
    })(),
  )
})

self.addEventListener('message', (e) => {
  if (e.data === 'SKIP_WAITING') self.skipWaiting()
})

self.addEventListener('activate', (e) => {
  e.waitUntil(
    (async () => {
      const m = await manifest()
      const keep = PREFIX + m.version
      const keys = await caches.keys()
      await Promise.all(keys.filter((k) => k.startsWith(PREFIX) && k !== keep).map((k) => caches.delete(k)))
      await self.clients.claim()
    })(),
  )
})

self.addEventListener('fetch', (e) => {
  const req = e.request
  if (req.method !== 'GET') return
  const url = new URL(req.url)
  if (url.origin !== location.origin || url.pathname.endsWith('asset-manifest.json')) return
  e.respondWith(
    fetch(req)
      .then(async (res) => {
        if (res.ok) {
          const keys = await caches.keys()
          const current = keys.find((k) => k.startsWith(PREFIX))
          if (current) (await caches.open(current)).put(req, res.clone())
        }
        return res
      })
      .catch(async () => (await caches.match(req, { ignoreSearch: req.mode === 'navigate' })) ?? (req.mode === 'navigate' ? caches.match('./') : Response.error())),
  )
})
