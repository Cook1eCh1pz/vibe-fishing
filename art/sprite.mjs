// Sprite previewer. One text pixel = half a terminal cell (upper/lower half block).
// Usage: node sprite.mjs check <file...>
//        node sprite.mjs show  <character> [rod]            prints true-colour art in the terminal
//        node sprite.mjs png   <out.png> <character...> [--rod <file>] [--frame <name>] [--cols N] [--scale N] [--bg #rrggbb]
//        node sprite.mjs rods  <out.png> <rod...>
//        node sprite.mjs strip <out.png> <rod...> [--steps 6] [--every 0.35] [--frame bend]   one row per rod, effects over time
import { readFileSync, writeFileSync } from 'node:fs'
import { deflateSync } from 'node:zlib'
import { basename } from 'node:path'
import { parseFx, render } from './fx.mjs'

const HEX = /^#[0-9a-f]{6}$/i
const point = text => { const [x, y] = text.split(',').map(Number); return { x, y } }

export function parse(file) {
  const sprite = { file, name: basename(file, '.txt'), palette: {}, anchors: {}, frames: {}, fx: [] }
  let frame
  for (const [i, raw] of readFileSync(file, 'utf8').split(/\r?\n/).entries()) {
    const line = raw.trimEnd()
    const fail = why => { throw new Error(`${file}:${i + 1}: ${why}`) }
    if (line === '' || line.startsWith('//')) continue
    const [, key, value] = line.match(/^(name|about|color|anchor|frame|fx) (.+)$/) ?? []
    if (key === 'name' || key === 'about') sprite[key] = value
    else if (key === 'color') {
      const [k, hex] = value.split(/\s+/)
      if (k.length !== 1 || k === '.' || !HEX.test(hex)) fail(`bad color "${value}"`)
      sprite.palette[k] = hex
    } else if (key === 'anchor') { const [k, at] = value.split(/\s+/); sprite.anchors[k] = point(at) }
    else if (key === 'fx') { try { sprite.fx.push(parseFx(value)) } catch (e) { fail(e.message) } }
    else if (key === 'frame') sprite.frames[value] = frame = []
    else {
      if (!frame) fail('pixels before any frame')
      for (const c of line) if (c !== '.' && !sprite.palette[c]) fail(`undeclared color "${c}"`)
      frame.push(line)
    }
  }
  return sprite
}

export function check(sprite) {
  const frames = Object.entries(sprite.frames)
  const errors = frames.length ? [] : ['no frames']
  const size = frames.length ? [frames[0][1][0].length, frames[0][1].length] : [0, 0]
  for (const [name, rows] of frames) {
    rows.forEach((r, y) => r.length !== size[0] && errors.push(`${name} row ${y}: ${r.length} wide, expected ${size[0]}`))
    if (rows.length !== size[1]) errors.push(`${name}: ${rows.length} rows, expected ${size[1]}`)
  }
  if (size[1] % 2) errors.push(`height ${size[1]} is odd; two pixels make a cell`)
  return { size, errors }
}

const canvas = (w, h) => ({ w, h, px: Array(w * h).fill(null) })
function stamp(c, sprite, frame, ox, oy) {
  const rows = sprite.frames[frame] ?? Object.values(sprite.frames)[0]
  rows.forEach((row, y) => [...row].forEach((k, x) => {
    const X = x + ox, Y = y + oy
    if (k !== '.' && X >= 0 && Y >= 0 && X < c.w && Y < c.h) c.px[Y * c.w + X] = sprite.palette[k]
  }))
}

/** Character plus rod: the rod's `grip` lands on the character's `hand`. */
export function compose(character, rod, frame) {
  const { size: [w, h] } = check(character)
  const hand = character.anchors.hand
  const grip = rod?.anchors.grip
  const [rw, rh] = rod ? check(rod).size : [0, 0]
  const rx = rod ? hand.x - grip.x : 0, ry = rod ? hand.y - grip.y : 0
  const left = Math.min(0, rx), top = Math.min(0, ry)
  let H = Math.max(h, ry + rh) - top
  const pad = H % 2
  const c = canvas(Math.max(w, rx + rw) - left, H + pad)
  stamp(c, character, frame, -left, pad - top)
  if (rod) stamp(c, rod, 'idle', rx - left, pad + ry - top)
  if (rod) {
    // The fist closes over the handle: the pixels around `hand` go back on top of the rod.
    const rows = character.frames[frame] ?? Object.values(character.frames)[0]
    for (let y = hand.y - 1; y <= hand.y + 1; y++) for (let x = hand.x - 1; x <= hand.x + 1; x++) {
      const k = rows[y]?.[x] ?? '.'
      if (k !== '.') c.px[(y - top + pad) * c.w + x - left] = character.palette[k]
    }
  }
  return c
}

const rgb = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16))
export function ansi(c) {
  let out = ''
  for (let y = 0; y < c.h; y += 2) {
    for (let x = 0; x < c.w; x++) {
      const a = c.px[y * c.w + x], b = c.px[(y + 1) * c.w + x]
      if (!a && !b) out += '\x1b[0m '
      else if (a && b) out += `\x1b[38;2;${rgb(a).join(';')};48;2;${rgb(b).join(';')}m▀`
      else out += `\x1b[0m\x1b[38;2;${rgb(a ?? b).join(';')}m${a ? '▀' : '▄'}`
    }
    out += '\x1b[0m\n'
  }
  return out
}

function crc(buf) {
  let c = ~0
  for (const b of buf) { c ^= b; for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (0xedb88320 & -(c & 1)) }
  return ~c >>> 0
}
export function png(file, items, { cols = 5, scale = 10, bg = '#1e1e2e' }) {
  const cw = Math.max(...items.map(i => i.w)) + 4, ch = Math.max(...items.map(i => i.h)) + 4
  const W = cw * Math.min(cols, items.length) * scale, H = ch * Math.ceil(items.length / cols) * scale
  const raw = Buffer.alloc((W * 3 + 1) * H), base = rgb(bg)
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const px = Math.floor(x / scale), py = Math.floor(y / scale)
    const it = items[Math.floor(py / ch) * cols + Math.floor(px / cw)]
    const lx = px % cw - 2, ly = it ? py % ch - (ch - 2 - it.h) : 0
    const hex = it && lx >= 0 && lx < it.w && ly >= 0 && ly < it.h ? it.px[ly * it.w + lx] : null
    raw.set(hex ? rgb(hex) : base, y * (W * 3 + 1) + 1 + x * 3)
  }
  const chunk = (type, data) => {
    const body = Buffer.concat([Buffer.from(type), data]), out = Buffer.alloc(body.length + 8)
    out.writeUInt32BE(data.length); body.copy(out, 4); out.writeUInt32BE(crc(body), body.length + 4)
    return out
  }
  const head = Buffer.alloc(13); head.writeUInt32BE(W); head.writeUInt32BE(H, 4); head.set([8, 2], 8)
  writeFileSync(file, Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', head), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]))
}

if (import.meta.main) {
  const [cmd, ...rest] = process.argv.slice(2)
  const flags = {}, files = []
  for (let i = 0; i < rest.length; i++) rest[i].startsWith('--') ? flags[rest[i].slice(2)] = rest[++i] : files.push(rest[i])
  const opts = { cols: +(flags.cols ?? 5), scale: +(flags.scale ?? 10), bg: flags.bg ?? '#1e1e2e' }
  if (cmd === 'check') for (const f of files) {
    const s = parse(f), { size, errors } = check(s)
    console.log(errors.length ? 'BAD' : 'ok ', f, size.join('x'), Object.keys(s.frames).join(','), `${Object.keys(s.palette).length} colors`, errors.join('; '))
    if (errors.length) process.exitCode = 1
  } else if (cmd === 'show') console.log(ansi(compose(parse(files[0]), files[1] && parse(files[1]), flags.frame)))
  else if (cmd === 'png') png(files[0], files.slice(1).map(f => compose(parse(f), flags.rod && parse(flags.rod), flags.frame)), opts)
  else if (cmd === 'rods') png(files[0], files.slice(1).map(f => compose(parse(f))), opts)
  else if (cmd === 'strip') {
    const steps = +(flags.steps ?? 6), base = rgb(opts.bg)
    const flat = c => ({ ...c, px: c.px.map(p => p && '#' + [0, 1, 2].map(i => Math.round(base[i] + (p[i] - base[i]) * p[3]).toString(16).padStart(2, '0')).join('')) })
    png(files[0], files.slice(1).flatMap(f => Array.from({ length: steps }, (_, i) => flat(render(parse(f), i * (flags.every ?? 0.35), flags.frame ?? 'idle', 6)))), { ...opts, cols: steps, scale: +(flags.scale ?? 6) })
  }
  else console.log('see the usage lines at the top of this file')
}
