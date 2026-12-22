// Makes a sprite smaller without redrawing it: takes out the rows and columns that nearly repeat a neighbour.
// Every pixel that stays is an original one, so faces and outlines keep their look.
import { rgb } from './fx.mjs'
const lum = c => c[0] * 0.3 + c[1] * 0.59 + c[2] * 0.11
const apart = (a, b) => {
  if (a === b) return 0
  if (!a || !b) return 300
  // Losing a dark or light speck next to its opposite (an eye, a mouth) costs far more than losing a shade.
  const d = Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) + Math.abs(a[2] - b[2]), l = Math.abs(lum(a) - lum(b))
  return d * 0.5 + l * l * 0.03
}
const flip = rows => Array.from(rows[0], (_, x) => rows.map(r => r[x]).join(''))
/** The row whose loss is least visible: how far it is from the closer of its neighbours, over every frame. The outer two hold hats and feet, so they stay. */
const weakest = (frames, color) => {
  let best = -1, least = Infinity
  for (let y = 1; y < frames[0].length - 1; y++) {
    const gap = to => frames.reduce((sum, rows) => sum + [...rows[y]].reduce((n, k, x) => n + apart(color(k), color(rows[to][x])), 0), 0)
    const cost = Math.min(gap(y - 1), gap(y + 1))
    if (cost < least) { least = cost; best = y }
  }
  return best
}
/** Hand-picked cuts, [rows, columns], where the choice matters: from the body and the arm, hardly ever the head. */
const CUTS = {
  'Puddle': [[9, 10], [10]], 'Mochi': [[9, 10], [7, 12]], 'Mister Bun': [[9, 10], [6, 9]], 'Marmalade': [[8, 10], [10]], 'Bobber': [[9, 10], [6, 10]],
  'Bandit': [[9, 10], [5, 10]], 'Cathode': [[9, 10], [10]], 'Debug Duck': [[8, 9], [10]], 'Zombie Process': [[8, 9], [4, 10]], 'Log Shroom': [[9, 10], [10]],
  'First Contact': [[0, 8], [1]],
}
/** Two rows and up to two columns smaller. */
export function trim(sprite) {
  const names = Object.keys(sprite.frames), table = Object.fromEntries(Object.entries(sprite.palette).map(([k, v]) => [k, rgb(v)])), color = k => table[k]
  let frames = names.map(n => sprite.frames[n])
  const anchors = Object.fromEntries(Object.entries(sprite.anchors).map(([k, p]) => [k, { ...p }])), [rows, columns] = CUTS[sprite.name] ?? []
  const cut = (axis, picked) => {
    // From the far end, so the picked numbers stay true.
    for (const pick of picked?.toReversed() ?? [null, null]) {
      const at = pick ?? weakest(frames, color)
      frames = frames.map(f => f.filter((_, i) => i !== at))
      for (const p of Object.values(anchors)) if (p[axis] > at) p[axis]--
    }
  }
  cut('y', rows)
  frames = frames.map(flip); cut('x', columns); frames = frames.map(flip)
  return { ...sprite, anchors, frames: Object.fromEntries(names.map((n, i) => [n, frames[i]])) }
}
