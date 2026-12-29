import { allOutfits, isGoodLook, isNeutral } from './outfits.ts'
import { OCCASIONS, type Category, type Item, type Occasion, type Tags } from './types.ts'

export interface Weakness {
  id: string
  title: string
  why: string
  buy: Tags[]
  /** Good outfits you gain by adding the first suggestion. */
  unlocks: number
  severity: 'high' | 'medium' | 'low'
}
export interface Analysis {
  weaknesses: Weakness[]
  readiness: { occasion: Occasion; good: number; status: 'strong' | 'thin' | 'missing' }[]
}

const THIN = 6
const lookKeys = (closet: Item[], occasion: Occasion): string[] => {
  // Accessories are left out, so swapping a scarf isn't a "new outfit".
  const clothes = closet.filter((i) => i.category !== 'accessories')
  const byId = new Map(clothes.map((i) => [i.id, i]))
  return allOutfits(clothes, occasion).filter((o) => isGoodLook(o.itemIds.map((id) => byId.get(id)!), occasion)).map((o) => o.key)
}
const looks = (closet: Item[], occasion: Occasion) => lookKeys(closet, occasion).length
/** Distinct good outfits across occasions; one that suits both Work and Date counts once. */
const totalLooks = (closet: Item[]) => new Set(OCCASIONS.flatMap((o) => lookKeys(closet, o))).size

const buy = (name: string, category: Category, color: Tags['color'], vibe: Tags['vibe'], warmth: Tags['warmth']): Tags => ({ name, category, color, vibe, warmth })

/** Versatile pieces to test against the closet when an occasion is thin. */
const STAPLES: Tags[] = [
  buy('White button-up shirt', 'tops', 'white', 'classic', 'medium'), buy('Black silk shirt', 'tops', 'black', 'elegant', 'medium'),
  buy('Heavyweight grey tee', 'tops', 'grey', 'casual', 'medium'), buy('Cream cable-knit sweater', 'tops', 'white', 'classic', 'warm'),
  buy('Black tailored trousers', 'bottoms', 'black', 'classic', 'medium'), buy('Straight-leg dark jeans', 'bottoms', 'navy', 'casual', 'medium'),
  buy('Charcoal wool trousers', 'bottoms', 'grey', 'minimal', 'warm'), buy('Black midi dress', 'dresses', 'black', 'elegant', 'medium'),
  buy('White leather sneakers', 'shoes', 'white', 'casual', 'medium'), buy('Black leather ankle boots', 'shoes', 'black', 'elegant', 'warm'),
  buy('Navy wool overcoat', 'outerwear', 'navy', 'classic', 'warm'), buy('Black leather jacket', 'outerwear', 'black', 'edgy', 'medium'),
]
/** When no single purchase is enough: a set that works on its own. */
const STARTER: Record<Occasion, Tags[]> = {
  Work: [STAPLES[0], STAPLES[4], buy('Black leather loafers', 'shoes', 'black', 'classic', 'medium')],
  Hangout: [STAPLES[2], STAPLES[5], STAPLES[8]],
  Date: [STAPLES[7], buy('Black leather heels or dress shoes', 'shoes', 'black', 'elegant', 'medium')],
  'Cold Weather': [STAPLES[3], STAPLES[6], STAPLES[9], STAPLES[10]],
}
const owned = (t: Tags, i = 0): Item => ({ ...t, id: `__new${i}`, image: '', createdAt: 0 })

export function analyzeWardrobe(closet: Item[]): Analysis {
  const n = (c: Category, f: (i: Item) => boolean = () => true) => closet.filter((i) => i.category === c && f(i)).length
  const found: Omit<Weakness, 'unlocks'>[] = []
  const add = (id: string, severity: Weakness['severity'], title: string, why: string, ...items: Tags[]) => {
    // Skip basics they already have in that color. `thin-` picks were already tested against the closet.
    const fresh = items.filter((t) => id.startsWith('thin-') || !closet.some((i) => i.category === t.category && i.color === t.color))
    found.push({ id, severity, title, why, buy: fresh.length ? fresh : items })
  }
  const count = (k: number, one: string, many = one + 's') => (k === 0 ? `no ${many}` : k === 1 ? `only 1 ${one}` : `${k} ${many}`)

  const tops = n('tops'), bottoms = n('bottoms'), shoes = n('shoes')
  if (tops < 3 || tops < bottoms * 1.5)
    add('tops', tops === 0 ? 'high' : 'medium', 'Not enough tops', `You have ${count(tops, 'top')} for ${bottoms} bottom${bottoms === 1 ? '' : 's'}. Tops change a look most, so aim for about two per bottom.`,
      buy('White crew-neck tee', 'tops', 'white', 'minimal', 'light'), buy('Light blue Oxford shirt', 'tops', 'blue', 'classic', 'medium'))
  if (bottoms < 2 || (tops >= 6 && bottoms < tops / 4))
    add('bottoms', bottoms === 0 ? 'high' : 'medium', 'Not enough bottoms', `You have ${count(bottoms, 'bottom')} for ${tops} top${tops === 1 ? '' : 's'}, so outfits repeat quickly.`,
      buy('Black tailored trousers', 'bottoms', 'black', 'classic', 'medium'), buy('Straight-leg dark jeans', 'bottoms', 'navy', 'casual', 'medium'))
  if (shoes < 2)
    add('shoes', shoes === 0 ? 'high' : 'medium', 'Shoes limit your outfits', `You have ${count(shoes, 'pair of shoes', 'shoes')}. One casual and one smart pair covers most occasions.`,
      buy('White leather sneakers', 'shoes', 'white', 'minimal', 'medium'), buy('Black leather loafers', 'shoes', 'black', 'classic', 'medium'))
  if (n('outerwear') === 0)
    add('outerwear', 'high', 'No outerwear', 'Cold Weather outfits need a coat or jacket, so none can be built yet.', buy('Wool overcoat', 'outerwear', 'navy', 'classic', 'warm'))
  else if (n('outerwear', (i) => i.warmth === 'warm') === 0)
    add('warm-coat', 'high', 'No truly warm coat', 'Your outerwear is light or mid-weight, which won’t cover a real winter day.', buy('Insulated wool overcoat', 'outerwear', 'navy', 'classic', 'warm'))
  if (tops > 0 && n('tops', (i) => i.warmth === 'warm') === 0)
    add('knits', 'medium', 'No warm layer for under a coat', 'None of your tops are tagged warm.', buy('Merino crew-neck sweater', 'tops', 'grey', 'minimal', 'warm'))
  if (bottoms > 0 && n('bottoms', (i) => isNeutral(i.color)) === 0)
    add('neutral-bottoms', 'medium', 'No neutral bottoms', 'Every bottom is a statement color, which limits what can go on top.', buy('Black straight trousers', 'bottoms', 'black', 'minimal', 'medium'))

  const clothes = closet.filter((i) => i.category !== 'accessories')
  const neutral = clothes.filter((i) => isNeutral(i.color)).length
  if (clothes.length >= 6 && neutral / clothes.length > 0.85)
    add('color', 'low', 'Almost no color', `${neutral} of ${clothes.length} pieces are neutral. One colored top makes the rest feel new.`, buy('Forest green knit', 'tops', 'green', 'classic', 'medium'))
  if (clothes.length >= 6 && neutral / clothes.length < 0.4)
    add('neutrals', 'medium', 'Too few neutrals to anchor color', `Only ${neutral} of ${clothes.length} pieces are neutral, so many combinations clash.`, buy('White crew-neck tee', 'tops', 'white', 'minimal', 'light'))

  for (const o of OCCASIONS) {
    const now = looks(closet, o)
    if (now >= THIN) continue
    const best = STAPLES.map((t) => ({ t, gain: looks([...closet, owned(t)], o) - now })).filter((x) => x.gain > 0).sort((a, b) => b.gain - a.gain).slice(0, 2)
    const picks = best.length ? best.map((x) => x.t) : STARTER[o]
    add(`thin-${o}`, now === 0 ? 'high' : 'medium', `${now === 0 ? 'Nothing quite right' : 'Few options'} for ${{ Work: 'work', Hangout: 'hanging out', Date: 'a date', 'Cold Weather': 'cold weather' }[o]}`,
        `Your closet makes ${count(now, 'good outfit')} here. ${best.length ? 'These pieces add the most.' : 'No single piece fixes that, but this set works together.'}`, ...picks)
  }
  if (closet.length >= 5 && n('accessories') === 0) add('accessories', 'low', 'No accessories', 'A belt, scarf or bag finishes simple outfits.', buy('Brown leather belt', 'accessories', 'brown', 'classic', 'medium'))

  const before = totalLooks(closet)
  const rank = { high: 0, medium: 1, low: 2 }
  const weaknesses = found
    .map((w) => ({ ...w, unlocks: Math.max(0, totalLooks([...closet, owned(w.buy[0])]) - before) }))
    .sort((a, b) => rank[a.severity] - rank[b.severity] || b.unlocks - a.unlocks)

  return {
    weaknesses,
    readiness: OCCASIONS.map((occasion) => {
      const good = looks(closet, occasion)
      return { occasion, good, status: good === 0 ? 'missing' : good < THIN ? 'thin' : 'strong' }
    }),
  }
}
