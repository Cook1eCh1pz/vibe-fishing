// Draws the fishing spot. Pure: everything it shows comes in through View.
import { trim } from '../../art/trim.mjs'
import { AVATARS, BUDDIES, FISH, RODS } from '../../hooks/art-data.ts'
import type { Sprite } from '../../hooks/art-data.ts'
import { noise, paintSky, weatherAt } from '../../hooks/sky.ts'
import type { Weather } from '../../hooks/sky.ts'
import { box, hex, inFinish, line, mix, newBuf, put, sizeOf, stamp } from './pixels.ts'
import type { Buf, RGB } from './pixels.ts'

export type Act =
  | { kind: 'idle' }
  | { kind: 'charge' }
  | { kind: 'fly'; share: number }
  | { kind: 'wait' }
  | { kind: 'bite' }
  | { kind: 'reel'; pull: number }
  | { kind: 'leap'; share: number; sprite: Sprite; finish: string | null }
export type View = {
  now: number
  /** Row of the dock's top. The water starts just below. */
  shore: number
  place: number
  avatar: number
  rod: number
  buddy: number | null
  act: Act
  weather?: Weather
}

type Look = { sky: string[]; sea: string[]; foam: string; floor: string; weed: string[]; isNight?: boolean; far: (b: Buf, v: Spot) => void; near?: (b: Buf, v: Spot, t: number) => void }
type Spot = { W: number; H: number; sea: number }

const rgbs = (list: string[]) => list.map(hex)
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5]
/** A gradient in a few flat bands, dithered where they meet. */
function gradient(b: Buf, from: number, to: number, colors: string[], steps: number) {
  const list = rgbs(colors), at = (u: number) => { const p = Math.min(0.9999, Math.max(0, u)) * (list.length - 1), i = Math.floor(p); return mix(list[i]!, list[i + 1]!, p - i) }
  for (let y = Math.max(0, from); y < Math.min(b.h, to); y++) for (let x = 0; x < b.w; x++) {
    const u = (y - from) / (to - from) * steps, k = Math.floor(u) + (u % 1 > (BAYER[(y % 4) * 4 + x % 4]! + 0.5) / 16 ? 1 : 0)
    put(b, x, y, at(k / steps))
  }
}
const hill = (b: Buf, base: number, tall: (x: number) => number, c: string, edge?: string) => { const fill = hex(c), top = edge && hex(edge); for (let x = 0; x < b.w; x++) { const h = Math.round(tall(x)); for (let y = 0; y < h; y++) put(b, x, base - 1 - y, top && y >= h - 2 ? top : fill) } }
const disc = (b: Buf, cx: number, cy: number, r: number, c: RGB, a = 1) => { for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) if (x * x + y * y <= r * r + r * 0.6) put(b, cx + x, cy + y, c, a) }
function sun(b: Buf, x: number, y: number, r: number, c: string, glow: string) { for (const [k, a] of [[9, 0.12], [6, 0.16], [3, 0.22]] as const) disc(b, x, y, r + k, hex(glow), a); disc(b, x, y, r, hex(c)) }
function palm(b: Buf, x: number, base: number, tall: number, lean: number, dark = 0) {
  const shade = (c: string) => mix(hex(c), [20, 30, 60], dark)
  let tx = x
  for (let k = 0; k < tall; k++) { tx = x + lean * (k / tall) ** 2; put(b, tx, base - k, shade(k % 3 ? '#a8723c' : '#7c5128')); put(b, tx + 1, base - k, shade('#8a5c30')) }
  for (const [dx, drop] of [[-9, 5], [-7, 0], [-4, -3], [4, -3], [8, 0], [10, 5]] as const) for (let k = 0; k <= 8; k++) { const u = k / 8, px = tx + dx * u, py = base - tall - Math.sin(u * 2.4) * 3 + drop * u * u; put(b, px, py, shade('#4fd05e')); put(b, px, py + 1, shade('#2a9a4c')) }
}

const LOOKS: Look[] = [
  { sky: ['#2f9bf0', '#6cc8ff', '#c9f2ff'], sea: ['#35b9d6', '#1d86b8', '#12508a', '#0b2f5e'], foam: '#dffaff', floor: '#c9a15c', weed: ['#3fbf5c', '#2a8f4a'],
    far: (b, { W, sea }) => { sun(b, W - 24, sea - 86, 7, '#fff3a6', '#fff0a0'); hill(b, sea, x => 20 + Math.sin(x * 0.05 + 1) * 8, '#7fcf8e', '#a5e6a5'); hill(b, sea, x => 9 + Math.sin(x * 0.09 + 4) * 5, '#4fb46a', '#7fd67f'); for (const x of [70, 78, 101, 112]) { box(b, x, sea - 17, 2, 6, hex('#7a5230')); disc(b, x + 1, sea - 21, 5, hex('#2f9a55')); disc(b, x, sea - 23, 3, hex('#55c06a')) } } },
  { sky: ['#3b2a7a', '#a5418f', '#ff7a6b', '#ffd07a'], sea: ['#b25a8c', '#5a3c8c', '#2f2768', '#1a1744'], foam: '#ffd9b0', floor: '#7a5a78', weed: ['#7c58b0', '#54408c'],
    far: (b, { W, sea }) => {
      sun(b, W - 44, sea - 14, 11, '#fff0b8', '#ffc46b')
      const ink = hex('#4a2a68'), lamp = hex('#ffe58a')
      box(b, 66, sea - 9, W, 2, ink)
      for (let x = 68; x < W; x += 7) box(b, x, sea - 7, 1, 7, ink)
      box(b, 92, sea - 20, 26, 11, ink); for (let x = 94; x < 118; x += 4) put(b, x, sea - 15, lamp)
      for (let k = 0; k < 9; k++) box(b, 96 + k, sea - 21 - Math.round(Math.sin(k / 8 * 3.14) * 6), 1, 7, ink)
      for (let a = 0; a < 48; a++) put(b, 78 + Math.cos(a / 48 * 6.283) * 10, sea - 22 + Math.sin(a / 48 * 6.283) * 10, a % 6 ? ink : lamp)
      for (let a = 0; a < 8; a++) line(b, 78, sea - 22, 78 + Math.cos(a / 8 * 6.283) * 9, sea - 22 + Math.sin(a / 8 * 6.283) * 9, 0, ink)
      line(b, 78, sea - 22, 73, sea - 9, 0, ink); line(b, 78, sea - 22, 83, sea - 9, 0, ink)
    } },
  { sky: ['#1f86e0', '#5fc0fa', '#e4f8ff'], sea: ['#3cc8d8', '#1f8fc6', '#165a9c', '#0d3268'], foam: '#ffffff', floor: '#d8bd86', weed: ['#38b48a', '#258068'],
    far: (b, { W, sea }) => {
      sun(b, 30, sea - 98, 7, '#fff6bf', '#ffffff')
      const top = (x: number) => 26 + Math.abs(((x + 6) % 30) - 15) * 0.5 + (x - 50) * 0.13
      for (let x = 52; x < W; x++) { const h = Math.round(top(x)); for (let y = 0; y < h; y++) put(b, x, sea - 1 - y, y >= h - 3 ? hex(y >= h - 1 ? '#9be27c' : '#5fbf62') : (x * 7 + y * 3) % 23 === 0 || (x + 6) % 30 === 15 ? hex('#d3dcea') : hex((x + 6) % 30 > 15 ? '#e2e9f3' : '#fbfdff')) }
      box(b, 109, sea - 50, 5, 17, hex('#ffffff')); box(b, 109, sea - 46, 5, 4, hex('#ff5a5a')); box(b, 109, sea - 38, 5, 4, hex('#ff5a5a')); box(b, 108, sea - 53, 7, 3, hex('#ffe27a')); box(b, 109, sea - 55, 5, 2, hex('#d83c4a'))
    } },
  { sky: ['#07203c', '#0b4a5c', '#1c8a78'], sea: ['#1f9a86', '#0f6470', '#0a3c54', '#061f38'], foam: '#a8ffe0', floor: '#2e5a50', weed: ['#39d08a', '#1c8a64'], isNight: true,
    far: (b, { W, sea }) => { hill(b, sea, x => 30 + Math.sin(x * 0.06) * 12 + Math.sin(x * 0.31) * 2, '#0f4a52', '#17646a'); hill(b, sea, x => 12 + Math.sin(x * 0.1 + 2) * 5 + Math.sin(x * 0.7) * 1.5, '#0b3a40', '#1a6a58'); palm(b, W - 14, sea, 34, -8, 0.35); palm(b, W - 34, sea, 24, 5, 0.45) },
    near: (b, { sea }, t) => { for (let k = 0; k < 30; k++) for (let x = 0; x < 5; x++) if (noise(x * 9 + k + Math.floor(t * 14) * 0) > 0.1) put(b, 74 + x, sea - 1 - k, ((k + Math.floor(t * 16) + x * 3) % 7) < 2 ? [225, 255, 250] : [120, 220, 214], 0.85); for (let i = 0; i < 9; i++) { const g = Math.sin(t * 1.4 + i * 2); if (g > 0) put(b, 10 + noise(i) * 105 + Math.sin(t * 0.5 + i) * 6, sea - 8 - noise(i + 20) * 34 + Math.cos(t * 0.7 + i) * 4, [214, 255, 120], g) } } },
  { sky: ['#ff8fb1', '#ffc7a0', '#fff2c4'], sea: ['#4fe3d2', '#22b9c9', '#1a7fb8', '#154a8c'], foam: '#ffffff', floor: '#ffdf9e', weed: ['#ff6f91', '#ffa04a'],
    far: (b, { W, sea }) => { sun(b, W - 58, sea - 30, 13, '#fffbe0', '#fff2b0'); hill(b, sea, x => (x > 78 ? 7 * Math.sin((x - 78) / (W - 74) * 3.1) : 0), '#ffe2a0', '#fff3cf'); palm(b, W - 24, sea - 6, 30, 7); palm(b, W - 17, sea - 5, 20, -7) } },
  { sky: ['#05030f', '#0f0a2c', '#241650'], sea: ['#7a4bd8', '#4a2ca8', '#271a70', '#120c3e'], foam: '#e0c8ff', floor: '#8a86a8', weed: ['#b57bff', '#5ad0ff'], isNight: true,
    far: (b, { W, sea }) => { const cx = W - 10, cy = sea + 34; for (let y = -62; y <= 0; y++) for (let x = -62; x <= 62; x++) { const d = Math.hypot(x, y); if (d > 64 || cy + y >= sea) continue; if (d > 60) { put(b, cx + x, cy + y, [120, 200, 255], 0.35); continue } const land = Math.sin(x * 0.17 + 2) + Math.sin(y * 0.23 + x * 0.06) > 0.75, ice = y < -53; put(b, cx + x, cy + y, ice ? [240, 250, 255] : land ? [86, 190, 110] : [48, 128, 226], 1); if (x + y > 8) put(b, cx + x, cy + y, [10, 14, 50], 0.3) } } },
]

const cache = new Map<string, Buf>()
function backdrop(W: number, H: number, sea: number, place: number): Buf {
  const key = `${W},${H},${sea},${place}`, known = cache.get(key)
  if (known) return known
  const b = newBuf(W, H), look = LOOKS[place]!
  gradient(b, 0, sea, look.sky, 9)
  look.far(b, { W, H, sea })
  gradient(b, sea, H, look.sea, 10)
  // The sea bed: sand, stones and weed, so deep water has a bottom.
  const sand = hex(look.floor), low = hex(look.sea.at(-1)!)
  for (let x = 0; x < W; x++) { const h = Math.round(9 + Math.sin(x * 0.07) * 3 + Math.sin(x * 0.19 + 2) * 1.5); for (let y = 0; y < h; y++) put(b, x, H - 1 - y, mix(sand, low, y >= h - 1 ? 0.25 : 0.45 + (noise(x * 3 + y * 17) > 0.86 ? 0.12 : 0))) }
  cache.set(key, b)
  return b
}

const memo = <K extends object>(f: (s: Sprite) => K) => { const known = new Map<string, K>(); return (s: Sprite) => { let v = known.get(s.name); if (!v) known.set(s.name, v = f(s)); return v } }
const slim = memo(trim)
const poseAt = (t: number) => (t % 4.4 > 4.25 ? 'blink' : t % 1.4 > 0.7 ? 'idle2' : 'idle')
const SHADOWS = Array.from({ length: 7 }, (_, i) => { const list = FISH[[0, 1, 0, 2, 3, 1, 5][i]!]!; return list[Math.floor(noise(i + 2) * list.length)]! })

/** Where the line meets the water. */
export const bobAt = (W: number) => Math.min(W - 13, 106)
export const DOCK_END = 62

export function paintScene(b: Buf, v: View) {
  const { w: W, h: H } = b, t = (v.now / 1000) % 100_000, sea = v.shore + 5, look = LOOKS[v.place]!, foam = hex(look.foam), weather = v.weather ?? weatherAt(v.now), spot = { W, H, sea }
  const back = backdrop(W, H, sea, v.place)
  b.px.set(back.px)

  if (look.isNight) {
    // The plugin's own sky, only above the water; the backdrop keeps what stands in front of it.
    const top = newBuf(W, sea)
    paintSky((x, y, c, a) => { if (y < sea - 1) put(top, x, y, c, a) }, { now: v.now, width: W, shore: sea - 26, height: sea, seaFrom: W, seaTo: 0, top: 26, moon: v.place === 5 ? 'ringed' : 'crescent', weather: v.place === 5 ? 'clear' : weather === 'rain' ? 'rain' : 'aurora' })
    const sky = hex(look.sky[1]!)
    for (let y = 0; y < sea - 1; y++) for (let x = 0; x < W; x++) { const i = (y * W + x) * 4, a = top.px[i + 3]! / 255; if (a > 0 && (y < sea - 62 || (y < sea - 46 && Math.abs(back.px[i + 2]! - sky[2]!) < 60))) put(b, x, y, [top.px[i]!, top.px[i + 1]!, top.px[i + 2]!], a) }
  } else for (let i = 0; i < 4; i++) {
    const long = 9 + noise(i + 3) * 9, x0 = ((noise(i + 31) * 190 + t * (1.2 + noise(i))) % (W + 60)) - 30, y0 = 34 + noise(i + 8) * (sea - 100), grim = weather === 'rain' ? 0.35 : 0
    for (let x = -long; x <= long; x++) { const h = Math.round(Math.sqrt(1 - (x / long) ** 2) * 4 + Math.max(0, Math.sin(x * 0.55 + i)) * 2.4); for (let y = -h; y <= 1; y++) put(b, x0 + x, y0 + y, mix(y > -1 ? mix([255, 255, 255], hex(look.sky[0]!), 0.25) : [255, 255, 255], [90, 100, 130], grim), 0.88) }
  }
  look.near?.(b, spot, t)

  // Underwater: light shafts, weed, bubbles and the shapes of what could bite.
  for (let i = 0; i < 4; i++) { const x0 = 18 + i * 32 + Math.sin(t * 0.3 + i) * 6; for (let y = sea + 3; y < Math.min(H, sea + 62); y++) for (let x = 0; x < 6; x++) put(b, x0 + x - (y - sea) * 0.35, y, foam, 0.07 * (1 - (y - sea) / 62)) }
  for (let i = 0; i < 10; i++) { const x = Math.round(noise(i + 60) * W), tall = 7 + noise(i + 90) * 13; for (let k = 0; k < tall; k++) { const dx = Math.sin(t * 1.1 + k * 0.35 + i) * (k / tall) * 2.5; put(b, x + dx, H - 6 - k, hex(look.weed[i % 2]!)); if (k % 3 === 0) put(b, x + dx + (k % 2 ? 1 : -1), H - 6 - k, hex(look.weed[(i + 1) % 2]!)) } }
  const deep = hex(look.sea.at(-1)!)
  SHADOWS.forEach((s, i) => {
    const scale = i < 5 ? 1 : 2, art = s, w = sizeOf(art).w * scale, h = sizeOf(art).h * scale, pace = 5 + noise(i + 40) * 8, isLeft = i % 2 === 0, run = (t * pace + noise(i) * 400) % (W + 60) - 30, x = isLeft ? W - run : run - w
    const y = sea + 16 + (i / 7) * Math.max(20, H - sea - 48) + Math.sin(t * 0.8 + i) * 2.5
    if (y + h < H - 4) stamp(b, { ...art, fx: [] }, Math.round(x), Math.round(y), { frame: t % 0.9 > 0.45 ? 'idle2' : 'idle', isFlipped: !isLeft, scale, tint: { color: deep, amount: 0.6 }, alpha: 0.7 })
  })
  for (let i = 0; i < 8; i++) { const u = (t * (0.09 + noise(i) * 0.06) + noise(i + 5)) % 1; put(b, noise(i + 15) * W + Math.sin(u * 20 + i) * 2, H - 8 - u * (H - sea - 12), foam, 0.5) }
  for (let x = 0; x < W; x++) {
    const y = sea + Math.round(Math.sin(x * 0.16 + t * 1.8) * 0.9 + Math.sin(x * 0.07 - t) * 0.6)
    put(b, x, y - 1, foam, 0.95); put(b, x, y, foam, 0.45); put(b, x, y + 1, hex(look.sea[0]!), 1)
    if (Math.sin(x * 0.31 - t * 1.3) > 0.55) put(b, x, sea + 5, foam, 0.3)
  }

  // The dock.
  const plank = hex('#e0a05c'), lip = hex('#f6c885'), under = hex('#a8683a'), post = hex('#8a5232')
  for (const x of [13, DOCK_END - 9]) { box(b, x, v.shore + 4, 5, H - v.shore, post); box(b, x + 3, v.shore + 4, 2, H - v.shore, hex('#6d3d27')); for (let y = sea + 1; y < H; y++) box(b, x, y, 5, 1, deep, 0.45) }
  for (let x = 8; x < DOCK_END; x++) { put(b, x, v.shore, lip); put(b, x, v.shore + 1, plank); put(b, x, v.shore + 2, (x - 8) % 9 === 8 ? under : plank); put(b, x, v.shore + 3, under); put(b, x, v.shore + 4, hex('#7d4a2c')) }

  const act = v.act, isTight = act.kind === 'bite' || act.kind === 'reel', bx = bobAt(W), bobY = sea - 1 + Math.round(Math.sin(t * 2.2) * 0.8), wire: RGB = look.isNight ? [220, 226, 250] : [250, 252, 255]
  const bob = (x: number, y: number) => { box(b, x - 1, y - 3, 3, 2, [255, 74, 74]); box(b, x - 1, y - 1, 3, 2, [255, 255, 255]); put(b, x - 1, y - 3, [255, 160, 150]) }

  if (v.buddy !== null) {
    const pal = slim(BUDDIES[v.buddy]!), { h } = sizeOf(pal), x = 5, y = v.shore - h * 2, tip = pal.anchors.tip
    if (tip) { line(b, x + tip.x * 2, y + tip.y * 2, 3, bobY - 2, 0.4, wire, 0.8); box(b, 2, bobY - 3, 2, 2, [80, 160, 255]); box(b, 2, bobY - 1, 2, 1, [255, 255, 255]) }
    stamp(b, pal, x, y, { t, frame: poseAt(t + 1.7), scale: 2 })
  }

  const who = slim(AVATARS[v.avatar]!), rod = RODS[v.rod]!, ax = 31, ay = v.shore - sizeOf(who).h * 2, hand = who.anchors.hand!, grip = rod.anchors.grip!
  const shake = isTight ? Math.round(Math.sin(t * 40) * 0.7) : 0, ox = ax + (hand.x - grip.x) * 2 + shake, oy = ay + (hand.y - grip.y) * 2 + (act.kind === 'charge' ? 2 : 0)
  const isBent = isTight || act.kind === 'charge', tip = (isBent && rod.anchors.tipbend) || rod.anchors.tip!, tx = ox + tip.x * 2 + 1, ty = oy + tip.y * 2 + 1
  stamp(b, who, ax, ay, { t, frame: poseAt(t), scale: 2 })
  if (act.kind === 'idle' || act.kind === 'charge') { line(b, tx, ty, tx + Math.sin(t * 1.3) * 1.5, ty + 12, 0, wire); bob(Math.round(tx + Math.sin(t * 1.3) * 1.5), ty + 14) }
  else if (act.kind === 'fly') { const u = act.share, x = tx + (bx - tx) * u, y = ty + (bobY - ty) * u * u - Math.sin(u * Math.PI) * 26; line(b, tx, ty, x, y, -0.3, wire); bob(Math.round(x), Math.round(y)) }
  else if (act.kind !== 'leap') {
    const x = act.kind === 'reel' ? bx - act.pull * 26 + Math.round(Math.sin(t * 9) * 3) : bx, y = isTight ? bobY + 3 : bobY
    line(b, tx, ty, x, y - 2, isTight ? 0 : 0.45, wire); bob(x, y)
    if (isTight) for (let i = 0; i < 12; i++) { const u = (t * 2.4 + noise(i)) % 1, d = (noise(i + 7) - 0.5) * 26; put(b, x + d * u, sea - 2 - Math.sin(u * Math.PI) * (5 + noise(i + 3) * 9), i % 3 ? foam : [255, 255, 255], 0.95) }
    else for (const r of [((t * 0.5) % 1), ((t * 0.5 + 0.5) % 1)]) for (const d of [-1, 1]) for (let k = 0; k < 3; k++) put(b, x + d * (2 + r * 9 + k), sea - 1, foam, 0.8 * (1 - r))
  }
  stamp(b, rod, ox, oy, { t, frame: isBent ? 'bend' : 'idle', scale: 2 })
  if (act.kind === 'leap') {
    const u = act.share, art = inFinish(act.sprite, act.finish), size = sizeOf(art), scale = size.w <= 22 ? 2 : 1, w = size.w * scale, h = size.h * scale, x = bx - 24 + (52 - (bx - 24)) * u, y = sea - Math.sin(u * Math.PI * 0.8) * 62
    for (let i = 0; i < 14; i++) { const d = (noise(i + 7) - 0.5) * 34; if (u < 0.6) put(b, bx - 22 + d * u * 2, sea - Math.sin(Math.min(1, u * 1.7) * Math.PI) * (8 + noise(i) * 18), foam, 0.95) }
    stamp(b, art, Math.round(x - w / 2), Math.round(y - h / 2), { t, frame: t % 0.24 > 0.12 ? 'idle2' : 'idle', scale })
  }
  if (weather === 'rain' && v.place !== 5) for (let i = 0; i < 46; i++) { const go = t * (1.7 + noise(i) * 0.5) + noise(i + 50), u = go % 1, x = noise(i + Math.floor(go) * 7) * (W + 16) - u * 8, y = u * sea; for (let k = 0; k < 4; k++) put(b, x + k * 0.3, y - k, [200, 226, 255], 0.55) }
}
