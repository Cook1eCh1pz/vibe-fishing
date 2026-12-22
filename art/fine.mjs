// Fine rendering: a terminal cell holds 2x4 small pixels but only two colours and one character.
// For every cell this picks the block character and colour pair that come closest to the picture.
const SHAPES = [
  ['▄', 0b11110000], ['▀', 0b00001111], ['▌', 0b01010101], ['▐', 0b10101010],
  ['▖', 0b01010000], ['▗', 0b10100000], ['▘', 0b00000101], ['▝', 0b00001010],
  ['▙', 0b11110101], ['▛', 0b01011111], ['▜', 0b10101111], ['▟', 0b11111010],
  ['▚', 0b10100101], ['▞', 0b01011010], ['▂', 0b11000000], ['▆', 0b11111100],
]
const CLEAR = 60_000
const off = (a, b) => (a[0] - b[0]) ** 2 * 0.9 + (a[1] - b[1]) ** 2 * 1.4 + (a[2] - b[2]) ** 2 * 0.7
/** The colour that stands for a group best: its own most typical pixel, so eyes and outlines stay crisp instead of blending. */
const typical = group => {
  let best = null, least = Infinity
  for (const c of group) { let sum = 0; for (const d of group) sum += off(c, d); if (sum < least) { least = sum; best = c } }
  return [best, least]
}
// Most of a picture is the same from frame to frame, so answers are kept.
const known = new Map()
/** Eight pixels, row by row, each [r, g, b] or undefined; gives { ch, fg, bg } or null. */
export function fit(p) {
  let key = ''
  for (let i = 0; i < 8; i++) key += p[i] ? String.fromCharCode(p[i][0] >> 3 << 10 | p[i][1] >> 3 << 5 | p[i][2] >> 3, 1) : '\0'
  let cell = known.get(key)
  if (cell === undefined) {
    if (known.size > 6_000) known.clear()
    known.set(key, cell = search(p.map(c => c && [c[0], c[1], c[2]])))
  }
  return cell
}
function search(p) {
  let solid = 0
  for (let i = 0; i < 8; i++) if (p[i]) solid |= 1 << i
  if (!solid) return null
  let best = null, least = Infinity
  const consider = (ch, mask) => {
    const on = [], out = []
    let holes = 0, spill = 0
    for (let i = 0; i < 8; i++) (mask >> i & 1 ? on : out).push(p[i])
    const ink = on.filter(Boolean), back = out.filter(Boolean)
    if (!ink.length) return
    holes = on.length - ink.length
    const isBackClear = back.length * 2 < out.length || !out.length
    if (isBackClear) spill = back.length; else holes += out.length - back.length
    const [fg, a] = typical(ink), [bg, b] = isBackClear ? [null, 0] : typical(back), cost = a + b + (holes + spill) * CLEAR
    if (cost < least) { least = cost; best = { ch, fg, bg } }
  }
  consider('█', 255)
  for (const [ch, mask] of SHAPES) consider(ch, mask)
  return best
}
export const MASKS = Object.fromEntries([['█', 255], ...SHAPES])

const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5]
const DOTS = [0x01, 0x08, 0x02, 0x10, 0x04, 0x20, 0x40, 0x80]
/** Glow, rain, stars and lines: anything see-through becomes tiny dots, denser where it is stronger. */
const dots = (x, y, p) => {
  let bits = 0, r = 0, g = 0, b = 0, sum = 0
  for (let i = 0; i < 8; i++) {
    const c = p[i]
    if (!c || c[3] <= (BAYER[((y * 4 + (i >> 1)) & 3) * 4 + ((x * 2 + (i & 1)) & 3)] + 0.5) / 17) continue
    const k = 0.45 + 0.55 * c[3]
    bits |= DOTS[i]; r += c[0] * k; g += c[1] * k; b += c[2] * k; sum++
  }
  return bits ? { ch: String.fromCharCode(0x2800 + bits), fg: [r / sum, g / sum, b / sum], bg: null } : null
}
const dim = c => [c[0] * 0.85, c[1] * 0.85, c[2] * 0.85]
/** Characters: two big square pixels to a cell, each in its own colour, and grain where the two are close. */
const portrait = (x, y, a, b) => {
  if (!a) return { ch: '▄', fg: dim(b), bg: null }
  if (!b || Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) + Math.abs(a[2] - b[2]) >= 130) return { ch: '▀', fg: dim(a), bg: b ? dim(b) : null }
  const c = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2]
  return { ch: (x + y) % 2 ? '▒' : '░', fg: c, bg: [c[0] * 0.6, c[1] * 0.6, c[2] * 0.6] }
}
/** Converts { w, h, px } to rows of cells. A pixel is [r, g, b, alpha, layer]; layer 'c' gets grain where it is flat, layer 'k' is a character. */
export function fineCells({ w, h, px }) {
  const p = Array(8)
  return Array.from({ length: h / 4 }, (_, y) => Array.from({ length: w / 2 }, (_, x) => {
    let solid = 0, any = 0, grain = 0, face = 0
    for (let i = 0; i < 8; i++) {
      const c = p[i] = px[(y * 4 + (i >> 1)) * w + x * 2 + (i & 1)]
      if (c) { any++; if (c[3] > 0.95) { solid++; if (c[4] === 'c') grain++; else if (c[4] === 'k') face++ } }
    }
    if (!any) return null
    if (!solid) return dots(x, y, p)
    if (face && face === solid && face % 4 === 0 && !p[0] === !p[3] && !p[4] === !p[7]) return portrait(x, y, p[0]?.[4] && p[0], p[4]?.[4] && p[4])
    if (grain === 8 && p.every(c => off(c, p[0]) < 700)) { const c = p[0]; return { ch: (x + y) % 2 ? '▒' : '░', fg: c, bg: [c[0] * 0.7, c[1] * 0.7, c[2] * 0.7] } }
    if (solid === 8 && p.every(c => off(c, p[0]) < 30)) return { ch: '█', fg: p[0], bg: null }
    for (let i = 0; i < 8; i++) if (p[i] && p[i][3] <= 0.95) p[i] = undefined; else if (p[i]?.[4] === 'k') p[i] = dim(p[i])
    return fit(p)
  }))
}
