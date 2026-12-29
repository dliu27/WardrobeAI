import { strToU8, zipSync } from 'fflate'
import { CATEGORIES, type Item, type SavedOutfit, type Trip } from './types.ts'

export const PER_SHEET = 12
const clean = (s: string) => s.replace(/[\s|]+/g, ' ').trim()
const pad = (n: number) => String(n).padStart(2, '0')
export const sheetName = (index: number) => `sheet-${pad(Math.floor(index / PER_SHEET) + 1)}.jpg`

/** Your own pieces in a stable order. Samples are left out: you don't own them. */
export const exportItems = (items: Item[]) =>
  items.filter((i) => !i.sample).sort((a, b) => CATEGORIES.indexOf(a.category) - CATEGORIES.indexOf(b.category) || a.createdAt - b.createdAt || a.id.localeCompare(b.id))

/** The two text files of a Gemini skill: instructions, and the wardrobe itself. */
export function skillText(items: Item[], saved: SavedOutfit[], trips: Trip[], date: string): Record<'SKILL.md' | 'wardrobe.md', string> {
  const label = new Map(items.map((i, n) => [i.id, `#${n + 1} ${clean(i.name)}`]))
  const list = (ids: string[]) => ids.flatMap((id) => label.get(id) ?? []).join(', ')
  const outfits = saved.filter((o) => o.itemIds.every((id) => label.has(id)))
  const packing = trips.filter((t) => t.itemIds.some((id) => label.has(id)))
  return {
    'SKILL.md': `---
name: my-wardrobe
description: The user's real wardrobe, with photos and tags for every piece of clothing they own. Use whenever they ask what to wear, for outfit or styling ideas, about packing for a trip, whether something matches, or what clothes to buy.
---

# My wardrobe

- \`wardrobe.md\` lists every piece I own (${items.length} as of ${date}), with tags, plus my saved outfits and packing lists. Read it before answering.
- \`sheet-01.jpg\` and so on are photo sheets, up to ${PER_SHEET} pieces each. Every photo is labelled with the same number as the list. Look at the right sheet when pattern, cut or exact shade matters.

## How to help

- Build outfits only from pieces in the list. Never invent something I own.
- Refer to pieces by number and name, like "#3 Navy linen shirt".
- Take the weather, occasion and formality into account. Ask if one of them would change the answer.
- If a needed piece is missing, say so, then suggest what to buy and which of my pieces it goes with.
- When I ask about something new, check whether I already own something close to it.
- Vibe and warmth tags are my own judgement. Trust the photo for color.
`,
    'wardrobe.md': `# Wardrobe list (${date})

| # | Name | Category | Color | Vibe | Warmth | Photo sheet |
|---|---|---|---|---|---|---|
${items.map((i, n) => `| ${n + 1} | ${clean(i.name)} | ${i.category} | ${i.color} | ${i.vibe} | ${i.warmth} | ${sheetName(n)} |`).join('\n')}
${outfits.length ? `\n## Outfits I saved\n\n${outfits.map((o) => `- ${clean(o.name)} (${o.occasion}): ${list(o.itemIds)}`).join('\n')}\n` : ''}${packing.length ? `\n## Packing lists\n\n${packing.map((t) => `- ${clean(t.name)}: ${list(t.itemIds)}`).join('\n')}\n` : ''}`,
  }
}

const loadImage = (item: Item) =>
  new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image()
    img.onload = () => resolve(img)
    img.onerror = () => reject(new Error(`The photo of ${item.name} could not be read.`))
    img.src = item.image
  })

/** One labelled photo sheet, numbered to match wardrobe.md. */
async function drawSheet(items: Item[], first: number): Promise<Uint8Array> {
  const cols = 3, tile = 480, caption = 56, gap = 12
  const rows = Math.ceil(items.length / cols)
  const canvas = document.createElement('canvas')
  canvas.width = cols * (tile + gap) + gap
  canvas.height = rows * (tile + caption + gap) + gap
  const ctx = canvas.getContext('2d')!
  ctx.fillStyle = '#e9e9e9'
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  const images = await Promise.all(items.map(loadImage))
  images.forEach((img, i) => {
    const x = gap + (i % cols) * (tile + gap), y = gap + Math.floor(i / cols) * (tile + caption + gap)
    ctx.fillStyle = '#fff'
    ctx.fillRect(x, y, tile, tile + caption)
    const scale = Math.min(tile / img.naturalWidth, tile / img.naturalHeight)
    const w = img.naturalWidth * scale, h = img.naturalHeight * scale
    ctx.drawImage(img, x + (tile - w) / 2, y + (tile - h) / 2, w, h)
    ctx.fillStyle = '#000'
    ctx.font = '600 28px sans-serif'
    let text = `#${first + i + 1} ${clean(items[i].name)}`
    if (ctx.measureText(text).width > tile - 24) {
      while (ctx.measureText(`${text}…`).width > tile - 24) text = text.slice(0, -1)
      text += '…'
    }
    ctx.fillText(text, x + 12, y + tile + 38)
  })
  const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, 'image/jpeg', 0.85))
  if (!blob) throw new Error('The photo sheet could not be made.')
  return new Uint8Array(await blob.arrayBuffer())
}

/** A zip Gemini accepts under Skills > Create > Upload. */
export async function buildSkill(all: Item[], saved: SavedOutfit[], trips: Trip[]): Promise<Blob> {
  const items = exportItems(all)
  const date = new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' })
  const text = skillText(items, saved, trips, date)
  const files: Record<string, Uint8Array> = { 'SKILL.md': strToU8(text['SKILL.md']), 'wardrobe.md': strToU8(text['wardrobe.md']) }
  for (let n = 0; n < items.length; n += PER_SHEET) files[sheetName(n)] = await drawSheet(items.slice(n, n + PER_SHEET), n)
  const zip = zipSync(files, { level: 1 })
  if (zip.length > 100_000_000) throw new Error('This closet is over Gemini’s 100 MB skill limit.')
  return new Blob([zip as Uint8Array<ArrayBuffer>], { type: 'application/zip' })
}
