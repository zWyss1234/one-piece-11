// Règles de sécurité du relais, sans dépendance à Cloudflare (testées dans tests/relay.test.ts).

/** Sites autorisés à ouvrir une partie : le site en ligne et le développement local. */
export const DEFAULT_ORIGINS = ['https://zwyss1234.github.io']
const LOCAL_ORIGIN = /^http:\/\/(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/

export function originAllowed(origin: string | null, extra: string | undefined): boolean {
  if (!origin) return false
  const allowed = [...DEFAULT_ORIGINS, ...(extra ?? '').split(',').map((s) => s.trim()).filter(Boolean)]
  return allowed.includes(origin) || LOCAL_ORIGIN.test(origin)
}

export const MAX_MESSAGE = 16 * 1024
export const MAX_NAME = 20
export const MAX_CHAT = 200

/** Limite de débit par connexion : seau de jetons (BURST messages d'un coup, RATE par seconde ensuite). */
export const BURST = 30
export const RATE = 5
export interface Bucket {
  tokens: number
  at: number // ms
  strikes: number // messages refusés d'affilée
}
export const newBucket = (now: number): Bucket => ({ tokens: BURST, at: now, strikes: 0 })

/** Retire un jeton. Renvoie le nouveau seau et si le message passe. */
export function take(b: Bucket, now: number): { bucket: Bucket; ok: boolean } {
  const tokens = Math.min(BURST, b.tokens + ((now - b.at) / 1000) * RATE)
  if (tokens < 1) return { bucket: { tokens, at: now, strikes: b.strikes + 1 }, ok: false }
  return { bucket: { tokens: tokens - 1, at: now, strikes: 0 }, ok: true }
}

// Caractères de contrôle retirés exprès (retours à la ligne, nul…).
// oxlint-disable-next-line no-control-regex
const clean = (s: string, max: number) => s.replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, max)

/**
 * Vérifie un message d'un joueur et le renvoie nettoyé, ou null s'il est refusé.
 * Le relais ne connaît pas les règles des jeux : c'est l'hôte qui les applique.
 */
export function sanitize(raw: string): string | null {
  if (raw.length > MAX_MESSAGE) return null
  let msg: unknown
  try {
    msg = JSON.parse(raw)
  } catch {
    return null
  }
  if (!msg || typeof msg !== 'object' || Array.isArray(msg)) return null
  const m = msg as Record<string, unknown>
  switch (m.type) {
    case 'hello':
      if (typeof m.name !== 'string') return null
      return JSON.stringify({ type: 'hello', name: clean(m.name, MAX_NAME) || 'Pirate' })
    case 'chat': {
      if (typeof m.name !== 'string' || typeof m.text !== 'string') return null
      const text = clean(m.text, MAX_CHAT)
      return text ? JSON.stringify({ type: 'chat', name: clean(m.name, MAX_NAME) || 'Pirate', text }) : null
    }
    case 'game':
      if (!m.payload || typeof m.payload !== 'object') return null
      return JSON.stringify({ type: 'game', payload: m.payload })
    default:
      return null
  }
}
