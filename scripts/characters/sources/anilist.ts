// AniList : les personnages du manga One Piece (Media 30013), classés par nombre de favoris.
// https://docs.anilist.co — 50 personnages par page au maximum, toutes les pages sont parcourues.

import { fetchJson } from '../http'

const ENDPOINT = 'https://graphql.anilist.co'
export const ONE_PIECE_MANGA_ID = 30013

export interface AniCharacter {
  id: number
  full: string // ordre occidental : « Luffy Monkey »
  native: string | null
  alternative: string[]
  favourites: number
  role: 'MAIN' | 'SUPPORTING' | 'BACKGROUND'
}

const QUERY = `query ($id: Int, $page: Int) {
  Media(id: $id, type: MANGA) {
    characters(page: $page, perPage: 50, sort: [FAVOURITES_DESC]) {
      pageInfo { hasNextPage }
      edges { role node { id favourites name { full native alternative } } }
    }
  }
}`

interface Response {
  data: {
    Media: {
      characters: {
        pageInfo: { hasNextPage: boolean }
        edges: { role: AniCharacter['role']; node: { id: number; favourites: number | null; name: { full: string; native: string | null; alternative: string[] | null } } }[]
      }
    }
  }
}

export async function fetchAniList(): Promise<AniCharacter[]> {
  const out: AniCharacter[] = []
  const seen = new Set<number>()
  for (let page = 1; page < 100; page++) {
    const res = await fetchJson<Response>('anilist', ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ query: QUERY, variables: { id: ONE_PIECE_MANGA_ID, page } }),
    })
    const chars = res.data.Media.characters
    for (const e of chars.edges) {
      if (seen.has(e.node.id)) continue // un même personnage peut revenir d'une page à l'autre
      seen.add(e.node.id)
      out.push({
        id: e.node.id,
        full: e.node.name.full.trim(),
        native: e.node.name.native?.trim() || null,
        alternative: (e.node.name.alternative ?? []).map((a) => a.trim()).filter(Boolean),
        favourites: e.node.favourites ?? 0,
        role: e.role,
      })
    }
    if (!chars.pageInfo.hasNextPage) break
  }
  return out
}
