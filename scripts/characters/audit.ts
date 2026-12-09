// Audit de la base : chaque personnage du jeu et chaque critère croisés entre le wiki anglais et le
// wiki français (fiche « Char box » et catégories). À relancer après chaque mise à jour de la base.
//
//   npm run audit                 rapport dans reports/audit-wikis.md
//   npm run audit -- --refresh    re-télécharge les pages (sinon cache de 7 jours, .cache/characters/)
//
// Échoue (code 1) quand les deux wikis sont d'accord entre eux mais pas avec le jeu, sauf écart
// volontaire listé dans KNOWN. Les désaccords d'un seul wiki sont listés à part, pour information.
// Pour corriger : src/data/fixes.ts (ou les fiches saisies à la main dans src/data/characters.ts).

import { mkdirSync, writeFileSync } from 'node:fs'
import { characters, type Tag } from '../../src/data/characters'
import { ALL_TAGS, CRITERIA } from '../../src/core/criteria'
import personnages from '../../data/personnages.json'
import { fetchJson, options } from './http'

options.refresh = process.argv.includes('--refresh')

/** Écarts volontaires (personnage:critère), avec la raison. */
const KNOWN: Record<string, string> = {
  'vivi:chapeau': 'Vivi n’a jamais rejoint l’équipage.',
  'luffy:grande-flotte': 'Le critère vise les équipages alliés, pas le Chapeau de paille.',
  'zephyr:decede': 'Sa mort n’existe que dans le film Z (hors manga).',
  'ryuma:epeiste': 'Légendaire épéiste ; les catégories des deux wikis l’oublient.',
  'chiffon:big-mom': 'Fille de Big Mom et ancienne ministre de Totto Land.',
  'yamato:wano': 'Les wikis donnent une origine inconnue ; il a grandi à Wano.',
  'momonosuke:wano': 'Né sur le Moby Dick selon les wikis, héritier de Wano.',
  'hiyori:wano': 'Née sur le Moby Dick selon les wikis, princesse de Wano.',
  'dragon:sans-fruit': 'Pouvoirs encore inconnus.',
  'xebec:sans-fruit': 'Pouvoirs encore inconnus.',
  'gaban:sans-fruit': 'Pouvoirs encore inconnus.',
  'saint-figarland-shamrock:sans-fruit': 'Pouvoirs encore inconnus.',
}

type Yes = boolean | null // null : page ou fiche introuvable
interface Page { title: string; text: string; cats: string[] }
interface RawPage { title: string; missing?: boolean; revisions?: { slots: { main: { content: string } } }[]; categories?: { title: string }[] }
interface Raw { continue?: Record<string, string>; query?: { pages?: RawPage[]; redirects?: { from: string; to: string }[]; normalized?: { from: string; to: string }[] } }

const EN = 'https://onepiece.fandom.com/api.php'
const FR = 'https://onepiece.fandom.com/fr/api.php'

/** Pages (texte + catégories) par titre demandé, redirections suivies. */
async function pages(api: string, titles: string[]): Promise<Map<string, Page>> {
  const out = new Map<string, Page>()
  const unique = [...new Set(titles)]
  for (let i = 0; i < unique.length; i += 50) {
    const batch = unique.slice(i, i + 50)
    const got = new Map<string, Page>()
    const alias = new Map<string, string>()
    let cont: Record<string, string> = {}
    for (let n = 0; n < 50; n++) {
      const qs = new URLSearchParams({ action: 'query', format: 'json', formatversion: '2', titles: batch.join('|'), prop: 'revisions|categories', rvprop: 'content', rvslots: 'main', cllimit: 'max', redirects: '1', ...cont })
      const d = await fetchJson<Raw>('wiki', `${api}?${qs}`)
      for (const r of [...(d.query?.normalized ?? []), ...(d.query?.redirects ?? [])]) alias.set(r.from, r.to)
      for (const p of d.query?.pages ?? []) {
        if (p.missing) continue
        const g = got.get(p.title) ?? { title: p.title, text: '', cats: [] }
        g.text ||= p.revisions?.[0]?.slots.main.content ?? ''
        g.cats.push(...(p.categories ?? []).map((c) => c.title))
        got.set(p.title, g)
      }
      if (!d.continue) break
      cont = d.continue
    }
    for (const t of batch) {
      let cur = t
      for (let hop = 0; hop < 4 && alias.has(cur); hop++) cur = alias.get(cur)!
      const p = got.get(cur)
      if (p) out.set(t, p)
    }
  }
  return out
}

/** Paramètres de la fiche « Char box » (premier niveau seulement). */
function box(text: string): Record<string, string> | null {
  const m = /\{\{\s*char[ _]box\s*(\||\n)/i.exec(text)
  if (!m) return null
  const params: Record<string, string> = {}
  const parts: string[] = []
  let depth = 1
  let cur = ''
  let j = m.index + 2
  while (j < text.length && depth) {
    const two = text.slice(j, j + 2)
    if (two === '{{' || two === '[[') { depth++; cur += two; j += 2; continue }
    if (two === '}}' || two === ']]') {
      depth--
      if (!depth) break
      cur += two; j += 2; continue
    }
    if (text[j] === '|' && depth === 1) { parts.push(cur); cur = ''; j++; continue }
    cur += text[j++]
  }
  parts.push(cur)
  for (const p of parts.slice(1)) {
    const i = p.indexOf('=')
    if (i > 0) params[p.slice(0, i).trim().toLowerCase()] = p.slice(i + 1).trim()
  }
  return params
}

const clean = (v = '') =>
  v.replace(/<ref[^>]*\/>/g, '').replace(/<ref[\s\S]*?<\/ref>/g, '').replace(/\{\{Qref[^{}]*\}\}/gi, '').replace(/\[\[(?:[^|\]]*\|)?([^\]]*)\]\]/g, '$1')

function bounty(v = ''): number | null {
  const ns = [...clean(v).matchAll(/\d{1,3}(?:[.,\s]\d{3})+|\d+/g)].map((m) => Number(m[0].replace(/[.,\s]/g, ''))).filter((n) => n >= 1000)
  return ns.length ? Math.max(...ns) : null
}

/** Chapitre de première apparition (les simples mentions ne comptent pas). */
function chapter(v = ''): number | null {
  const ns: number[] = []
  for (const part of clean(v).split(/[;\n]|<br\s*\/?>/)) {
    if (/mention/i.test(part)) continue
    for (const m of part.matchAll(/(?:Chapter|Chapitre)\s*(\d+)/g)) ns.push(Number(m[1]))
  }
  return ns.length ? Math.min(...ns) : null
}

// Critère → [motif anglais, motif français]. « cat: » : cherché dans les catégories seulement.
const PATTERNS: Partial<Record<Tag, [RegExp, RegExp, 'cat'?]>> = {
  chapeau: [/Straw Hat Pirates/, /Équipage du Chapeau de Paille/],
  roger: [/Roger Pirates/, /Équipage de Roger/],
  'barbe-blanche': [/Whitebeard Pirates/, /Équipage de Barbe Blanche/],
  'big-mom': [/Big Mom Pirates/, /Équipage de Big Mom/],
  kaido: [/Beasts Pirates/, /Équipage (aux|des) Cent Bêtes/],
  'barbe-noire': [/Blackbeard Pirates/, /Équipage de Barbe Noire/],
  roux: [/Red Hair Pirates/, /Équipage du Roux/],
  heart: [/Heart Pirates/, /Équipage du Heart/],
  kid: [/Kid Pirates/, /Équipage de Kid/],
  donquixote: [/Donquixote (Pirates(?! Slaves)|Family)/, /(Famille|Équipage) (de )?Don ?Quichotte/],
  baroque: [/Baroque Works/, /Baroque Works/],
  cp9: [/\bCP9\b/, /\bCP9\b/],
  marine: [/(?<!Neo )\bMarines\b(?! Prisoner)/, /(?<!Néo[ -])\bMarines?\b(?! ?Ford)(?! Non-Canon)(?! \(Live)/],
  revo: [/Revolutionary Army|Revolutionaries/, /Armée Révolutionnaire|Révolutionnaires/],
  'cross-guild': [/Cross Guild/, /Cross Guild/],
  rocks: [/Rocks Pirates/, /Équipage de Rocks|Pirates de Rocks/],
  vinsmoke: [/Vinsmoke Family/, /Famille Vinsmoke/],
  soleil: [/Sun Pirates/, /Pirates du Soleil|Équipage du Soleil/],
  'grande-flotte': [/Straw Hat Grand Fleet/, /Grande Flotte du Chapeau de Paille/],
  corsaire: [/Seven Warlords of the Sea|Warlord/, /Grands? Corsaires?/],
  yonko: [/Four Emperors|(?<!Underworld)(?<!Flame) Emperor(?! of the Underworld)/, /Quatre Empereurs|Empereur(?! de la [Pp]ègre)/],
  'pire-generation': [/Worst Generation/, /Pire Génération|Supernova/],
  geant: [/Category:(Part-Ancient |Ancient )?Giants\b/, /Catégorie:Géants/, 'cat'],
  'homme-poisson': [/Category:(Fish-Men|Merfolk|Mermaids|Mermen|Fish-Man Hybrids)\b/, /Catégorie:(Hommes-[Pp]oissons|Sirènes|Tritons|Semi-Tritons)/, 'cat'],
  mink: [/Category:Mink/, /Catégorie:Minkmens/, 'cat'],
  epeiste: [/Category:Swordsmen/, /Catégorie:Épéistes/, 'cat'],
  'haki-rois': [/Category:Supreme King Haki/, /Catégorie:Utilisateurs du (fluide royal|Haki des rois)/, 'cat'],
  'haki-armement': [/Category:Armament Haki/, /Catégorie:Utilisateurs du (fluide offensif|Haki de l'armement)/, 'cat'],
  'haki-observation': [/Category:Observation Haki/, /Catégorie:Utilisateurs du (fluide perceptif|Haki de l'observation)/, 'cat'],
  femme: [/Category:Female Characters/, /Catégorie:Personnages Féminins/, 'cat'],
}

/** Ce que dit une page pour chaque critère (null : la page n'a pas de fiche). */
function signals(p: Page | undefined, fr: boolean): Partial<Record<Tag, Yes>> | null {
  if (!p) return null
  const b = box(p.text)
  const g = (k: string) => clean(b?.[k])
  const cats = p.cats.join('\n')
  const org = [g('affiliation'), g('occupation'), g(fr ? 'épithète' : 'epithet'), cats].join('\n')
  const s: Partial<Record<Tag, Yes>> = {}
  for (const [tag, [en, frRe, where]] of Object.entries(PATTERNS) as [Tag, [RegExp, RegExp, 'cat'?]][]) {
    s[tag] = (fr ? frRe : en).test(where === 'cat' ? cats : org)
  }
  if (!b) return s
  const origin = g(fr ? 'origine' : 'origin')
  s['east-blue'] = origin.includes('East Blue')
  s['north-blue'] = origin.includes('North Blue')
  s['south-blue'] = origin.includes('South Blue')
  s['west-blue'] = origin.includes('West Blue')
  s.wano = /Wano|Pays des Wa/.test(origin)
  const dfType = g('dftype') + ' ' + g('df2type')
  const fruit = !!(g('dfname') || g('dfnom') || dfType.trim() || /Devil Fruit Users|Fruits du Démon|Utilisateurs de (Paramecia|Zoan|Logia|Smile)/.test(cats))
  s.paramecia = /Paramecia/.test(dfType + cats)
  s.zoan = /Zoan/.test(dfType + cats)
  s.logia = /Logia/.test(dfType + cats)
  s['sans-fruit'] = !fruit
  const status = (fr ? g('statut') || clean(b.Statut) : g('status')).trim().toLowerCase()
  s.decede = /(?<!Non-Canon )Deceased Characters|Personnages Décédés/.test(cats) || status === '2' || status === 'deceased' || status.startsWith('décédé')
  const bty = bounty(b[fr ? 'prime' : 'bounty'])
  s['prime-1md'] = (bty ?? 0) >= 1_000_000_000
  s['prime-500m'] = (bty ?? 0) >= 500_000_000
  const ch = chapter(b[fr ? 'première' : 'first'])
  s['apres-ellipse'] = ch !== null && ch >= 598
  return s
}

/** Ajoute la fiche des pages qui l'incluent par un modèle (ex. {{Monkey D. Luffy}}, {{… Tabs Top}}). */
async function withTemplates(api: string, prefix: string, ps: Map<string, Page>) {
  const need = new Map<string, Page[]>()
  for (const p of ps.values()) {
    if (box(p.text)) continue
    for (const m of p.text.slice(0, 400).matchAll(/\{\{([^{}|]+)\}\}/g)) {
      const t = m[1].trim()
      if (/^(spoil|construction|citation|stub)$/i.test(t)) continue
      need.set(prefix + t, [...(need.get(prefix + t) ?? []), p])
    }
  }
  const tpl = await pages(api, [...need.keys()])
  for (const [t, list] of need) {
    const got = tpl.get(t)
    if (got && box(got.text)) for (const p of list) p.text = got.text + '\n' + p.text
  }
}

const base = new Map((personnages as { id: string; wikiTitle: string; sources: string[] }[]).map((p) => [p.id, p]))
const titles = (id: string, name: string): [string, string | null] => {
  const p = base.get(id)
  if (!p) return [name, name]
  const fr = p.sources.find((s) => s.includes('/fr/wiki/'))
  return [p.wikiTitle, fr ? decodeURIComponent(fr.split('/fr/wiki/')[1]).replace(/_/g, ' ') : null]
}

const list = characters.map((c) => ({ c, t: titles(c.id, c.name) }))
console.log(`Audit de ${list.length} personnages × ${ALL_TAGS.length} critères…`)
const en = await pages(EN, list.map((x) => x.t[0]))
const fr = await pages(FR, list.flatMap((x) => (x.t[1] ? [x.t[1]] : [])))
await withTemplates(EN, 'Template:', en)
await withTemplates(FR, 'Modèle:', fr)

const strong: string[] = []
const weak: string[] = []
const known: string[] = []
let missing = 0
for (const { c, t } of list) {
  const se = signals(en.get(t[0]), false)
  const sf = signals(t[1] ? fr.get(t[1]) : undefined, true)
  if (!se || !sf) missing++
  for (const tag of ALL_TAGS) {
    const game = c.tags.includes(tag)
    const e = se?.[tag] ?? null
    const f = sf?.[tag] ?? null
    if (e === null && f === null) continue
    const line = `${c.name} (\`${c.id}\`) · ${CRITERIA[tag]} : jeu ${game ? 'oui' : 'non'}, wiki anglais ${e === null ? '?' : e ? 'oui' : 'non'}, wiki français ${f === null ? '?' : f ? 'oui' : 'non'}`
    if (e !== null && f !== null && e === f && e !== game) {
      const why = KNOWN[`${c.id}:${tag}`]
      if (why) known.push(`${line} — ${why}`)
      else strong.push(line)
    } else if ((e !== null && e !== game) || (f !== null && f !== game)) {
      if (!KNOWN[`${c.id}:${tag}`]) weak.push(line)
    }
  }
}

const md = [
  `# Audit de la base (wikis anglais et français) — ${new Date().toISOString().slice(0, 10)}`,
  '',
  `${list.length} personnages, ${ALL_TAGS.length} critères. Pages introuvables sur un des deux wikis : ${missing}.`,
  '',
  `## À corriger : les deux wikis contredisent le jeu (${strong.length})`,
  ...(strong.length ? strong.map((l) => `- ${l}`) : ['Aucun.']),
  '',
  `## Écarts volontaires (${known.length})`,
  ...known.map((l) => `- ${l}`),
  '',
  `## Un seul wiki contredit le jeu, à vérifier au cas par cas (${weak.length})`,
  'Souvent une catégorie oubliée par un des wikis, ou un mot du wiki français mal reconnu.',
  ...weak.map((l) => `- ${l}`),
  '',
].join('\n')
mkdirSync('reports', { recursive: true })
writeFileSync('reports/audit-wikis.md', md)
console.log(`À corriger : ${strong.length} · écarts volontaires : ${known.length} · un seul wiki : ${weak.length}`)
console.log('Rapport : reports/audit-wikis.md')
if (strong.length) process.exitCode = 1
