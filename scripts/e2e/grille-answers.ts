// Réponses de la grille du jour, calculées avec le vrai moteur (lancé par tsx : imports JSON).
import { newGrille } from '../../src/games/grille/engine'
import { characterById, characters } from '../../src/data/characters'
import { dayKey } from '../../src/core/day'

const grid = newGrille(dayKey())
const ok = (i: number) => characters.filter((c) => c.tags.includes(grid.rows[Math.floor(i / 3)]) && c.tags.includes(grid.cols[i % 3])).map((c) => c.id)
// Nom sans ambiguïté dans la recherche (« King » trouverait aussi d'autres personnages).
const unique = (id: string) => { const n = characterById.get(id)!.name; return characters.filter((c) => c.name.includes(n)).length === 1 }
const wrong = characters.find((c) => c.hints && c.image && unique(c.id) && !ok(0).includes(c.id))!
const used = new Set<string>()
const answers = Array.from({ length: 9 }, (_, i) => {
  const id = ok(i).find((x) => !used.has(x) && characterById.get(x)!.image && unique(x))!
  used.add(id)
  return characterById.get(id)!.name
})
console.log(JSON.stringify({ wrong: wrong.name, answers }))
