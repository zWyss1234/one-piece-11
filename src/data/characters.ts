// Base de personnages partagée par tous les modes de jeu.
// Pour ajouter une image : mets le fichier dans public/images/personnages/ (ex. luffy.webp)
// puis indique image: 'images/personnages/luffy.webp'. Une URL complète marche aussi.

export type FruitType = 'Paramecia' | 'Zoan' | 'Zoan mythique' | 'Logia' | 'Aucun'

export interface Character {
  id: string
  name: string
  crews: string[] // équipages / organisations, de la plus récente à la plus ancienne
  fruit: FruitType
  fruitName?: string
  haki: Array<'Observation' | 'Armement' | 'Rois'>
  bounty: number // dernière prime connue, en berrys (0 si aucune)
  origin: string // mer ou région d'origine
  firstArc: string
  image?: string
}

export const characters: Character[] = [
  {
    id: 'luffy',
    name: 'Monkey D. Luffy',
    crews: ['Équipage du Chapeau de paille'],
    fruit: 'Zoan mythique',
    fruitName: 'Hito Hito no Mi, modèle Nika',
    haki: ['Observation', 'Armement', 'Rois'],
    bounty: 3_000_000_000,
    origin: 'East Blue',
    firstArc: 'Romance Dawn',
  },
  {
    id: 'zoro',
    name: 'Roronoa Zoro',
    crews: ['Équipage du Chapeau de paille'],
    fruit: 'Aucun',
    haki: ['Observation', 'Armement', 'Rois'],
    bounty: 1_111_000_000,
    origin: 'East Blue',
    firstArc: 'Romance Dawn',
  },
  {
    id: 'law',
    name: 'Trafalgar D. Water Law',
    crews: ['Équipage du Heart'],
    fruit: 'Paramecia',
    fruitName: 'Ope Ope no Mi',
    haki: ['Observation', 'Armement'],
    bounty: 3_000_000_000,
    origin: 'North Blue',
    firstArc: 'Archipel Sabaody',
  },
]
