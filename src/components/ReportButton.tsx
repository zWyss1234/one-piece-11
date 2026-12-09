import { useState } from 'react'
import { api, type ReportInput } from '../net/api'
import { CRITERIA } from '../core/criteria'
import { characterById, type Tag } from '../data/characters'

/**
 * « Signaler une erreur » sous une réponse refusée : le joueur pense que le personnage remplit
 * pourtant le critère. Le signalement est anonyme et arrive dans la liste privée de l'administrateur.
 */
export default function ReportButton({ mode, character, criteria, day = null }: {
  mode: ReportInput['mode']
  character: string
  criteria: Tag[]
  day?: string | null
}) {
  const [step, setStep] = useState<'idle' | 'open' | 'sending' | 'sent'>('idle')
  const [note, setNote] = useState('')
  const [error, setError] = useState('')
  const name = characterById.get(character)?.name ?? character
  const what = criteria.map((t) => `« ${CRITERIA[t]} »`).join(' et ')

  if (step === 'sent') return <p className="report-done small" role="status">Merci ! Ton signalement est noté, il sera vérifié.</p>
  if (step === 'idle') {
    return (
      <button type="button" className="link report-link small" onClick={() => setStep('open')}>
        Signaler une erreur
      </button>
    )
  }

  async function send() {
    setStep('sending')
    setError('')
    try {
      await api.report({ mode, character, criteria, day, note: note.trim() || undefined })
      setStep('sent')
    } catch (e) {
      setError((e as Error).message)
      setStep('open')
    }
  }

  return (
    <form className="report-form card" onSubmit={(e) => { e.preventDefault(); void send() }}>
      <p className="small">Tu penses que <strong>{name}</strong> remplit {what} ? Dis-le-nous : chaque signalement est vérifié et la base est corrigée.</p>
      <label className="field">
        <span>Précision (facultatif)</span>
        <input value={note} maxLength={300} placeholder="Ex. chapitre où on le voit" onChange={(e) => setNote(e.target.value)} />
      </label>
      {error && <p className="error small" role="alert">{error}</p>}
      <div className="row-actions">
        <button className="primary" disabled={step === 'sending'}>{step === 'sending' ? 'Envoi…' : 'Envoyer'}</button>
        <button type="button" className="ghost" onClick={() => setStep('idle')}>Annuler</button>
      </div>
      <p className="muted small">Anonyme : seuls le personnage, les critères et ta précision sont envoyés.</p>
    </form>
  )
}
