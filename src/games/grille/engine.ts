// Mode solo : remplir les 9 cases d'une grille avec un nombre d'essais limité.
// Seule une mauvaise réponse coûte un essai : on a droit à 9 erreurs. La grille du jour est la même pour tout le monde.

import type { Tag } from '../../data/characters'
import { GRID_THEMES, type GridTheme } from '../../core/criteria'
import { characterById, characters } from '../../data/characters'
import { generateGrid, matches, seededRandom, type GridLevel } from '../morpion/engine'
import { dailySeed, dayKey } from '../../core/day'
import { elapsedSec, mmss } from '../../core/time'

export const GUESSES = 9

export interface GrilleState {
  rows: Tag[]
  cols: Tag[]
  cells: (string | null)[] // identifiant du personnage posé, ou null
  guessesLeft: number
  used: string[]
  wrong: number[] // cases où une mauvaise réponse a été donnée (pour le partage)
  last: { ok: boolean; cell: number; characterId: string } | null
  daily: string | null // date de la grille du jour (AAAA-MM-JJ), ou null pour une grille au hasard
  hints?: Record<number, string> // indices achetés : début du nom d'une bonne réponse, par case
  freeHits?: boolean // règle actuelle : les bonnes réponses ne coûtent pas d'essai (absent dans les anciennes sauvegardes)
  level?: GridLevel // grille au hasard : son niveau (la grille du jour est toujours « normal »)
  gid?: string // identifiant unique de la partie (pour ne la compter qu'une fois dans le profil)
  theme?: GridTheme // grille au hasard à thème
  archive?: string // grille d'un jour passé, rejouée (ne compte pas comme défi du jour)
  weekly?: string // grille de la semaine (lundi AAAA-MM-JJ) : niveau expert, thème de la semaine
  startedAt?: number // chrono (facultatif, grilles au hasard) : début et fin de la partie
  endedAt?: number
  /** Coups joués, dans l'ordre : [case, personnage] pour une réponse, [case] pour un indice. Le serveur les rejoue pour vérifier un score du jour. */
  log?: GrilleMove[]
}

export type GrilleMove = [number, string] | [number]

/**
 * Jour du défi (AAAA-MM-JJ), le même pour tout le monde : minuit UTC (voir src/core/day.ts).
 * Les graines des défis existants (grille, devine, bingo) restent celles d'avant la refonte (« v0 »).
 */
export const todayKey = (now = new Date()) => dayKey(now.getTime())

/**
 * Grilles du jour déjà publiées, figées : une correction de la base (un tag ajouté) peut changer
 * le tirage d'un jour. Les jours déjà joués gardent la grille que les joueurs ont eue.
 */
const PUBLISHED: Record<string, { rows: Tag[]; cols: Tag[] }> = {
  // Audit de la base du 9 décembre 2026 (src/data/fixes.ts) : grilles des jours concernés figées.
  '2026-11-24': { rows: ['marine', 'epeiste', 'north-blue'], cols: ['haki-observation', 'donquixote', 'logia'] },
  '2026-11-25': { rows: ['decede', 'barbe-blanche', 'femme'], cols: ['prime-500m', 'roger', 'mink'] },
  '2026-11-28': { rows: ['chapeau', 'cp9', 'rocks'], cols: ['paramecia', 'zoan', 'femme'] },
  '2026-12-05': { rows: ['big-mom', 'grande-flotte', 'haki-rois'], cols: ['west-blue', 'epeiste', 'femme'] },
  // Loki et Harald reconnus comme géants le 9 décembre 2026 : grilles des jours concernés figées.
  '2026-11-29': { rows: ['donquixote', 'geant', 'kaido'], cols: ['femme', 'haki-observation', 'north-blue'] },
  '2026-11-30': { rows: ['femme', 'prime-1md', 'epeiste'], cols: ['rocks', 'logia', 'barbe-blanche'] },
  '2026-12-02': { rows: ['kaido', 'logia', 'epeiste'], cols: ['prime-500m', 'marine', 'femme'] },
  '2026-12-09': { rows: ['epeiste', 'marine', 'apres-ellipse'], cols: ['femme', 'zoan', 'geant'] },
}

export function newGrille(daily: string | null, level: GridLevel = 'normal', opts: { theme?: GridTheme; timed?: boolean; now?: number } = {}): GrilleState {
  const theme = !daily && opts.theme && opts.theme !== 'tous' ? opts.theme : undefined
  const { rows, cols } = daily ? (PUBLISHED[daily] ?? generateGrid(seededRandom(`one-piece-11:${daily}`))) : generateGrid(Math.random, level, true, false, theme ? GRID_THEMES[theme].tags : [])
  return {
    rows, cols, cells: Array(9).fill(null), guessesLeft: GUESSES, used: [], wrong: [], last: null, daily, level: daily ? 'normal' : level, freeHits: true,
    gid: daily ? `grille:jour:${daily}` : `grille:${crypto.randomUUID()}`,
    ...(theme ? { theme } : {}),
    ...(!daily && opts.timed ? { startedAt: opts.now ?? Date.now() } : {}),
  }
}

/** Thème de la grille de la semaine : il tourne chaque semaine. */
export function weeklyTheme(week: string): GridTheme {
  const themes = (Object.keys(GRID_THEMES) as GridTheme[]).filter((t) => t !== 'tous')
  return themes[Math.round(Date.parse(`${week}T00:00:00Z`) / (7 * 86_400_000)) % themes.length]
}

/** Grille de la semaine : la même pour tout le monde, en expert, sur le thème de la semaine. */
export function weeklyGrille(week: string): GrilleState {
  const theme = weeklyTheme(week)
  const { rows, cols } = generateGrid(seededRandom(dailySeed('grille-semaine', week)), 'expert', false, false, GRID_THEMES[theme].tags)
  return { rows, cols, cells: Array(9).fill(null), guessesLeft: GUESSES, used: [], wrong: [], last: null, daily: null, level: 'expert', freeHits: true, theme, weekly: week, gid: `grille:semaine:${week}` }
}

/** Grille d'un jour passé : la même que ce jour-là, rejouée comme une grille libre. */
export function archiveGrille(day: string): GrilleState {
  return { ...newGrille(day), daily: null, archive: day, gid: `grille:archive:${day}` }
}

/** Temps de la partie chronométrée, en secondes. */
export const elapsed = (s: GrilleState, now = Date.now()) => elapsedSec(s.startedAt, s.endedAt, now)
export { mmss }

export function isOver(s: GrilleState): boolean {
  return s.guessesLeft === 0 || s.cells.every((c) => c !== null)
}

export function score(s: GrilleState): number {
  return s.cells.filter((c) => c !== null).length
}

export function guess(s: GrilleState, cell: number, characterId: string): GrilleState {
  if (isOver(s) || s.cells[cell] !== null || s.used.includes(characterId) || !characterById.has(characterId)) return s
  const ok = matches(characterId, s.rows[Math.floor(cell / 3)], s.cols[cell % 3])
  return {
    ...s,
    guessesLeft: ok ? s.guessesLeft : s.guessesLeft - 1, // une bonne réponse ne coûte rien
    cells: ok ? s.cells.map((c, i) => (i === cell ? characterId : c)) : s.cells,
    used: ok ? [...s.used, characterId] : s.used,
    wrong: ok || s.wrong.includes(cell) ? s.wrong : [...s.wrong, cell],
    last: { ok, cell, characterId },
    log: [...(s.log ?? []), [cell, characterId]],
  }
}

/** Texte à partager avec un ami : le score et une mini-grille d'emojis, sans dévoiler les réponses. */
/** Adresse du site (vide hors navigateur, par exemple sur le serveur qui vérifie les scores). */
function siteUrl(): string {
  const loc = (globalThis as { location?: { origin: string; pathname: string } }).location
  return loc ? loc.origin + loc.pathname : ''
}

export function shareText(s: GrilleState): string {
  const day = s.daily ?? s.archive
  const title = s.weekly ? `Grille de la semaine du ${s.weekly.split('-').reverse().join('/')}` : day ? `Grille du ${day.split('-').reverse().join('/')}` : `Grille au hasard${s.theme ? ` · ${GRID_THEMES[s.theme].label}` : ''}`
  const time = elapsed(s)
  const lines = [0, 1, 2].map((r) =>
    [0, 1, 2].map((c) => {
      const i = r * 3 + c
      return s.cells[i] ? '🟩' : s.wrong.includes(i) ? '🟥' : '⬛'
    }).join(''),
  )
  return `One Piece 11 · ${title} · ${score(s)}/9${time !== null && s.endedAt ? ` en ${mmss(time)}` : ''}\n${lines.join('\n')}\n${siteUrl()}`
}

const KNOWN_FIRST = { facile: 0, moyen: 1, difficile: 2, expert: 3 } as const

/** Indice : les premières lettres d'une bonne réponse (la plus connue), contre un essai. Un seul par case. */
export function buyHint(s: GrilleState, cell: number): GrilleState {
  if (isOver(s) || s.cells[cell] !== null || s.hints?.[cell] || s.guessesLeft <= 1) return s
  const row = s.rows[Math.floor(cell / 3)]
  const col = s.cols[cell % 3]
  const answer = characters
    .filter((c) => !s.used.includes(c.id) && c.tags.includes(row) && c.tags.includes(col))
    .sort((a, b) => KNOWN_FIRST[a.difficulty ?? 'expert'] - KNOWN_FIRST[b.difficulty ?? 'expert'])[0]
  if (!answer) return s
  const letters = Array.from(answer.name).slice(0, 2).join('')
  return { ...s, guessesLeft: s.guessesLeft - 1, hints: { ...s.hints, [cell]: letters }, log: [...(s.log ?? []), [cell]] }
}
