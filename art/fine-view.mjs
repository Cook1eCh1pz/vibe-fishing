// Shows sprites as the fine renderer draws them in a terminal: node fine-view.mjs <out.png> <files> [--frame idle2] [--scale 3] [--cols 6]
import { parse, png } from './sprite.mjs'
import { rgb } from './fx.mjs'
import { MASKS, fit } from './fine.mjs'
const args = process.argv.slice(2), take = (k, d) => { const i = args.indexOf(`--${k}`); return i < 0 ? d : args.splice(i, 2)[1] }
const frame = take('frame', 'idle'), scale = Number(take('scale', 3)), cols = Number(take('cols', 6)), [out, ...files] = args
const hex = c => '#' + c.map(v => Math.round(v).toString(16).padStart(2, '0')).join('')
png(out, files.map(f => {
  const s = parse(f), rows = s.frames[frame] ?? s.frames.idle, top = (4 - rows.length % 4) % 4, w = Math.ceil(rows[0].length / 2), h = (rows.length + top) / 4, px = Array(w * 4 * h * 8).fill(null)
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const cell = fit(Array.from({ length: 8 }, (_, i) => { const k = rows[y * 4 + (i >> 1) - top]?.[x * 2 + (i & 1)]; return k && k !== '.' ? rgb(s.palette[k]) : undefined }))
    if (cell) for (let j = 0; j < 8; j++) for (let i = 0; i < 4; i++) { const c = MASKS[cell.ch] >> ((j >> 1) * 2 + (i >> 1)) & 1 ? cell.fg : cell.bg; if (c) px[(y * 8 + j) * w * 4 + x * 4 + i] = hex(c) }
  }
  return { w: w * 4, h: h * 8, px }
}), { cols, scale, bg: '#0c0c0c' })
