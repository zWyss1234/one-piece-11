// Applique les réglages du joueur à la page : thème et animations.
import { loadProfile, subscribe, type Settings } from '../core/profile'
import { setSpoilerLimit } from '../core/spoiler'

const media = (q: string) => (typeof matchMedia === 'function' ? matchMedia(q) : null)

export function resolvedTheme(s: Settings): 'dark' | 'light' {
  if (s.theme !== 'system') return s.theme
  return media('(prefers-color-scheme: light)')?.matches ? 'light' : 'dark'
}

export function motionOff(s: Settings): boolean {
  if (s.motion !== 'system') return s.motion === 'off'
  return !!media('(prefers-reduced-motion: reduce)')?.matches
}

function apply() {
  const s = loadProfile().settings
  setSpoilerLimit(s.spoilerChapter ?? null)
  const theme = resolvedTheme(s)
  const root = document.documentElement
  root.dataset.theme = theme
  root.dataset.motion = motionOff(s) ? 'off' : 'on'
  root.style.colorScheme = theme
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', theme === 'light' ? '#f3ead8' : '#0b1626')
}

export function startSettings() {
  apply()
  subscribe(apply)
  media('(prefers-color-scheme: light)')?.addEventListener('change', apply)
  media('(prefers-reduced-motion: reduce)')?.addEventListener('change', apply)
}
