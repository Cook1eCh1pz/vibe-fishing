// Renders real panel frames to a page, and times them: node tools/preview.mjs <out.html>
import { writeFileSync } from 'node:fs'
import { MASKS } from '../art/fine.mjs'
import { DEX, species } from '../hooks/fish.ts'
import { newSave, rollCatch } from '../hooks/game.ts'
import { SECTIONS } from '../hooks/menu.ts'
import { PANEL_W, drawCells } from '../hooks/scene.ts'
const now = 1e12 + 3300, roll = n => () => { const s = Math.sin(n++ * 91.7) * 43758.5; return s - Math.floor(s) }
const mk = (o = {}, v = {}) => {
  let s = { ...newSave(now), wallet: 1.6e6, xp: 900, ...o }
  const rng = roll(o.rod ?? 3), log = Array.from({ length: 6 }, () => rollCatch(s, now, rng, o.tier ?? 0))
  s = { ...s, log, dex: Object.fromEntries([...log.map(c => c.name), ...DEX.filter((_, i) => i % 3).map(d => d.sprite.name)].map(n => [n, 4])) }
  return { columns: PANEL_W, rows: Number(process.argv[4] ?? 16), now, save: s, landing: null, buddyLanding: null, notice: null, workingSince: now - 76e3, doneAt: null, menu: null, weather: 'clear', moon: 'full', ...v }
}
const menu = (section, index, o = {}, v = {}) => mk({ rods: 27, rod: 24, buddies: 4, wallet: 4.2e8, ...o }, { menu: { section, index }, ...v })
const caught = (tier, pick) => ({ name: species(tier, pick), tier, finish: 'Golden', size: 1.4, value: 812000, isNew: true })
const sets = {
  scene: [
    mk({}, { moon: 'full' }),
    mk({ rods: 8, rod: 7, avatar: 1, buddy: 2 }, { moon: 'crescent', weather: 'aurora', landing: { caught: caught(2, 0.2), at: now - 1200 } }),
    mk({ rods: 25, rod: 24, avatar: 3, buddy: 5 }, { moon: 'blood', weather: 'rain', workingSince: null, doneAt: now - 1e3 }),
    mk({ rods: 38, rod: 37, avatar: 5, buddy: 8, tier: 4 }, { moon: 'blue', weather: 'cloudy', buddyLanding: { caught: caught(4, 0.4), at: now - 1300 } }),
    mk({ rods: 45, rod: 44, avatar: 7, buddy: 10, tier: 5 }, { moon: 'ringed', landing: { caught: caught(6, 0.3), at: now - 300 } }),
    mk({ rods: 50, rod: 49, avatar: 10, buddy: 11, tier: 8, meteorUntil: now + 1e4 }, { moon: 'half', landing: { caught: caught(8, 0.5), at: now - 2300 } }),
    mk({ rods: 9, rod: 8 }, { columns: 80, moon: 'crescent', notice: { text: 'Payday: +1.24M tokens for the work', until: now + 1e4 } }),
  ],
  menu: [menu(0, 24), menu(0, 27), menu(1, 2), menu(1, 9), menu(2, 4), menu(3, 0), menu(4, 44), menu(4, 63), menu(0, 24, {}, { columns: 80 })],
}
const views = sets[process.argv[3] ?? 'scene'].filter(v => !v.menu || v.menu.index < SECTIONS[v.menu.section].count)
const pages = views.map(v => ({ c: v.columns, r: v.rows, d: drawCells(v) }))
for (const v of views) { const a = performance.now(); let size = 0, pairs; for (let i = 0; i < 100; i++) size = drawCells({ ...v, now: now + i * 160 }).length
  const w = new Uint32Array(Uint8Array.fromBase64(drawCells(v)).buffer); pairs = new Set(); for (let i = 0; i < w.length; i += 3) pairs.add(w[i + 1] * 2 ** 25 + w[i + 2])
  console.log(`${v.columns}x${v.rows}: ${((performance.now() - a) / 100).toFixed(2)} ms a frame, ${Math.round(size / 1024)} KB, ${pairs.size} colour pairs`) }
writeFileSync(process.argv[2], `<!DOCTYPE html><meta charset=utf-8><body style="background:#0c0c0c;margin:12px"><script>
const M=${JSON.stringify(MASKS)};for(const p of ${JSON.stringify(pages)}){const w=new Uint32Array(Uint8Array.from(atob(p.d),c=>c.charCodeAt(0)).buffer),cv=document.createElement('canvas');cv.width=p.c*8;cv.height=p.r*16;cv.style='display:block;margin-bottom:14px;border:1px solid #333';document.body.append(cv);const g=cv.getContext('2d');g.font='13.5px "Cascadia Mono",Consolas';g.textBaseline='middle';g.textAlign='center';const h=n=>'#'+n.toString(16).padStart(6,'0')
for(let i=0;i<p.c*p.r;i++){const x=i%p.c*8,y=Math.floor(i/p.c)*16,[k,f,b]=[w[i*3],w[i*3+1],w[i*3+2]];if(b<0x1000000){g.fillStyle=h(b);g.fillRect(x,y,8,16)}if(k===32)continue;g.fillStyle=f<0x1000000?h(f):'#ccc';const m=M[String.fromCharCode(k)];if(m)for(let j=0;j<8;j++){if(m>>j&1)g.fillRect(x+(j&1)*4,y+(j>>1)*4,4,4)}else if(k===0x2591||k===0x2592){g.globalAlpha=k===0x2591?.25:.5;g.fillRect(x,y,8,16);g.globalAlpha=1}else if(k>=0x2800&&k<0x2900){const D=[1,8,2,16,4,32,64,128];for(let j=0;j<8;j++)if(k-0x2800&D[j]){g.beginPath();g.arc(x+2+(j&1)*4,y+2+(j>>1)*4,1.1,0,7);g.fill()}}else g.fillText(String.fromCharCode(k),x+4,y+9)}}</script>`)
