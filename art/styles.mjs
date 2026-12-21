// Render styles: turn a pixel buffer from fx.mjs into terminal cells. One cell covers 1x2 pixels and
// holds one character, one text colour and one background, which is all a terminal can draw.
const lum = c => (c[0] * 0.3 + c[1] * 0.59 + c[2] * 0.11) / 255
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5]
const DOT = [[0x01, 0x08], [0x02, 0x10], [0x04, 0x20], [0x40, 0x80]]
const CODE = 'const fish=await(cast)=>{if(bug)return;}'
const scale = (c, k) => [c[0] * k, c[1] * k, c[2] * k]
// Dotted looks have no filled area to carry dark colours, so lift them until they show on black.
// Glow pixels keep their hue but fade, so an aura never outshines the rod inside it.
const lift = c => { const l = lum(c), k = c[3] > 0.9 ? 1 : 0.35 + 0.65 * c[3]; return [0, 1, 2].map(i => (c[i] + Math.max(0, 0.3 - l) * 150) * k) }
// Near-black pixels (pupils, mouths) become gaps: that is how a dotted face stays readable.
const ink = p => !p || (p[3] > 0.9 && lum(p) < 0.19) ? 0 : p[3] > 0.9 ? 0.3 + 0.7 * Math.sqrt(lum(p)) : p[3] * 0.55
const flat = (a, b) => a?.[3] > 0.9 && b?.[3] > 0.9 && Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) + Math.abs(a[2] - b[2]) < 130
const dim = (p, k) => p && [p[0] * k, p[1] * k, p[2] * k, p[3]]
// One text colour for two pixels: blend near colours, otherwise the stronger one wins.
const pair = (a, b) => {
  if (!a || !b) return a ?? b
  const d = Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) + Math.abs(a[2] - b[2])
  if (d < 130) return [0, 1, 2, 3].map(i => (a[i] + b[i]) / 2)
  return ink(a) >= ink(b) ? a : b
}
const braille = (x, y, a, b, level) => {
  let bits = 0
  for (let r = 0; r < 4; r++) for (let c = 0; c < 2; c++) {
    const v = level(r < 2 ? a : b)
    if (v > (BAYER[((y * 4 + r) % 4) * 4 + (x * 2 + c) % 4] + 0.5) / 16) bits |= DOT[r][c]
  }
  return bits ? String.fromCharCode(0x2800 + bits) : ' '
}
const blocks = (a, b, bg) => {
  const on = p => p && p[3] > 0.02 ? [0, 1, 2].map(i => bg[i] + (p[i] - bg[i]) * p[3]) : null
  const t = on(a), u = on(b)
  return t ? { ch: '▀', fg: t, bg: u } : u ? { ch: '▄', fg: u } : null
}
const ramp = (chars, a, b) => chars[Math.min(chars.length - 1, Math.floor((ink(a) + ink(b)) / 2 * chars.length * 0.999))]
const half = (a, b, both, top, bottom) => ink(a) > 0.12 && ink(b) > 0.12 ? both : ink(a) > 0.12 ? top : ink(b) > 0.12 ? bottom : ' '

const grain = (x, y, a, b, bg) => {
  if (!flat(a, b)) return blocks(dim(a, 0.85), dim(b, 0.85), bg)
  const c = pair(a, b)
  return { ch: (x + y) % 2 ? '▒' : '░', fg: c, bg: scale(c, 0.6) }
}

export const STYLES = [
  // Pixels carry a layer in slot 4: 'c' marks the character. Half-clear pixels are aura.
  { id: 'final', name: 'Your mix', about: 'Grain character, solid rod, dotted aura.', cell: (x, y, a, b, bg) => {
    const s = p => p && p[3] > 0.95 ? p : undefined, t = s(a), u = s(b)
    if (!t && !u) return { ch: braille(x, y, a, b, p => p ? p[3] * 0.8 : 0), fg: lift(pair(a, b)) }
    return (!t || t[4] === 'c') && (!u || u[4] === 'c') ? grain(x, y, t, u, bg) : blocks(t?.[4] === 'c' ? dim(t, 0.85) : t, u?.[4] === 'c' ? dim(u, 0.85) : u, bg)
  } },
  { id: 'blocks', name: 'Blocks', about: 'What we have now.', cell: (x, y, a, b, bg) => blocks(a, b, bg) },
  { id: 'dots', name: 'Dots', about: 'Every pixel becomes four tiny dots.', cell: (x, y, a, b) => ({ ch: braille(x, y, a, b, p => ink(p) && (p[3] > 0.9 ? 1 : p[3] * 0.6)), fg: lift(pair(a, b)) }) },
  { id: 'halftone', name: 'Halftone', about: 'Brighter means more dots, like a newspaper photo.', cell: (x, y, a, b) => ({ ch: braille(x, y, a, b, ink), fg: lift(pair(a, b)) }) },
  { id: 'soft', name: 'Soft dots', about: 'Dots over a dark tint of the same colour.', cell: (x, y, a, b, bg) => {
    const c = pair(a, b)
    if (flat(a, b)) return { ch: braille(x, y, a, b, p => 0.25 + ink(p) * 0.4), fg: c, bg: scale(c, 0.62) }
    return a?.[3] > 0.9 || b?.[3] > 0.9 ? blocks(dim(a, 0.8), dim(b, 0.8), bg) : { ch: braille(x, y, a, b, ink), fg: lift(c) } } },
  { id: 'led', name: 'LED board', about: 'One dot per pixel on an even grid.', cell: (x, y, a, b) => {
    const bits = (ink(a) > 0.1 ? 0x01 : 0) | (ink(b) > 0.1 ? 0x04 : 0)
    return { ch: bits ? String.fromCharCode(0x2800 + bits) : ' ', fg: lift(pair(a, b)) } } },
  { id: 'big', name: 'Big dots', about: 'Round dots that grow with brightness.', cell: (x, y, a, b) => ({ ch: half(a, b, ramp('··•●●●', a, b), '˙', '.'), fg: lift(pair(a, b)) }) },
  { id: 'ascii', name: 'Classic ASCII', about: 'Keyboard characters, light to heavy.', cell: (x, y, a, b) => {
    const both = ink(a) > 0.12 && ink(b) > 0.12
    return { ch: both ? ramp('.:-=+*#%@@', a, b) : half(a, b, '', '"', '_'), fg: lift(pair(a, b)) } } },
  { id: 'code', name: 'Made of code', about: 'The picture is written in code.', cell: (x, y, a, b) => ({ ch: ink(a) + ink(b) > 0.3 ? CODE[(x + y * 7) % CODE.length] : ' ', fg: lift(pair(a, b)) }) },
  { id: 'hatch', name: 'Pen strokes', about: 'Slanted lines, like a sketch.', cell: (x, y, a, b) => {
    const v = (ink(a) + ink(b)) / 2
    return { ch: v > 0.72 ? '╳' : v > 0.12 ? '╱' : v > 0.05 ? '·' : ' ', fg: lift(pair(a, b)) } } },
  { id: 'shade', name: 'Grain', about: 'Shaded blocks with a rough texture.', cell: (x, y, a, b, bg) => {
    const c = pair(a, b)
    if (flat(a, b)) return { ch: (x + y) % 2 ? '▒' : '░', fg: c, bg: scale(c, 0.6) }
    return a?.[3] > 0.9 || b?.[3] > 0.9 ? blocks(dim(a, 0.85), dim(b, 0.85), bg) : { ch: ink(a) + ink(b) > 0.1 ? '░' : ' ', fg: lift(c) } } },
  { id: 'outline', name: 'Outline', about: 'Dotted edges, nearly empty inside.', cell: (x, y, a, b, bg, at) => {
    const edge = (px, py) => { const p = at(px, py); if (!p || !ink(p)) return 0; if (p[3] < 0.9) return p[3] * 0.3
      return [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([i, j]) => { const q = at(px + i, py + j); return !q || q[3] < 0.9 || Math.abs(lum(p) - lum(q)) > 0.25 }) ? 1 : 0.05 }
    const ea = edge(x, y * 2), eb = edge(x, y * 2 + 1)
    return { ch: braille(x, y, a, b, p => p === a ? ea : eb), fg: lift(ea >= eb ? a ?? b : b ?? a) } } },
  { id: 'mix', name: 'Solid + dotted aura', about: 'Blocks for the character and rod, dots for the glow.', cell: (x, y, a, b, bg) => {
    const s = p => p && p[3] > 0.95 ? p : null
    return s(a) || s(b) ? blocks(s(a), s(b), bg) : { ch: braille(x, y, a, b, p => p ? p[3] * 0.8 : 0), fg: lift(pair(a, b)) } } },
]

/** Converts { w, h, px } to rows of cells: null or { ch, fg, bg }. */
export function toCells({ w, h, px }, style, bg = [12, 12, 12]) {
  const at = (x, y) => x < 0 || y < 0 || x >= w || y >= h ? undefined : px[y * w + x]
  return Array.from({ length: h / 2 }, (_, y) => Array.from({ length: w }, (_, x) => {
    const a = at(x, y * 2), b = at(x, y * 2 + 1)
    return a || b ? style.cell(x, y, a, b, bg, at) : null
  }))
}
