// Succès : chacun a une rareté (et donc une prime) et une condition vérifiée après chaque partie.

import type { GameResult, Profile } from './profile'

export type Rarity = 'commun' | 'rare' | 'epique' | 'legendaire'
export const RARITY_LABEL: Record<Rarity, string> = { commun: 'Commun', rare: 'Rare', epique: 'Épique', legendaire: 'Légendaire' }

export interface Achievement {
  id: string
  name: string
  text: string
  rarity: Rarity
  /** Titre cosmétique débloqué avec le succès. */
  title?: string
  done: (p: Profile, r: GameResult | null) => boolean
}

const wins = (p: Profile, mode?: string) => (mode ? p.stats[mode]?.wins ?? 0 : Object.values(p.stats).reduce((n, s) => n + s.wins, 0))
const played = (p: Profile) => Object.values(p.stats).reduce((n, s) => n + s.played, 0)

export const ACHIEVEMENTS: Achievement[] = [
  { id: 'first-game', name: 'Larguez les amarres', text: 'Terminer une première partie.', rarity: 'commun', done: (p) => played(p) >= 1 },
  { id: 'first-win', name: 'Première victoire', text: 'Gagner une partie.', rarity: 'commun', done: (p) => wins(p) >= 1 },
  { id: 'grid-perfect', name: 'Navigation parfaite', text: 'Compléter une grille sans aucune erreur.', rarity: 'rare', title: 'Cartographe', done: (_, r) => !!r && r.mode === 'grille' && r.outcome === 'win' && r.wrong === 0 },
  { id: 'grid-10', name: 'Habitué des grilles', text: 'Terminer 10 grilles.', rarity: 'commun', done: (p) => (p.stats.grille?.played ?? 0) >= 10 },
  { id: 'morpion-10', name: 'Maître du morpion', text: 'Gagner 10 parties de morpion.', rarity: 'rare', title: 'Stratège', done: (p) => wins(p, 'morpion') >= 10 },
  { id: 'devine-3', name: 'Œil de faucon', text: 'Trouver le personnage mystère en 3 essais ou moins.', rarity: 'rare', title: 'Œil de faucon', done: (_, r) => !!r && r.mode === 'devine' && r.outcome === 'win' && r.correct + r.wrong <= 3 },
  { id: 'devine-1', name: 'Haki de l’observation', text: 'Trouver le personnage mystère du premier coup.', rarity: 'legendaire', title: 'Voyant', done: (_, r) => !!r && r.mode === 'devine' && r.outcome === 'win' && r.correct + r.wrong === 1 },
  { id: 'bingo-full', name: 'Bingo !', text: 'Remplir une carte de bingo.', rarity: 'rare', done: (_, r) => !!r && r.mode === 'bingo' && r.outcome === 'win' },
  { id: 'expert-win', name: 'Nouveau Monde', text: 'Gagner une partie en niveau Expert.', rarity: 'epique', title: 'Aventurier du Nouveau Monde', done: (_, r) => !!r && r.level === 'expert' && r.outcome === 'win' },
  { id: 'streak-3', name: 'Cap maintenu', text: 'Faire un défi du jour 3 jours de suite.', rarity: 'commun', done: (p) => p.daily.best >= 3 },
  { id: 'streak-7', name: 'Une semaine en mer', text: 'Faire un défi du jour 7 jours de suite.', rarity: 'rare', title: 'Marin assidu', done: (p) => p.daily.best >= 7 },
  { id: 'streak-30', name: 'Grand Line', text: 'Faire un défi du jour 30 jours de suite.', rarity: 'legendaire', title: 'Navigateur légendaire', done: (p) => p.daily.best >= 30 },
  { id: 'all-dailies', name: 'Journée chargée', text: 'Terminer tous les défis du jour le même jour.', rarity: 'epique', done: (p) => p.daily.lastDay !== null && ['grille', 'devine', 'bingo', 'hol', 'fruits', 'chrono', 'silhouette', 'draft'].every((m) => p.daily.done[m] === p.daily.lastDay) },
  { id: 'collection-50', name: 'Carnet de bord', text: 'Découvrir 50 personnages.', rarity: 'commun', done: (p) => Object.keys(p.collection).length >= 50 },
  { id: 'collection-100', name: 'Encyclopédiste', text: 'Découvrir 100 personnages différents.', rarity: 'rare', title: 'Encyclopédiste', done: (p) => Object.keys(p.collection).length >= 100 },
  { id: 'collection-250', name: 'Mémoire de l’Ohara', text: 'Découvrir 250 personnages différents.', rarity: 'epique', title: 'Archéologue', done: (p) => Object.keys(p.collection).length >= 250 },
  { id: 'hol-10', name: 'Bon flair', text: 'Enchaîner 10 bonnes réponses à Plus ou moins.', rarity: 'commun', done: (_, r) => !!r && r.mode === 'hol' && (r.score ?? 0) >= 10 },
  { id: 'hol-25', name: 'Mémoire des primes', text: 'Enchaîner 25 bonnes réponses à Plus ou moins.', rarity: 'epique', title: 'Chasseur de primes', done: (_, r) => !!r && r.mode === 'hol' && (r.score ?? 0) >= 25 },
  { id: 'fruits-10', name: 'Encyclopédie des fruits', text: 'Trouver les 10 fruits d’une partie de Fruits du démon.', rarity: 'rare', title: 'Botaniste', done: (_, r) => !!r && r.mode === 'fruits' && r.correct === 10 && r.wrong === 0 },
  { id: 'chrono-20', name: 'Historien', text: 'Placer les 20 personnages d’une partie de Chronologie.', rarity: 'epique', title: 'Historien', done: (_, r) => !!r && r.mode === 'chrono' && r.correct === 20 },
  { id: 'survie-15', name: 'Survivant', text: 'Atteindre 15 bonnes réponses en Survie.', rarity: 'rare', done: (_, r) => !!r && r.mode === 'survie' && (r.score ?? 0) >= 15 },
  { id: 'survie-40', name: 'Impel Down', text: 'Atteindre 40 bonnes réponses en Survie.', rarity: 'legendaire', title: 'Évadé d’Impel Down', done: (_, r) => !!r && r.mode === 'survie' && (r.score ?? 0) >= 40 },
  { id: 'silhouette-20', name: 'Œil de lynx', text: 'Trouver les 5 personnages de Qui se cache ? du premier coup.', rarity: 'legendaire', title: 'Œil de lynx', done: (_, r) => !!r && r.mode === 'silhouette' && (r.score ?? 0) >= 20 },
  { id: 'draft-100', name: 'Recruteur d’Empereur', text: 'Recruter la plus grosse prime à chaque tour d’un Draft.', rarity: 'epique', title: 'Recruteur', done: (_, r) => !!r && r.mode === 'draft' && (r.score ?? 0) === 100 },
  { id: 'online-win', name: 'Duel en mer', text: 'Gagner une partie en ligne contre un ami.', rarity: 'commun', done: (_, r) => !!r && r.multiplayer === 'online' && r.outcome === 'win' },
  { id: 'online-10', name: 'Terreur des mers', text: 'Gagner 10 parties en ligne.', rarity: 'epique', title: 'Terreur des mers', done: (p) => p.onlineWins >= 10 },
  { id: 'games-100', name: 'Vieux loup de mer', text: 'Terminer 100 parties.', rarity: 'epique', done: (p) => played(p) >= 100 },
  { id: 'bounty-1md', name: 'Prime d’Empereur', text: 'Atteindre une prime d’un milliard de Berrys.', rarity: 'legendaire', done: (p) => p.bounty >= 1_000_000_000 },
]

export const achievementById = new Map(ACHIEVEMENTS.map((a) => [a.id, a]))
