// Lecture de l'infobox « Char Box » du wiki. Chaque champ absent ou illisible vaut null :
// rien n'est deviné.

export type Params = Map<string, string>

/** Découpe `{{Char Box | clé = valeur | … }}` en paramètres (les modèles imbriqués restent intacts). */
export function parseParams(template: string): Params {
  const body = template.slice(2, -2)
  const parts: string[] = []
  let depth = 0
  let cur = ''
  for (let i = 0; i < body.length; i++) {
    const two = body.slice(i, i + 2)
    if (two === '{{' || two === '[[') { depth++; cur += two; i++; continue }
    if (two === '}}' || two === ']]') { depth--; cur += two; i++; continue }
    if (body[i] === '|' && depth === 0) { parts.push(cur); cur = ''; continue }
    cur += body[i]
  }
  parts.push(cur)
  const out: Params = new Map()
  for (const p of parts.slice(1)) {
    const eq = p.indexOf('=')
    if (eq < 0) continue
    const key = p.slice(0, eq).trim().toLowerCase()
    const value = p.slice(eq + 1).trim()
    if (value) out.set(key, value)
  }
  return out
}

/** Wikitexte → texte : retire les références, garde le texte des liens et des modèles utiles. */
export function clean(value: string): string {
  let s = value
    .replace(/<ref[^>]*\/>/g, '')
    .replace(/<ref[^>]*>[\s\S]*?<\/ref>/g, '')
    .replace(/<!--[\s\S]*?-->/g, '')
  // Modèles, du plus imbriqué vers l'extérieur.
  for (let i = 0; i < 10 && /\{\{[^{}]*\}\}/.test(s); i++) {
    s = s.replace(/\{\{([^{}]*)\}\}/g, (_, inner: string) => {
      const [name, ...args] = inner.split('|').map((x) => x.trim())
      const n = name.toLowerCase()
      if (n === 'qref' || n === 'b' || n === 'cite' || n.startsWith('#')) return ''
      if (n === 'ruby' || n === 'nihongo' || n === 'w') return args.find((a) => !a.includes('=')) ?? ''
      return ''
    })
  }
  return s
    .replace(/\[\[(?:[^\]|]*\|)?([^\]]*)\]\]/g, '$1') // [[cible|texte]] → texte
    .replace(/'''?/g, '')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/?(?:small|span|sup|sub|i|b)[^>]*>/gi, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/[ \t]+/g, ' ')
    .trim()
}

/** Liste « A; B (former);<br/> C » → éléments, avec ceux marqués « former / disbanded / defected ». */
export function splitList(value: string | undefined): { current: string[]; former: string[] } {
  const current: string[] = []
  const former: string[] = []
  if (!value) return { current, former }
  const text = clean(value.replace(/<s>|<\/s>/g, ''))
  // Séparateurs : « ; », retour à la ligne, et virgule hors parenthèses.
  for (const raw of text.split(/;|\n|,(?![^()]*\))/)) {
    const item = raw.trim().replace(/[,.]$/, '')
    if (!item) continue
    const m = item.match(/^(.*?)\s*\(([^()]*)\)\s*$/)
    const note = m?.[2].toLowerCase() ?? ''
    const name = (/(former|disbanded|defected|formerly|deceased|destroyed|dissolved)/.test(note) ? m![1] : item).trim()
    if (!name) continue
    ;(/(former|disbanded|defected|formerly|dissolved|destroyed)/.test(note) ? former : current).push(name)
  }
  return { current: dedupe(current), former: dedupe(former) }
}

export const dedupe = <T>(xs: T[]) => [...new Set(xs)]

/** Valeur actuelle d'un champ à plusieurs lignes (âge, taille) : après l'ellipse si précisé, sinon la dernière. */
function latestLine(value: string | undefined): string | null {
  if (!value) return null
  const all = clean(value).split(/\n|;/).map((l) => l.replace(/^[*#:\s]+/, '').trim()).filter((l) => /\d/.test(l))
  // Les valeurs d'enfance ou de flashback ne sont pas l'âge ou la taille actuels.
  const adult = all.filter((l) => !/child|young|kid\b|teen|flashback|years? ago|past|baby|infant|birth/i.test(l))
  const lines = adult.length ? adult : all
  if (lines.length === 0) return null
  // « 199 cm (age 39) / 132 cm (age 13) » : on prend la valeur au plus grand âge.
  const aged = lines.filter((l) => /\(age \d+\)/.test(l))
  if (aged.length) return aged.reduce((best, l) => (Number(l.match(/\(age (\d+)\)/)![1]) > Number(best.match(/\(age (\d+)\)/)![1]) ? l : best))
  return lines.find((l) => /post-timeskip|after timeskip|after the timeskip/i.test(l)) ?? lines[lines.length - 1]
}

export function parseAge(value: string | undefined): number | null {
  const line = latestLine(value)
  const m = line?.match(/^(?:~|about |approx\.? )?(\d{1,4})\b/i)
  return m ? Number(m[1]) : null
}

export function parseHeight(value: string | undefined): number | null {
  const line = latestLine(value)
  if (!line) return null
  const cm = line.match(/([\d,.]+)\s*cm/)
  if (cm) return Math.round(Number(cm[1].replace(/,/g, '')))
  const m = line.match(/([\d,.]+)\s*m\b/)
  return m ? Math.round(Number(m[1].replace(/,/g, '')) * 100) : null
}

/**
 * Dernière prime connue : la première somme non barrée ; s'il n'y en a pas (personnage mort,
 * prime levée), la plus récente des anciennes, entre <s>…</s>.
 * Les « étoiles » des Marines ({{C|5}} = équivalent de 5 milliards) ne sont pas des primes.
 */
export function parseBounty(value: string | undefined): number | null {
  if (!value || /\{\{C\|/.test(value)) return null
  const amount = (text: string) => {
    const m = clean(text).match(/(\d{1,3}(?:,\d{3})+|\d+)/)
    return m ? Number(m[1].replace(/,/g, '')) : null
  }
  return amount(value.replace(/<s>[\s\S]*?<\/s>/g, '')) ?? amount(value.match(/<s>([\s\S]*?)<\/s>/)?.[1] ?? '')
}

export function parseFirstChapter(value: string | undefined): number | null {
  const m = value?.match(/Chapter (\d+)/)
  return m ? Number(m[1]) : null
}

/** « East Blue (Foosha Village) » → mer et lieu. Seules les mers connues sont reconnues comme telles. */
const SEAS: Record<string, string> = {
  'east blue': 'East Blue',
  'west blue': 'West Blue',
  'north blue': 'North Blue',
  'south blue': 'South Blue',
  'grand line': 'Grand Line',
  'new world': 'Nouveau Monde',
  paradise: 'Grand Line',
  'red line': 'Red Line',
  'calm belt': 'Calm Belt',
  'sky island': 'Îles célestes',
  'sky islands': 'Îles célestes',
}

export function parseOrigin(value: string | undefined): { sea: string | null; place: string | null } {
  if (!value) return { sea: null, place: null }
  const text = clean(value).split('\n')[0].trim()
  const m = text.match(/^([^()]+?)\s*\(([^()]+)\)/)
  const head = (m ? m[1] : text).trim()
  const sea = SEAS[head.toLowerCase()] ?? null
  if (sea) return { sea, place: m ? m[2].trim() : null }
  return { sea: null, place: text || null }
}

export interface Fruit {
  name: string
  english: string | null
  type: string | null
}

/** Fruits du démon de l'infobox (dfname, dfname2… et dftype, dftype2…). */
export function parseFruits(p: Params): Fruit[] {
  const out: Fruit[] = []
  for (const suffix of ['', '2', '3']) {
    const name = p.get(`dfname${suffix}`)
    if (!name) continue
    out.push({
      name: clean(name).split('\n')[0],
      english: p.get(`dfename${suffix}`) ? clean(p.get(`dfename${suffix}`)!).split('\n')[0] : null,
      type: p.get(`dftype${suffix}`) ? normalizeFruitType(clean(p.get(`dftype${suffix}`)!)) : null,
    })
  }
  return out
}

function normalizeFruitType(t: string): string | null {
  const s = t.toLowerCase()
  if (s.includes('logia')) return 'Logia'
  if (s.includes('mythical')) return 'Zoan mythique'
  if (s.includes('ancient')) return 'Zoan antique'
  if (s.includes('artificial') || s.includes('smile')) return 'Zoan artificiel'
  if (s.includes('zoan')) return 'Zoan'
  if (s.includes('paramecia')) return 'Paramecia'
  return null
}

/** Surnoms et alias (épithète, alias) : on ne garde que le texte affiché, sans les liens vers d'autres pages. */
export function parseNicknames(p: Params): string[] {
  const out: string[] = []
  for (const key of ['epithet', 'alias']) {
    const v = p.get(key)
    if (!v) continue
    for (const raw of v.split(/<br\s*\/?>|\n|;/i)) {
      if (/\{\{Nihongo\|\s*\[\[/.test(raw)) continue // alias qui est un autre personnage (ex. Joy Boy)
      const t = clean(raw).replace(/^"|"$/g, '').replace(/"/g, '').trim()
      if (t && t.length <= 40 && !/[぀-ヿ一-龯]/.test(t)) out.push(t)
    }
  }
  return dedupe(out)
}

/** Nom japonais sans furigana ni séparateurs superflus, pour comparer avec AniList. */
export function nativeKey(s: string | null | undefined): string {
  return (s ?? '').normalize('NFKC').replace(/[・･\s=＝·.]/g, '').toLowerCase()
}
