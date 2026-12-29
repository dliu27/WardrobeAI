import { COLOR_HEX, type Color } from './types.ts'

export interface Photo { image: string; width: number; height: number }
export interface Box { left: number; top: number; right: number; bottom: number }

const load = (src: string) =>
  new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image()
    img.onload = () => resolve(img)
    img.onerror = () => reject(new Error('This file could not be opened as an image. Try a JPEG or PNG.'))
    img.src = src
  })

function draw(img: HTMLImageElement, maxEdge: number, box: Box, quality = 0.88): Photo {
  const w = box.right - box.left, h = box.bottom - box.top
  const scale = Math.min(1, maxEdge / Math.max(w, h))
  const canvas = document.createElement('canvas')
  canvas.width = Math.max(1, Math.round(w * scale))
  canvas.height = Math.max(1, Math.round(h * scale))
  const ctx = canvas.getContext('2d')!
  ctx.fillStyle = '#fff'
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  ctx.drawImage(img, box.left, box.top, w, h, 0, 0, canvas.width, canvas.height)
  return { image: canvas.toDataURL('image/jpeg', quality), width: canvas.width, height: canvas.height }
}
const full = (img: HTMLImageElement): Box => ({ left: 0, top: 0, right: img.naturalWidth || 600, bottom: img.naturalHeight || 600 })

/** Shrink an upload. 1456px keeps it under Claude's resize limit, so returned boxes match. */
export async function readPhoto(file: File, maxEdge = 1456): Promise<Photo> {
  const url = URL.createObjectURL(file)
  try {
    const img = await load(url)
    return draw(img, maxEdge, full(img))
  } finally {
    URL.revokeObjectURL(url)
  }
}

export async function toJpeg(src: string, maxEdge = 1024): Promise<string> {
  const img = await load(src)
  return draw(img, maxEdge, full(img)).image
}

/** Clamp a box to the image and pad it slightly; null when it is unusable. */
export function safeBox(box: Box, width: number, height: number): Box | null {
  const padX = (box.right - box.left) * 0.04, padY = (box.bottom - box.top) * 0.04
  const b = { left: Math.max(0, box.left - padX), top: Math.max(0, box.top - padY), right: Math.min(width, box.right + padX), bottom: Math.min(height, box.bottom + padY) }
  return b.right - b.left >= 24 && b.bottom - b.top >= 24 ? b : null
}

export async function crop(photo: Photo, box: Box): Promise<string> {
  const safe = safeBox(box, photo.width, photo.height)
  if (!safe) return photo.image
  return draw(await load(photo.image), 900, safe).image
}

/** Nearest named color for the middle of a photo. Used when AI tagging is unavailable. */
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
