import { Section } from '../components/ui'
import { updateProfile, type Settings as S } from '../core/profile'
import { useProfile } from '../app/useProfile'
import { play } from '../app/sound'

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
