// Halves a rod for the scene; the menu shows the full drawing. Used by tools/build-art.mjs.
const value = hex => { const [r, g, b] = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16)); return Math.max(r, g, b) + (Math.max(r, g, b) - Math.min(r, g, b)) * 0.6 }
export function shrink(sprite) {
  const { grip } = sprite.anchors
  // Line the 2x2 blocks up with the grip so the handle always lands on whole pixels.
  const ox = grip.x % 2, oy = grip.y % 2
  const frames = {}
  for (const [name, rows] of Object.entries(sprite.frames)) {
    const at = (x, y) => rows[y]?.[x] ?? '.', out = []
    for (let y = -oy; y < rows.length; y += 2) {
      let line = ''
      for (let x = -ox; x < rows[0].length; x += 2) {
        const keys = [at(x, y), at(x + 1, y), at(x, y + 1), at(x + 1, y + 1)].filter(k => k !== '.')
        // One lone pixel beside a filled area is a jagged edge; in the open it is a thin line worth keeping.
        if (keys.length === 0 || (keys.length === 1 && crowd(at, x, y) > 9)) { line += '.'; continue }
        const count = k => keys.filter(q => q === k).length
        line += keys.sort((a, b) => count(b) - count(a) || value(sprite.palette[b]) - value(sprite.palette[a]))[0]
      }
      out.push(line)
    }
    frames[name] = out
  }
  const height = Math.max(...Object.values(frames).map(f => f.length))
  if (height % 2) for (const f of Object.values(frames)) f.push('.'.repeat(f[0].length))
  const anchors = Object.fromEntries(Object.entries(sprite.anchors).map(([k, p]) => [k, { x: Math.floor((p.x + ox) / 2), y: Math.floor((p.y + oy) / 2) }]))
  const half = (f, k, min) => k in f ? { [k]: Math.max(min, f[k] / 2) } : {}
  const fx = sprite.fx.map(f => ({ ...f, ...half(f, 'size', 1), ...half(f, 'radius', 3), ...half(f, 'reach', 3), ...half(f, 'height', 2), ...(f.type === 'sparks' ? { count: Math.ceil(f.count * 0.7), shape: 'dot' } : {}) }))
  return { ...sprite, frames, anchors, fx }
}
const crowd = (at, x, y) => { let n = 0; for (let j = -2; j < 4; j++) for (let i = -2; i < 4; i++) if (at(x + i, y + j) !== '.') n++; return n }
