import { Section } from '../components/ui'
import { updateProfile, type Settings as S } from '../core/profile'
import { useProfile } from '../app/useProfile'
import { play } from '../app/sound'
import { characters } from '../data/characters'
import { MIN_SPOILER_CHAPTER } from '../core/spoiler'

/** Dernier chapitre connu dans la base (le plus récent où apparaît un personnage). */
const LATEST = characters.reduce((m, c) => Math.max(m, c.hints?.chapter ?? 0), 0)

function SpoilerSetting() {
  const p = useProfile()
  const value = p.settings.spoilerChapter ?? null
  const set = (v: number | null) => updateProfile((q) => ({ ...q, settings: { ...q.settings, spoilerChapter: v } }))
  return (
    <div className="setting">
      <label className="label" htmlFor="spoiler">Dernier chapitre lu</label>
      <div className="row-actions">
        <input id="spoiler" className="spoiler-input" type="number" inputMode="numeric" min={MIN_SPOILER_CHAPTER} max={2000} placeholder={`Ex. ${LATEST}`}
          value={value ?? ''} onChange={(e) => { const n = parseInt(e.target.value, 10); set(Number.isFinite(n) && n > 0 ? Math.min(n, 2000) : null) }} />
        {value !== null && <button onClick={() => set(null)}>Tout montrer</button>}
      </div>
      <p className="muted small">
        {value === null
          ? 'Aucun filtre : tous les personnages peuvent sortir.'
          : `Les parties au hasard ne montrent que les personnages apparus jusqu’au chapitre ${Math.max(value, MIN_SPOILER_CHAPTER)}.`}{' '}
        Le filtre commence au chapitre {MIN_SPOILER_CHAPTER} : avant, il y a trop peu de personnages pour composer les grilles.{' '}
        Les défis du jour ne sont pas filtrés (ils sont les mêmes pour tout le monde), un personnage dont on ne connaît pas le chapitre reste dans le jeu, et les critères décrivent la situation actuelle (un « Empereur » peut l’être devenu plus tard).
      </p>
    </div>
  )
}

function Choice<K extends keyof S>({ label, k, options }: { label: string; k: K; options: { v: S[K]; t: string }[] }) {
  const p = useProfile()
  return (
    <div className="setting">
      <p className="label" id={`set-${k}`}>{label}</p>
      <div className="segmented" role="group" aria-labelledby={`set-${k}`}>
        {options.map((o) => (
          <button key={String(o.v)} aria-pressed={p.settings[k] === o.v} onClick={() => updateProfile((q) => ({ ...q, settings: { ...q.settings, [k]: o.v } }))}>{o.t}</button>
        ))}
      </div>
    </div>
  )
}

export default function Settings() {
  const p = useProfile()
  return (
    <>
      <h1 className="page-title">Paramètres</h1>
      <Section title="Affichage">
        <div className="card settings">
          <Choice label="Thème" k="theme" options={[{ v: 'system', t: 'Comme l’appareil' }, { v: 'dark', t: 'Sombre' }, { v: 'light', t: 'Clair' }]} />
          <Choice label="Animations" k="motion" options={[{ v: 'system', t: 'Comme l’appareil' }, { v: 'on', t: 'Activées' }, { v: 'off', t: 'Désactivées' }]} />
        </div>
      </Section>
      <Section title="Anti-spoiler">
        <div className="card settings">
          <SpoilerSetting />
        </div>
      </Section>
      <Section title="Son">
        <div className="card settings">
          <Choice label="Effets sonores" k="sound" options={[{ v: false, t: 'Coupés' }, { v: true, t: 'Activés' }]} />
          {p.settings.sound && <button onClick={() => play('win')}>Tester le son</button>}
        </div>
      </Section>
      <Section title="Installer le jeu">
        <div className="card">
          <p><strong>iPhone :</strong> dans Safari, bouton Partager puis « Sur l’écran d’accueil ».</p>
          <p><strong>Android :</strong> menu de Chrome puis « Installer l’application ».</p>
          <p className="muted small">Le jeu s’ouvre alors en plein écran et marche sans réseau, sauf les photos et le jeu à deux.</p>
        </div>
      </Section>
      <Section title="À propos">
        <div className="card">
          <p>One Piece 11 est un jeu de fans, non officiel et sans but commercial. One Piece appartient à Eiichirō Oda, Shūeisha et Toei Animation. Les photos des personnages sont affichées depuis le One Piece Wiki (Fandom), sans être copiées.</p>
          <p className="muted small">Aucune donnée personnelle n’est envoyée : ta progression reste sur cet appareil.</p>
        </div>
      </Section>
    </>
  )
}
