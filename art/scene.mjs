// Throwaway mock-up of the /vibe-fishing panel. Not the game.
// node scene.mjs [character] [rod]                 animates in a real terminal; left/right = character, up/down = rod, q = quit
// node scene.mjs png <out.png> [character] [rod]   one still frame
import { readdirSync } from 'node:fs'
import { ansi, compose, parse, png } from './sprite.mjs'

const here = import.meta.dirname
const load = dir => readdirSync(`${here}/${dir}`).filter(f => f.endsWith('.txt')).sort().map(f => parse(`${here}/${dir}/${f}`))
const characters = load('characters'), rods = load('rods')
const mix = (a, b, t) => '#' + [1, 3, 5].map(i => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - t) + parseInt(b.slice(i, i + 2), 16) * t).toString(16).padStart(2, '0')).join('')
const noise = n => { const s = Math.sin(n * 127.1) * 43758.5; return s - Math.floor(s) }

function scene(w, h, character, rod, t) {
  const c = { w, h, px: Array(w * h) }
  const put = (x, y, color) => { x = Math.round(x); y = Math.round(y); if (x >= 0 && y >= 0 && x < w && y < h) c.px[y * w + x] = color }
  const sea = Math.round(h * 0.66), deck = sea - 3
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) put(x, y, y < sea
    ? mix('#1b2150', '#e58a7b', Math.floor((y / sea) ** 1.8 * 9) / 9)
    : mix('#2f6f8f', '#122a4a', Math.floor((y - sea) / (h - sea) * 5) / 5))
  for (let i = 0; i < w / 5; i++) if (noise(i + Math.floor(t / 14)) > 0.2) put(noise(i) * w, noise(i + 50) * sea * 0.45, '#c9d2ff')
  const mx = w * 0.8, my = sea * 0.3
  for (let y = -5; y <= 5; y++) for (let x = -5; x <= 5; x++) if (x * x + y * y <= 27) put(mx + x, my + y, (x + 2) ** 2 + (y + 2) ** 2 < 14 ? '#fff6d8' : '#f3dca4')
  for (let x = 0; x < w; x++) for (let y = sea - 2 - Math.round(3 + 3 * Math.sin(x / 11) + 2 * Math.sin(x / 5)); y < sea; y++) if (x > w * 0.42) put(x, y, '#5a4a78')
  for (let i = 0; i < w / 2; i++) {
    const y = sea + 1 + Math.floor(noise(i + 9) * (h - sea - 1)), x = (noise(i + 3) * w + Math.sin(t / 9 + i) * 2) % w
    for (let k = 0; k < 2 + noise(i) * 4; k++) put(x + k, y, Math.abs(x - mx) < 8 ? '#e9c98f' : '#4b93ab')
  }
  const end = 34
  for (let x = 0; x < end; x++) { put(x, deck, '#c98d5a'); put(x, deck + 1, x % 8 === 7 ? '#5b3a3a' : '#a3683f'); put(x, deck + 2, '#6d4338') }
  for (const x of [5, 20, 31]) for (let y = deck + 3; y < h; y++) { put(x, y, '#6d4338'); put(x + 1, y, '#4a2f33') }

  const beat = t % 40, frame = beat > 36 ? 'blink' : Math.floor(t / 6) % 2 ? 'idle2' : 'idle'
  const held = compose(character, rod, frame)
  const body = character.frames.idle, hand = character.anchors.hand, grip = rod.anchors.grip
  const pad = (Math.max(body.length, hand.y - grip.y + rod.frames.idle.length) - Math.min(0, hand.y - grip.y)) % 2
  const top = Math.min(0, hand.y - grip.y), left = Math.min(0, hand.x - grip.x)
  const ox = 7 + left, oy = deck - body.length + top - pad
  held.px.forEach((color, i) => color && put(ox + i % held.w, oy + Math.floor(i / held.w), color))
  const tip = { x: 7 + hand.x - grip.x + rod.anchors.tip.x, y: deck - body.length + hand.y - grip.y + rod.anchors.tip.y }
  const bob = { x: Math.min(w - 12, tip.x + Math.round(w * 0.22)), y: sea + 5 + (Math.floor(t / 7) % 2) }
  for (let k = 1, n = 60; k < n; k++) { const u = k / n; put(tip.x + (bob.x - tip.x) * u, tip.y + (bob.y - 2 - tip.y) * (u * 0.45 + u * u * 0.55), '#d7dcf0') }
  put(bob.x, bob.y - 2, '#ff5a4f'); put(bob.x + 1, bob.y - 2, '#ff5a4f'); put(bob.x, bob.y - 1, '#c73a45'); put(bob.x + 1, bob.y - 1, '#ff5a4f'); put(bob.x, bob.y, '#fff'.padEnd(7, 'f')); put(bob.x + 1, bob.y, '#d5dcec')
  const r = 3 + Math.floor(t / 5) % 4
  for (const s of [-r, -r + 1, r, r + 1]) put(bob.x + s, bob.y + 1, '#9fd3dc')
  return c
}

const find = (list, key, i = 0) => Math.max(0, key ? list.findIndex(s => s.file.includes(key)) : i)
const args = process.argv.slice(2)
if (args[0] === 'png') png(args[1], [scene(120, 44, characters[find(characters, args[2])], rods[find(rods, args[3], 2)], 3)], { scale: 10, cols: 1 })
else {
  if (!process.stdout.isTTY) throw new Error('run this in a normal terminal window, or use: node scene.mjs png <out.png>')
  let ci = find(characters, args[0]), ri = find(rods, args[1], 2), t = 0
  const quit = () => { process.stdout.write('\x1b[?25h\x1b[?1049l'); process.exit() }
  process.stdout.write('\x1b[?1049h\x1b[?25l')
  process.stdin.setRawMode(true).on('data', k => {
    const key = String(k), step = (i, d, n) => (i + d + n) % n
    if (key === 'q' || key === '\x03' || key === '\x1b') quit()
    if (key === '\x1b[C') ci = step(ci, 1, characters.length)
    if (key === '\x1b[D') ci = step(ci, -1, characters.length)
    if (key === '\x1b[A') ri = step(ri, 1, rods.length)
    if (key === '\x1b[B') ri = step(ri, -1, rods.length)
  })
  process.stdout.on('resize', () => process.stdout.write('\x1b[2J'))
  setInterval(() => {
    const { columns, rows } = process.stdout
    const w = Math.max(60, columns - 1), h = Math.max(40, Math.floor(rows / 2) * 2)
    const c = characters[ci], r = rods[ri]
    const head = `\x1b[38;2;255;150;90m●\x1b[0m Claude is working (mock-up)   \x1b[1m${c.name}\x1b[0m with \x1b[1m${r.name}\x1b[0m   \x1b[2marrows: change  q: quit\x1b[0m`
    process.stdout.write('\x1b[?2026h\x1b[H' + head + '\x1b[K\n' + ansi(scene(w, h, c, r, t++)) + '\x1b[J\x1b[?2026l')
  }, 120)
}
