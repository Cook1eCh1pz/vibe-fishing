// A small software canvas. It has no DOM, so the page, the native widget and the tests draw the same pixels.
import { render } from '../../art/fx.mjs'
import type { Sprite } from '../../hooks/art-data.ts'

export type RGB = readonly number[]
export type Buf = { w: number; h: number; px: Uint8ClampedArray<ArrayBuffer> }
export const newBuf = (w: number, h: number): Buf => ({ w, h, px: new Uint8ClampedArray(w * h * 4) })
export const hex = (s: string): RGB => [1, 3, 5].map(i => parseInt(s.slice(i, i + 2), 16))
export const hexOf = (n: number) => `#${n.toString(16).padStart(6, '0')}`
export const mix = (a: RGB, b: RGB, u: number): RGB => [a[0]! + (b[0]! - a[0]!) * u, a[1]! + (b[1]! - a[1]!) * u, a[2]! + (b[2]! - a[2]!) * u]

export function put(b: Buf, x: number, y: number, c: RGB, a = 1) {
  x = Math.round(x); y = Math.round(y)
  if (x < 0 || y < 0 || x >= b.w || y >= b.h || a <= 0.01) return
  const i = (y * b.w + x) * 4, p = b.px, under = p[i + 3]! / 255, k = under === 0 ? 1 : Math.min(1, a / (a + under * (1 - a)))
  p[i] = p[i]! + (c[0]! - p[i]!) * k; p[i + 1] = p[i + 1]! + (c[1]! - p[i + 1]!) * k; p[i + 2] = p[i + 2]! + (c[2]! - p[i + 2]!) * k
  p[i + 3] = (a + under * (1 - a)) * 255
}
export const box = (b: Buf, x: number, y: number, w: number, h: number, c: RGB, a = 1) => { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) put(b, x + i, y + j, c, a) }
export function line(b: Buf, x0: number, y0: number, x1: number, y1: number, sag: number, c: RGB, a = 1) {
  const n = Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)) * 1.2)
  let last = ''
  for (let k = 0; k <= n; k++) {
    const u = k / n, x = Math.round(x0 + (x1 - x0) * u), y = Math.round(y0 + (y1 - y0) * (u * (1 - sag) + u * u * sag)), key = `${x},${y}`
    if (key !== last) put(b, x, y, c, a)
    last = key
  }
}

type Stamp = { t?: number; frame?: string; scale?: number; isFlipped?: boolean; tint?: { color: RGB; amount: number }; alpha?: number; margin?: number }
/** Draws a sprite with its effects; (ox, oy) is where its own top left pixel goes. */
export function stamp(b: Buf, sprite: Sprite, ox: number, oy: number, { t = 0, frame = 'idle', scale = 1, isFlipped = false, tint, alpha = 1, margin = sprite.fx.length ? 7 : 0 }: Stamp = {}) {
  const art = render(sprite, t, frame, margin)
  for (let i = 0; i < art.px.length; i++) {
    const p = art.px[i]
    if (!p) continue
    const ax = i % art.w, x = ox + ((isFlipped ? art.w - 1 - ax : ax) - margin) * scale, y = oy + (Math.floor(i / art.w) - margin) * scale
    const own: RGB = [p[0], p[1], p[2]], c = tint ? mix(own, tint.color, tint.amount) : own
    for (let j = 0; j < scale; j++) for (let k = 0; k < scale; k++) put(b, x + k, y + j, c, p[3] * alpha)
  }
}
export const sizeOf = (s: Sprite) => ({ w: s.frames.idle![0]!.length, h: s.frames.idle!.length })

const grey = (c: RGB) => c[0]! * 0.3 + c[1]! * 0.59 + c[2]! * 0.11
const recolor = (s: Sprite, f: (c: RGB) => RGB): Sprite['palette'] => Object.fromEntries(Object.entries(s.palette).map(([k, v]) => [k, `#${f(hex(v)).map(n => Math.max(0, Math.min(255, Math.round(n))).toString(16).padStart(2, '0')).join('')}`]))
const FINISH: Record<string, (s: Sprite) => Partial<Sprite>> = {
  Wet: s => ({ fx: [...s.fx, { type: 'sparks', colors: '#7fd4ff,#d5f3ff', count: 5, at: 'all', move: 'down', life: 1.2, reach: 5, shape: 'dot' }] }),
  Shiny: s => ({ fx: [...s.fx, { type: 'shimmer', color: '#ffffff', every: 2, width: 4, power: 0.9, keys: '' }, { type: 'sparks', colors: '#ffffff', count: 4, at: 'all', move: 'still', life: 1.2, reach: 3, shape: 'plus' }] }),
  Cached: s => ({ palette: recolor(s, c => mix([grey(c), grey(c), grey(c)], [120, 200, 255], 0.35)) }),
  Golden: s => ({ palette: recolor(s, c => mix([70, 34, 0], [255, 232, 120], Math.min(1, grey(c) / 215))), fx: [...s.fx, { type: 'shimmer', color: '#fffbe0', every: 2.4, width: 4, power: 0.9, keys: '' }] }),
  Glitched: s => ({ fx: [...s.fx, { type: 'glitch', every: 1.1, colors: '#ff2e88,#2ef2ff', shift: 4 }] }),
  Rainbow: s => ({ fx: [{ type: 'hue', keys: '', every: 2.5, spread: 0.04 }, ...s.fx] }),
  Hallucinated: s => ({ fx: [{ type: 'hue', keys: '', every: 1.2, spread: 0.12 }, ...s.fx, { type: 'glitch', every: 1.6, colors: '#b57bff,#7dff5a', shift: 3 }, { type: 'glow', color: '#c07bff', size: 3, power: 0.5, every: 2, at: 'all', rainbow: 1 }] }),
  Void: s => ({ palette: recolor(s, c => mix([8, 4, 20], [90, 50, 160], grey(c) / 255)), fx: [{ type: 'glow', color: '#8a4bff', size: 3, power: 0.6, every: 2, at: 'all', rainbow: 0 }, { type: 'sparks', colors: '#b57bff,#ff7ad9', count: 7, at: 'all', move: 'in', life: 1.4, reach: 8, shape: 'dot' }] }),
}
/** The same fish wearing its finish. */
export const inFinish = (s: Sprite, finish: string | null): Sprite => ({ ...s, ...(finish && FINISH[finish]?.(s)) })
