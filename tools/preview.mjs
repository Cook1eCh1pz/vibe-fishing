// Renders real panel frames to a page, and times them: node tools/preview.mjs <out.html>
import { writeFileSync } from 'node:fs'
import { drawCells } from '../hooks/scene.ts'
import { newSave, rollCatch } from '../hooks/game.ts'
const now = 1e12 + 3300
const mk = (o, v = {}) => { let s = { ...newSave(now), ...o }; const log = Array.from({ length: 6 }, () => rollCatch(s, now, Math.random)); s = { ...s, log, dex: Object.fromEntries(log.map(c => [c.name, 1])) }; return { columns: 150, rows: 14, now, save: s, landing: null, notice: null, workingSince: now - 76e3, doneAt: null, ...v } }
const c = { name: 'Force-Push Pike', tier: 3, finish: 'Golden', size: 1.4, value: 812000, isNew: true }
const views = [mk({}), mk({ rods: 25, rod: 24, wallet: 1.6e8, character: 1 }, { landing: { caught: c, at: now - 1100 } }), mk({ rods: 45, rod: 44, wallet: 9e9, character: 4, meteorUntil: now + 1e4 }, { landing: { caught: c, at: now - 300 }, workingSince: null, doneAt: now }), mk({ rods: 9, rod: 8 }, { columns: 90, rows: 14, notice: { text: 'Payday: +1.24M tokens for the work', until: now + 1e4 } })]
const pages = views.map(v => ({ c: v.columns, r: v.rows, d: drawCells(v) }))
for (const v of views) { const a = performance.now(); let size = 0, pairs; for (let i = 0; i < 100; i++) size = drawCells({ ...v, now: now + i * 160 }).length
  const w = new Uint32Array(Uint8Array.fromBase64(drawCells(v)).buffer); pairs = new Set(); for (let i = 0; i < w.length; i += 3) pairs.add(w[i + 1] * 2 ** 25 + w[i + 2])
  console.log(`${v.columns}x${v.rows}: ${((performance.now() - a) / 100).toFixed(2)} ms a frame, ${Math.round(size / 1024)} KB, ${pairs.size} colour pairs`) }
writeFileSync(process.argv[2], `<!DOCTYPE html><meta charset=utf-8><body style="background:#0c0c0c;margin:12px"><script>
for(const p of ${JSON.stringify(pages)}){const w=new Uint32Array(Uint8Array.from(atob(p.d),c=>c.charCodeAt(0)).buffer),cv=document.createElement('canvas');cv.width=p.c*9;cv.height=p.r*18;cv.style='display:block;margin-bottom:14px;border:1px solid #333';document.body.append(cv);const g=cv.getContext('2d');g.font='15px "Cascadia Mono",Consolas';g.textBaseline='middle';g.textAlign='center';const h=n=>'#'+n.toString(16).padStart(6,'0')
for(let i=0;i<p.c*p.r;i++){const x=i%p.c*9,y=Math.floor(i/p.c)*18,[k,f,b]=[w[i*3],w[i*3+1],w[i*3+2]];if(b<0x1000000){g.fillStyle=h(b);g.fillRect(x,y,9,18)}if(k===32)continue;g.fillStyle=f<0x1000000?h(f):'#ccc';if(k===0x2580)g.fillRect(x,y,9,9);else if(k===0x2584)g.fillRect(x,y+9,9,9);else g.fillText(String.fromCharCode(k),x+4.5,y+10)}}</script>`)
