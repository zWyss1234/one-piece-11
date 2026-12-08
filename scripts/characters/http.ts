// Accès réseau du pipeline : cache sur disque, limite de débit par source, nouvelles tentatives.
// Le cache (.cache/characters/) évite de re-télécharger à chaque lancement : il expire après
// `maxAgeDays` jours, ou tout de suite avec --refresh. Avec --offline, seul le cache est lu.

import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'

export const USER_AGENT = 'one-piece-11-fan-game/1.0 (jeu entre amis, non commercial)'
const CACHE_DIR = new URL('../../.cache/characters/', import.meta.url)

export const options = { refresh: false, offline: false, maxAgeDays: 7 }
export const stats = { network: 0, cached: 0, retries: 0 }

interface Limit {
  gapMs: number // délai minimal entre deux requêtes
  last: number
  pausedUntil: number
}

// AniList : 30 requêtes par minute au plus (en-têtes X-RateLimit-*). Le wiki n'a pas de quota
// publié : une requête toutes les 300 ms reste polie.
const limits: Record<string, Limit> = {
  anilist: { gapMs: 2100, last: 0, pausedUntil: 0 },
  wiki: { gapMs: 300, last: 0, pausedUntil: 0 },
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))

async function waitTurn(source: string) {
  const l = limits[source]
  const now = Date.now()
  const at = Math.max(l.last + l.gapMs, l.pausedUntil)
  if (at > now) await sleep(at - now)
  l.last = Date.now()
}

/** Requête JSON mise en cache. `key` identifie la réponse (URL + corps). */
export async function fetchJson<T>(source: 'anilist' | 'wiki', url: string, init: RequestInit = {}): Promise<T> {
  const key = createHash('sha1').update(url + (init.body ?? '')).digest('hex')
  const file = new URL(`${source}-${key}.json`, CACHE_DIR)
  if (existsSync(file) && !options.refresh) {
    const ageDays = (Date.now() - statSync(file).mtimeMs) / 86_400_000
    if (ageDays < options.maxAgeDays || options.offline) {
      stats.cached++
      return JSON.parse(readFileSync(file, 'utf8')) as T
    }
  }
  if (options.offline) throw new Error(`Hors ligne et absent du cache : ${url}`)

  for (let attempt = 1; ; attempt++) {
    await waitTurn(source)
    let res: Response
    try {
      res = await fetch(url, { ...init, headers: { 'User-Agent': USER_AGENT, Accept: 'application/json', ...init.headers } })
    } catch (err) {
      if (attempt >= 5) throw err
      stats.retries++
      await sleep(1000 * 2 ** attempt)
      continue
    }
    stats.network++

    // Respecte le quota annoncé : on se met en pause jusqu'à sa remise à zéro.
    const remaining = res.headers.get('x-ratelimit-remaining')
    const reset = res.headers.get('x-ratelimit-reset')
    if (remaining === '0' && reset) limits[source].pausedUntil = Number(reset) * 1000

    if (res.status === 429 || res.status >= 500) {
      if (attempt >= 5) throw new Error(`${source} : HTTP ${res.status} après ${attempt} essais (${url})`)
      const retryAfter = Number(res.headers.get('retry-after'))
      const wait = retryAfter > 0 ? retryAfter * 1000 : 1000 * 2 ** attempt
      limits[source].pausedUntil = Date.now() + wait
      stats.retries++
      continue
    }
    if (!res.ok) throw new Error(`${source} : HTTP ${res.status} (${url})`)

    const data = (await res.json()) as T
    mkdirSync(CACHE_DIR, { recursive: true })
    writeFileSync(file, JSON.stringify(data))
    return data
  }
}
