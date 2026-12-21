// Draws one frame of the panel as terminal cells. Pure: everything it shows comes in through View.
import type { Catch, Save } from '../types'
import { render, rgb } from '../art/fx.mjs'
import { STYLES, toCells } from '../art/styles.mjs'
import { CHARACTERS, RODS } from './art-data.ts'
import { SPECIES, TIERS, tier } from './fish.ts'
import { isMeteor, luckOf, paceOf, rodPrice, short } from './game.ts'

type RGB = [number, number, number]
type Pixel = [number, number, number, number, string?]
type Cell = { ch: string; fg: RGB; bg?: RGB | null } | null

export type View = {
  columns: number
  rows: number
  now: number
  save: Save
  /** The catch being shown, and when it bit. */
  landing: { caught: Catch; at: number } | null
  /** One line that matters now: a payday, what the buddy brought, a purchase. */
  notice: { text: string; until: number } | null
  workingSince: number | null
  doneAt: number | null
}

const LOOK = STYLES.find(s => s.id === 'final')!
const DEFAULT = 0x01000000
const INK: RGB = [220, 222, 232], DIM: RGB = [138, 144, 164], GOLD: RGB = [255, 194, 71], GREEN: RGB = [111, 207, 124], JUNK: RGB = [150, 128, 104]
const BITE_MS = 700, LEAP_MS = 900, SHOW_MS = 5_000
const FISH = ['..ff....f', '.fffff.ff', 'fefffffff', '.fffff.ff', '..ff....f']
const TRASH = ['.fff.', 'ffeff', 'fffff', 'ffeff', '.fff.']

const hex = (n: number): RGB => [n >> 16, (n >> 8) & 255, n & 255]
const noise = (n: number) => { const s = Math.sin(n * 127.1 + 11.7) * 43758.5453; return s - Math.floor(s) }
const colorOf = (c: Catch): RGB => (c.tier < 0 ? JUNK : hex(tier(c.tier).color))
const clip = (s: string, n: number) => (s.length <= n ? s : `${s.slice(0, Math.max(0, n - 1))}…`)
export const label = (c: Catch) => `${c.finish ? `${c.finish} ` : ''}${c.name}`
const clock = (ms: number) => { const s = Math.floor(ms / 1000); return s < 60 ? `${s}s` : `${Math.floor(s / 60)}m${String(s % 60).padStart(2, '0')}s` }

function paint(v: View): Cell[][] {
  const W = v.columns, H = v.rows * 2, t = v.now / 1000 % 100_000, px: (Pixel | undefined)[] = Array(W * H)
  const put = (x: number, y: number, c: ArrayLike<number>, a = 1, layer?: string) => {
    x = Math.round(x); y = Math.round(y)
    if (x < 0 || y < 0 || x >= W || y >= H || a < 0.02) return
    const i = y * W + x, under = px[i]
    if (!under || a >= 1) { px[i] = [c[0]!, c[1]!, c[2]!, a, layer]; return }
    const out = a + under[3] * (1 - a), k = a / out
    px[i] = [under[0] + (c[0]! - under[0]) * k, under[1] + (c[1]! - under[1]) * k, under[2] + (c[2]! - under[2]) * k, out, a > 0.95 ? layer : under[4]]
  }
  const person = CHARACTERS[v.save.character % CHARACTERS.length]!, rod = RODS[v.save.rod] ?? RODS[0]!
  // Short panels keep a sliver of water, so the character and rod get the height.
  const shore = H - (v.rows < 17 ? 3 : 5), dock = 27, storm = isMeteor(v.save, v.now)

  for (let i = 0; i < W / 5; i++) if (Math.sin(t * (0.5 + noise(i)) + i) > -0.3) put(noise(i + 9) * W, noise(i + 70) * shore * 0.7, [120, 128, 170], 0.45)
  if (storm) for (let i = 0; i < W / 14; i++) {
    const u = (t * (0.5 + noise(i) * 0.4) + noise(i + 5)) % 1, x = noise(i + Math.floor(t * 0.6 + noise(i + 5)) * 13) * W * 1.2 - u * 26, y = u * shore
    for (let k = 0; k < 7; k++) put(x + k * 1.2, y - k, k < 2 ? [255, 244, 214] : [255, 140, 70], k < 2 ? 1 : 0.8 - k * 0.1)
  }
  for (let y = shore + 1; y < H; y++) for (let x = dock; x < W; x++) if (Math.sin(x * 0.5 + t * 1.3 + y * 2) + Math.sin(x * 0.19 - t * 0.8 + y) > 0.5) put(x, y, y < H - 2 ? [70, 150, 190] : [45, 100, 150], 0.9)

  const since = v.landing ? v.now - v.landing.at : Infinity
  const pose = t % 4.4 > 4.25 ? 'blink' : t % 1.4 > 0.7 ? 'idle2' : 'idle'
  const body = person.frames[pose] ?? person.frames.idle!, hand = person.anchors.hand!
  const grip = rod.anchors.grip!, crown = rod.frames.idle!.findIndex(row => /[^.]/.test(row))
  // A rod too tall for the panel lowers its owner behind the dock, up to the knees.
  const cut = grip.y - crown - (shore - body.length + hand.y)
  const X = 3, Y = shore - body.length + Math.min(6, Math.max(0, cut)), margin = 6
  const drawBody = (keep: (x: number, y: number) => boolean) => body.forEach((row, y) => {
    for (let x = 0; x < row.length; x++) if (row[x] !== '.' && keep(x, y)) put(X + x, Y + y, rgb(person.palette[row[x]!]!), 1, 'c')
  })
  drawBody(() => true)
  for (let x = 0; x < dock; x++) { put(x, shore, [201, 141, 90]); put(x, shore + 1, x % 7 === 6 ? [91, 58, 58] : [150, 96, 60]) }
  for (const x of [4, dock - 5]) for (let y = shore + 2; y < H; y++) { put(x, y, [109, 67, 56]); put(x + 1, y, [84, 52, 50]) }

  const isPulling = since < BITE_MS, frame = isPulling ? 'bend' : 'idle'
  const art = render(rod, t, frame, margin), ox = X + hand.x - grip.x, oy = Y + hand.y - grip.y
  const tip = (isPulling && rod.anchors.tipbend) || rod.anchors.tip!, tx = ox + tip.x, ty = oy + tip.y
  const bx = tx + Math.min(26, Math.max(8, (W - tx) * 0.3)), by = shore + 1 + (isPulling ? 2 : t % 1.6 > 0.8 ? 1 : 0)
  const isOut = since > BITE_MS && since < BITE_MS + LEAP_MS
  for (let k = 1; k <= 70; k++) { const u = k / 70, sag = isPulling ? 1 : 0.4; put(tx + (bx - tx) * u, ty + (by - 1 - ty) * (u * sag + u * u * (1 - sag)), [190, 196, 214], isOut ? 0 : 0.55) }
  art.px.forEach((p: Pixel | undefined, i: number) => { if (p) put(ox - margin + (i % art.w), oy - margin + Math.floor(i / art.w), p, p[3]) })
  drawBody((x, y) => Math.abs(x - hand.x) <= 1 && Math.abs(y - hand.y) <= 1)
  if (!isOut) for (const d of [0, 1]) { put(bx + d, by - 1, [255, 90, 79]); put(bx + d, by, [245, 245, 245]) }

  if (v.landing && isOut) {
    const u = (since - BITE_MS) / LEAP_MS, c = v.landing.caught, color = colorOf(c), shape = c.tier < 0 ? TRASH : FISH
    const x = bx + (X + 12 - bx) * u, y = by - Math.sin(u * Math.PI) * (shore * 0.62) - u * 8
    shape.forEach((row, j) => [...row].forEach((k, i) => k !== '.' && put(x + i - 4, y + j - 2, k === 'e' ? [16, 18, 28] : color)))
    if (c.tier >= 3) for (let i = 0; i < 6 + c.tier * 2; i++) put(x + (noise(i + Math.floor(t * 8)) - 0.3) * 18, y + (noise(i * 3 + Math.floor(t * 8)) - 0.5) * 12, color, 0.6)
  }
  if (isPulling) for (let i = 0; i < 6; i++) put(bx + Math.cos(i) * (2 + since / 120), by - Math.abs(Math.sin(i * 2)) * (since / 160), [150, 210, 235], 0.9)

  const cells: Cell[][] = toCells({ w: W, h: H, px }, LOOK)
  const text = (x: number, y: number, s: string, fg: RGB) => { for (let i = 0; i < s.length; i++) if (x + i >= 0 && x + i < W && cells[y]) cells[y]![x + i] = { ch: s[i]!, fg } }
  const right = (y: number, s: string, fg: RGB) => text(W - s.length, y, s, fg)

  const justDone = v.doneAt !== null && v.now - v.doneAt < 60_000
  // Wide panels talk in the gap between the rod and the list; narrow ones on the right, clear of the character.
  const wide = 36, isWide = W >= 58 + 45 + wide, room = isWide ? W - wide - 60 : W - 24
  const tell = (y: number, s: string, fg: RGB) => (isWide ? text(58, y, clip(s, room), fg) : right(y + 1, clip(s, room), fg))
  if (v.workingSince !== null) tell(0, `${t % 1 > 0.5 ? '●' : '○'} Claude is working ${clock(v.now - v.workingSince)}`, GOLD)
  else tell(0, justDone ? '● Claude is done' : '○ Claude is waiting for you', justDone ? GREEN : DIM)
  right(0, `${short(v.save.wallet)} tokens`, GOLD)

  if (v.landing && since > BITE_MS && since < SHOW_MS) {
    const c = v.landing.caught, t0 = c.tier < 0 ? 'Junk' : tier(c.tier).name
    tell(2, (`${c.isNew ? 'NEW ' : ''}${label(c)}`), colorOf(c))
    tell(3, (c.tier < 0 ? 'Junk. The sea thanks you.' : `${t0}, 1 in ${short(tier(c.tier).oneIn)}   ${c.size}x size   +${short(c.value)}`), DIM)
  } else if (v.notice && v.now < v.notice.until) tell(2, (v.notice.text), GREEN)
  else if (storm) tell(2, 'Context meteor! 5x luck, 3x speed', [255, 157, 92])

  if (isWide) {
    const x = W - wide, last = v.rows - 4
    text(x, 2, clip(rod.name, wide), hex(TIERS[Math.floor(v.save.rod / 5)]!.color))
    const next = RODS[v.save.rods]
    if (next) {
      const u = Math.min(1, v.save.wallet / rodPrice(v.save.rods)), full = Math.floor(u * 20)
      text(x, 3, '━'.repeat(20), [60, 64, 82]); text(x, 3, '━'.repeat(full), GOLD)
      text(x + 21, 3, clip(u >= 1 ? 'ready to buy' : `${Math.floor(u * 100)}% to next`, wide - 21), DIM)
    } else text(x, 3, 'Every rod is yours', GOLD)
    v.save.log.slice(0, Math.max(0, last - 5)).forEach((c, i) => {
      const worth = `+${short(c.value)}`
      text(x, 5 + i, clip(label(c), wide - worth.length - 1), colorOf(c)); right(5 + i, worth, DIM)
    })
    const known = Object.keys(v.save.dex).length, all = SPECIES.flat().length
    right(last, `Fishdex ${known}/${all}   luck ${luckOf(v.save, v.now).toFixed(1)}x   ${(paceOf(v.save, v.now) / 1000).toFixed(1)}s`, DIM)
  }
  return cells
}

// The terminal paints 1024 colour pairs at once, so colours are rounded a little.
const pack = (c?: RGB | null) => c ? [c[0], c[1], c[2]].reduce((n, v) => n * 256 + Math.min(255, Math.max(0, Math.round(v / 8) * 8)), 0) : DEFAULT

/** The frame as a Raster's `cells`: base64 of [code point, foreground, background] per cell. */
export function drawCells(v: View): string {
  const words = new Uint32Array(v.columns * v.rows * 3)
  let i = 0
  for (const row of paint(v)) for (const c of row) {
    const isInk = c && c.ch && c.ch !== ' '
    words[i++] = isInk ? c.ch.charCodeAt(0) : 32
    words[i++] = isInk ? pack(c.fg) : DEFAULT
    words[i++] = pack(c?.bg)
  }
  return new Uint8Array(words.buffer).toBase64()
}
