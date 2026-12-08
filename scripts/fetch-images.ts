// Récupère l'adresse de la photo de chaque personnage sur le wiki One Piece (onepiece.fandom.com)
// et l'écrit dans src/data/images.json. Les images ne sont pas copiées : le site les affiche depuis le wiki.
//
// Lancer : npx tsx scripts/fetch-images.ts
// Pour forcer une page du wiki précise, ajoute-la dans WIKI_TITLES ci-dessous.

import { writeFileSync } from 'node:fs'
import { characters } from '../src/data/characters'

const API = 'https://onepiece.fandom.com/api.php'
const SIZE = 400 // plus grand côté des vignettes : net sur écran Retina, même recadré en carré

// Personnages dont la page du wiki (en anglais) ne porte pas le même nom que chez nous.
const WIKI_TITLES: Record<string, string> = {
  enel: 'Enel',
  brulee: 'Charlotte Brulee',
  tamago: 'Tamago',
  king: 'Alber',
  queen: 'Queen',
  jack: 'Jack',
  morgan: 'Morgan',
  kinemon: "Kin'emon",
  'whos-who': "Who's-Who",
  speed: 'Speed',
  chu: 'Chew',
  kong: 'Kong',
  pell: 'Pell',
  leo: 'Leo',
  heat: 'Heat',
  wire: 'Wire',
  hack: 'Hack',
  'mr-5': 'Gem',
  'bon-clay': 'Bentham',
  babe: 'Babe',
  vegapunk: 'Vegapunk',
  wolf: 'Sanjuan Wolf',
  hatchan: 'Hatchan',
  kiku: 'Kikunojo',
  ryuma: 'Shimotsuki Ryuma',
  't-bone': 'T Bone',
  shirley: 'Shirley',
  'little-oars': 'Little Oars Jr.',
}

interface Page {
  title: string
  missing?: string
  thumbnail?: { source: string }
  pageimage?: string
}

async function query(titles: string[]) {
  const url = `${API}?action=query&prop=pageimages&pithumbsize=${SIZE}&redirects=1&format=json&titles=${encodeURIComponent(titles.join('|'))}`
  const res = await fetch(url, { headers: { 'User-Agent': 'one-piece-11-fan-game/1.0' } })
  const data = await res.json()
  const pages: Record<string, Page> = data.query?.pages ?? {}
  // Le wiki renvoie les titres normalisés et suit les redirections : on remonte au titre demandé.
  const back = new Map<string, string>()
  for (const n of data.query?.normalized ?? []) back.set(n.to, n.from)
  for (const r of data.query?.redirects ?? []) back.set(r.to, back.get(r.from) ?? r.from)
  const out = new Map<string, Page>()
  for (const p of Object.values(pages)) out.set(back.get(p.title) ?? p.title, p)
  return out
}

const result: Record<string, string> = {}
const report: string[] = []
const wanted = characters.map((c) => ({ c, title: WIKI_TITLES[c.id] ?? c.name }))

for (let i = 0; i < wanted.length; i += 50) {
  const batch = wanted.slice(i, i + 50)
  const pages = await query(batch.map((w) => w.title))
  for (const { c, title } of batch) {
    const p = pages.get(title)
    if (p?.thumbnail) {
      result[c.id] = p.thumbnail.source
      report.push(`${c.id.padEnd(16)} ${p.pageimage}`)
    } else report.push(`${c.id.padEnd(16)} ✗ aucune image (page « ${title} »${p?.missing !== undefined ? ' introuvable' : ''})`)
  }
}

writeFileSync(new URL('../src/data/images.json', import.meta.url), JSON.stringify(result, null, 1) + '\n')
console.log(report.join('\n'))
console.log(`\n${Object.keys(result).length}/${characters.length} personnages avec une photo`)
