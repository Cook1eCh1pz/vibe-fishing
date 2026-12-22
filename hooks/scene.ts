// Draws one frame of the panel as terminal cells: the fishing scene, or the menu. Pure: all it shows comes in through View.
import type { Catch, Save } from '../types'
import { render } from '../art/fx.mjs'
import { fineCells } from '../art/fine.mjs'
import { shrink } from '../art/shrink.mjs'
import { trim } from '../art/trim.mjs'
import { AVATARS, BUDDIES, RODS } from './art-data.ts'
import type { Sprite } from './art-data.ts'
import { fishArt, tier } from './fish.ts'
import { isMeteor, rodPrice, short } from './game.ts'
import { SECTIONS, levelBar } from './menu.ts'
import type { Item } from './menu.ts'
import { noise, paintSky, weatherAt } from './sky.ts'
import type { Moon, Weather } from './sky.ts'

type RGB = [number, number, number]
type Pixel = [number, number, number, number, string?]
type Cell = { ch: string; fg: RGB; bg?: RGB | null } | null
type Bite = { caught: Catch; at: number }
export type Cursor = { section: number; index: number }

export type View = {
  columns: number
  rows: number
  now: number
  save: Save
  /** The catches being shown, and when they bit. */
  landing: Bite | null
  buddyLanding: Bite | null
  /** One line that matters now: a payday, a level, a purchase. */
  notice: { text: string; until: number } | null
  workingSince: number | null
  doneAt: number | null
  menu: Cursor | null
  /** Fixed for previews; otherwise they follow the clock. */
  weather?: Weather
  moon?: Moon
}

const DEFAULT = 0x01000000
const INK: RGB = [220, 222, 232], DIM: RGB = [138, 144, 164], FAINT: RGB = [92, 97, 120], GOLD: RGB = [255, 194, 71], GREEN: RGB = [111, 207, 124], JUNK: RGB = [150, 128, 104]
const BITE_MS = 700, LEAP_MS = 1_000, SHOW_MS = 6_000
/** The scene is this wide at most; anything wider goes to the facts beside it, then stays empty. */
const SCENE_W = 96, SIDE_W = 28
export const PANEL_W = SCENE_W + 3 + SIDE_W
/** From here on there is room for the facts; the scene gives up its last few columns first. */
const WIDE = PANEL_W - 8
// Everything below is in fine pixels: 2 across and 4 down in a cell. Feet stand on a cell's edge, so sprites keep their crisp cells.
const DOCK = [14, 74] as const, BUDDY_END = 42, AVATAR_X = 48, DOT = 0.94
/** Nothing in the scene is wider than the one who caught it. */
const FISH_W = 14
const TRASH: Sprite = { name: 'Junk', about: '', palette: { o: '#6b5a48', f: '#a08a6c', e: '#d8c8a4' }, anchors: {}, fx: [], frames: { idle: ['..oooo..', '.offffo.', 'offeeffo', 'offfeffo', '.offffo.', '..oooo..'] } }

const hex = (n: number): RGB => [n >> 16, (n >> 8) & 255, n & 255]
const colorOf = (c: Catch): RGB => (c.tier < 0 ? JUNK : hex(tier(c.tier).color))
const clip = (s: string, n: number) => (s.length <= n ? s : `${s.slice(0, Math.max(0, n - 1))}…`)
export const label = (c: Catch) => `${c.finish ? `${c.finish} ` : ''}${c.name}`
const clock = (ms: number) => { const s = Math.floor(ms / 1000); return s < 60 ? `${s}s` : `${Math.floor(s / 60)}m${String(s % 60).padStart(2, '0')}s` }
const wrap = (s: string, n: number) => {
  const lines = ['']
  for (const word of s.split(' ')) { const last = lines[lines.length - 1]!; if (last && last.length + 1 + word.length > n) lines.push(word); else lines[lines.length - 1] = last ? `${last} ${word}` : word }
  return lines
}
const artOf = (c: Catch) => (c.tier < 0 ? TRASH : fishArt(c.name) ?? TRASH)
const smaller = new Map<string, Sprite>()
/** The catch at scene size: big ones are drawn at half size, their full glory is in the picture beside it. */
const sceneArtOf = (c: Catch): Sprite => {
  const art = artOf(c)
  if (art.frames.idle![0]!.length <= FISH_W) return art
  const known = smaller.get(c.name) ?? shrink({ ...art, anchors: { grip: { x: 0, y: 0 } } })
  smaller.set(c.name, known)
  return known
}
const slim = new Map<string, Sprite>()
/** A character at scene size. The menu shows the whole drawing. */
const slimOf = (s: Sprite): Sprite => {
  const known = slim.get(s.name) ?? trim(s)
  slim.set(s.name, known)
  return known
}
const stout = new Map<string, Sprite>()
/** A rod at scene size: half the drawing in pixels twice as big, to match the one who holds it. */
const stoutOf = (s: Sprite): Sprite => {
  const known = stout.get(s.name) ?? shrink(s)
  stout.set(s.name, known)
  return known
}
const poseAt = (t: number) => (t % 4.4 > 4.25 ? 'blink' : t % 1.4 > 0.7 ? 'idle2' : 'idle')

const canvas = (W: number, H: number) => {
  const px: (Pixel | undefined)[] = Array(W * H)
  const put = (x: number, y: number, c: ArrayLike<number>, a = 1, layer?: string) => {
    x = Math.round(x); y = Math.round(y)
    if (x < 0 || y < 0 || x >= W || y >= H || !(a >= 0.02)) return
    const i = y * W + x, under = px[i]
    if (!under || a >= 1) { px[i] = [c[0]!, c[1]!, c[2]!, a, layer]; return }
    // Layers of haze never add up to something solid.
    const sum = a + under[3] * (1 - a), out = under[3] < 0.95 ? Math.min(0.94, sum) : sum, k = Math.min(1, a / sum)
    px[i] = [under[0] + (c[0]! - under[0]) * k, under[1] + (c[1]! - under[1]) * k, under[2] + (c[2]! - under[2]) * k, out, a > 0.95 ? layer : under[4]]
  }
  type Stamp = { t: number; frame?: string; isGrain?: boolean; isFace?: boolean; scale?: number; isShadow?: boolean; fade?: number }
  /** Draws a sprite with its effects, its top left pixel at (ox, oy). */
  const stamp = (sprite: Sprite, ox: number, oy: number, { t, frame = 'idle', isGrain = true, isFace = false, scale = 1, isShadow = false, fade = 1 }: Stamp) => {
    const margin = sprite.fx.length ? 6 : 0
    const art = render(isShadow ? { ...sprite, fx: [] } : sprite, t, sprite.frames[frame] ? frame : 'idle', margin)
    const pad = isShadow ? (art.w - sprite.frames.idle![0]!.length) / 2 : margin
    art.px.forEach((p: Pixel | undefined, i: number) => {
      if (!p) return
      const x = ox + (i % art.w - pad) * scale, y = oy + (Math.floor(i / art.w) - pad) * scale, isSolid = p[3] > 0.95
      const c = isShadow ? [62, 67, 92] : [p[0] * fade, p[1] * fade, p[2] * fade]
      for (let j = 0; j < scale; j++) for (let k = 0; k < scale; k++) put(x + k, y + j, c, p[3], !isSolid ? undefined : isFace ? 'k' : isGrain ? 'c' : undefined)
    })
  }
  return { px, put, stamp }
}

const writer = (cells: Cell[][], W: number) => {
  const text = (x: number, y: number, s: string, fg: RGB) => { for (let i = 0; i < s.length; i++) if (x + i >= 0 && x + i < W && cells[y]) cells[y]![x + i] = { ch: s[i]!, fg } }
  const bar = (x: number, y: number, width: number, share: number, fg: RGB) => { const n = Math.floor(share * width); text(x, y, '━'.repeat(width), FAINT); text(x, y, '━'.repeat(n), fg) }
  return { text, bar, right: (y: number, s: string, fg: RGB) => text(W - s.length, y, s, fg) }
}

function paintScene(v: View): Cell[][] {
  const isWide = v.columns >= WIDE, C = v.columns, S = (isWide ? C - 3 - SIDE_W : C) * 2, H = v.rows * 4, t = (v.now / 1000) % 100_000
  const { px, put: raw, stamp } = canvas(C * 2, H)
  const put: typeof raw = (x, y, c, a, layer) => { if (Math.round(x) < S) raw(x, y, c, a, layer) }
  const avatar = slimOf(AVATARS[v.save.avatar] ?? AVATARS[0]!), buddy = slimOf(BUDDIES[v.save.buddy] ?? BUDDIES[0]!), rod = stoutOf(RODS[v.save.rod] ?? RODS[0]!)
  const shore = H - 12, bank = S - 20, storm = isMeteor(v.save, v.now), isRain = (v.weather ?? weatherAt(v.now)) === 'rain'

  // The sea first, so the moon can glint on it: a few thin swells that come and go.
  for (let j = 0; j < 4; j++) for (let x = 0; x < bank; x++) {
    if (x >= DOCK[0] && x < DOCK[1] || Math.sin(x * 0.09 - t * (0.5 + j * 0.12) + j * 2.3) + Math.sin(x * 0.037 + t * 0.3 + j) < -0.15) continue
    put(x, shore + 3 + j * 2.6 + Math.sin(x * 0.22 + t * 1.1 + j) * 0.8, [92 - j * 12, 176 - j * 22, 214 - j * 18], DOT)
  }
  paintSky(put, { now: v.now, width: S, shore, height: H, seaFrom: DOCK[1], seaTo: bank - 2, top: isWide ? 0 : 6, ...(v.weather && { weather: v.weather }), ...(v.moon && { moon: v.moon }) })
  if (storm) for (let i = 0; i < 8; i++) {
    const go = t * (0.5 + noise(i) * 0.4) + noise(i + 5), u = go % 1, x = noise(i + Math.floor(go) * 13) * S * 1.2 - u * 52, y = u * shore
    for (let k = 14; k >= 0; k--) put(x + k * 1.1, y - k, k < 3 ? [255, 244, 214] : [255, 160 - k * 5, 80], k < 2 ? 1 : DOT - k * 0.04)
  }
  // The far bank: a grassy hump with reeds, so the sea ends somewhere.
  for (let x = bank - 4; x < S; x++) {
    const top = Math.round(H - 9 * Math.sin(Math.min(1, (x - bank + 5) / 15) * 1.57))
    for (let y = top; y < H; y++) put(x, y, y < top + 2 ? [98, 158, 84] : [66, 106, 68])
  }
  for (const [d, tall] of [[7, 10], [11, 15], [16, 12]] as const) for (let k = 0; k < tall; k++) {
    const x = bank + d + Math.round((k / tall) ** 2 * (2 + Math.sin(t * 0.8 + d) * 1.4))
    put(x, H - 9 - k, k >= tall - 4 ? [176, 116, 66] : [92, 146, 80])
  }

  for (let x = DOCK[0]; x < DOCK[1]; x++) for (let y = 0; y < 4; y++) put(x, shore + y, y < 2 ? [201, 141, 90] : x % 12 > 9 ? [104, 66, 54] : [150, 96, 60])
  for (const x of [DOCK[0] + 4, DOCK[1] - 6]) for (let y = shore + 4; y < H; y++) { put(x, y, [109, 67, 56]); put(x + 1, y, [84, 52, 50]) }

  const line = (x0: number, y0: number, x1: number, y1: number, sag: number) => { const n = Math.ceil(Math.hypot(x1 - x0, y1 - y0)); for (let k = 1; k <= n; k++) { const u = k / n; put(x0 + (x1 - x0) * u, y0 + (y1 - y0) * (u * sag + u * u * (1 - sag)), [150, 156, 178], DOT) } }
  const bob = (x: number, y: number) => { for (const d of [0, 1]) { put(x + d, y - 2, [255, 90, 79]); put(x + d, y - 1, [255, 90, 79]); put(x + d, y, [245, 245, 245]) } }
  const leap = (b: Bite, since: number, x0: number, x1: number, y0: number) => {
    const u = (since - BITE_MS) / LEAP_MS
    if (u < 0 || u > 1) return
    const art = sceneArtOf(b.caught), w = art.frames.idle![0]!.length, h = art.frames.idle!.length
    const x = x0 + (x1 - x0) * u, y = Math.max(h / 2, y0 - Math.sin(u * Math.PI) * shore * 0.55 - u * 14)
    if (b.caught.tier >= 3) for (let i = 0; i < 8 + b.caught.tier * 2; i++) put(x + (noise(i + Math.floor(t * 8)) - 0.5) * (w + 16), y + (noise(i * 3 + Math.floor(t * 8)) - 0.5) * (h + 14), colorOf(b.caught), DOT)
    stamp(art, Math.round(x / 2 - w / 4) * 2, Math.round(y - h / 2), { t, frame: t % 0.3 > 0.15 ? 'idle2' : 'idle', isGrain: false })
  }

  // The buddy in its bucket, behind the player, fishing off the other side.
  const since2 = v.buddyLanding ? v.now - v.buddyLanding.at : Infinity, by2 = shore + 6 + (t % 1.9 > 0.95 ? 1 : 0)
  const BUDDY_X = BUDDY_END - buddy.frames.idle![0]!.length * 2, buddyY = shore - buddy.frames.idle!.length * 2, buddyPose = since2 < BITE_MS + LEAP_MS ? 'catch' : poseAt(t + 1.7), tip2 = buddy.anchors.tip
  if (tip2 && since2 > BITE_MS + LEAP_MS) { line(BUDDY_X + tip2.x * 2, buddyY + tip2.y * 2, 7, by2 - 2, 0.3); bob(6, by2) }
  stamp(buddy, BUDDY_X, buddyY, { t, frame: buddyPose, isFace: true, scale: 2 })

  const since = v.landing ? v.now - v.landing.at : Infinity, isPulling = since < BITE_MS, isOut = since >= BITE_MS && since < BITE_MS + LEAP_MS
  const Y = shore - avatar.frames.idle!.length * 2, hand = avatar.anchors.hand!, grip = rod.anchors.grip!
  stamp(avatar, AVATAR_X, Y, { t, frame: poseAt(t), isFace: true, scale: 2 })
  const ox = AVATAR_X + (hand.x - grip.x) * 2, oy = Y + (hand.y - grip.y) * 2, tip = (isPulling && rod.anchors.tipbend) || rod.anchors.tip!
  const tx = ox + tip.x * 2, ty = oy + tip.y * 2, bx = Math.min(tx + 34, bank - 14), by = shore + 6 + (isPulling ? 2 : t % 1.6 > 0.8 ? 1 : 0)
  if (!isOut) line(tx, ty, bx, by - 2, isPulling ? 1 : 0.4)
  stamp(rod, ox, oy, { t, frame: isPulling ? 'bend' : 'idle', isGrain: false, scale: 2 })
  if (!isOut) bob(bx, by)
  if (isPulling) for (let i = 0; i < 12; i++) put(bx + Math.cos(i) * (3 + since / 90), by - Math.abs(Math.sin(i * 2)) * (since / 90), [150, 210, 235], DOT)
  if (v.buddyLanding) leap(v.buddyLanding, since2, 6, BUDDY_END - 10, by2)
  if (v.landing) leap(v.landing, since, bx, AVATAR_X + 8, by)

  // Beside the scene: the last catch as a picture. Without the room, only the words.
  const X = S / 2 + 3, shown = v.landing && since > BITE_MS && since < SHOW_MS ? v.landing.caught : null
  const last = shown ?? v.save.log.find(c => c.tier >= 0) ?? null
  if (isWide && last) {
    const art = artOf(last), rows = art.frames.idle!, room = H - 32, scale = Math.max(1, Math.min(2, Math.floor(room / rows.length)))
    stamp(art, X * 2, H - 12 - rows.length * scale, { t, frame: t % 1.4 > 0.7 ? 'idle2' : 'idle', scale })
  }

  const cells: Cell[][] = fineCells({ w: C * 2, h: H, px }), { text, bar, right } = writer(cells, C), foot = v.rows - 1
  const justDone = v.doneAt !== null && v.now - v.doneAt < 60_000
  const status: [string, RGB] = v.workingSince !== null ? [`${t % 1 > 0.5 ? '●' : '○'} Claude is working ${clock(v.now - v.workingSince)}`, GOLD] : [justDone ? '● Claude is done' : '○ Claude is waiting for you', justDone ? GREEN : DIM]
  const says: [string, RGB] | null = v.notice && v.now < v.notice.until ? [v.notice.text, GREEN] : storm ? ['Context meteor! 5x luck, 3x speed', [255, 157, 92]] : isRain && !shown ? ['Rain. Fish bite faster', [130, 170, 220]] : null
  const facts = (c: Catch) => (c.tier < 0 ? 'Junk. The sea thanks you.' : `${tier(c.tier).name}  +${short(c.value)}`)
  const { level, share } = levelBar(v.save.xp)
  if (isWide) {
    text(X, 0, ...status)
    text(X, 2, `${short(v.save.wallet)} tokens`, INK)
    if (v.save.rods < RODS.length && v.save.wallet >= rodPrice(v.save.rods)) right(2, 'new rod!', GOLD)
    text(X, 3, `Level ${level}`, DIM); bar(X + 10, 3, SIDE_W - 10, share, [125, 139, 255])
    if (last) { text(X, foot - 1, clip(`${last.isNew && shown ? 'NEW ' : ''}${label(last)}`, SIDE_W), colorOf(last)); text(X, foot, facts(last), DIM) }
    if (says) wrap(says[0], SIDE_W).slice(0, 2).forEach((s, i) => text(X, 5 + i, s, says[1]))
  } else {
    text(0, 0, ...status); right(0, `Level ${level}   ${short(v.save.wallet)} tokens`, INK)
    if (shown) { text(0, 1, clip(`${shown.isNew ? 'NEW ' : ''}${label(shown)}`, 40), colorOf(shown)); right(1, facts(shown), DIM) } else if (says) text(0, 1, clip(says[0], C), says[1])
  }
  return cells
}

function paintMenu(v: View, { section, index }: Cursor): Cell[][] {
  const C = v.columns, H = v.rows * 4, t = (v.now / 1000) % 100_000, isWide = C >= WIDE
  const { px, stamp } = canvas(C * 2, H), { count, item: at } = SECTIONS[section]!, item = at(v.save, index, v.now)
  // In cells: a dim neighbour on either side of the big picture, then the words.
  const side = isWide ? 20 : 0, middle = Math.min(46, C - 34)
  const place = (it: Item, x: number, room: number, isMain: boolean) => {
    const rows = it.sprite.frames.idle!, w = rows[0]!.length, h = rows.length
    const isFace = AVATARS.includes(it.sprite) || BUDDIES.includes(it.sprite)
    // Only even sizes line up with the cells. A rod may lose the end of its handle; anything with a face has to fit whole.
    const scale = isFace ? (isMain && h * 4 <= H * 0.8 ? 4 : 2) : !isMain || w * 2 > room * 2 || h * 2 > H * (it.isGrain ? 1 : 1.2) ? 1 : h * 4 <= H * 0.6 ? 4 : 2
    stamp(it.sprite, x * 2 + Math.floor((room * 2 - w * scale) / 4) * 2, Math.max(0, Math.floor((H - h * scale) / 8) * 4), { t, frame: isMain ? poseAt(t) : 'idle', isGrain: it.isGrain, isFace, scale, isShadow: it.isShadow, fade: isMain ? 1 : 0.4 })
  }
  if (isWide && index > 0) place(at(v.save, index - 1, v.now), 0, side, false)
  if (isWide && index < count - 1) place(at(v.save, index + 1, v.now), side + middle, side, false)
  place(item, side, middle, true)

  const cells: Cell[][] = fineCells({ w: C * 2, h: H, px }), { text } = writer(cells, C), X = side * 2 + middle + 3, room = C - X
  text(X, 0, `${index + 1} of ${count}`, DIM)
  const tokens = `${short(v.save.wallet)} tokens`; text(C - tokens.length, 0, tokens, GOLD)
  let y = 2
  for (const s of wrap(item.title, room).slice(0, 2)) text(X, y++, s, hex(item.color))
  for (const s of wrap(item.about, room).slice(0, 3)) text(X, y++, s, DIM)
  y++
  for (const s of item.lines.flatMap(l => wrap(l, room))) text(X, y++, s, INK)
  const said = v.notice && v.now < v.notice.until ? v.notice.text : null, foot = v.rows - 1
  if (said) text(X, foot - 1, clip(said, room), GREEN)
  else if (item.action) text(X, foot - 1, item.canAct ? `Enter or 6  ${item.action}` : 'Not enough tokens yet', item.canAct ? GOLD : FAINT)
  text(X, foot, '← → browse   Esc back', FAINT)
  return cells
}
// The terminal paints 1024 colour pairs at once, so colours are rounded a little.
const pack = (c?: RGB | null) => c ? [c[0], c[1], c[2]].reduce((n, v) => n * 256 + Math.min(255, Math.max(0, Math.round(v / 8) * 8)), 0) : DEFAULT

/** The frame as a Raster's `cells`: base64 of [code point, foreground, background] per cell. */
export function drawCells(v: View): string {
  const words = new Uint32Array(v.columns * v.rows * 3)
  let i = 0
  for (const row of (v.menu ? paintMenu(v, v.menu) : paintScene(v))) for (const c of row) {
    const isInk = c && c.ch && c.ch !== ' '
    words[i++] = isInk ? c.ch.charCodeAt(0) : 32
    words[i++] = isInk ? pack(c.fg) : DEFAULT
    words[i++] = pack(c?.bg)
  }
  return (new Uint8Array(words.buffer) as Uint8Array & { toBase64(): string }).toBase64()
}
