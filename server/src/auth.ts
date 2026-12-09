// Outils des comptes : pseudos, mots de passe et jetons de session.
// Les mots de passe ne sont jamais stockés : seulement une empreinte PBKDF2-SHA256 salée.
// Les jetons de session ne sont stockés que sous forme d'empreinte SHA-256.

const enc = new TextEncoder()
export const PBKDF2_ITERATIONS = 100_000 // maximum accepté par les Workers Cloudflare

export const NAME_MIN = 3
export const NAME_MAX = 20
export const PASSWORD_MIN = 8
export const PASSWORD_MAX = 200

/** Pseudo propre (espaces resserrés) ou null s'il n'est pas valable. */
export function cleanName(raw: unknown): string | null {
  if (typeof raw !== 'string') return null
  const name = raw.normalize('NFC').trim().replace(/\s+/g, ' ')
  const len = Array.from(name).length
  if (len < NAME_MIN || len > NAME_MAX) return null
  if (!/^[\p{L}\p{N}][\p{L}\p{N} ._-]*$/u.test(name)) return null
  return name
}

/** Clé d'unicité d'un pseudo : « Zoro », « zoro » et « Zôro » sont le même pseudo. */
export function nameKey(name: string): string {
  return name.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[ ._-]+/g, '')
}

export function passwordOk(raw: unknown): raw is string {
  return typeof raw === 'string' && raw.length >= PASSWORD_MIN && raw.length <= PASSWORD_MAX
}

const toHex = (buf: ArrayBuffer | Uint8Array) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('')
const fromHex = (hex: string) => new Uint8Array(hex.match(/../g)!.map((h) => parseInt(h, 16)))

export function randomHex(bytes: number): string {
  return toHex(crypto.getRandomValues(new Uint8Array(bytes)))
}

export async function hashPassword(password: string, saltHex: string, iterations = PBKDF2_ITERATIONS): Promise<string> {
  const key = await crypto.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, ['deriveBits'])
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: fromHex(saltHex), iterations }, key, 256)
  return toHex(bits)
}

/** Comparaison en temps constant (ne révèle pas où les deux chaînes diffèrent). */
export function sameHex(a: string, b: string): boolean {
  if (a.length !== b.length) return false
  let diff = 0
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i)
  return diff === 0
}

export async function sha256(text: string): Promise<string> {
  return toHex(await crypto.subtle.digest('SHA-256', enc.encode(text)))
}

/** Jeton de session : 32 octets aléatoires. Le client le garde, le serveur n'en garde que l'empreinte. */
export const newToken = () => randomHex(32)
export const TOKEN_RE = /^[0-9a-f]{64}$/

/** Lundi (AAAA-MM-JJ, UTC) de la semaine d'un jour. */
export function mondayOf(day: string): string {
  const d = new Date(`${day}T00:00:00Z`)
  d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7))
  return d.toISOString().slice(0, 10)
}

export function addDays(day: string, n: number): string {
  const d = new Date(`${day}T00:00:00Z`)
  d.setUTCDate(d.getUTCDate() + n)
  return d.toISOString().slice(0, 10)
}

export const DAY_RE = /^\d{4}-\d{2}-\d{2}$/
