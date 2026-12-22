// Builds art/catalog.html: every fish, buddy, avatar and rod, moving, as the game draws them. node art/catalog.mjs
import { readFileSync, writeFileSync } from 'node:fs'
import { AVATARS, BUDDIES, FISH, RODS } from '../hooks/art-data.ts'
import { TIERS } from '../hooks/fish.ts'
const here = import.meta.dirname, code = f => readFileSync(`${here}/${f}`, 'utf8').replace(/^export /gm, '')
const hex = n => '#' + n.toString(16).padStart(6, '0')
const groups = [
  { title: 'Buddies', note: 'They sit in a bucket behind you and fish on their own.', color: '#dcdee8', isGrain: true, list: BUDDIES },
  { title: 'Avatars', note: 'Unlocked by levelling up. You level up by catching fish.', color: '#dcdee8', isGrain: true, list: AVATARS },
  ...FISH.map((list, i) => ({ title: `${TIERS[i].name} fish`, note: `1 in ${TIERS[i].oneIn.toLocaleString('en')}`, color: hex(TIERS[i].color), isGrain: true, list })),
  { title: 'Rods', note: 'Bought with tokens, in this order.', color: '#ffc247', isGrain: false, list: RODS },
]
writeFileSync(`${here}/catalog.html`, `<!DOCTYPE html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Vibe Fishing catalogue</title>
<style>body{background:#0c0c0c;color:#dcdee8;font:14px/1.4 "Cascadia Mono",Consolas,monospace;margin:28px}h1{font-size:20px;margin:0 0 24px}h2{font-size:16px;margin:36px 0 0}p{color:#8a90a4;margin:2px 0 10px}
.g{display:grid;grid-template-columns:repeat(auto-fill,minmax(230px,1fr));gap:22px 16px}figure{margin:0}figure{display:flex;flex-direction:column;justify-content:flex-end}.a{margin-bottom:6px}figcaption b{display:block;font-weight:600}figcaption{color:#8a90a4;font-size:12px}</style>
<h1>Vibe Fishing: ${groups.reduce((n, g) => n + g.list.length, 0)} drawings</h1><main></main><script>{
const { render } = (() => { ${code('fx.mjs')}; return { render } })()
const { STYLES, toCells } = (() => { ${code('styles.mjs')}; return { STYLES, toCells } })()
const LOOK = STYLES.find(s => s.id === 'final'), css = c => 'rgb(' + c.slice(0, 3).map(v => Math.round(v)) + ')', M = 4, seen = new Set()
const eye = new IntersectionObserver(es => es.forEach(e => e.isIntersecting ? seen.add(e.target) : seen.delete(e.target)))
for (const g of ${JSON.stringify(groups).replaceAll('<', '\\u003c')}) {
  const h = document.createElement('h2'), p = document.createElement('p'), box = document.createElement('div')
  h.textContent = g.title; h.style.color = g.color; p.textContent = g.note; box.className = 'g'; document.querySelector('main').append(h, p, box)
  for (const s of g.list) {
    const f = document.createElement('figure'), a = document.createElement('div'), c = document.createElement('canvas'), t = document.createElement('figcaption'), b = document.createElement('b')
    a.className = 'a'; b.textContent = s.name; b.style.color = g.color; t.append(b, s.about); a.append(c); f.append(a, t); box.append(f)
    c.width = 32; c.sprite = s; c.isGrain = g.isGrain; c.phase = Math.random() * 3; eye.observe(c); draw(c, 0)
  }
}
function draw(c, now) {
  const t = now + c.phase, s = c.sprite, frame = t % 4.4 > 4.25 && s.frames.blink ? 'blink' : t % 1.4 > 0.7 && s.frames.idle2 ? 'idle2' : 'idle'
  const art = render(s, t, frame, M), H = art.h + art.h % 2, X = c.isGrain ? 8 : 5, Y = X * 2
  const px = art.px.map(p => p && (c.isGrain && p[3] > 0.95 ? [p[0], p[1], p[2], p[3], 'c'] : p))
  if (c.width !== art.w * X) { c.width = art.w * X; c.height = H / 2 * Y }
  const x = c.getContext('2d'); x.clearRect(0, 0, c.width, c.height); x.font = X * 1.68 + 'px "Cascadia Mono",Consolas'; x.textAlign = 'center'; x.textBaseline = 'middle'
  toCells({ w: art.w, h: H, px }, LOOK).forEach((row, j) => row.forEach((k, i) => {
    if (!k) return
    const l = i * X, u = j * Y
    if (k.bg) { x.fillStyle = css(k.bg); x.fillRect(l, u, X, Y) }
    if (k.ch === ' ' || !k.fg) return
    x.fillStyle = css(k.fg)
    if (k.ch === '▀') x.fillRect(l, u, X, Y / 2); else if (k.ch === '▄') x.fillRect(l, u + Y / 2, X, Y / 2)
    else if (k.ch === '░' || k.ch === '▒') { x.globalAlpha = k.ch === '░' ? 0.3 : 0.5; x.fillRect(l, u, X, Y); x.globalAlpha = 1 }
    else x.fillText(k.ch, l + X / 2, u + Y / 2)
  }))
}
setInterval(() => { const now = performance.now() / 1000; for (const c of seen) draw(c, now) }, 160)
}</script></html>`)
