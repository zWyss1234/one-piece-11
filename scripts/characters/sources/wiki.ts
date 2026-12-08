// One Piece Wiki (onepiece.fandom.com, API MediaWiki) : liste des personnages canon, fiches (infobox
// « Char Box »), catégories, titre de la page française (= nom français) et image.

import { fetchJson } from '../http'

export const WIKI = 'https://onepiece.fandom.com'
const API = `${WIKI}/api.php`
const BATCH = 50 // l'API accepte 50 titres par requête

export interface WikiPage {
  title: string
  pageid?: number
  missing?: boolean
  length?: number
  revisions?: { slots: { main: { content: string } } }[]
  categories?: { title: string }[]
  langlinks?: { lang: string; title: string }[]
  thumbnail?: { source: string }
}

interface QueryResult {
  pages: WikiPage[]
  redirects: { from: string; to: string }[]
  normalized: { from: string; to: string }[]
}

interface RawQuery {
  continue?: Record<string, string>
  query?: { pages?: WikiPage[]; redirects?: { from: string; to: string }[]; normalized?: { from: string; to: string }[] }
  error?: { info: string }
}

/** Requête `action=query` avec toutes ses suites (`continue`) fusionnées. */
async function query(params: Record<string, string>): Promise<QueryResult> {
  const pages = new Map<string, WikiPage>()
  const out: QueryResult = { pages: [], redirects: [], normalized: [] }
  let cont: Record<string, string> = {}
  for (let i = 0; i < 200; i++) {
    const qs = new URLSearchParams({ action: 'query', format: 'json', formatversion: '2', maxlag: '5', ...params, ...cont })
    const data = await fetchJson<RawQuery>('wiki', `${API}?${qs}`)
    if (data.error) throw new Error(`wiki : ${data.error.info}`)
    for (const p of data.query?.pages ?? []) {
      const prev = pages.get(p.title)
      if (!prev) pages.set(p.title, p)
      else {
        prev.categories = [...(prev.categories ?? []), ...(p.categories ?? [])]
        prev.langlinks = [...(prev.langlinks ?? []), ...(p.langlinks ?? [])]
        prev.revisions ??= p.revisions
        prev.thumbnail ??= p.thumbnail
        prev.length ??= p.length
      }
    }
    out.redirects.push(...(data.query?.redirects ?? []))
    out.normalized.push(...(data.query?.normalized ?? []))
    if (!data.continue) break
    cont = data.continue
  }
  out.pages = [...pages.values()]
  return out
}

/** Pour chaque titre demandé, la page réellement obtenue (après normalisation et redirection). */
function byRequestedTitle(titles: string[], r: QueryResult): Map<string, WikiPage> {
  const norm = new Map(r.normalized.map((n) => [n.from, n.to]))
  const redir = new Map(r.redirects.map((n) => [n.from, n.to]))
  const pages = new Map(r.pages.map((p) => [p.title, p]))
  const out = new Map<string, WikiPage>()
  for (const t of titles) {
    let cur = norm.get(t) ?? t
    for (let hop = 0; hop < 3 && redir.has(cur); hop++) cur = redir.get(cur)!
    const p = pages.get(cur)
    if (p) out.set(t, p)
  }
  return out
}

async function batched<T>(titles: string[], fn: (batch: string[]) => Promise<Map<string, T>>): Promise<Map<string, T>> {
  const out = new Map<string, T>()
  const unique = [...new Set(titles)]
  for (let i = 0; i < unique.length; i += BATCH) {
    for (const [k, v] of await fn(unique.slice(i, i + BATCH))) out.set(k, v)
  }
  return out
}

export interface CharacterEntry {
  title: string
  length: number
  gender: 'homme' | 'femme' | null
}

/**
 * Personnages du manga : le wiki les range dans « Male Characters » et « Female Characters »
 * (ceux des films et épisodes fillers sont dans des catégories « Non-Canon … » à part).
 * Les personnages sans genre établi (Ivankov, Bon Clay…) n'y sont pas : ils arrivent par AniList.
 */
export async function fetchCharacterList(): Promise<CharacterEntry[]> {
  const out = new Map<string, CharacterEntry>()
  for (const [cat, gender] of [['Male Characters', 'homme'], ['Female Characters', 'femme']] as const) {
    const r = await query({ generator: 'categorymembers', gcmtitle: `Category:${cat}`, gcmnamespace: '0', gcmlimit: '500', prop: 'info' })
    for (const p of r.pages) {
      if (p.missing || !p.length) continue
      const prev = out.get(p.title)
      out.set(p.title, { title: p.title, length: p.length, gender: prev ? null : gender }) // les deux : on ne tranche pas
    }
  }
  return [...out.values()]
}

/** Pages d'une catégorie (espace principal seulement). */
export async function fetchCategoryMembers(category: string): Promise<string[]> {
  const r = await query({ generator: 'categorymembers', gcmtitle: `Category:${category}`, gcmnamespace: '0', gcmlimit: '500', prop: 'info' })
  return r.pages.filter((p) => !p.missing).map((p) => p.title)
}

/** Suit les redirections : « Bon Kurei » → « Bentham ». Les titres inexistants sont absents du résultat. */
export async function resolveTitles(titles: string[]): Promise<Map<string, { title: string; length: number }>> {
  const pages = await batched(titles, async (batch) => byRequestedTitle(batch, await query({ titles: batch.join('|'), redirects: '1', prop: 'info' })))
  const out = new Map<string, { title: string; length: number }>()
  for (const [t, p] of pages) if (!p.missing && p.pageid) out.set(t, { title: p.title, length: p.length ?? 0 })
  return out
}

export interface WikiData {
  title: string
  length: number
  infobox: string | null // wikitexte du modèle Char Box
  categories: string[]
  frTitle: string | null
  image: string | null
}

/** Fiche complète de chaque page : infobox, catégories, titre français, vignette. */
export async function fetchPages(titles: string[], thumbSize = 400): Promise<Map<string, WikiData>> {
  const content = await batched(titles, async (batch) => {
    const r = await query({ titles: batch.join('|'), redirects: '1', prop: 'revisions|info|pageimages|langlinks', rvprop: 'content', rvslots: 'main', rvsection: '0', pithumbsize: String(thumbSize), pilimit: '50', lllang: 'fr', lllimit: '500' })
    return new Map(r.pages.filter((p) => !p.missing).map((p) => [p.title, p]))
  })
  const cats = await batched([...content.keys()], async (batch) => {
    const r = await query({ titles: batch.join('|'), prop: 'categories', cllimit: 'max', clshow: '!hidden' })
    return new Map(r.pages.map((p) => [p.title, (p.categories ?? []).map((c) => c.title.replace(/^Category:/, ''))]))
  })

  // Les personnages principaux ont leur infobox dans un modèle d'onglets (« Template:Nami Tabs Top »).
  const tabTemplates = new Map<string, string>()
  for (const [title, p] of content) {
    const text = p.revisions?.[0]?.slots.main.content ?? ''
    if (text.includes('{{Char Box')) continue
    const m = text.match(/\{\{([^{}|\n]+? Tabs Top)\s*[|}]/)
    if (m) tabTemplates.set(title, `Template:${m[1].trim()}`)
  }
  const templates = await batched([...tabTemplates.values()], async (batch) => {
    const r = await query({ titles: batch.join('|'), prop: 'revisions', rvprop: 'content', rvslots: 'main' })
    return new Map(r.pages.map((p) => [p.title, p.revisions?.[0]?.slots.main.content ?? '']))
  })

  const out = new Map<string, WikiData>()
  for (const [title, p] of content) {
    let text = p.revisions?.[0]?.slots.main.content ?? ''
    if (!text.includes('{{Char Box') && tabTemplates.has(title)) text = templates.get(tabTemplates.get(title)!) ?? ''
    out.set(title, {
      title,
      length: p.length ?? 0,
      infobox: extractTemplate(text, 'Char Box'),
      categories: cats.get(title) ?? [],
      frTitle: p.langlinks?.find((l) => l.lang === 'fr')?.title ?? null,
      image: p.thumbnail?.source ?? null,
    })
  }
  return out
}

/** Arc de chaque chapitre, d'après les catégories « … Arc Chapters » des pages « Chapter N ». */
export async function fetchChapterArcs(chapters: number[], storyArcs: Set<string>): Promise<Map<number, string>> {
  const pages = await batched(chapters.map((n) => `Chapter ${n}`), async (batch) => {
    const r = await query({ titles: batch.join('|'), prop: 'categories', cllimit: 'max' })
    return new Map(r.pages.map((p) => [p.title, p]))
  })
  const out = new Map<number, string>()
  for (const [title, p] of pages) {
    // Un chapitre appartient aussi à l'arc de sa page de couverture : on préfère un arc de l'histoire.
    const found = (p.categories ?? []).map((c) => c.title.match(/^Category:(.+ Arc) Chapters$/)?.[1]).filter((a): a is string => !!a)
    const arc = found.find((a) => storyArcs.has(a)) ?? found.find((a) => !/^From |'s |Mini-Adventure|Diary/.test(a))
    if (arc) out.set(Number(title.slice('Chapter '.length)), arc)
  }
  return out
}

/** Contenu brut d'une page entière (pour le classement World Top 100). */
export async function fetchWikitext(title: string): Promise<string> {
  const r = await query({ titles: title, prop: 'revisions', rvprop: 'content', rvslots: 'main' })
  return r.pages[0]?.revisions?.[0]?.slots.main.content ?? ''
}

/** Extrait `{{Nom … }}` en tenant compte des modèles imbriqués. */
export function extractTemplate(text: string, name: string): string | null {
  const start = text.indexOf(`{{${name}`)
  if (start < 0) return null
  let depth = 0
  for (let i = start; i < text.length - 1; i++) {
    if (text[i] === '{' && text[i + 1] === '{') { depth++; i++ }
    else if (text[i] === '}' && text[i + 1] === '}') {
      depth--
      i++
      if (depth === 0) return text.slice(start, i + 1)
    }
  }
  return null
}

export const pageUrl = (title: string) => `${WIKI}/wiki/${encodeURIComponent(title.replace(/ /g, '_'))}`
