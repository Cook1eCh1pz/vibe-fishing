// Builds art/catalog.html: every fish, buddy, avatar and rod, moving, as the game draws them. node art/catalog.mjs
import { readFileSync, writeFileSync } from 'node:fs'
import { AVATARS, BUDDIES, FISH, RODS } from '../hooks/art-data.ts'
import { TIERS } from '../hooks/fish.ts'
const here = import.meta.dirname, code = f => readFileSync(`${here}/${f}`, 'utf8').replace(/^export /gm, '')
const hex = n => '#' + n.toString(16).padStart(6, '0')
const groups = [
  { title: 'Buddies', note: 'They sit in a bucket behind you and fish on their own.', color: '#dcdee8', isGrain: true, isFace: true, list: BUDDIES },
  { title: 'Avatars', note: 'Unlocked by levelling up. You level up by catching fish.', color: '#dcdee8', isGrain: true, isFace: true, list: AVATARS },
  ...FISH.map((list, i) => ({ title: `${TIERS[i].name} fish`, note: `1 in ${TIERS[i].oneIn.toLocaleString('en')}`, color: hex(TIERS[i].color), isGrain: true, list })),
  { title: 'Rods', note: 'Bought with tokens, in this order.', color: '#ffc247', isGrain: false, list: RODS },
]
writeFileSync(`${here}/catalog.html`, `<!DOCTYPE html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Vibe Fishing catalogue</title>
<style>body{background:#0c0c0c;color:#dcdee8;font:14px/1.4 "Cascadia Mono",Consolas,monospace;margin:28px}h1{font-size:20px;margin:0 0 24px}h2{font-size:16px;margin:36px 0 0}p{color:#8a90a4;margin:2px 0 10px}
.g{display:grid;grid-template-columns:repeat(auto-fill,minmax(230px,1fr));gap:22px 16px}figure{margin:0}figure{display:flex;flex-direction:column;justify-content:flex-end}.a{margin-bottom:6px}figcaption b{display:block;font-weight:600}figcaption{color:#8a90a4;font-size:12px}</style>
<h1>Vibe Fishing: ${groups.reduce((n, g) => n + g.list.length, 0)} drawings</h1><main></main><script>{
const { render } = (() => { ${code('fx.mjs')}; return { render } })()
const { MASKS, fineCells } = (() => { ${code('fine.mjs')}; return { MASKS, fineCells } })()
const css = c => 'rgb(' + c.slice(0, 3).map(v => Math.round(v)) + ')', M = 4, seen = new Set()
const eye = new IntersectionObserver(es => es.forEach(e => e.isIntersecting ? seen.add(e.target) : seen.delete(e.target)))
for (const g of ${JSON.stringify(groups).replaceAll('<', '\\u003c')}) {
  const h = document.createElement('h2'), p = document.createElement('p'), box = document.createElement('div')
  h.textContent = g.title; h.style.color = g.color; p.textContent = g.note; box.className = 'g'; document.querySelector('main').append(h, p, box)
  for (const s of g.list) {
    const f = document.createElement('figure'), a = document.createElement('div'), c = document.createElement('canvas'), t = document.createElement('figcaption'), b = document.createElement('b')
    a.className = 'a'; b.textContent = s.name; b.style.color = g.color; t.append(b, s.about); a.append(c); f.append(a, t); box.append(f)
    c.width = 32; c.sprite = s; c.isGrain = g.isGrain; c.isFace = g.isFace; c.phase = Math.random() * 3; eye.observe(c); draw(c, 0)
  }
}
function draw(c, now) {
  const t = now + c.phase, s = c.sprite, frame = t % 4.4 > 4.25 && s.frames.blink ? 'blink' : t % 1.4 > 0.7 && s.frames.idle2 ? 'idle2' : 'idle'
  const art = render(s, t, frame, M), Z = c.isGrain ? 2 : 1, w = art.w * Z + (art.w * Z) % 2, h = Math.ceil(art.h * Z / 4) * 4, px = Array(w * h), P = c.isGrain ? 4 : 5
  for (let y = 0; y < art.h * Z; y++) for (let x = 0; x < art.w * Z; x++) { const p = art.px[(y / Z | 0) * art.w + (x / Z | 0)]; if (p) px[y * w + x] = c.isGrain ? [p[0], p[1], p[2], p[3], c.isFace ? 'k' : 'c'] : p }
  if (c.width !== w * P) { c.width = w * P; c.height = h * P }
  const g = c.getContext('2d'); g.clearRect(0, 0, c.width, c.height)
  const box = (x, y, on) => { for (let i = 0; i < 8; i++) if (on >> i & 1) g.fillRect((x * 2 + (i & 1)) * P, (y * 4 + (i >> 1)) * P, P, P) }
  fineCells({ w, h, px }).forEach((row, y) => row.forEach((k, x) => {
    if (!k) return
    if (k.bg) { g.fillStyle = css(k.bg); box(x, y, 255) }
    g.fillStyle = css(k.fg)
    const code = k.ch.charCodeAt(0)
    if (MASKS[k.ch]) box(x, y, MASKS[k.ch])
    else if (code >= 0x2800) [1, 8, 2, 16, 4, 32, 64, 128].forEach((d, i) => { if (code - 0x2800 & d) g.fillRect((x * 2 + (i & 1)) * P + P / 4, (y * 4 + (i >> 1)) * P + P / 4, P / 2, P / 2) })
    else { g.globalAlpha = k.ch === '░' ? 0.25 : 0.5; box(x, y, 255); g.globalAlpha = 1 }
  }))
}
setInterval(() => { const now = performance.now() / 1000; for (const c of seen) draw(c, now) }, 160)
}</script></html>`)
