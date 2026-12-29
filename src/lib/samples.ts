import type { Item, Tags } from './types.ts'

const S: Record<string, (c: string) => string> = {
  tee: (c) => `<path d="M95 60 L60 78 L30 130 L62 150 L76 128 L76 250 L224 250 L224 128 L238 150 L270 130 L240 78 L205 60 Q150 98 95 60Z" fill="${c}"/><path d="M95 60 Q150 98 205 60" class="l"/>`,
  shirt: (c) => `<path d="M105 52 L62 74 L36 226 L70 232 L82 140 L80 256 L220 256 L218 140 L230 232 L264 226 L238 74 L195 52 L150 78Z" fill="${c}"/><path d="M105 52 L128 98 L150 78 L172 98 L195 52 M150 78 V256" class="l"/><g class="d"><circle cx="157" cy="118" r="2.6"/><circle cx="157" cy="156" r="2.6"/><circle cx="157" cy="194" r="2.6"/><circle cx="157" cy="230" r="2.6"/></g>`,
  knit: (c) => `<path d="M108 54 L64 76 L34 236 L72 244 L84 150 L82 258 L218 258 L216 150 L228 244 L266 236 L236 76 L192 54 Q150 82 108 54Z" fill="${c}"/><path d="M108 54 Q150 82 192 54 M112 64 Q150 92 188 64 M82 244 H218 M36 224 L74 232 M264 224 L226 232 M120 110 V236 M150 104 V236 M180 110 V236" class="l"/>`,
  pants: (c) => `<path d="M96 36 H204 L222 268 H168 L150 112 L132 268 H78Z" fill="${c}"/><path d="M95 52 H205 M150 52 V112 M108 52 L98 84 M192 52 L202 84" class="l"/>`,
  skirt: (c) => `<path d="M104 56 H196 L240 240 Q150 262 60 240Z" fill="${c}"/><path d="M102 70 H198 M126 72 L108 248 M150 72 V252 M174 72 L192 248" class="l"/>`,
  dress: (c) => `<path d="M112 30 L120 30 L126 62 Q150 78 174 62 L180 30 L188 30 L200 92 L184 134 L226 264 Q150 284 74 264 L116 134 L100 92Z" fill="${c}"/><path d="M116 134 Q150 144 184 134" class="l"/>`,
  coat: (c) => `<path d="M112 32 L66 54 L38 206 L74 214 L84 142 L74 276 L226 276 L216 142 L226 214 L262 206 L234 54 L188 32 L150 60Z" fill="${c}"/><path d="M112 32 L122 110 L150 146 L178 110 L188 32 M150 146 V276 M92 196 H124 M176 196 H208" class="l"/><g class="d"><circle cx="140" cy="168" r="4"/><circle cx="140" cy="204" r="4"/></g>`,
  jacket: (c) => `<path d="M108 50 L62 72 L36 218 L74 226 L84 144 L82 234 L218 234 L216 144 L226 226 L264 218 L238 72 L192 50 L150 72Z" fill="${c}"/><path d="M108 50 L126 90 L150 72 L174 90 L192 50 M150 72 V234 M82 216 H218 M96 112 H132 V140 H96Z M168 112 H204 V140 H168Z" class="l"/>`,
  sneaker: (c) => `<path d="M42 134 Q60 144 88 130 L142 164 Q196 176 252 190 Q268 200 262 218 H42Z" fill="${c}"/><path d="M40 212 H264 V226 Q264 232 256 232 H48 Q40 232 40 224Z" fill="#f4f4f0" stroke="#0002"/><path d="M100 138 L88 158 M118 150 L106 170 M136 160 L124 180" class="l"/>`,
  scarf: (c) => `<path d="M88 66 Q150 26 212 66 Q222 104 178 118 L196 258 H146 L142 126 Q84 116 88 66Z" fill="${c}"/><path d="M104 78 Q150 104 198 78 M150 200 H188 M152 216 H190 M154 232 H192" class="l"/>`,
  bag: (c) => `<path d="M66 122 H234 L250 250 H50Z" fill="${c}"/><path d="M104 122 Q104 54 150 54 Q196 54 196 122" fill="none" stroke="${c}" stroke-width="10"/><path d="M62 154 H238" class="l"/>`,
}
const art = (shape: string, color: string) =>
  'data:image/svg+xml,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="600" height="600" viewBox="0 0 300 300"><style>.l{fill:none;stroke:#000;stroke-opacity:.22;stroke-width:2.5;stroke-linecap:round;stroke-linejoin:round}.d{fill:#000;fill-opacity:.3}</style><g stroke="#000" stroke-opacity=".1" stroke-width="1.5" stroke-linejoin="round">${S[shape](color)}</g></svg>`)

const ROWS: [string, string, string, Tags['category'], Tags['color'], Tags['vibe'], Tags['warmth']][] = [
  ['tee', '#fafaf6', 'White cotton tee', 'tops', 'white', 'minimal', 'light'],
  ['shirt', '#a9c6e6', 'Pale blue Oxford', 'tops', 'blue', 'classic', 'medium'],
  ['knit', '#4c7356', 'Forest ribbed knit', 'tops', 'green', 'classic', 'warm'],
  ['tee', '#c0453f', 'Brick graphic tee', 'tops', 'red', 'streetwear', 'light'],
  ['shirt', '#26262a', 'Black silk shirt', 'tops', 'black', 'elegant', 'light'],
  ['pants', '#34496f', 'Straight indigo jeans', 'bottoms', 'navy', 'casual', 'medium'],
  ['pants', '#2a2a2e', 'Black trousers', 'bottoms', 'black', 'classic', 'medium'],
  ['skirt', '#d6c3a1', 'Sand pleated skirt', 'bottoms', 'beige', 'romantic', 'light'],
  ['dress', '#8a3040', 'Wine slip dress', 'dresses', 'red', 'elegant', 'light'],
  ['coat', '#b8966a', 'Camel wool coat', 'outerwear', 'beige', 'classic', 'warm'],
  ['jacket', '#6289b5', 'Denim jacket', 'outerwear', 'blue', 'casual', 'medium'],
  ['sneaker', '#ecece6', 'White sneakers', 'shoes', 'white', 'casual', 'medium'],
  ['scarf', '#9a9ea3', 'Grey wool scarf', 'accessories', 'grey', 'minimal', 'warm'],
]

export const sampleCloset = (): Item[] =>
  ROWS.map(([shape, hex, name, category, color, vibe, warmth], i) => ({ id: `sample-${i}`, image: art(shape, hex), name, category, color, vibe, warmth, createdAt: Date.now() - i, sample: true }))
