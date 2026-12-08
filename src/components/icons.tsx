// Icônes dessinées pour le jeu (traits simples, couleur héritée du texte).
const base = { viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 2, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true } as const

export const Icon = {
  home: () => <svg {...base}><path d="M3 11 12 4l9 7" /><path d="M5 10v10h14V10" /><path d="M10 20v-5h4v5" /></svg>,
  modes: () => <svg {...base}><rect x="3" y="3" width="7" height="7" rx="1.5" /><rect x="14" y="3" width="7" height="7" rx="1.5" /><rect x="3" y="14" width="7" height="7" rx="1.5" /><rect x="14" y="14" width="7" height="7" rx="1.5" /></svg>,
  daily: () => <svg {...base}><circle cx="12" cy="12" r="8" /><path d="M12 4v2M12 18v2M4 12h2M18 12h2" /><path d="m12 12 3-4" /></svg>,
  multi: () => <svg {...base}><path d="m4 20 7-7M20 20l-7-7" /><path d="M14 4h6v6M10 4H4v6" /><path d="m20 4-6 6M4 4l6 6" /></svg>,
  ranking: () => <svg {...base}><path d="M8 21h8M12 17v4" /><path d="M7 4h10v5a5 5 0 0 1-10 0z" /><path d="M7 6H4a3 3 0 0 0 3 4M17 6h3a3 3 0 0 1-3 4" /></svg>,
  collection: () => <svg {...base}><path d="M4 5a2 2 0 0 1 2-2h12v16H6a2 2 0 0 0-2 2z" /><path d="M4 21V5M8 7h6" /></svg>,
  stats: () => <svg {...base}><path d="M4 20V10M10 20V4M16 20v-7M22 20H2" /></svg>,
  profile: () => <svg {...base}><circle cx="12" cy="8" r="4" /><path d="M4 21a8 8 0 0 1 16 0" /></svg>,
  settings: () => <svg {...base}><circle cx="12" cy="12" r="3" /><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1A1.7 1.7 0 0 0 9 19.4a1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1A1.7 1.7 0 0 0 4.6 9a1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z" /></svg>,
  grille: () => <svg {...base}><rect x="3" y="3" width="18" height="18" rx="2" /><path d="M9 3v18M15 3v18M3 9h18M3 15h18" /></svg>,
  morpion: () => <svg {...base}><path d="m4 4 6 6M10 4 4 10" /><circle cx="17" cy="17" r="3.5" /><path d="M14 4h6M4 17h6" /></svg>,
  devine: () => <svg {...base}><circle cx="11" cy="11" r="7" /><path d="m21 21-5-5" /><path d="M9.5 9a1.7 1.7 0 1 1 2.4 1.6c-.6.3-.9.8-.9 1.4" /><path d="M11 15h.01" /></svg>,
  bingo: () => <svg {...base}><circle cx="12" cy="12" r="9" /><circle cx="12" cy="12" r="4" /><path d="M12 3v2M12 19v2M3 12h2M19 12h2" /></svg>,
  hol: () => <svg {...base}><path d="M7 20V4M3 8l4-4 4 4" /><path d="M17 4v16M13 16l4 4 4-4" /></svg>,
  fruits: () => <svg {...base}><circle cx="12" cy="14" r="7" /><path d="M9 11c1-1 2-1 3 0s2 1 3 0M8.5 15c1.2-1 2.3-1 3.5 0s2.3 1 3.5 0" /><path d="M12 7c0-2 1-3 3-4" /></svg>,
  chrono: () => <svg {...base}><path d="M4 6h16M4 12h10M4 18h6" /><path d="m17 15 3 3-3 3" /></svg>,
  survie: () => <svg {...base}><path d="M12 21s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 11c0 5.6-7 10-7 10z" /></svg>,
  silhouette: () => <svg {...base}><circle cx="12" cy="8" r="4" /><path d="M4 21a8 8 0 0 1 16 0" /><path d="M2 2l20 20" /></svg>,
  draft: () => <svg {...base}><rect x="3" y="6" width="7" height="12" rx="1.5" /><rect x="14" y="6" width="7" height="12" rx="1.5" /><path d="M10 12h4" /></svg>,
  back: () => <svg {...base}><path d="m15 18-6-6 6-6" /></svg>,
  share: () => <svg {...base}><circle cx="18" cy="5" r="3" /><circle cx="6" cy="12" r="3" /><circle cx="18" cy="19" r="3" /><path d="m8.6 13.5 6.8 4M15.4 6.5l-6.8 4" /></svg>,
  flame: () => <svg {...base}><path d="M12 22c4 0 7-3 7-7 0-4-3-6-4-10-2 2-3 4-3 6-1-1-2-2-2-4-2 2-5 5-5 8 0 4 3 7 7 7z" /></svg>,
}
export type IconName = keyof typeof Icon
