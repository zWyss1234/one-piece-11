// Dessine l'avis de recherche du joueur dans une image PNG à partager.
import type { Character } from '../data/characters'
import { rankOf } from '../core/rewards'

function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image()
    img.crossOrigin = 'anonymous'
    img.onload = () => resolve(img)
    img.onerror = () => resolve(null)
    img.src = src
  })
}

/** Dessine l'avis de recherche dans une image PNG (600 × 850). */
export async function posterBlob(name: string, bounty: number, title: string | null, avatar: Character | null): Promise<Blob | null> {
  const W = 600
  const H = 850
  const c = document.createElement('canvas')
  c.width = W
  c.height = H
  const g = c.getContext('2d')
  if (!g) return null
  g.fillStyle = '#e9d9b4'
  g.fillRect(0, 0, W, H)
  // Grain de papier léger.
  for (let i = 0; i < 2500; i++) {
    g.fillStyle = `rgba(110, 80, 40, ${Math.random() * 0.06})`
    g.fillRect(Math.random() * W, Math.random() * H, 2, 2)
  }
  g.strokeStyle = '#5b4126'
  g.lineWidth = 6
  g.strokeRect(18, 18, W - 36, H - 36)
  g.fillStyle = '#3b2a17'
  g.textAlign = 'center'
  g.font = 'bold 104px Georgia, serif'
  g.fillText('WANTED', W / 2, 140)
  const img = avatar?.image ? await loadImage(avatar.image) : null
  g.fillStyle = '#cdb98f'
  g.fillRect(70, 175, W - 140, 400)
  if (img) {
    const s = Math.max((W - 140) / img.width, 400 / img.height)
    const w = img.width * s
    const h = img.height * s
    g.save()
    g.beginPath()
    g.rect(70, 175, W - 140, 400)
    g.clip()
    g.drawImage(img, 70 + (W - 140 - w) / 2, 175 + (400 - h) * 0.15, w, h)
    g.restore()
  } else {
    g.fillStyle = '#8a744f'
    g.font = 'bold 160px Georgia, serif'
    g.fillText('?', W / 2, 430)
  }
  g.strokeStyle = '#3b2a17'
  g.lineWidth = 4
  g.strokeRect(70, 175, W - 140, 400)
  g.fillStyle = '#3b2a17'
  g.font = 'bold 40px Georgia, serif'
  g.fillText('DEAD OR ALIVE', W / 2, 630)
  g.font = 'bold 54px Georgia, serif'
  g.fillText((name || 'Pirate inconnu').toUpperCase().slice(0, 20), W / 2, 700, W - 100)
  g.font = 'bold 46px Georgia, serif'
  g.fillText(`฿ ${bounty.toLocaleString('fr-FR')}`, W / 2, 760, W - 100)
  g.font = 'italic 26px Georgia, serif'
  g.fillText(`${title ?? rankOf(bounty).name} · One Piece 11`, W / 2, 805, W - 100)
  try {
    return await new Promise((r) => c.toBlob(r, 'image/png'))
  } catch {
    return null // photo d'un autre site sans autorisation de copie : on ne peut pas exporter
  }
}
