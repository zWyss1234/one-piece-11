// Réponses de la grille du jour, calculées avec le vrai moteur (lancé par tsx : imports JSON).
import { newGrille } from '../../src/games/grille/engine'
import { characterById, characters } from '../../src/data/characters'
import { dayKey } from '../../src/core/day'

const grid = newGrille(dayKey())
const ok = (i: number) => characters.filter((c) => c.tags.includes(grid.rows[Math.floor(i / 3)]) && c.tags.includes(grid.cols[i % 3])).map((c) => c.id)
// Nom sans ambiguïté dans la recherche (« King » trouverait aussi d'autres personnages).
const unique = (id: string) => { const n = characterById.get(id)!.name; return characters.filter((c) => c.name.includes(n)).length === 1 }
const wrong = characters.find((c) => c.hints && c.image && unique(c.id) && !ok(0).includes(c.id))!
// Une réponse différente par case (recherche avec retour en arrière), noms sans ambiguïté d'abord.
const score = (id: string) => (unique(id) ? 0 : 1) + (characterById.get(id)!.image ? 0 : 1)
const options = Array.from({ length: 9 }, (_, i) => [...ok(i)].sort((a, b) => score(a) - score(b)))
const pick: string[] = []
function fill(i: number): boolean {
  if (i === 9) return true
  for (const id of options[i]) {
    if (pick.includes(id)) continue
    pick.push(id)
    if (fill(i + 1)) return true
    pick.pop()
  }
  return false
}
if (!fill(0)) throw new Error('Grille du jour sans solution complète')
const answers = pick.map((id) => characterById.get(id)!.name)
console.log(JSON.stringify({ wrong: wrong.name, answers }))
