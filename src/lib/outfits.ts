import type { Category, Color, Item, Occasion, Outfit, Vibe, Warmth } from './types.ts'

type Rules = { vibes: Partial<Record<Vibe, number>>; warmth: Record<Warmth, number>; outerwear: 'required' | 'optional' }

const RULES: Record<Occasion, Rules> = {
  Work: { vibes: { classic: 3, minimal: 3, elegant: 2, casual: 0, romantic: 0, edgy: -1, streetwear: -2, sporty: -4 }, warmth: { light: 0, medium: 1, warm: 0 }, outerwear: 'optional' },
  Hangout: { vibes: { casual: 3, streetwear: 3, sporty: 2, minimal: 1, edgy: 1, romantic: 1, classic: 0, elegant: -3 }, warmth: { light: 1, medium: 1, warm: 0 }, outerwear: 'optional' },
  Date: { vibes: { elegant: 3, romantic: 3, edgy: 2, minimal: 2, classic: 1, casual: 0, streetwear: 0, sporty: -4 }, warmth: { light: 1, medium: 1, warm: 0 }, outerwear: 'optional' },
  'Cold Weather': { vibes: {}, warmth: { light: -4, medium: 1, warm: 4 }, outerwear: 'required' },
}

const NEUTRALS = new Set<Color>(['black', 'white', 'grey', 'navy', 'beige', 'brown'])
export const isNeutral = (c: Color) => NEUTRALS.has(c)

/** Pairs of non-neutral colors that work together. Neutrals go with everything. */
const FRIENDS = new Set(['blue|green', 'blue|orange', 'blue|pink', 'blue|yellow', 'green|yellow', 'green|pink', 'orange|yellow', 'pink|red', 'pink|purple', 'blue|purple', 'blue|red'])

export function colorScore(a: Color, b: Color): number {
  if (isNeutral(a) || isNeutral(b)) return 1
  if (a === b) return 0.5
  if (a === 'multicolor' || b === 'multicolor') return -2
  return FRIENDS.has([a, b].sort().join('|')) ? 1 : -2
}

export const itemFit = (item: Item, occasion: Occasion) =>
  (RULES[occasion].vibes[item.vibe] ?? 0) + (item.category === 'accessories' ? 0 : RULES[occasion].warmth[item.warmth])

export function scoreOutfit(items: Item[], occasion: Occasion): number {
  const fit = items.reduce((sum, i) => sum + itemFit(i, occasion), 0) / items.length
  let color = 0, vibe = 0, pairs = 0
  for (let i = 0; i < items.length; i++)
    for (let j = i + 1; j < items.length; j++) {
      color += colorScore(items[i].color, items[j].color)
      vibe += items[i].vibe === items[j].vibe ? 1 : 0
      pairs++
    }
  // Reward finished looks (shoes, layers) a little without letting them outweigh fit.
  return fit * 1.5 + (color / pairs) * 2 + vibe / pairs + items.length * 0.25
}

export const outfitKey = (ids: string[]) => [...ids].sort().join('+')

const by = (items: Item[], c: Category) => items.filter((i) => i.category === c)

/** Which pieces the closet lacks for a full outfit, in plain words. */
export function missingFor(items: Item[], occasion: Occasion, anchor?: Item): string[] {
  const has = (c: Category) => by(items, c).length > 0
  const out: string[] = []
  const dressOk = has('dresses') && anchor?.category !== 'tops' && anchor?.category !== 'bottoms'
  if (!dressOk && anchor?.category !== 'dresses') {
    if (!has('tops')) out.push('a top')
    if (!has('bottoms')) out.push('a bottom')
  }
  if (RULES[occasion].outerwear === 'required' && !has('outerwear')) out.push('outerwear')
  return out
}

/** Every valid combination of this closet for the occasion, best first. */
export function allOutfits(closet: Item[], occasion: Occasion, anchor?: Item): (Outfit & { score: number })[] {
  // Cap each slot so a big closet stays instant; the anchor always survives.
  const slot = (c: Category, cap: number): Item[] =>
    anchor?.category === c ? [anchor] : by(closet, c).sort((a, b) => itemFit(b, occasion) - itemFit(a, occasion)).slice(0, cap)
  const optional = (c: Category, cap: number): (Item | null)[] => (anchor?.category === c ? [anchor] : [null, ...slot(c, cap)])

  const bases: Item[][] = []
  if (anchor?.category !== 'dresses') for (const t of slot('tops', 12)) for (const b of slot('bottoms', 12)) bases.push([t, b])
  if (anchor?.category !== 'tops' && anchor?.category !== 'bottoms') for (const d of slot('dresses', 8)) bases.push([d])

  const shoes = slot('shoes', 6)
  const shoeOptions: (Item | null)[] = shoes.length ? shoes : [null]
  const outer = RULES[occasion].outerwear === 'required' ? slot('outerwear', 5) : optional('outerwear', 5)
  const extras = optional('accessories', 3)

  const results: (Outfit & { score: number })[] = []
  for (const base of bases)
    for (const s of shoeOptions)
      for (const o of outer)
        for (const x of extras) {
          const items = [...base, o, s, x].filter((i): i is Item => i !== null)
          if (items.length < 2 && base[0].category !== 'dresses') continue
          const itemIds = items.map((i) => i.id)
          results.push({ key: outfitKey(itemIds), itemIds, occasion, score: scoreOutfitSafe(items, occasion) })
        }
  return results.sort((a, b) => b.score - a.score)
}

const scoreOutfitSafe = (items: Item[], occasion: Occasion) => (items.length === 1 ? itemFit(items[0], occasion) * 1.5 + 0.25 : scoreOutfit(items, occasion))

/**
 * Pick `count` good outfits that differ from each other, skipping ones already shown.
 * `wrapped` is true when everything had been seen and the cycle restarted.
 */
export function generateOutfits(closet: Item[], occasion: Occasion, opts: { anchor?: Item; seen?: Set<string>; count?: number; random?: () => number } = {}): { outfits: Outfit[]; wrapped: boolean; total: number } {
  const { anchor, seen = new Set(), count = 3, random = Math.random } = opts
  const all = allOutfits(closet, occasion, anchor)
  let pool = all.filter((o) => !seen.has(o.key))
  const wrapped = all.length > 0 && pool.length < Math.min(count, all.length)
  if (wrapped) pool = all

  const picked: typeof all = []
  const remaining = pool.map((o) => ({ o, base: o.score + random() * 1.2 }))
  while (picked.length < count && remaining.length) {
    let best = 0, bestScore = -Infinity
    remaining.forEach(({ o, base }, i) => {
      // Penalize reuse of pieces already on screen, except the anchor.
      const overlap = picked.reduce((n, p) => n + o.itemIds.filter((id) => id !== anchor?.id && p.itemIds.includes(id)).length, 0)
      const s = base - overlap * 1.5
      if (s > bestScore) { bestScore = s; best = i }
    })
    picked.push(remaining.splice(best, 1)[0].o)
  }
  return { outfits: picked.map(({ key, itemIds, occasion }) => ({ key, itemIds, occasion })), wrapped, total: all.length }
}

/** A look worth wearing: nothing off-tone, no clashing colors, and a solid fit for the occasion overall. */
export function isGoodLook(items: Item[], occasion: Occasion): boolean {
  const clothes = items.filter((i) => i.category !== 'accessories')
  if (clothes.some((i) => (RULES[occasion].vibes[i.vibe] ?? 0) < 0)) return false
  if (clothes.some((a, i) => clothes.slice(i + 1).some((b) => colorScore(a.color, b.color) < 0))) return false
  return clothes.reduce((n, i) => n + itemFit(i, occasion), 0) / clothes.length >= 2
}
