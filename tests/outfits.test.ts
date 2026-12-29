import { describe, expect, it } from 'vitest'
import { allOutfits, colorScore, generateOutfits, missingFor } from '../src/lib/outfits.ts'
import { analyzeWardrobe } from '../src/lib/analysis.ts'
import { sampleCloset } from '../src/lib/samples.ts'
import { OCCASIONS, type Item } from '../src/lib/types.ts'

const closet = sampleCloset()
const get = (id: string) => closet.find((i) => i.id === id)!
const cats = (ids: string[], from = closet) => ids.map((id) => from.find((i) => i.id === id)!.category)

describe('generateOutfits', () => {
  it.each(OCCASIONS)('makes 3 distinct, wearable outfits from the closet for %s', (occasion) => {
    const { outfits } = generateOutfits(closet, occasion)
    expect(new Set(outfits.map((o) => o.key)).size).toBe(3)
    for (const o of outfits) {
      const c = cats(o.itemIds)
      expect(new Set(c).size).toBe(c.length)
      expect(c.includes('dresses') ? !c.includes('tops') && !c.includes('bottoms') : c.includes('tops') && c.includes('bottoms')).toBe(true)
      expect(c).toContain('shoes')
    }
  })
  it('always layers for cold weather', () => {
    for (const o of allOutfits(closet, 'Cold Weather')) expect(cats(o.itemIds)).toContain('outerwear')
  })
  it.each(closet.map((i) => [i.name, i] as const))('keeps the anchor: %s', (_n, anchor) => {
    for (const occasion of OCCASIONS) {
      const { outfits } = generateOutfits(closet, occasion, { anchor })
      expect(outfits.length).toBe(3)
      for (const o of outfits) expect(o.itemIds).toContain(anchor.id)
    }
  })
  it('shuffles without repeats until the pool is used up, then wraps', () => {
    const small: Item[] = closet.filter((i) => ['tops', 'bottoms'].includes(i.category)).slice(0, 7) // 5 x 2
    const seen = new Set<string>()
    for (let r = 0; r < 3; r++) {
      const { outfits, wrapped } = generateOutfits(small, 'Work', { seen })
      expect(wrapped).toBe(false)
      for (const o of outfits) { expect(seen.has(o.key)).toBe(false); seen.add(o.key) }
    }
    expect(generateOutfits(small, 'Work', { seen }).wrapped).toBe(true)
  })
  it('explains what is missing', () => {
    expect(generateOutfits([], 'Work').outfits).toEqual([])
    expect(missingFor([get('sample-0')], 'Cold Weather')).toEqual(['a bottom', 'outerwear'])
    expect(missingFor([get('sample-0'), get('sample-8')], 'Work', get('sample-0'))).toEqual(['a bottom'])
  })
  it('stays fast with a big closet', () => {
    const big = Array.from({ length: 30 }, (_, k) => closet.map((i) => ({ ...i, id: `${i.id}-${k}` }))).flat()
    const t = performance.now()
    generateOutfits(big, 'Work')
    expect(performance.now() - t).toBeLessThan(1500)
  })
  it('judges color', () => {
    expect(colorScore('black', 'red')).toBeGreaterThan(colorScore('red', 'green'))
  })
})

describe('analyzeWardrobe', () => {
  it('flags missing outerwear and measures what it unlocks', () => {
    const a = analyzeWardrobe(closet.filter((i) => i.category !== 'outerwear'))
    const w = a.weaknesses.find((x) => x.id === 'outerwear')!
    expect(w.severity).toBe('high')
    expect(w.unlocks).toBeGreaterThan(0)
    expect(a.readiness.find((r) => r.occasion === 'Cold Weather')!.status).toBe('missing')
  })
  it('does not invent gaps that are covered', () => {
    const ids = analyzeWardrobe(closet).weaknesses.map((w) => w.id)
    expect(ids).not.toContain('outerwear')
    expect(ids).not.toContain('thin-Work')
  })
  it('sees that gym clothes do not cover work, and suggests something that helps', () => {
    const gym = closet.map((i) => ({ ...i, vibe: 'sporty' as const }))
    const a = analyzeWardrobe(gym)
    expect(a.readiness.find((r) => r.occasion === 'Work')!.good).toBe(0)
    // One purchase cannot fix an all-sporty closet, so it suggests a set, and that set must work.
    const set = a.weaknesses.find((w) => w.id === 'thin-Work')!.buy
    expect(set.length).toBeGreaterThan(1)
    expect(analyzeWardrobe([...gym, ...set.map((t, i) => ({ ...t, id: `n${i}`, image: '', createdAt: 0 }))]).readiness[0].good).toBeGreaterThan(0)
    const oneOff = closet.map((i) => (i.category === 'tops' ? { ...i, vibe: 'sporty' as const } : i)).filter((i) => i.category !== 'dresses')
    const thin = analyzeWardrobe(oneOff).weaknesses.find((w) => w.id === 'thin-Work')!
    expect(thin.buy[0].category).toBe('tops')
    expect(thin.unlocks).toBeGreaterThan(0)
  })
})
