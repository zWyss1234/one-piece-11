// Pipeline des personnages : collecte (AniList + One Piece Wiki + World Top 100), sélection
// d'environ 300 personnages canon, niveaux de difficulté, contrôles de cohérence.
//
//   npm run persos                 simulation : écrit reports/personnages-simulation.{md,json}, ne touche pas au jeu
//   npm run persos -- --apply      écrit data/personnages.json (base complète) et sa version allégée
//                                  src/data/generated/characters.json (chargée par le site)
//   options : --refresh (ignore le cache)  --offline (cache seulement)  --target=300
//
// Les réponses des API sont gardées dans .cache/characters/ (7 jours).

import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { manualCharacters, normalize, type Tag } from '../../src/data/characters'
import { AFFILIATION_TAGS, ARCS, CATEGORY_TAGS, EXCLUDE, HAKI, IGNORED_WIKI_TAGS, LEVELS, MIN_PER_SAGA, MIN_PER_TAG, PREFILTER, RACE_FIXES, RACES, SAGAS, TAG_POOLS, TARGET, WIKI_TITLES } from './config'
import { options, stats } from './http'
import { clean, dedupe, nativeKey, parseAge, parseBounty, parseFirstChapter, parseFruits, parseHeight, parseNicknames, parseOrigin, parseParams, splitList } from './parse'
import { fetchAniList, type AniCharacter } from './sources/anilist'
import { fetchCategoryMembers, fetchCharacterList, fetchChapterArcs, fetchPages, pageUrl, resolveTitles, type WikiData } from './sources/wiki'
import { fetchWorldTop100 } from './sources/wt100'
import type { GameEntry, GeneratedCharacter, Level } from './types'
import { fruitsOf, hintsOf } from '../../src/data/characterInfo'

const args = process.argv.slice(2)
const APPLY = args.includes('--apply')
options.refresh = args.includes('--refresh')
options.offline = args.includes('--offline')
const target = Number(args.find((a) => a.startsWith('--target='))?.split('=')[1] ?? TARGET)

const ROOT = new URL('../../', import.meta.url)
const OUT_JSON = new URL('data/personnages.json', ROOT) // base complète
const OUT_GAME = new URL('src/data/generated/characters.json', ROOT) // version allégée chargée par le site
const REPORT_DIR = new URL('reports/', ROOT)

const log = (...a: unknown[]) => console.log(...a)
const warnings: string[] = []
const warn = (s: string) => warnings.push(s)

// ─── 1. Collecte ──────────────────────────────────────────────────────────────────────────

log('AniList…')
const anilist = await fetchAniList()
log(`  ${anilist.length} personnages du manga`)
log('World Top 100…')
const wt100 = await fetchWorldTop100()
log(`  ${wt100.length} personnages classés`)
log('Wiki : liste des personnages…')
const canon = await fetchCharacterList()
const canonByTitle = new Map(canon.map((c) => [c.title, c]))
log(`  ${canon.length} pages de personnages du manga`)

// ─── 2. Correspondances AniList / jeu → pages du wiki ─────────────────────────────────────

/** Clé de nom indépendante de l'ordre des mots : « Luffy Monkey » = « Monkey D. Luffy ». */
const tokenKey = (s: string) =>
  normalize(s).split(' ').filter((w) => w && w !== 'd').sort().join(' ')

const byTokens = new Map<string, string[]>()
for (const c of canon) {
  const k = tokenKey(c.title.replace(/\s*\(.*\)$/, ''))
  byTokens.set(k, [...(byTokens.get(k) ?? []), c.title])
}

const aniByTitle = new Map<string, AniCharacter>()
const aniUnmatched: AniCharacter[] = []
const pending: { ani: AniCharacter; tries: string[] }[] = []
for (const a of anilist) {
  const names = [a.full, ...a.alternative]
  const hit = names.map((n) => byTokens.get(tokenKey(n))).find((t) => t?.length === 1)?.[0]
  if (hit) link(hit, a)
  else {
    const words = a.full.split(' ')
    const reversed = words.length > 1 ? [words[words.length - 1], ...words.slice(0, -1)].join(' ') : a.full
    // Variantes de romanisation : « Raizou » → « Raizo ».
    const variants = [a.full, reversed].map((n) => n.replace(/ou\b/g, 'o').replace(/ou/g, 'o').replace(/uu/g, 'u'))
    pending.push({ ani: a, tries: dedupe([a.full, reversed, ...variants, ...a.alternative]) })
  }
}
// Les autres : on essaie le nom tel quel, à l'envers et les variantes, en suivant les redirections.
// La page trouvée n'est gardée que si c'est une fiche de personnage (vérifié à l'étape 4).
const resolved = await resolveTitles(pending.flatMap((p) => p.tries))
const lengths = new Map(canon.map((c) => [c.title, c.length]))
for (const { ani, tries } of pending) {
  const hit = tries.map((t) => resolved.get(t)).find(Boolean)
  if (hit) {
    lengths.set(hit.title, hit.length)
    link(hit.title, ani)
  } else aniUnmatched.push(ani)
}

/** Plusieurs fiches AniList pour une même page (formes, transformations) : on garde la plus populaire. */
function link(title: string, a: AniCharacter) {
  const prev = aniByTitle.get(title)
  if (prev && prev.favourites >= a.favourites) {
    warn(`Doublon AniList fusionné : « ${a.full} » (#${a.id}) → ${title}`)
    return
  }
  if (prev) warn(`Doublon AniList fusionné : « ${prev.full} » (#${prev.id}) → ${title}`)
  aniByTitle.set(title, a)
}

const manualTitles = await resolveTitles(manualCharacters.map((c) => WIKI_TITLES[c.id] ?? c.name))
const manualByTitle = new Map<string, (typeof manualCharacters)[number]>()
for (const c of manualCharacters) {
  const t = manualTitles.get(WIKI_TITLES[c.id] ?? c.name)?.title
  if (!t) warn(`Personnage du jeu sans page wiki : ${c.id} (« ${c.name} ») — ajoute-le dans WIKI_TITLES`)
  else if (manualByTitle.has(t)) warn(`Deux personnages du jeu pour la même page « ${t} » : ${manualByTitle.get(t)!.id} et ${c.id}`)
  else manualByTitle.set(t, c)
}

const wtByTitle = new Map<string, (typeof wt100)[number]>()
const wtResolved = await resolveTitles(wt100.map((w) => w.title))
for (const w of wt100) {
  const t = wtResolved.get(w.title)?.title
  if (t) wtByTitle.set(t, w)
}

// ─── 3. Premier tri, puis fiches complètes ────────────────────────────────────────────────

/** Rang centile (0 à 1) d'une valeur dans une liste ; 0 pour une valeur absente. */
function percentiles(values: Map<string, number>): (k: string) => number {
  const sorted = [...values.values()].filter((v) => v > 0).sort((a, b) => a - b)
  return (k) => {
    const v = values.get(k) ?? 0
    if (v <= 0 || sorted.length === 0) return 0
    let lo = 0
    while (lo < sorted.length && sorted[lo] < v) lo++
    return (lo + 1) / sorted.length
  }
}

const favOf = new Map([...aniByTitle].map(([t, a]) => [t, a.favourites]))
const wtOf = new Map([...wtByTitle].map(([t, w]) => [t, w.votes]))
for (const r of [...manualTitles.values(), ...wtResolved.values()]) lengths.set(r.title, r.length)
const lenOf = lengths
const pFav = percentiles(favOf)
const pWt = percentiles(wtOf)
const pLen = percentiles(lenOf)
const popularity = (t: string) => Math.max(pFav(t), pWt(t))

const pre = [...lenOf.keys()]
  .filter((t) => !EXCLUDE[t])
  .map((title) => ({ title, s: 0.5 * popularity(title) + 0.5 * pLen(title) }))
  .sort((a, b) => b.s - a.s)
// Membres des groupes trop peu fournis dans le jeu (équipage de Kid, Germa…) : voir TAG_POOLS.
const poolTitles: string[] = []
for (const cats of Object.values(TAG_POOLS)) for (const cat of cats ?? []) poolTitles.push(...(await fetchCategoryMembers(cat)))
const toFetch = dedupe([...pre.slice(0, PREFILTER).map((p) => p.title), ...manualByTitle.keys(), ...poolTitles.filter((t) => !EXCLUDE[t])])
log(`Wiki : ${toFetch.length} fiches complètes…`)
const pages = await fetchPages(toFetch)

// ─── 4. Lecture des fiches ────────────────────────────────────────────────────────────────

interface Candidate {
  title: string
  wiki: WikiData
  params: Map<string, string>
  firstChapter: number | null
  bounty: number | null
}

const rejected: { title: string; reason: string }[] = []
const candidates: Candidate[] = []
for (const title of toFetch) {
  const wiki = pages.get(title)
  if (!wiki) { rejected.push({ title, reason: 'page introuvable' }); continue }
  if (EXCLUDE[title]) { rejected.push({ title, reason: EXCLUDE[title] }); continue }
  if (/\(Zombie\)$/.test(title)) { rejected.push({ title, reason: 'forme zombie (doublon d’un autre personnage)' }); continue }
  if (wiki.categories.includes('Multiple Characters Articles')) { rejected.push({ title, reason: 'page qui regroupe plusieurs personnages' }); continue }
  if (!wiki.infobox) { rejected.push({ title, reason: 'pas de fiche de personnage (infobox)' }); continue }
  const params = parseParams(wiki.infobox)
  // Canon = apparu dans le manga. Les personnages de films et d'épisodes fillers n'ont pas de chapitre.
  const firstChapter = parseFirstChapter(params.get('first'))
  if (firstChapter === null) { rejected.push({ title, reason: 'non canon : première apparition hors manga (anime, film…)' }); continue }
  if (firstChapter === 0) { rejected.push({ title, reason: 'non canon : apparu dans le chapitre 0, lié au film Strong World' }); continue }
  candidates.push({ title, wiki, params, firstChapter, bounty: parseBounty(params.get('bounty')) })
}

const arcs = await fetchChapterArcs(dedupe(candidates.map((c) => c.firstChapter!)), new Set(Object.keys(ARCS)))
const sagaOf = (c: Candidate) => ARCS[arcs.get(c.firstChapter!) ?? '']?.saga ?? null

// Score final : popularité (AniList, World Top 100) et place dans l'histoire (longueur de la
// page du wiki, montant de la prime), à parts égales.
const pBounty = percentiles(new Map(candidates.map((c) => [c.title, c.bounty ?? 0])))
const role = (t: string) => 0.75 * pLen(t) + 0.25 * pBounty(t)
const scoreOf = new Map(candidates.map((c) => [c.title, 0.5 * popularity(c.title) + 0.5 * role(c.title)]))

// ─── 5. Sélection ─────────────────────────────────────────────────────────────────────────

const ranked = [...candidates].sort((a, b) => scoreOf.get(b.title)! - scoreOf.get(a.title)!)
const selected = ranked.slice(0, target)
const sagaCount = (list: Candidate[]) => {
  const m = new Map<string, number>(SAGAS.map((s) => [s, 0]))
  for (const c of list) { const s = sagaOf(c); if (s) m.set(s, (m.get(s) ?? 0) + 1) }
  return m
}
// Chaque saga a au moins MIN_PER_SAGA personnages : on remplace les derniers des sagas les mieux fournies.
for (const saga of SAGAS) {
  for (let guard = 0; guard < MIN_PER_SAGA; guard++) {
    const counts = sagaCount(selected)
    if ((counts.get(saga) ?? 0) >= MIN_PER_SAGA) break
    const add = ranked.find((c) => !selected.includes(c) && sagaOf(c) === saga)
    const richest = [...counts].sort((a, b) => b[1] - a[1])[0][0]
    const dropIdx = selected.findLastIndex((c) => sagaOf(c) === richest)
    if (!add || dropIdx < 0) break
    warn(`Saga « ${saga} » sous-représentée : ${add.title} remplace ${selected[dropIdx].title}`)
    selected.splice(dropIdx, 1, add)
  }
}
selected.sort((a, b) => scoreOf.get(b.title)! - scoreOf.get(a.title)!)

// Niveau = facilité à reconnaître le personnage : surtout sa popularité, un peu sa place dans l'histoire.
const recog = (t: string) => 0.65 * popularity(t) + 0.35 * pLen(t)
const byRecog = [...selected].sort((a, b) => recog(b.title) - recog(a.title))
const totalQuota = LEVELS.reduce((s, [, n]) => s + n, 0)
const levelOf = new Map<string, Level>()
{
  let i = 0
  LEVELS.forEach(([level, n], li) => {
    const count = li === LEVELS.length - 1 ? byRecog.length - i : Math.round((n / totalQuota) * byRecog.length)
    for (const c of byRecog.slice(i, i + count)) levelOf.set(c.title, level)
    i += count
  })
}

// ─── 6. Fiches au format du jeu ───────────────────────────────────────────────────────────

const previous: GeneratedCharacter[] = existsSync(OUT_JSON) ? JSON.parse(readFileSync(OUT_JSON, 'utf8')) : []
const previousId = new Map(previous.map((p) => [p.wikiTitle, p.id]))
const takenIds = new Set(manualCharacters.map((c) => c.id))
const slug = (s: string) => normalize(s).replace(/ /g, '-')
const today = new Date().toISOString().slice(0, 10)

function makeId(title: string, name: string): string {
  const manual = manualByTitle.get(title)
  if (manual) return manual.id
  const prev = previousId.get(title)
  if (prev && !takenIds.has(prev)) { takenIds.add(prev); return prev }
  let id = slug(name)
  for (let n = 2; takenIds.has(id); n++) id = `${slug(name)}-${n}`
  takenIds.add(id)
  return id
}

/** Titre du wiki français → nom : « Vegapunk/Lilith » → « Lilith », « Ryuma/Forme Zombie » → « Ryuma ». */
function frenchName(fr: string | null): string | null {
  if (!fr) return null
  let s = fr.replace(/\s*\(.*\)$/, '')
  if (s.includes('/')) {
    const [base, sub] = s.split('/')
    s = /^forme/i.test(sub) ? base : sub
  }
  return s.trim() || null
}

const latin = (s: string) => /^[\p{Script=Latin}\p{N}\p{P}\p{Zs}'’-]+$/u.test(s)

/** Tags de grille déduits du wiki : catégories, affiliations, fruit, origine, prime. */
function deriveTags(c: Candidate): Tag[] {
  const p = c.params
  const manual = manualByTitle.get(c.title)
  const aff = splitList(p.get('affiliation'))
  const fruits = parseFruits(p)
  const origin = parseOrigin(p.get('origin'))
  const tags: Tag[] = []
  for (const cat of c.wiki.categories) for (const [re, tag] of CATEGORY_TAGS) if (re.test(cat)) tags.push(tag)
  for (const item of [...aff.current, ...aff.former]) {
    for (const [prefix, tag] of AFFILIATION_TAGS) if (item.toLowerCase().startsWith(prefix.toLowerCase())) tags.push(tag)
  }
  for (const f of fruits) {
    if (f.type === 'Paramecia') tags.push('paramecia')
    else if (f.type === 'Logia') tags.push('logia')
    else if (f.type?.startsWith('Zoan')) tags.push('zoan')
  }
  if (origin.sea === 'East Blue') tags.push('east-blue')
  if (/wano/i.test(origin.place ?? '')) tags.push('wano')
  if ((c.bounty ?? 0) >= 1_000_000_000) tags.push('prime-1md')
  // « Sans fruit » n'est jamais déduit : l'absence de fruit dans l'infobox ne prouve rien.
  if (manual?.tags.includes('sans-fruit') && fruits.length === 0) tags.push('sans-fruit')

  return dedupe(tags)
}

function build(c: Candidate): GeneratedCharacter {
  const p = c.params
  const ani = aniByTitle.get(c.title)
  const wt = wtByTitle.get(c.title)
  const manual = manualByTitle.get(c.title)
  const name = frenchName(c.wiki.frTitle) ?? c.title
  const id = makeId(c.title, name)

  const jname = p.get('jname') ? clean(p.get('jname')!).split('\n')[0] : null
  // AniList donne parfois un nom partiel (« ガープ ») ou un alias : on ne signale que les noms sans rapport.
  const ak = nativeKey(ani?.native).replace(/聖|dr|jr/g, '')
  const jk = nativeKey(jname).replace(/聖|dr|jr/g, '')
  if (ak && jk && !ak.includes(jk) && !jk.includes(ak) && !(ani?.alternative ?? []).some((x) => nativeKey(x).includes(jk))) {
    warn(`Nom japonais différent entre AniList et le wiki pour ${c.title} : « ${ani.native} » / « ${jname} »`)
  }

  // Autres noms : un nom court pour les grilles, le nom anglais, les surnoms, puis le romaji.
  const words = name.split(' ')
  const short = name.length > 14 && words.length > 1 ? words[words.length - 1] : null
  const aliases = dedupe(
    [short, c.title.replace(/\s*\(.*\)$/, ''), ...(ani?.alternative ?? []), ...parseNicknames(p), p.get('rname') ? clean(p.get('rname')!).split('\n')[0] : null]
      .filter((a): a is string => !!a && latin(a) && a.length <= 40),
  ).filter((a, i, all) => normalize(a) !== normalize(name) && all.findIndex((b) => normalize(b) === normalize(a)) === i)

  const aff = splitList(p.get('affiliation'))
  const occ = splitList(p.get('occupation'))
  const fruits = parseFruits(p)
  const hakiTypes = dedupe(c.wiki.categories.map((cat) => HAKI[cat]).filter(Boolean))
  const races = dedupe(c.wiki.categories.map((cat) => RACES[cat]).filter(Boolean))
  const origin = parseOrigin(p.get('origin'))
  const arc = arcs.get(c.firstChapter!)

  const race = RACE_FIXES[id] ?? (races.length ? races.join(' / ') : null)
  const tags = deriveTags(c)
  if (race?.includes('Géant') && !tags.includes('geant')) tags.push('geant')

  const sources = [pageUrl(c.title)]
  if (c.wiki.frTitle) sources.push(`https://onepiece.fandom.com/fr/wiki/${encodeURIComponent(c.wiki.frTitle.replace(/ /g, '_'))}`)
  if (ani) sources.push(`https://anilist.co/character/${ani.id}`)
  if (wt) sources.push(pageUrl('Popularity Polls'))
  if (manual?.tags.includes('sans-fruit')) sources.push('saisie manuelle vérifiée (absence de fruit)')

  return {
    id,
    name,
    nameSource: c.wiki.frTitle ? 'wiki-fr' : 'wiki-en',
    wikiTitle: c.title,
    originalName: jname,
    romanizedName: p.get('rname') ? clean(p.get('rname')!).split('\n')[0] : null,
    aliases,
    gender: canonByTitle.get(c.title)?.gender ?? null,
    age: parseAge(p.get('age')) ?? parseAge(p.get('age2')), // age2 : âge au décès
    height: parseHeight(p.get('height')),
    race,
    affiliations: aff.current,
    formerAffiliations: aff.former,
    occupations: dedupe([...occ.current, ...occ.former.map((o) => `${o} (ancien)`)]),
    devilFruit: {
      status: fruits.length ? 'oui' : manual?.tags.includes('sans-fruit') ? 'aucun' : 'inconnu',
      fruits,
    },
    haki: { status: hakiTypes.length ? 'oui' : 'inconnu', types: hakiTypes },
    bounty: { status: c.bounty !== null ? 'oui' : 'inconnu', amount: c.bounty },
    origin,
    firstAppearance: { chapter: c.firstChapter, arc: arc ? (ARCS[arc]?.fr ?? arc) : null, saga: sagaOf(c) },
    status: c.wiki.categories.includes('Deceased Characters') ? 'décédé' : null,
    difficulty: levelOf.get(c.title)!,
    popularity: {
      score: Math.round(scoreOf.get(c.title)! * 1000) / 10,
      anilistFavourites: ani?.favourites ?? null,
      worldTop100Rank: wt?.rank ?? null,
      worldTop100Votes: wt?.votes ?? null,
    },
    tags,
    image: c.wiki.image,
    sources,
    updatedAt: today,
  }
}

const result = selected.map(build)

// Critères trop rares : on complète avec les membres canon les mieux classés (hors des 300).
const extras: string[] = []
{
  const count = (tag: Tag) =>
    manualCharacters.filter((m) => m.tags.includes(tag)).length + result.filter((r) => !manualByTitle.has(r.wikiTitle) && r.tags.includes(tag)).length
  const inGame = new Set([...result.map((r) => r.wikiTitle), ...manualByTitle.keys()])
  for (const tag of Object.keys(TAG_POOLS) as Tag[]) {
    const pool = ranked.filter((c) => !inGame.has(c.title) && c.wiki.image && deriveTags(c).includes(tag))
    for (const c of pool) {
      if (count(tag) >= MIN_PER_TAG) break
      const minRecog = (l: Level) => Math.min(...selected.filter((s) => levelOf.get(s.title) === l).map((s) => recog(s.title)))
      levelOf.set(c.title, LEVELS.map(([l]) => l).find((l) => recog(c.title) >= minRecog(l)) ?? 'expert')
      result.push(build(c))
      inGame.add(c.title)
      extras.push(`${c.title} (${tag})`)
    }
    if (count(tag) < MIN_PER_TAG) warn(`Critère « ${tag} » : seulement ${count(tag)} personnages, pas assez de candidats canon`)
  }
}

// Personnages saisis à la main hors sélection : on écrit aussi leur fiche, pour qu'ils aient des
// indices et les critères déduits (genre, Haki, origine…) comme les autres.
const keptManual: string[] = []
{
  const minRecog = (l: Level) => Math.min(...selected.filter((s) => levelOf.get(s.title) === l).map((s) => recog(s.title)))
  const done = new Set(result.map((r) => r.wikiTitle))
  for (const c of ranked) {
    if (done.has(c.title) || !manualByTitle.has(c.title)) continue
    levelOf.set(c.title, LEVELS.map(([l]) => l).find((l) => recog(c.title) >= minRecog(l)) ?? 'expert')
    result.push(build(c))
    keptManual.push(manualByTitle.get(c.title)!.id)
  }
}

// Un alias qui est le nom d'un autre personnage (Yamato s'est fait appeler « Kozuki Oden ») sèmerait
// la confusion dans la recherche : on le retire.
{
  const owner = new Map<string, string>()
  for (const c of manualCharacters) owner.set(normalize(c.name), c.id)
  for (const r of result) for (const n of [r.name, r.wikiTitle]) if (!owner.has(normalize(n))) owner.set(normalize(n), r.id)
  for (const r of result) {
    const before = r.aliases.length
    r.aliases = r.aliases.filter((a) => (owner.get(normalize(a)) ?? r.id) === r.id)
    if (r.aliases.length < before) warn(`Alias retiré(s) de ${r.name} : nom(s) d'un autre personnage`)
  }
}

// ─── 7. Contrôles de cohérence ────────────────────────────────────────────────────────────

const checks: string[] = []
{
  // Doublons de nom entre tous les personnages du jeu (saisis + ajoutés).
  const added = result.filter((r) => !manualByTitle.has(r.wikiTitle))
  const all = [...manualCharacters.map((c) => ({ id: c.id, names: [c.name, ...(c.aliases ?? [])] })), ...added.map((r) => ({ id: r.id, names: [r.name] }))]
  const seen = new Map<string, string>()
  for (const { id, names } of all) {
    const n = normalize(names[0])
    if (seen.has(n) && seen.get(n) !== id) checks.push(`Nom en double : « ${names[0]} » (${seen.get(n)} et ${id})`)
    seen.set(n, id)
  }
  const ids = new Set<string>()
  for (const r of result) {
    if (ids.has(r.id)) checks.push(`Identifiant en double : ${r.id}`)
    ids.add(r.id)
    if (!r.image) checks.push(`Sans image : ${r.name}`)
    if (r.nameSource === 'wiki-en') checks.push(`Pas de nom français trouvé, nom anglais gardé : ${r.name}`)
    if (!r.firstAppearance.saga) checks.push(`Arc inconnu pour ${r.name} (chapitre ${r.firstAppearance.chapter})`)
    if (r.age !== null && (r.age < 0 || r.age > 1000)) checks.push(`Âge suspect pour ${r.name} : ${r.age}`)
    if (r.height !== null && (r.height < 10 || r.height > 200_000)) checks.push(`Taille suspecte pour ${r.name} : ${r.height} cm`)
  }
}

// Tags saisis à la main comparés à ceux déduits du wiki (pour les tags que le wiki sait déduire).
const DERIVABLE = new Set<Tag>(CATEGORY_TAGS.map(([, t]) => t).concat(['paramecia', 'zoan', 'logia', 'east-blue', 'wano', 'prime-1md']))
const tagConflicts: string[] = []
for (const r of result) {
  const manual = manualByTitle.get(r.wikiTitle)
  if (!manual) continue
  const onlyManual = manual.tags.filter((t) => DERIVABLE.has(t) && !r.tags.includes(t))
  const onlyWiki = r.tags.filter(
    (t) => !manual.tags.includes(t) && !IGNORED_WIKI_TAGS[manual.id]?.includes(t) && !(t === 'grande-flotte' && manual.tags.includes('chapeau')),
  )
  if (onlyManual.length || onlyWiki.length) {
    tagConflicts.push(`${manual.id.padEnd(16)} saisi seulement : ${onlyManual.join(', ') || '—'} · wiki seulement : ${onlyWiki.join(', ') || '—'}`)
  }
}

const notSelectedManual = [...manualByTitle].filter(([t]) => !result.some((r) => r.wikiTitle === t)).map(([, c]) => c.id)
const prevTitles = new Set(previous.map((p) => p.wikiTitle))
const newTitles = new Set(result.map((r) => r.wikiTitle))
const addedSincePrevious = result.filter((r) => !prevTitles.has(r.wikiTitle)).map((r) => r.name)
const removedSincePrevious = previous.filter((p) => !newTitles.has(p.wikiTitle)).map((p) => p.name)

// ─── 8. Rapport ───────────────────────────────────────────────────────────────────────────

const levelCounts = Object.fromEntries(LEVELS.map(([l]) => [l, result.filter((r) => r.difficulty === l).length]))
const sagaCounts = sagaCount(selected)
const known = (f: (r: GeneratedCharacter) => boolean) => `${result.filter(f).length}/${result.length}`
const md: string[] = [
  `# Personnages — ${APPLY ? 'application' : 'simulation'} du ${today}`,
  '',
  `Sources : AniList (${anilist.length} personnages du manga, ${aniByTitle.size} reliés au wiki), World Top 100 (${wtByTitle.size}), One Piece Wiki (${canon.length} personnages classés par genre).`,
  `Sélection : **${result.length}** personnages · déjà dans le jeu : ${result.filter((r) => manualByTitle.has(r.wikiTitle)).length} · nouveaux : ${result.filter((r) => !manualByTitle.has(r.wikiTitle)).length}.`,
  `Le jeu contiendra ${manualCharacters.length + result.filter((r) => !manualByTitle.has(r.wikiTitle)).length} personnages (les ${notSelectedManual.length} saisis à la main hors sélection sont conservés).`,
  '',
  '## Niveaux',
  ...Object.entries(levelCounts).map(([l, n]) => `- ${l} : ${n}`),
  '',
  '## Sagas (première apparition)',
  ...[...sagaCounts].map(([s, n]) => `- ${s} : ${n}`),
  '',
  '## Champs renseignés',
  `- nom français : ${known((r) => r.nameSource === 'wiki-fr')} · nom japonais : ${known((r) => !!r.originalName)} · image : ${known((r) => !!r.image)}`,
  `- âge : ${known((r) => r.age !== null)} · taille : ${known((r) => r.height !== null)} · peuple : ${known((r) => !!r.race)} · décès confirmé : ${known((r) => r.status === 'décédé')}`,
  `- fruit confirmé : ${known((r) => r.devilFruit.status === 'oui')} · sans fruit confirmé : ${known((r) => r.devilFruit.status === 'aucun')} · haki connu : ${known((r) => r.haki.status === 'oui')} · prime connue : ${known((r) => r.bounty.status === 'oui')}`,
  `- origine (mer) : ${known((r) => !!r.origin.sea)} · affiliation : ${known((r) => r.affiliations.length > 0)}`,
  '',
  '## Sélection',
  '| # | Nom | Niveau | Score | Favoris AniList | WT100 | 1re apparition | Fruit | Prime |',
  '|---|---|---|---|---|---|---|---|---|',
  ...result.map((r, i) => `| ${i + 1} | ${r.name}${manualByTitle.has(r.wikiTitle) ? '' : ' 🆕'} | ${r.difficulty} | ${r.popularity.score} | ${r.popularity.anilistFavourites ?? '—'} | ${r.popularity.worldTop100Rank ?? '—'} | ch. ${r.firstAppearance.chapter} (${r.firstAppearance.arc ?? '?'}) | ${r.devilFruit.fruits.map((f) => f.type ?? '?').join(', ') || r.devilFruit.status} | ${r.bounty.amount?.toLocaleString('fr-FR') ?? '—'} |`),
  '',
  `## Saisis à la main hors sélection, fiche écrite quand même (${keptManual.length})`,
  keptManual.join(', ') || '—',
  '',
  `## Ajoutés pour compléter des critères rares (${extras.length}, hors des ${target})`,
  extras.join(', ') || '—',
  '',
  `## Changements depuis le dernier fichier (${previous.length} personnages)`,
  `- ajoutés (${addedSincePrevious.length}) : ${addedSincePrevious.join(', ') || '—'}`,
  `- retirés (${removedSincePrevious.length}) : ${removedSincePrevious.join(', ') || '—'}`,
  '',
  `## Personnages du jeu hors sélection (${notSelectedManual.length}, conservés)`,
  notSelectedManual.join(', ') || '—',
  '',
  `## Contrôles de cohérence (${checks.length})`,
  ...checks.map((c) => `- ${c}`),
  '',
  `## Tags saisis à la main ≠ wiki (${tagConflicts.length}) — « saisi seulement » : non confirmé par le wiki, gardé ; « wiki seulement » : à vérifier`,
  '```',
  ...tagConflicts,
  '```',
  '',
  `## Avertissements (${warnings.length})`,
  ...warnings.map((w) => `- ${w}`),
  '',
  `## Écartés (${rejected.length})`,
  ...rejected.map((r) => `- ${r.title} : ${r.reason}`),
  '',
  `## AniList sans page wiki trouvée (${aniUnmatched.length})`,
  aniUnmatched.map((a) => `${a.full} (${a.favourites})`).join(', ') || '—',
]

mkdirSync(REPORT_DIR, { recursive: true })
writeFileSync(new URL('personnages-simulation.md', REPORT_DIR), md.join('\n') + '\n')
writeFileSync(new URL('personnages-simulation.json', REPORT_DIR), JSON.stringify(result, null, 1) + '\n')
if (APPLY) {
  mkdirSync(new URL('.', OUT_JSON), { recursive: true })
  writeFileSync(OUT_JSON, JSON.stringify(result, null, 1) + '\n')
  const game: GameEntry[] = result.map((r) => ({ id: r.id, name: r.name, aliases: r.aliases, tags: r.tags, image: r.image, difficulty: r.difficulty, hints: hintsOf(r) }))
  writeFileSync(OUT_GAME, JSON.stringify(game) + '\n')
  writeFileSync(new URL('fruits.json', OUT_GAME), JSON.stringify(fruitsOf(result)) + '\n')
}

log('')
log(`${result.length} personnages sélectionnés (${Object.entries(levelCounts).map(([l, n]) => `${l} ${n}`).join(', ')})`)
log(`${result.filter((r) => !manualByTitle.has(r.wikiTitle)).length} nouveaux, ${checks.length} alertes, ${tagConflicts.length} écarts de tags, ${warnings.length} avertissements`)
log(`Requêtes : ${stats.network} réseau, ${stats.cached} depuis le cache, ${stats.retries} nouvelles tentatives`)
log(`Rapport : reports/personnages-simulation.md`)
log(APPLY ? 'Écrit : data/personnages.json, src/data/generated/characters.json et fruits.json' : 'Simulation : le jeu n’a pas été modifié (ajoute --apply pour écrire).')
