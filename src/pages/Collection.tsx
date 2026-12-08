import { useMemo, useState } from 'react'
import Photo from '../components/Photo'
import { Section } from '../components/ui'
import { CRITERIA } from '../core/criteria'
import { characters, type Character, type Tag } from '../data/characters'
import { useProfile } from '../app/useProfile'
import PageHero from '../components/PageHero'

type GroupBy = 'saga' | 'equipage' | 'categorie'
const CREWS: Tag[] = ['chapeau', 'roger', 'barbe-blanche', 'big-mom', 'kaido', 'barbe-noire', 'roux', 'heart', 'kid', 'donquixote', 'baroque', 'cp9', 'marine', 'revo', 'cross-guild', 'rocks', 'vinsmoke', 'soleil', 'grande-flotte']
const CATEGORIES: Tag[] = ['yonko', 'corsaire', 'pire-generation', 'homme-poisson', 'geant', 'mink', 'epeiste', 'haki-rois', 'paramecia', 'zoan', 'logia', 'femme']

function groupsOf(c: Character, by: GroupBy): string[] {
  if (by === 'saga') return [c.hints?.saga ?? 'Saga inconnue']
  const list = by === 'equipage' ? CREWS : CATEGORIES
  const g = list.filter((t) => c.tags.includes(t)).map((t) => CRITERIA[t])
  return g.length ? g : ['Autres']
}

export default function Collection() {
  const p = useProfile()
  const [by, setBy] = useState<GroupBy>('saga')
  const [onlyFound, setOnlyFound] = useState(false)
  const found = (c: Character) => !!p.collection[c.id]
  const total = characters.filter(found).length

  const groups = useMemo(() => {
    const m = new Map<string, Character[]>()
    for (const c of characters) for (const g of groupsOf(c, by)) m.set(g, [...(m.get(g) ?? []), c])
    return [...m.entries()].sort((a, b) => (a[0] === 'Autres' || a[0] === 'Saga inconnue' ? 1 : b[0] === 'Autres' || b[0] === 'Saga inconnue' ? -1 : 0))
  }, [by])

  return (
    <>
      <PageHero title="Collection" text="Chaque personnage trouvé dans une partie rejoint ta collection." faces={['brook', 'jinbe', 'yamato']} tone="gold" />
      <div className="collection-head card">
        <p className="collection-count"><strong>{total}</strong> / {characters.length} personnages découverts ({Math.round((total / characters.length) * 100)} %)</p>
        <div className="bar" role="progressbar" aria-valuemin={0} aria-valuemax={characters.length} aria-valuenow={total} aria-label="Collection">
          <span style={{ transform: `scaleX(${Math.max(0.01, total / characters.length)})` }} />
        </div>
        <p className="muted small">Un personnage est découvert quand tu le trouves ou l’utilises pour une bonne réponse.</p>
        <div className="row-actions">
          <div className="segmented" role="group" aria-label="Classer par">
            {(['saga', 'equipage', 'categorie'] as GroupBy[]).map((g) => (
              <button key={g} aria-pressed={by === g} onClick={() => setBy(g)}>{g === 'saga' ? 'Saga' : g === 'equipage' ? 'Équipage' : 'Catégorie'}</button>
            ))}
          </div>
          <label className="check"><input type="checkbox" checked={onlyFound} onChange={(e) => setOnlyFound(e.target.checked)} /> Découverts seulement</label>
        </div>
      </div>
      {groups.map(([name, list]) => {
        const shown = onlyFound ? list.filter(found) : list
        if (!shown.length) return null
        return (
          <Section key={name} title={`${name} · ${list.filter(found).length}/${list.length}`}>
            <ul className="collection-grid">
              {shown.map((c) =>
                found(c) ? (
                  <li key={c.id} className="collected" title={c.name}>
                    <Photo character={c} className="collection-photo" lazy />
                    <span>{c.name}</span>
                  </li>
                ) : (
                  <li key={c.id} className="missing" aria-label="Personnage pas encore découvert">
                    <span className="collection-photo unknown" aria-hidden="true">?</span>
                    <span>???</span>
                  </li>
                ),
              )}
            </ul>
          </Section>
        )
      })}
    </>
  )
}
