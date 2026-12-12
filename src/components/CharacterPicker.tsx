import { useEffect, useMemo, useRef } from 'react'
import { searchCharacters } from '../data/characters'
import type { Tag } from '../data/characters'
import { CRITERIA } from '../games/morpion/engine'
import Photo from './Photo'

/** Recherche d'un personnage pour une case : les deux critères, le champ, les résultats avec photo. */
export default function CharacterPicker({ row, col, title, query, onQuery, used, onPick, onClose }: {
  row?: Tag
  col?: Tag
  /** Remplace le titre « critère et critère » (modes sans critères). */
  title?: string
  query: string
  onQuery: (q: string) => void
  used: string[]
  onPick: (characterId: string) => void
  onClose: () => void
}) {
  const inputRef = useRef<HTMLInputElement>(null)
  const boxRef = useRef<HTMLDivElement>(null)
  useEffect(() => {
    inputRef.current?.focus({ preventScroll: true })
    // Sur téléphone, la recherche s'ouvre sous la grille, souvent hors de l'écran :
    // on la remonte pour voir le champ et les premiers résultats.
    const box = boxRef.current
    if (!box) return
    const r = box.getBoundingClientRect()
    if (r.top < 0 || r.top + 160 > window.innerHeight) {
      const still = document.documentElement.dataset.motion === 'off' || matchMedia('(prefers-reduced-motion: reduce)').matches
      box.scrollIntoView({ block: 'start', behavior: still ? 'auto' : 'smooth' })
    }
  }, [row, col])
  const usedSet = useMemo(() => new Set(used), [used])
  const results = useMemo(() => searchCharacters(query, usedSet), [query, usedSet])

  return (
    <div className="picker" ref={boxRef}>
      <p className="picker-title">
        {title ?? (row && col ? <><strong>{CRITERIA[row]}</strong> et <strong>{CRITERIA[col]}</strong></> : null)}
      </p>
      <input
        ref={inputRef}
        value={query}
        placeholder="Nom du personnage…"
        aria-label="Nom du personnage"
        autoComplete="off"
        autoCorrect="off"
        autoCapitalize="none"
        spellCheck={false}
        enterKeyHint="go"
        onChange={(e) => onQuery(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && results[0]) onPick(results[0].id)
          if (e.key === 'Escape') onClose()
        }}
      />
      {results.length > 0 && (
        <ul className="results">
          {results.map((c) => (
            <li key={c.id}>
              <button onClick={() => onPick(c.id)}>
                <Photo character={c} className="result-photo" lazy />
                <span className="result-text">
                  {c.name}
                  {c.aliases?.[0] && !c.name.includes(c.aliases[0]) ? <span className="alias"> · {c.aliases[0]}</span> : null}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
      {query.trim().length >= 2 && results.length === 0 && <p className="muted">Aucun personnage trouvé (ou déjà utilisé).</p>}
    </div>
  )
}
