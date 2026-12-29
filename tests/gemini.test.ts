import { expect, it } from 'vitest'
import { exportItems, skillText } from '../src/lib/gemini.ts'
import { sampleCloset } from '../src/lib/samples.ts'

const own = sampleCloset().map((i) => ({ ...i, sample: false }))

it('leaves sample pieces out', () => {
  expect(exportItems(sampleCloset())).toEqual([])
  expect(exportItems(own).length).toBe(own.length)
})
it('numbers pieces the same way in the list, outfits and sheets', () => {
  const items = exportItems([{ ...own[0], name: 'Odd | name\nhere' }, ...own.slice(1)])
  const n = items.findIndex((i) => i.id === own[0].id)
  const saved = [
    { id: 's', key: '', name: 'Friday', occasion: 'Work' as const, itemIds: [own[0].id], createdAt: 1 },
    { id: 'g', key: '', name: 'Ghost', occasion: 'Work' as const, itemIds: ['gone'], createdAt: 1 },
  ]
  const { 'SKILL.md': skill, 'wardrobe.md': list } = skillText(items, saved, [], 'today')
  expect(skill).toMatch(/^---\nname: my-wardrobe\ndescription: [^\n]+\n---\n/)
  expect(list).toContain(`| ${n + 1} | Odd name here | tops |`)
  expect(list).toContain(`- Friday (Work): #${n + 1} Odd name here`)
  expect(list).not.toContain('Ghost')
  expect(list.split('\n').find((l) => l.startsWith('| 13 |'))).toContain('sheet-02.jpg')
})
