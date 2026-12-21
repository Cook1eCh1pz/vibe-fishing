// Builds the look comparison: node styles-page.mjs [out.html]
import { readFileSync, writeFileSync } from 'node:fs'
import { parse } from './sprite.mjs'
const here = import.meta.dirname, src = f => readFileSync(`${here}/${f}`, 'utf8').replace(/^export /gm, '')
const get = f => { const { name, palette, anchors, frames, fx } = parse(`${here}/${f}`); return { name, palette, anchors, frames, fx } }
const data = { frog: get('characters/a-frog.txt'), plain: get('rods/01-plain.txt'), aura: get('rods/25-phoenix.txt') }
const page = `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Vibe Fishing: pick a look</title>
<style>
*{box-sizing:border-box}
body{margin:0;background:#0c0c0c;color:#e6e6e6;font:15px/1.5 "Cascadia Mono",Consolas,Menlo,monospace}
main{max-width:1500px;margin:auto;padding:24px 20px 60px}
h1{font-size:20px;margin:0 0 4px}p{margin:0;color:#9a9a9a}
#grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:36px 32px;margin-top:28px}
h2{font-size:16px;margin:0}h2 span{color:#9a9a9a;margin-right:8px}
.pair{display:grid;grid-template-columns:1fr 1fr;border:1px solid #2c2c2c;margin-top:10px}
.pair canvas{width:100%;display:block}
@media(max-width:1000px){#grid{grid-template-columns:1fr}}
</style></head><body><main>
<h1>Pick a look</h1><p>Same frog, same two rods. Left: the normal rod. Right: an aura rod. Everything is made of real terminal characters.</p>
<div id="grid"></div></main>
<script type="module">
${src('fx.mjs')}
{
${src('styles.mjs')}
globalThis.STYLES=STYLES;globalThis.toCells=toCells
}
const D=${JSON.stringify(data)}, W=56, H=46, CW=12, CH=24
const blend=(px,x,y,c,a)=>{x=Math.round(x);y=Math.round(y);if(x<0||y<0||x>=W||y>=H||a<.02)return;const i=y*W+x,u=px[i];if(!u){px[i]=[c[0],c[1],c[2],a];return}const o=a+u[3]*(1-a);px[i]=[...mix(u,c,a/o),o,a>.95?undefined:u[4]]}
const body1=(px,x,y,c)=>{blend(px,x,y,c,1);px[y*W+x][4]='c'}
function scene(rod,t){
  const px=Array(W*H), f=D.frog, X=2, Y=H-6-f.frames.idle.length
  const pose=mod(t,4.4)>4.2?'blink':mod(t,1.4)>.7?'idle2':'idle', body=f.frames[pose], hand=f.anchors.hand
  body.forEach((r,y)=>[...r].forEach((k,x)=>k!=='.'&&body1(px,X+x,Y+y,rgb(f.palette[k]))))
  const m=6,r=render(rod,t,'idle',m),ox=X+hand.x-rod.anchors.grip.x,oy=Y+hand.y-rod.anchors.grip.y
  const tx=ox+rod.anchors.tip.x,ty=oy+rod.anchors.tip.y,bx=W-7,by=H-5+(mod(t,1.6)>.8?1:0)
  for(let k=2;k<=60;k++){const u=k/60;blend(px,tx+(bx-tx)*u,ty+(by-1-ty)*(u*.4+u*u*.6),[190,196,214],.55)}
  r.px.forEach((p,i)=>p&&blend(px,ox-m+i%r.w,oy-m+Math.floor(i/r.w),p,p[3]))
  for(let y=hand.y-1;y<=hand.y+1;y++)for(let x=hand.x-1;x<=hand.x+1;x++){const k=body[y]?.[x]??'.';if(k!=='.')body1(px,X+x,Y+y,rgb(f.palette[k]))}
  for(let x=0;x<W;x++){const v=Math.sin(x*.55+t*1.6)+Math.sin(x*.21-t);if(x>30&&v>.2)blend(px,x,H-2,[70,150,190],.9);if(x>26&&v<-.5)blend(px,x,H-1,[50,110,160],.9)}
  for(const d of[0,1]){blend(px,bx+d,by-1,[255,90,79],1);blend(px,bx+d,by,[245,245,245],1)}
  return{w:W,h:H,px}
}
const css=c=>'rgb('+(c[0]|0)+','+(c[1]|0)+','+(c[2]|0)+')'
function paint(cv,cells){
  const g=cv.getContext('2d');g.fillStyle='#0c0c0c';g.fillRect(0,0,cv.width,cv.height)
  g.font='20px "Cascadia Mono",Consolas,"Segoe UI Symbol",monospace';g.textAlign='center';g.textBaseline='middle'
  cells.forEach((row,y)=>row.forEach((c,x)=>{ if(!c)return; const X=x*CW,Y=y*CH
    if(c.bg){g.fillStyle=css(c.bg);g.fillRect(X,Y,CW,CH)}
    if(c.ch===' '||!c.ch)return; g.fillStyle=css(c.fg)
    if(c.ch==='▀')g.fillRect(X,Y,CW,CH/2);else if(c.ch==='▄')g.fillRect(X,Y+CH/2,CW,CH/2)
    else g.fillText(c.ch,X+CW/2,Y+CH/2+1) })) }
const cards=STYLES.map((s,i)=>{const e=document.createElement('section');e.innerHTML='<h2><span>'+(i+1)+'</span>'+s.name+'</h2><p>'+s.about+'</p><div class="pair"><canvas></canvas><canvas></canvas></div>'
  document.getElementById('grid').append(e);const cv=[...e.querySelectorAll('canvas')];cv.forEach(c=>{c.width=W*CW;c.height=H/2*CH});return{s,e,cv,seen:true}})
const io=new IntersectionObserver(v=>v.forEach(x=>cards.find(c=>c.e===x.target).seen=x.isIntersecting));cards.forEach(c=>io.observe(c.e))
const still=matchMedia('(prefers-reduced-motion: reduce)').matches
const draw=()=>{const t=still?1:performance.now()/1000,a=[scene(D.plain,t),scene(D.aura,t)];for(const c of cards)if(c.seen)c.cv.forEach((v,i)=>paint(v,toCells(a[i],c.s)))}
document.fonts.ready.then(()=>{draw();setInterval(()=>document.hidden||draw(),120)})
</script></body></html>`
const out = process.argv[2] ?? `${here}/looks.html`
writeFileSync(out, page); console.log(out, Math.round(page.length / 1024) + ' KB')
