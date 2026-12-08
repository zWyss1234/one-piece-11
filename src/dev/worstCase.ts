// Données « pire cas » pour vérifier que l'écran de jeu tient le coup.
// Utilisé seulement en local (npm run dev) avec ?data=worst ou ?data=fin : jamais dans le site en ligne.

import type { MorpionState } from '../games/morpion/engine'

const base: MorpionState = {
  // Les critères les plus longs.
  rows: ['corsaire', 'yonko', 'marine'],
  cols: ['chapeau', 'barbe-blanche', 'prime-1md'],
  cells: [
    { owner: 'X', characterId: 'law' }, // « Trafalgar D. Water Law »
    { owner: 'O', characterId: 'doflamingo' },
    { owner: null },
    { owner: null },
    { owner: 'O', characterId: 'rosinante' },
    { owner: 'X', characterId: 'whitebeard' },
    { owner: 'X', characterId: 'nami' }, // nom très court
    { owner: null },
    { owner: 'O', characterId: 'big-mom' },
  ],
  turn: 'O',
  turnId: 7,
  starter: 'X',
  winner: null,
  winLine: null,
  used: ['law', 'doflamingo', 'rosinante', 'whitebeard', 'nami', 'big-mom'],
  last: { kind: 'wrong', by: 'X', cell: 2, characterId: 'rosinante' }, // le message le plus long
  // Pseudos à la limite de 20 caractères, avec accents et emoji.
  names: { X: 'Aleksandra Wiśniewsk', O: '🏴‍☠️ Capitaine Zorro' },
  score: { X: 12, O: 9 },
}

export const worstCase: Record<string, MorpionState> = {
  worst: base,
  fin: {
    ...base,
    cells: base.cells.map((c, i) => (i === 7 ? { owner: 'X', characterId: 'buggy' } : c)),
    winner: 'draw',
    last: { kind: 'ok', by: 'X', cell: 7, characterId: 'buggy' },
  },
}
