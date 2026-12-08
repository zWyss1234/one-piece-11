// Catalogue des modes de jeu : nom, description, icône, couleur et façons d'y jouer.
import type { ModeId } from '../core/profile'
import type { IconName } from '../components/icons'

export interface ModeInfo {
  id: ModeId
  name: string
  tagline: string
  text: string
  icon: IconName
  daily: boolean
  random: boolean
  duo: boolean
}

export const MODES: ModeInfo[] = [
  { id: 'grille', name: 'Grille', tagline: '9 cases, 2 critères chacune', text: 'Trouve un personnage pour chaque croisement de critères. Seules les erreurs coûtent un essai.', icon: 'grille', daily: true, random: true, duo: false },
  { id: 'morpion', name: 'Morpion à critères', tagline: 'Aligne 3 pions en citant les bons pirates', text: 'Une grille de critères, un adversaire (un ami ou l’ordinateur), 45 secondes par tour. Pose ton pion en nommant un personnage qui convient.', icon: 'morpion', daily: false, random: false, duo: true },
  { id: 'devine', name: 'Devine le perso', tagline: 'Un mystère, des indices à chaque essai', text: 'Propose des personnages : genre, groupe, fruit, Haki, prime, taille, origine et arc te rapprochent du mystère.', icon: 'devine', daily: true, random: true, duo: true },
  { id: 'bingo', name: 'Bingo', tagline: 'Place chaque personnage tiré', text: 'Un personnage tiré à chaque tour : pose-le sur une case dont il remplit le critère. Remplis ta carte avant la fin du paquet.', icon: 'bingo', daily: true, random: true, duo: true },
  { id: 'hol', name: 'Plus ou moins', tagline: 'Prime, taille, première apparition', text: 'Deux personnages : lequel a la plus grosse prime, la plus grande taille ou est apparu le plus tard ? Enchaîne un maximum de bonnes réponses.', icon: 'hol', daily: true, random: true, duo: false },
]

export const modeInfo = (id: ModeId) => MODES.find((m) => m.id === id)!
