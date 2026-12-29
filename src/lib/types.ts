export const CATEGORIES = ['tops', 'bottoms', 'dresses', 'outerwear', 'shoes', 'accessories'] as const
export const COLORS = ['black', 'white', 'grey', 'navy', 'beige', 'brown', 'blue', 'green', 'red', 'pink', 'purple', 'orange', 'yellow', 'multicolor'] as const
export const VIBES = ['casual', 'classic', 'minimal', 'elegant', 'streetwear', 'sporty', 'romantic', 'edgy'] as const
export const WARMTHS = ['light', 'medium', 'warm'] as const
export const OCCASIONS = ['Work', 'Hangout', 'Date', 'Cold Weather'] as const

export type Category = (typeof CATEGORIES)[number]
export type Color = (typeof COLORS)[number]
export type Vibe = (typeof VIBES)[number]
export type Warmth = (typeof WARMTHS)[number]
export type Occasion = (typeof OCCASIONS)[number]

export interface Tags {
  name: string
  category: Category
  color: Color
  vibe: Vibe
  warmth: Warmth
}
export interface Item extends Tags {
  id: string
  image: string // /photos/ URL once stored, a data URL before that
  createdAt: number
  sample?: boolean
}
export interface Outfit {
  key: string // sorted item ids
  itemIds: string[]
  occasion: Occasion
}
export interface SavedOutfit extends Outfit {
  id: string
  name: string
  createdAt: number
}
export interface Trip {
  id: string
  name: string
  itemIds: string[]
  packedIds: string[]
  createdAt: number
}
export interface BodyPhoto {
  id: string
  image: string
  createdAt: number
}
export interface TryOn {
  id: string // `${bodyId}:${outfit key}`
  image: string
  createdAt: number
}

export const COLOR_HEX: Record<Color, string> = {
  black: '#1d1d20', white: '#fbfbf8', grey: '#9a9ea3', navy: '#22304f', beige: '#d9c7a7', brown: '#7a5236', blue: '#4d83c4',
  green: '#4f7d57', red: '#bf3434', pink: '#e79bb0', purple: '#7d5aa0', orange: '#dd7a35', yellow: '#ecc440',
  multicolor: 'conic-gradient(#bf3434,#ecc440,#4f7d57,#4d83c4,#7d5aa0,#bf3434)',
}
