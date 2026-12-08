// Effets sonores synthétisés (aucun fichier audio) : désactivés par défaut, activables dans les réglages.
import { loadProfile } from '../core/profile'

let ctx: AudioContext | null = null

function tone(freq: number, at: number, dur: number, type: OscillatorType = 'triangle', gain = 0.08) {
  if (!ctx) return
  const o = ctx.createOscillator()
  const g = ctx.createGain()
  o.type = type
  o.frequency.value = freq
  g.gain.setValueAtTime(gain, ctx.currentTime + at)
  g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + at + dur)
  o.connect(g).connect(ctx.destination)
  o.start(ctx.currentTime + at)
  o.stop(ctx.currentTime + at + dur)
}

export function play(kind: 'ok' | 'wrong' | 'win' | 'rank') {
  if (!loadProfile().settings.sound) return
  try {
    ctx ??= new AudioContext()
    if (kind === 'ok') tone(660, 0, 0.12)
    if (kind === 'wrong') tone(196, 0, 0.18, 'square', 0.04)
    if (kind === 'win') [523, 659, 784].forEach((f, i) => tone(f, i * 0.09, 0.22))
    if (kind === 'rank') [392, 523, 659, 784, 1046].forEach((f, i) => tone(f, i * 0.08, 0.3))
  } catch {
    /* audio indisponible */
  }
}
