// Animated effects for sprites. Pure functions of time: no state, no DOM, no Node, so the
// web gallery and the game share this file. `fx` lines in a sprite file become { type, ...options }.
const RGB = new Map()
export const rgb = hex => {
  let c = RGB.get(hex)
  if (!c) RGB.set(hex, c = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16)))
  return c
}
const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]
const rand = n => { const s = Math.sin(n * 127.1 + 11.7) * 43758.5453; return s - Math.floor(s) }
const mod = (a, n) => ((a % n) + n) % n
const wave = (t, every) => 0.5 - 0.5 * Math.cos((t / every) * Math.PI * 2)
const spin = ([r, g, b], turn) => {
  const a = turn * Math.PI * 2, c = Math.cos(a), s = Math.sin(a) * 0.57735, k = (1 - c) / 3
  const m = [c + k, k - s, k + s]
  return [r * m[0] + g * m[1] + b * m[2], r * m[2] + g * m[0] + b * m[1], r * m[1] + g * m[2] + b * m[0]].map(v => Math.max(0, Math.min(255, v)))
}

export const FX = {
  shimmer: { color: '#ffffff', every: 3, width: 3, power: 0.7, keys: '' },
  pulse: { keys: '', color: '#ffffff', every: 2, power: 0.6 },
  cycle: { keys: '', every: 1 },
  hue: { keys: '', every: 6, spread: 0.03 },
  glow: { color: '#ffffff', size: 2, power: 0.4, every: 3, at: 'all', rainbow: 0 },
  sparks: { colors: '#ffffff', count: 5, at: 'all', move: 'up', life: 1.6, reach: 6, shape: 'dot' },
  orbit: { colors: '#ffffff', count: 2, at: 'reel', radius: 7, tilt: 0.4, every: 3, trail: 3 },
  bolt: { color: '#ffffff', every: 1.4, count: 1 },
  flame: { colors: '#fff3b0,#ffb13d,#e8482e', height: 4, keys: '', density: 0.6 },
  rings: { color: '#ffffff', at: 'tip', every: 2, size: 7 },
  glitch: { every: 2.2, colors: '#ff2e88,#2ef2ff', shift: 3 },
}

export function parseFx(text) {
  const [type, ...rest] = text.trim().split(/\s+/)
  const defaults = FX[type]
  if (!defaults) throw new Error(`unknown fx "${type}"; known: ${Object.keys(FX).join(' ')}`)
  const fx = { type, ...defaults }
  for (const pair of rest) {
    const at = pair.indexOf('='), key = pair.slice(0, at), value = pair.slice(at + 1)
    if (!(key in defaults)) throw new Error(`fx ${type} has no option "${key}"; it takes ${Object.keys(defaults).join(' ')}`)
    fx[key] = typeof defaults[key] === 'number' ? Number(value) : value
    if (Number.isNaN(fx[key])) throw new Error(`fx ${type} ${key}: "${value}" is not a number`)
  }
  return fx
}

const cache = new WeakMap()
function shapeOf(rows) {
  let s = cache.get(rows)
  if (!s) {
    s = []
    rows.forEach((row, y) => { for (let x = 0; x < row.length; x++) if (row[x] !== '.') s.push({ x, y, k: row[x] }) })
    cache.set(rows, s)
  }
  return s
}

/** Draws `sprite` at `t` seconds with `margin` spare pixels on each side. Returns { w, h, px }, px holding [r,g,b,alpha] or undefined. */
export function render(sprite, t = 0, frame = 'idle', margin = 8) {
  const rows = sprite.frames[frame] ?? sprite.frames.idle, shape = shapeOf(rows)
  const w = rows[0].length + margin * 2, h = rows.length + margin * 2, px = Array(w * h), fxs = sprite.fx ?? []
  const spot = at => at === 'tip' ? (frame === 'bend' && sprite.anchors.tipbend) || sprite.anchors.tip : sprite.anchors[at] ?? sprite.anchors.grip
  const has = (keys, k) => keys === '' || keys.includes(k)
  const blend = (x, y, c, a) => {
    x = Math.round(x) + margin; y = Math.round(y) + margin
    if (a <= 0.02 || x < 0 || y < 0 || x >= w || y >= h) return
    const i = y * w + x, under = px[i]
    if (!under) { px[i] = [c[0], c[1], c[2], Math.min(1, a)]; return }
    const out = a + under[3] * (1 - a)
    px[i] = [...mix(under, c, a / out), out]
  }
  const pick = (list, i) => { const all = list.split(','); return rgb(all[mod(Math.floor(i), all.length)]) }

  for (const f of fxs) if (f.type === 'glow') {
    const near = f.at === 'all' ? shape : shape.filter(p => (p.x - spot(f.at).x) ** 2 + (p.y - spot(f.at).y) ** 2 < 36)
    const best = new Map(), r = Math.ceil(f.size)
    for (const p of near) for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
      const d = Math.hypot(dx, dy), key = (p.y + dy + 64) * 256 + p.x + dx + 64
      if (d <= f.size + 0.3 && d < (best.get(key) ?? 99)) best.set(key, d)
    }
    const level = f.power * (0.65 + 0.35 * wave(t, f.every))
    for (const [key, d] of best) {
      const x = key % 256 - 64, y = Math.floor(key / 256) - 64
      blend(x, y, f.rainbow ? spin(rgb(f.color), t / f.every + (x - y) * 0.02) : rgb(f.color), level * (1 - d / (f.size + 1)))
    }
  }

  const drawOrbit = (f, front) => {
    const c = spot(f.at)
    for (let i = 0; i < f.count; i++) for (let k = Math.round(f.trail); k >= 0; k--) {
      const a = (t / f.every + i / f.count) * Math.PI * 2 - k * 0.22
      if ((Math.sin(a) > 0) === front) blend(c.x + Math.cos(a) * f.radius, c.y + Math.sin(a) * f.radius * f.tilt, pick(f.colors, i), 1 - k / (f.trail + 1))
    }
  }
  for (const f of fxs) if (f.type === 'orbit') drawOrbit(f, false)

  for (const f of fxs) if (f.type === 'flame') {
    const beat = Math.floor(t * 9)
    for (const p of shape) if (has(f.keys, p.k) && rand(p.x * 7 + p.y * 13) < f.density) {
      const tall = f.height * rand(p.x * 3 + p.y * 5 + beat)
      for (let k = 1; k <= tall; k++) blend(p.x - k * 0.35 + (rand(beat + p.x + k) - 0.5), p.y - k, pick(f.colors, (k / (f.height + 0.01)) * f.colors.split(',').length), 0.9 - k / (f.height + 2))
    }
  }

  const tear = fxs.find(f => f.type === 'glitch')
  const torn = tear && mod(t, tear.every) < 0.35 ? Math.floor(t * 14) : 0
  for (const p of shape) {
    let c = rgb(sprite.palette[p.k]), dx = 0
    const along = p.x - p.y
    for (const f of fxs) {
      if (f.type === 'cycle' && f.keys.includes(p.k)) c = rgb(sprite.palette[f.keys[mod(f.keys.indexOf(p.k) - Math.floor(t / f.every * f.keys.length), f.keys.length)]])
      else if (f.type === 'hue' && has(f.keys, p.k)) c = spin(c, t / f.every - along * f.spread)
      else if (f.type === 'pulse' && has(f.keys, p.k)) c = mix(c, rgb(f.color), f.power * wave(t, f.every))
      else if (f.type === 'shimmer' && has(f.keys, p.k)) {
        const d = Math.abs(along - (mod(t / f.every, 1) * 90 - 40))
        if (d < f.width) c = mix(c, rgb(f.color), f.power * (1 - d / f.width))
      }
    }
    if (torn && rand(Math.floor(p.y / 3) + torn) > 0.55) {
      dx = Math.round((rand(Math.floor(p.y / 3) * 3 + torn) - 0.5) * 2 * tear.shift)
      blend(p.x + dx - 1, p.y, pick(tear.colors, 0), 0.7); blend(p.x + dx + 1, p.y, pick(tear.colors, 1), 0.7)
    }
    blend(p.x + dx, p.y, c, 1)
  }

  for (const f of fxs) {
    if (f.type === 'orbit') drawOrbit(f, true)
    else if (f.type === 'rings') {
      const c = spot(f.at), u = mod(t / f.every, 1), r = 1 + u * f.size
      for (let a = 0; a < 40; a++) blend(c.x + Math.cos(a / 40 * Math.PI * 2) * r, c.y + Math.sin(a / 40 * Math.PI * 2) * r, rgb(f.color), 0.8 * (1 - u))
    } else if (f.type === 'bolt') {
      for (let i = 0; i < f.count; i++) {
        const local = t + i * f.every * 0.37, n = Math.floor(local / f.every)
        if (mod(local, f.every) > 0.22) continue
        let { x, y } = shape[Math.floor(rand(n + i * 31) * shape.length)]
        const a = rand(n * 3 + i) * Math.PI * 2
        for (let k = 0; k < 7; k++) { blend(x, y, rgb(f.color), 1 - k * 0.08); x += Math.cos(a) + (rand(n + k * 9 + Math.floor(t * 18)) - 0.5) * 1.8; y += Math.sin(a) + (rand(n + k * 5 + Math.floor(t * 18)) - 0.5) * 1.8 }
      }
    } else if (f.type === 'sparks') {
      for (let i = 0; i < f.count; i++) {
        const local = t / f.life + i / f.count, n = Math.floor(local), u = local - n, seed = n * 17 + i * 101
        const from = f.at === 'all' ? shape[Math.floor(rand(seed) * shape.length)] : { x: spot(f.at).x + (rand(seed) - 0.5) * 6, y: spot(f.at).y + (rand(seed + 1) - 0.5) * 6 }
        const a = rand(seed + 2) * Math.PI * 2, d = u * f.reach, sway = Math.sin(u * 6 + i) * 1.2
        const [x, y] = { up: [from.x + sway, from.y - d], down: [from.x + sway * 0.4, from.y + d], out: [from.x + Math.cos(a) * d, from.y + Math.sin(a) * d], in: [from.x + Math.cos(a) * (f.reach - d), from.y + Math.sin(a) * (f.reach - d)], still: [from.x + Math.cos(a) * 3, from.y + Math.sin(a) * 3] }[f.move] ?? [from.x, from.y]
        const c = pick(f.colors, rand(seed + 3) * 99), level = Math.sin(u * Math.PI)
        blend(x, y, c, level)
        if (f.shape === 'plus' && level > 0.6) for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) blend(x + dx, y + dy, c, level * 0.6)
      }
    }
  }
  return { w, h, px }
}
