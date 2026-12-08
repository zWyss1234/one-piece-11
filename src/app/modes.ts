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
  /** Trois personnages qui illustrent le mode (photos du wiki). */
  faces: [string, string, string]
}

export const MODES: ModeInfo[] = [
  { id: 'grille', name: 'Grille', tagline: '9 cases, 2 critères chacune', text: 'Trouve un personnage pour chaque croisement de critères. Seules les erreurs coûtent un essai.', icon: 'grille', daily: true, random: true, duo: false, faces: ['luffy', 'zoro', 'sanji'] },
  { id: 'morpion', name: 'Morpion à critères', tagline: 'Aligne 3 pions en citant les bons pirates', text: 'Une grille de critères, un adversaire (un ami ou l’ordinateur), 45 secondes par tour. Pose ton pion en nommant un personnage qui convient.', icon: 'morpion', daily: false, random: false, duo: true, faces: ['law', 'kid', 'luffy'] },
  { id: 'devine', name: 'Devine le perso', tagline: 'Un mystère, des indices à chaque essai', text: 'Propose des personnages : genre, groupe, fruit, Haki, prime, taille, origine, arc, race, âge et statut te rapprochent du mystère. Des indices bonus arrivent après quelques erreurs.', icon: 'devine', daily: true, random: true, duo: true, faces: ['robin', 'brook', 'franky'] },
  { id: 'bingo', name: 'Bingo', tagline: 'Place chaque personnage tiré', text: 'Un personnage tiré à chaque tour : pose-le sur une case dont il remplit le critère. Remplis ta carte avant la fin du paquet.', icon: 'bingo', daily: true, random: true, duo: true, faces: ['nami', 'usopp', 'chopper'] },
  { id: 'hol', name: 'Plus ou moins', tagline: 'Prime, taille, première apparition', text: 'Deux personnages : lequel a la plus grosse prime, la plus grande taille ou est apparu le plus tard ? Enchaîne un maximum de bonnes réponses.', icon: 'hol', daily: true, random: true, duo: false, faces: ['shanks', 'kaido', 'big-mom'] },
  { id: 'fruits', name: 'Fruits du démon', tagline: 'Un fruit, quatre pirates', text: 'Le nom d’un fruit du démon et quatre personnages qui ont tous mangé un fruit : retrouve celui qui a mangé celui-ci. 10 fruits par partie.', icon: 'fruits', daily: true, random: true, duo: false, faces: ['ace', 'doflamingo', 'crocodile'] },
  { id: 'chrono', name: 'Chronologie', tagline: 'Qui est apparu en premier ?', text: 'Remets 4 personnages dans l’ordre de leur première apparition dans le manga. 5 manches, un point par personnage bien placé.', icon: 'chrono', daily: true, random: true, duo: false, faces: ['roger', 'rayleigh', 'whitebeard'] },
  { id: 'silhouette', name: 'Qui se cache ?', tagline: 'Une photo floue qui se précise', text: 'Une photo très zoomée et floue : devine le personnage. À chaque essai raté, elle se précise. 5 personnages, 4 essais chacun.', icon: 'silhouette', daily: true, random: true, duo: false, faces: ['mihawk', 'hancock', 'enel'] },
  { id: 'draft', name: 'Draft de primes', tagline: 'Recrute l’équipage le plus recherché', text: '6 tours, 3 pirates proposés à chaque tour : recrute celui qui a la plus grosse prime. Les primes restent cachées jusqu’à la fin.', icon: 'draft', daily: true, random: true, duo: false, faces: ['teach', 'katakuri', 'marco'] },
  { id: 'survie', name: 'Survie', tagline: 'Trois vies, aucune répétition', text: 'Une question après l’autre : cite un personnage qui remplit deux critères. Chaque personnage ne sert qu’une fois ; une erreur coûte une vie.', icon: 'survie', daily: false, random: true, duo: false, faces: ['jinbe', 'yamato', 'sabo'] },
]

export const modeInfo = (id: ModeId) => MODES.find((m) => m.id === id)!
