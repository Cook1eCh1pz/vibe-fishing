// Draws one frame of the panel as terminal cells: the fishing scene, or the menu. Pure: all it shows comes in through View.
import type { Catch, Save } from '../types'
import { render } from '../art/fx.mjs'
import { STYLES, toCells } from '../art/styles.mjs'
import { AVATARS, BUDDIES, RODS, SMALL_RODS } from './art-data.ts'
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

const LOOK = STYLES.find(s => s.id === 'final')!
const DEFAULT = 0x01000000
const INK: RGB = [220, 222, 232], DIM: RGB = [138, 144, 164], FAINT: RGB = [92, 97, 120], GOLD: RGB = [255, 194, 71], GREEN: RGB = [111, 207, 124], JUNK: RGB = [150, 128, 104]
const BITE_MS = 700, LEAP_MS = 1_000, SHOW_MS = 6_000
/** The scene is this wide at most; anything wider goes to the facts beside it, then stays empty. */
const SCENE_W = 86, SIDE_W = 28
export const PANEL_W = SCENE_W + 2 + SIDE_W
const DOCK = [9, 40] as const, BUDDY_X = 11, AVATAR_X = 26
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
  type Stamp = { t: number; frame?: string; isGrain?: boolean; scale?: number; isShadow?: boolean; fade?: number }
  /** Draws a sprite with its effects, its top left pixel at (ox, oy). */
  const stamp = (sprite: Sprite, ox: number, oy: number, { t, frame = 'idle', isGrain = true, scale = 1, isShadow = false, fade = 1 }: Stamp) => {
    const margin = sprite.fx.length ? 6 : 0
    const art = render(isShadow ? { ...sprite, fx: [] } : sprite, t, sprite.frames[frame] ? frame : 'idle', margin)
    const pad = isShadow ? (art.w - sprite.frames.idle![0]!.length) / 2 : margin
    art.px.forEach((p: Pixel | undefined, i: number) => {
      if (!p) return
      const x = ox + (i % art.w - pad) * scale, y = oy + (Math.floor(i / art.w) - pad) * scale, isSolid = p[3] > 0.95
      const c = isShadow ? [62, 67, 92] : [p[0] * fade, p[1] * fade, p[2] * fade]
      for (let j = 0; j < scale; j++) for (let k = 0; k < scale; k++) put(x + k, y + j, c, p[3], isGrain && isSolid ? 'c' : undefined)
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
  const isWide = v.columns >= PANEL_W, W = v.columns, S = isWide ? SCENE_W : W, H = v.rows * 2, t = (v.now / 1000) % 100_000
  const { px, put: raw, stamp } = canvas(W, H)
  const put: typeof raw = (x, y, c, a, layer) => { if (Math.round(x) < S) raw(x, y, c, a, layer) }
  const avatar = AVATARS[v.save.avatar] ?? AVATARS[0]!, buddy = BUDDIES[v.save.buddy] ?? BUDDIES[0]!, rod = SMALL_RODS[v.save.rod] ?? SMALL_RODS[0]!
  const shore = H - 5, bank = S - 9, storm = isMeteor(v.save, v.now), isRain = (v.weather ?? weatherAt(v.now)) === 'rain'
  const isSea = (x: number) => (x < DOCK[0] || x >= DOCK[1]) && x < bank

  // The sea first, so the moon can glint on it.
  for (let y = shore + 1; y < H; y++) for (let x = 0; x < bank; x++) if (isSea(x)) {
    const swell = Math.sin(x * 0.5 + t * 1.3 + y * 2) + Math.sin(x * 0.19 - t * 0.8 + y)
    if (swell > 0.35) put(x, y, y < H - 2 ? [70, 150, 190] : [45, 100, 150], 0.9)
  }
  paintSky(put, { now: v.now, width: S, shore, height: H, seaFrom: DOCK[1], seaTo: bank - 2, top: isWide ? 0 : 3, ...(v.weather && { weather: v.weather }), ...(v.moon && { moon: v.moon }) })
  if (storm) for (let i = 0; i < 8; i++) {
    const u = (t * (0.5 + noise(i) * 0.4) + noise(i + 5)) % 1, x = noise(i + Math.floor(t * 0.6 + noise(i + 5)) * 13) * S * 1.2 - u * 26, y = u * shore
    for (let k = 0; k < 7; k++) put(x + k * 1.2, y - k, k < 2 ? [255, 244, 214] : [255, 140, 70], k < 2 ? 1 : 0.8 - k * 0.1)
  }
  // The far bank: a grassy hump with reeds, so the sea ends somewhere.
  for (let x = bank - 2; x < S; x++) {
    const d = x - bank + 2, top = Math.round(H - 1 - 4.2 * Math.sin(Math.min(1, d / 7) * 1.57))
    for (let y = top; y < H; y++) put(x, y, y === top ? [98, 158, 84] : y === top + 1 ? [62, 112, 70] : [120, 100, 72], 1, 'c')
  }
  for (const [d, tall] of [[3, 5], [5, 8], [8, 6]] as const) for (let k = 0; k < tall; k++) {
    const isHead = k >= tall - 2
    put(bank + d + Math.round((k / tall) ** 2 * (1.2 + Math.sin(t * 0.8 + d) * 0.8)), H - 5 - k, isHead ? [176, 116, 66] : [92, 146, 80], 1, 'c')
  }

  for (let x = DOCK[0]; x < DOCK[1]; x++) { put(x, shore, [201, 141, 90]); put(x, shore + 1, x % 7 === 6 ? [91, 58, 58] : [150, 96, 60]) }
  for (const x of [DOCK[0] + 2, DOCK[1] - 4]) for (let y = shore + 2; y < H; y++) { put(x, y, [109, 67, 56]); put(x + 1, y, [84, 52, 50]) }

  const line = (x0: number, y0: number, x1: number, y1: number, sag: number, a: number) => { for (let k = 1; k <= 50; k++) { const u = k / 50; put(x0 + (x1 - x0) * u, y0 + (y1 - y0) * (u * sag + u * u * (1 - sag)), [190, 196, 214], a) } }
  const bob = (x: number, y: number) => { put(x, y - 1, [255, 90, 79]); put(x, y, [245, 245, 245]) }
  const leap = (b: Bite, since: number, x0: number, x1: number, y0: number) => {
    const u = (since - BITE_MS) / LEAP_MS
    if (u < 0 || u > 1) return
    const art = artOf(b.caught), w = art.frames.idle![0]!.length, h = art.frames.idle!.length
    const x = x0 + (x1 - x0) * u, y = Math.max(h / 2, y0 - Math.sin(u * Math.PI) * shore * 0.6 - u * 9)
    stamp(art, Math.round(x - w / 2), Math.round(y - h / 2), { t, frame: t % 0.3 > 0.15 ? 'idle2' : 'idle' })
    if (b.caught.tier >= 3) for (let i = 0; i < 6 + b.caught.tier; i++) put(x + (noise(i + Math.floor(t * 8)) - 0.5) * (w + 10), y + (noise(i * 3 + Math.floor(t * 8)) - 0.5) * (h + 8), colorOf(b.caught), 0.6)
  }

  // The buddy in its bucket, behind the player, fishing off the other side.
  const since2 = v.buddyLanding ? v.now - v.buddyLanding.at : Infinity, by2 = shore + 2 + (t % 1.9 > 0.95 ? 1 : 0)
  const buddyArt = buddy.frames.idle!, buddyY = shore - buddyArt.length, buddyPose = since2 < BITE_MS + LEAP_MS ? 'catch' : poseAt(t + 1.7), tip2 = buddy.anchors.tip
  if (tip2 && since2 > BITE_MS + LEAP_MS) { line(BUDDY_X + tip2.x, buddyY + tip2.y, 4, by2 - 1, 0.3, 0.45); bob(4, by2) }
  stamp(buddy, BUDDY_X, buddyY, { t, frame: buddyPose })

  const since = v.landing ? v.now - v.landing.at : Infinity, isPulling = since < BITE_MS, isOut = since >= BITE_MS && since < BITE_MS + LEAP_MS
  const body = avatar.frames.idle!, Y = shore - body.length, hand = avatar.anchors.hand!, grip = rod.anchors.grip!
  stamp(avatar, AVATAR_X, Y, { t, frame: poseAt(t) })
  const ox = AVATAR_X + hand.x - grip.x, oy = Y + hand.y - grip.y, tip = (isPulling && rod.anchors.tipbend) || rod.anchors.tip!
  const tx = ox + tip.x, ty = oy + tip.y, bx = Math.min(tx + 13, bank - 5), by = shore + 2 + (isPulling ? 1 : t % 1.6 > 0.8 ? 1 : 0)
  if (!isOut) line(tx, ty, bx, by - 1, isPulling ? 1 : 0.4, 0.55)
  stamp(rod, ox, oy, { t, frame: isPulling ? 'bend' : 'idle', isGrain: false })
  if (!isOut) bob(bx, by)
  if (isPulling) for (let i = 0; i < 6; i++) put(bx + Math.cos(i) * (2 + since / 160), by - Math.abs(Math.sin(i * 2)) * (since / 180), [150, 210, 235], 0.9)
  if (v.buddyLanding) leap(v.buddyLanding, since2, 4, BUDDY_X + 6, by2)
  if (v.landing) leap(v.landing, since, bx, AVATAR_X + 6, by)

  // Beside the scene: the last catch as a picture. Without the room, only the words.
  const X = S + 2, shown = v.landing && since > BITE_MS && since < SHOW_MS ? v.landing.caught : null
  const last = shown ?? v.save.log.find(c => c.tier >= 0) ?? null
  if (isWide && last) { const art = artOf(last), rows = art.frames.idle!; stamp(art, X + Math.floor((SIDE_W - 4 - rows[0]!.length) / 2), 10 + Math.floor((14 - rows.length) / 2), { t, frame: t % 1.4 > 0.7 ? 'idle2' : 'idle' }) }

  const cells: Cell[][] = toCells({ w: W, h: H, px }, LOOK), { text, bar, right } = writer(cells, W)
  const justDone = v.doneAt !== null && v.now - v.doneAt < 60_000
  const status: [string, RGB] = v.workingSince !== null ? [`${t % 1 > 0.5 ? '●' : '○'} Claude is working ${clock(v.now - v.workingSince)}`, GOLD] : [justDone ? '● Claude is done' : '○ Claude is waiting for you', justDone ? GREEN : DIM]
  const says: [string, RGB] | null = v.notice && v.now < v.notice.until ? [v.notice.text, GREEN] : storm ? ['Context meteor! 5x luck, 3x speed', [255, 157, 92]] : isRain && !shown ? ['Rain. Fish bite faster', [130, 170, 220]] : null
  const facts = (c: Catch) => (c.tier < 0 ? 'Junk. The sea thanks you.' : `${tier(c.tier).name}  +${short(c.value)}`)
  const { level, share } = levelBar(v.save.xp)
  if (isWide) {
    text(X, 0, ...status)
    text(X, 1, `${short(v.save.wallet)} tokens`, INK)
    const next = v.save.rods < RODS.length && v.save.wallet >= rodPrice(v.save.rods)
    if (next) text(X + 16, 1, 'new rod!', GOLD)
    text(X, 2, `Level ${level}`, DIM); bar(X + 10, 2, SIDE_W - 12, share, [125, 139, 255])
    if (last) { text(X, 12, clip(`${last.isNew && shown ? 'NEW ' : ''}${label(last)}`, SIDE_W), colorOf(last)); text(X, 13, facts(last), DIM) }
    if (says) wrap(says[0], SIDE_W).slice(0, 2).forEach((s, i) => text(X, 3 + i, s, says[1]))
    else text(X, 3, `${short(v.save.worked)} spent since day one`, FAINT)
  } else {
    text(0, 0, ...status); right(0, `Level ${level}   ${short(v.save.wallet)} tokens`, INK)
    if (shown) { text(0, 1, clip(`${shown.isNew ? 'NEW ' : ''}${label(shown)}`, 40), colorOf(shown)); right(1, facts(shown), DIM) } else if (says) text(0, 1, clip(says[0], W), says[1])
  }
  return cells
}

function paintMenu(v: View, { section, index }: Cursor): Cell[][] {
  const W = v.columns, H = v.rows * 2, t = (v.now / 1000) % 100_000, isWide = W >= PANEL_W
  const { px, stamp } = canvas(W, H), { count, item: at } = SECTIONS[section]!, item = at(v.save, index, v.now)
  const side = isWide ? 22 : 0, middle = Math.min(46, W - 34)
  const place = (it: Item, x: number, room: number, isMain: boolean) => {
    const art = isMain ? it.sprite : it.small ?? it.sprite, rows = art.frames.idle!, w = rows[0]!.length, h = rows.length
    const scale = isMain && !it.small && h * 2 <= H && w * 2 <= room ? 2 : 1
    stamp(art, x + Math.floor((room - w * scale) / 2), Math.max(0, Math.floor((H - h * scale) / 2)), { t, frame: isMain ? poseAt(t) : 'idle', isGrain: it.isGrain, scale, isShadow: it.isShadow, fade: isMain ? 1 : 0.45 })
  }
  if (isWide && index > 0) place(at(v.save, index - 1, v.now), 0, side, false)
  if (isWide && index < count - 1) place(at(v.save, index + 1, v.now), side + middle, side, false)
  place(item, side, middle, true)

  const cells: Cell[][] = toCells({ w: W, h: H, px }, LOOK), { text } = writer(cells, W), X = side * 2 + middle + 1, room = W - X
  text(X, 0, `${index + 1} of ${count}`, DIM)
  const tokens = `${short(v.save.wallet)} tokens`; text(W - tokens.length, 0, tokens, GOLD)
  let y = 2
  for (const s of wrap(item.title, room).slice(0, 2)) text(X, y++, s, hex(item.color))
  for (const s of wrap(item.about, room).slice(0, 3)) text(X, y++, s, DIM)
  y++
  for (const s of item.lines.flatMap(l => wrap(l, room))) text(X, y++, s, INK)
  const said = v.notice && v.now < v.notice.until ? v.notice.text : null, foot = v.rows - 1
  if (said) text(X, foot - 1, clip(said, room), GREEN)
  else if (item.action) text(X, foot - 1, item.canAct ? `Enter  ${item.action}` : 'Not enough tokens yet', item.canAct ? GOLD : FAINT)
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
  return new Uint8Array(words.buffer).toBase64()
}
