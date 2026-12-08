// World Top 100 (7e sondage officiel de popularité, 2021) : tableau par région de la page
// « Popularity Polls » du wiki. Les votes de chaque région sont additionnés.

import { fetchWikitext } from './wiki'

export interface Wt100Entry {
  title: string // titre de la page du personnage sur le wiki
  votes: number
  rank: number
}

export async function fetchWorldTop100(): Promise<Wt100Entry[]> {
  const text = await fetchWikitext('Popularity Polls')
  const start = text.indexOf('7th Poll Top 100 Ranking by Region')
  if (start < 0) return [] // page réorganisée : on continue sans ce classement
  const section = text.slice(start, text.indexOf('\n===', start + 10) > 0 ? text.indexOf('\n===', start + 10) : undefined)

  const totals = new Map<string, number>()
  for (const line of section.split('\n')) {
    const m = line.match(/^\{\{PopularityTable\|\[\[([^\]|]+)(?:\|[^\]]*)?\]\]\|(.*)\}\}\s*$/)
    if (!m) continue
    const votes = [...m[2].matchAll(/\(([\d,]+)\)/g)].reduce((sum, v) => sum + Number(v[1].replace(/,/g, '')), 0)
    totals.set(m[1].trim(), (totals.get(m[1].trim()) ?? 0) + votes)
  }
  return [...totals]
    .sort((a, b) => b[1] - a[1])
    .map(([title, votes], i) => ({ title, votes, rank: i + 1 }))
}
