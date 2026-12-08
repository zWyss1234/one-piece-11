// Aperçu de l'écran de jeu avec des données extrêmes, pour le développement seulement.
// Ouvre http://localhost:5173/?data=worst (ou ?data=fin) avec npm run dev.

import { useState } from 'react'
import Morpion from '../games/morpion/Morpion'
import { worstCase } from './worstCase'

const STATES = ['worst', 'fin'] as const
const LABELS: Record<(typeof STATES)[number], string> = { worst: 'Pire cas', fin: 'Fin de partie' }

export default function DevPreview() {
  const initial = new URLSearchParams(location.search).get('data')
  const [which, setWhich] = useState<(typeof STATES)[number]>(initial === 'fin' ? 'fin' : 'worst')
  const [deadline] = useState(() => Date.now() + 8000) // chrono presque écoulé, pour voir l'état « rouge »

  function choose(s: (typeof STATES)[number]) {
    setWhich(s)
    history.replaceState(null, '', `?data=${s}`)
  }

  return (
    <>
      <main className="page page-game">
        <header className="hero hero-small">
          <h1>One Piece 11</h1>
          <p className="sub">Partie K7QX2 · avec 🏴‍☠️ Capitaine Zorro</p>
        </header>
        <Morpion
          key={which}
          state={worstCase[which]}
          mySeats={['O']}
          deadline={which === 'fin' ? null : deadline}
          onAction={() => {}}
          onRematch={() => {}}
          onQuit={() => {}}
        />
      </main>
      <div
        style={{
          position: 'fixed', bottom: 12, left: '50%', transform: 'translateX(-50%)', display: 'flex', gap: 2,
          padding: 3, background: '#ddd', borderRadius: 999, font: '13px system-ui', zIndex: 10,
        }}
      >
        <a href="./" style={{ padding: '4px 10px', color: '#333', textDecoration: 'none' }}>Démo</a>
        {STATES.map((s) => (
          <button
            key={s}
            onClick={() => choose(s)}
            style={{
              padding: '4px 10px', border: 0, borderRadius: 999, font: 'inherit', fontWeight: 600,
              background: which === s ? '#fff' : 'transparent', color: '#333',
            }}
          >
            {LABELS[s]}
          </button>
        ))}
      </div>
    </>
  )
}
