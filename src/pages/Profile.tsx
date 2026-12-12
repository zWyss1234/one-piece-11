import { useMemo, useRef, useState } from 'react'
import { BountyProgress, Section } from '../components/ui'
import { WantedPoster } from '../components/WantedPoster'
import { posterBlob } from '../components/posterImage'
import { ACHIEVEMENTS, RARITY_LABEL } from '../core/achievements'
import { CRITERIA } from '../core/criteria'
import { migrate, newProfile, saveProfile, unlockedTitles, updateProfile } from '../core/profile'
import { characterById, searchCharacters, type Tag } from '../data/characters'
import Photo from '../components/Photo'
import { toast } from '../app/toast'
import { useProfile } from '../app/useProfile'
import AccountPanel from '../components/AccountPanel'
import FriendsPanel from '../components/FriendsPanel'
import PageHero from '../components/PageHero'
import { useAccount } from '../app/account'

const CREWS: Tag[] = ['chapeau', 'roger', 'barbe-blanche', 'big-mom', 'kaido', 'barbe-noire', 'roux', 'heart', 'kid', 'donquixote', 'baroque', 'cp9', 'marine', 'revo', 'cross-guild', 'rocks', 'soleil']

function FavoritePicker({ value, onPick }: { value: string | null; onPick: (id: string) => void }) {
  const [q, setQ] = useState('')
  const results = useMemo(() => searchCharacters(q, new Set(), 6), [q])
  const cur = value ? characterById.get(value) : null
  return (
    <div className="fav-picker">
      <label className="field">
        <span>Personnage favori (ton portrait){cur ? ` : ${cur.name}` : ''}</span>
        <input value={q} placeholder="Cherche un personnage…" autoComplete="off" onChange={(e) => setQ(e.target.value)} />
      </label>
      {results.length > 0 && (
        <ul className="results">
          {results.map((c) => (
            <li key={c.id}>
              <button onClick={() => { onPick(c.id); setQ('') }}>
                <Photo character={c} className="result-photo" lazy />
                <span className="result-text">{c.name}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

export default function Profile() {
  const account = useAccount()
  const p = useProfile()
  const fileRef = useRef<HTMLInputElement>(null)
  const [name, setName] = useState(p.name)
  const avatar = p.favoriteCharacter ? characterById.get(p.favoriteCharacter) ?? null : null
  const titles = unlockedTitles(p)
  const got = ACHIEVEMENTS.filter((a) => p.achievements[a.id]).length

  async function sharePoster() {
    const blob = (await posterBlob(p.name, p.bounty, p.title, avatar)) ?? (await posterBlob(p.name, p.bounty, p.title, null))
    if (!blob) return toast('Impossible de créer l’image', undefined, 'error')
    const file = new File([blob], 'avis-de-recherche-one-piece-11.png', { type: 'image/png' })
    const text = `Ma prime sur One Piece 11 : ฿ ${p.bounty.toLocaleString('fr-FR')} ! ${location.origin}${location.pathname}`
    if (navigator.canShare?.({ files: [file] })) {
      try {
        await navigator.share({ files: [file], text })
        return
      } catch {
        /* partage annulé : on propose le téléchargement */
      }
    }
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = file.name
    a.click()
    setTimeout(() => URL.revokeObjectURL(a.href), 2000)
    toast('Avis de recherche enregistré', 'L’image est dans tes téléchargements.')
  }

  function exportData() {
    const blob = new Blob([JSON.stringify(p, null, 2)], { type: 'application/json' })
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = `one-piece-11-sauvegarde-${new Date().toISOString().slice(0, 10)}.json`
    a.click()
    setTimeout(() => URL.revokeObjectURL(a.href), 2000)
  }

  async function importData(file: File) {
    try {
      const data = migrate(JSON.parse(await file.text()))
      if (!confirm(`Remplacer la progression de cet appareil par cette sauvegarde (prime ${data.bounty.toLocaleString('fr-FR')} ฿) ?`)) return
      saveProfile(data)
      setName(data.name)
      toast('Sauvegarde importée')
    } catch {
      toast('Fichier illisible', 'Choisis un fichier de sauvegarde One Piece 11 (.json).', 'error')
    }
  }

  return (
    <>
      <PageHero title="Profil" text="Ton avis de recherche, ta prime, tes succès et ton compte." faces={['luffy', 'zoro', 'nami']} tone="gold" />
      {/* Sur téléphone, ces pages ne sont pas dans la barre du bas : on y accède d'ici. */}
      <nav className="quick-links" aria-label="Mes pages">
        <a href="#/collection">Collection</a>
        <a href="#/stats">Statistiques</a>
        <a href="#/classements">Classements</a>
      </nav>
      <div className="profile-top">
        <div className="poster-col">
          <WantedPoster name={p.name} bounty={p.bounty} title={p.title} avatar={avatar} />
          <button className="primary" onClick={sharePoster}>Partager mon avis de recherche</button>
        </div>
        <div className="card profile-edit">
          <BountyProgress bounty={p.bounty} />
          <label className="field">
            <span>Pseudo</span>
            <input value={name} maxLength={20} placeholder="Ex. Chapeau de paille" autoComplete="nickname"
              onChange={(e) => setName(e.target.value)}
              onBlur={() => updateProfile((q) => ({ ...q, name: name.trim().slice(0, 20) }))} />
          </label>
          <FavoritePicker value={p.favoriteCharacter} onPick={(id) => updateProfile((q) => ({ ...q, favoriteCharacter: id }))} />
          <label className="field">
            <span>Équipage favori</span>
            <select value={p.favoriteCrew ?? ''} onChange={(e) => updateProfile((q) => ({ ...q, favoriteCrew: e.target.value || null }))}>
              <option value="">Aucun</option>
              {CREWS.map((t) => <option key={t} value={t}>{CRITERIA[t]}</option>)}
            </select>
          </label>
          <label className="field">
            <span>Titre affiché ({titles.length} débloqué{titles.length > 1 ? 's' : ''})</span>
            <select value={p.title ?? ''} onChange={(e) => updateProfile((q) => ({ ...q, title: e.target.value || null }))}>
              <option value="">Mon rang</option>
              {titles.map((t) => <option key={t} value={t}>{t}</option>)}
            </select>
          </label>
        </div>
      </div>

      <Section title="Compte en ligne">
        <AccountPanel />
      </Section>
      {account.name && (
        <Section title="Amis">
          <div className="card"><FriendsPanel /></div>
        </Section>
      )}

      <Section title={`Succès · ${got}/${ACHIEVEMENTS.length}`}>
        <ul className="achievements">
          {ACHIEVEMENTS.map((a) => {
            const at = p.achievements[a.id]
            return (
              <li key={a.id} className={`achievement rarity-${a.rarity} ${at ? 'unlocked' : 'locked'}`}>
                <span className="achievement-rarity">{RARITY_LABEL[a.rarity]}</span>
                <strong>{a.name}</strong>
                <span className="muted small">{a.text}</span>
                <span className="achievement-state">{at ? `✓ Obtenu le ${new Date(at).toLocaleDateString('fr-FR')}` : '🔒 À débloquer'}{a.title ? ` · titre « ${a.title} »` : ''}</span>
              </li>
            )
          })}
        </ul>
      </Section>

      <Section title="Compte et données">
        <div className="card">
          <p><strong>Mode invité.</strong> Ta progression est enregistrée sur cet appareil uniquement. Les comptes (connexion, synchronisation entre appareils) arriveront avec le serveur du jeu ; ta progression d’invité pourra alors y être reprise.</p>
          <p className="muted small">Pour changer d’appareil dès maintenant : exporte ta sauvegarde, puis importe-la sur l’autre appareil.</p>
          <div className="row-actions">
            <button onClick={exportData}>Exporter ma sauvegarde</button>
            <button onClick={() => fileRef.current?.click()}>Importer une sauvegarde</button>
            <input ref={fileRef} type="file" accept="application/json,.json" hidden onChange={(e) => e.target.files?.[0] && importData(e.target.files[0])} />
            <button className="danger" onClick={() => {
              if (confirm('Effacer toute ta progression sur cet appareil (prime, succès, collection) ? C’est définitif, sauf si tu as exporté une sauvegarde.')) {
                saveProfile({ ...newProfile(), settings: p.settings })
                setName('')
                toast('Progression effacée')
              }
            }}>Effacer ma progression</button>
          </div>
        </div>
      </Section>
    </>
  )
}
