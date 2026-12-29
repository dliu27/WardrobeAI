import { COLOR_HEX, type Color } from './types.ts'

const load = (src: string) =>
  new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image()
    img.onload = () => resolve(img)
    img.onerror = () => reject(new Error('This file could not be opened as an image. Try a JPEG or PNG.'))
    img.src = src
  })

/** Shrink an upload to a JPEG data URL. */
export async function readPhoto(file: File, maxEdge = 1200): Promise<string> {
  const url = URL.createObjectURL(file)
  try {
    const img = await load(url)
    const w = img.naturalWidth || 600, h = img.naturalHeight || 600
    const scale = Math.min(1, maxEdge / Math.max(w, h))
    const canvas = document.createElement('canvas')
    canvas.width = Math.max(1, Math.round(w * scale))
    canvas.height = Math.max(1, Math.round(h * scale))
    const ctx = canvas.getContext('2d')!
    ctx.fillStyle = '#fff'
    ctx.fillRect(0, 0, canvas.width, canvas.height)
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height)
    return canvas.toDataURL('image/jpeg', 0.88)
  } finally {
    URL.revokeObjectURL(url)
  }
}

/** Nearest named color for the middle of a photo, as a starting tag. */
export function nearestColor(r: number, g: number, b: number): Color {
  let best: Color = 'grey', min = Infinity
  for (const [name, hex] of Object.entries(COLOR_HEX) as [Color, string][]) {
    if (name === 'multicolor') continue
    const v = parseInt(hex.slice(1), 16)
    const d = (r - (v >> 16)) ** 2 + (g - ((v >> 8) & 255)) ** 2 + (b - (v & 255)) ** 2
    if (d < min) { min = d; best = name }
  }
  return best
}

export async function guessColor(src: string): Promise<Color> {
  const img = await load(src)
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 24
  const ctx = canvas.getContext('2d')!
  const w = img.naturalWidth, h = img.naturalHeight
  ctx.drawImage(img, w * 0.3, h * 0.3, w * 0.4, h * 0.4, 0, 0, 24, 24)
  const { data } = ctx.getImageData(0, 0, 24, 24)
  const votes = new Map<Color, number>()
  for (let i = 0; i < data.length; i += 4) {
    const c = nearestColor(data[i], data[i + 1], data[i + 2])
    votes.set(c, (votes.get(c) ?? 0) + 1)
  }
  return [...votes].sort((a, b) => b[1] - a[1])[0][0]
}
