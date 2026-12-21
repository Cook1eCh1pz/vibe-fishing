// Builds the animated rod showcase: node showcase.mjs [out.html]
import { readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { check, parse } from './sprite.mjs'

const TIERS = [['Common', '#9aa3b2'], ['Uncommon', '#6fcf7c'], ['Rare', '#5aa9ff'], ['Epic', '#b57bff'], ['Legendary', '#ffc247'], ['Mythic', '#ff5d73'], ['Cosmic', '#7d8bff'], ['Glitched', '#2ef2c8'], ['Secret', '#ff7ad9'], ['Singularity', '#fff4d6']]
const load = dir => readdirSync(`${import.meta.dirname}/${dir}`).filter(f => f.endsWith('.txt')).sort().map(f => {
  const s = parse(`${import.meta.dirname}/${dir}/${f}`), { errors } = check(s)
  if (errors.length) throw new Error(`${f}: ${errors.join('; ')}`)
  return { id: f.slice(0, -4), name: s.name, about: s.about, palette: s.palette, anchors: s.anchors, frames: s.frames, fx: s.fx }
})
const rods = load('rods'), characters = load('characters')
const fx = readFileSync(`${import.meta.dirname}/fx.mjs`, 'utf8').replace(/^export /gm, '')

const page = `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Vibe Fishing: the rod ladder</title>
<style>
:root{--bg:#10131f;--ink:#e8eaf5;--dim:#8f97b3;--line:#262c44;--card:#171b2b}
*{box-sizing:border-box}
body{margin:0;background:var(--bg);color:var(--ink);font:15px/1.5 "Cascadia Mono","Cascadia Code",Consolas,Menlo,monospace}
canvas{image-rendering:pixelated;display:block}
#stage{position:sticky;top:0;z-index:2;background:var(--bg);border-bottom:1px solid var(--line)}
#scene{width:100%;height:auto}
#bar{display:flex;flex-wrap:wrap;gap:8px 20px;align-items:center;padding:10px 20px}
#bar h1{font-size:18px;margin:0}
#about{color:var(--dim);flex:1 1 260px}
button,select{font:inherit;color:var(--ink);background:var(--card);border:1px solid var(--line);border-radius:4px;padding:5px 12px;cursor:pointer}
button:focus-visible,select:focus-visible{outline:2px solid var(--ink);outline-offset:2px}
main{padding:8px 20px 60px;max-width:1500px;margin:auto}
section{margin-top:28px}
h2{font-size:16px;margin:0 0 10px;color:var(--tier)}
h2 small{color:var(--dim);font-weight:400;font-size:13px;margin-left:12px}
.row{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:10px}
.rod{padding:10px 10px 12px;text-align:left;background:var(--card);border-radius:6px;min-width:0}
.rod:hover,.rod[aria-pressed=true]{border-color:var(--tier)}
.rod canvas{width:100%;height:auto}
.rod b{display:block;margin-top:6px;overflow-wrap:anywhere}
.rod span{color:var(--dim);font-size:13px}
@media(max-width:900px){.row{grid-template-columns:repeat(2,minmax(0,1fr))}}
</style></head><body>
<div id="stage"><canvas id="scene"></canvas>
<div id="bar"><h1 id="name"></h1><span id="about"></span>
<label>Character <select id="who"></select></label><button id="pull" aria-pressed="false">Fish on!</button></div></div>
<main id="ladder"></main>
<script type="module">
${fx}
const TIERS=${JSON.stringify(TIERS)}, rods=${JSON.stringify(rods)}, people=${JSON.stringify(characters)}
const $=id=>document.getElementById(id)
const price=n=>{ if(n===1) return 'free'; const v=5e5*1.3**(n-2), u=v>=1e9?[1e9,'B']:v>=1e6?[1e6,'M']:[1e3,'K']; return Number((v/u[0]).toPrecision(2))+u[1]+' tokens' }
const still=matchMedia('(prefers-reduced-motion: reduce)').matches
let picked=rods.find(r=>parseInt(r.id)===parseInt(location.hash.slice(1)))??rods[0], person=people.find(p=>p.id==='a-frog')??people[0], bend=false
const paint=(canvas,{w,h,px},bg)=>{ if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h}
  const g=canvas.getContext('2d'), im=g.createImageData(w,h)
  for(let i=0;i<w*h;i++){const p=px[i]; if(p){im.data[i*4]=p[0];im.data[i*4+1]=p[1];im.data[i*4+2]=p[2];im.data[i*4+3]=p[3]*255}}
  g.putImageData(im,0,0) }
const cards=[]
TIERS.forEach(([name,color],i)=>{
  const mine=rods.filter(r=>Math.ceil(parseInt(r.id)/5)===i+1); if(!mine.length) return
  const s=document.createElement('section'); s.style.setProperty('--tier',color)
  s.innerHTML='<h2>'+name+'</h2><div class="row"></div>'
  for(const r of mine){ const n=parseInt(r.id), b=document.createElement('button'); b.className='rod'; b.setAttribute('aria-pressed',r===picked)
    b.innerHTML='<canvas></canvas><b></b><span></span>'; b.children[1].textContent=r.name; b.children[2].textContent='#'+n+'  '+price(n)
    b.onclick=()=>{picked=r; cards.forEach(c=>c.b.setAttribute('aria-pressed',c.r===r)); label()}
    s.lastChild.append(b); cards.push({r,b,canvas:b.firstChild,seen:true}) }
  $('ladder').append(s) })
const look=new IntersectionObserver(es=>es.forEach(e=>{cards.find(c=>c.b===e.target).seen=e.isIntersecting}))
cards.forEach(c=>look.observe(c.b))
people.forEach(p=>$('who').add(new Option(p.name,p.id))); $('who').value=person.id
$('who').onchange=e=>person=people.find(p=>p.id===e.target.value)
$('pull').onclick=()=>{bend=!bend;$('pull').setAttribute('aria-pressed',bend);$('pull').textContent=bend?'Relax':'Fish on!'}
const label=()=>{$('name').textContent=picked.name;$('about').textContent=picked.about}; label()

const W=240,H=64,SEA=51
function scene(t){
  const px=Array(W*H), put=(x,y,c,a=1)=>{x=Math.round(x);y=Math.round(y); if(x<0||y<0||x>=W||y>=H)return; const u=px[y*W+x]; px[y*W+x]=u?[...mix(u,c,a),1]:[...c,1]}
  for(let y=0;y<H;y++)for(let x=0;x<W;x++)put(x,y,y<SEA?mix(rgb('#141936'),rgb('#7a4f78'),Math.floor((y/SEA)**2*8)/8):mix(rgb('#25597a'),rgb('#10223f'),Math.floor((y-SEA)/(H-SEA)*4)/4))
  for(let i=0;i<34;i++)put(rand(i)*W,rand(i+50)*SEA*.6,rgb('#c9d2ff'),.35+.5*wave(t+i,3+rand(i)*3))
  for(let i=0;i<60;i++){const y=SEA+1+Math.floor(rand(i+9)*(H-SEA-1)),x=mod(rand(i+3)*W+Math.sin(t+i)*2,W);for(let k=0;k<2+rand(i)*4;k++)put(x+k,y,rgb('#3f86a3'),.8)}
  for(let x=0;x<40;x++){put(x,SEA-2,rgb('#c98d5a'));put(x,SEA-1,rgb(x%8===7?'#5b3a3a':'#a3683f'));put(x,SEA,rgb('#6d4338'))}
  for(const x of [5,22,36])for(let y=SEA+1;y<H;y++){put(x,y,rgb('#6d4338'));put(x+1,y,rgb('#4a2f33'))}
  const pose=mod(t,4.4)>4.25?'blink':mod(t,1.4)>.7?'idle2':'idle', body=person.frames[pose]??person.frames.idle, X=9,Y=SEA-2-body.length, hand=person.anchors.hand
  body.forEach((row,y)=>[...row].forEach((k,x)=>k!=='.'&&put(X+x,Y+y,rgb(person.palette[k]))))
  const m=12, f=bend?'bend':'idle', r=render(picked,t,f,m), ox=X+hand.x-picked.anchors.grip.x, oy=Y+hand.y-picked.anchors.grip.y
  const tip=(bend&&picked.anchors.tipbend)||picked.anchors.tip, tx=ox+tip.x, ty=oy+tip.y, bx=tx+(bend?20:42), by=SEA+5+(mod(t,1.6)>.8?1:0)+(bend?2:0)
  const sag=bend?1:.45
  for(let k=1;k<90;k++){const u=k/90;put(tx+(bx-tx)*u,ty+(by-2-ty)*(u*sag+u*u*(1-sag)),rgb('#d7dcf0'),.7)}
  r.px.forEach((p,i)=>p&&put(ox-m+i%r.w,oy-m+Math.floor(i/r.w),p,p[3]))
  for(let y=hand.y-1;y<=hand.y+1;y++)for(let x=hand.x-1;x<=hand.x+1;x++){const k=body[y]?.[x]??'.';if(k!=='.')put(X+x,Y+y,rgb(person.palette[k]))}
  put(bx,by-2,rgb('#ff5a4f'));put(bx+1,by-2,rgb('#ff5a4f'));put(bx,by-1,rgb('#ffffff'));put(bx+1,by-1,rgb('#d5dcec'))
  return {w:W,h:H,px}
}
function draw(){ const t=still?0:performance.now()/1000
  paint($('scene'),scene(t)); for(const c of cards) if(c.seen) paint(c.canvas,render(c.r,t+parseInt(c.r.id)*.37,'idle',5)) }
draw(); setInterval(()=>document.hidden||draw(),80)
</script></body></html>`
const out = process.argv[2] ?? `${import.meta.dirname}/rods.html`
writeFileSync(out, page)
console.log(out, `${rods.length} rods, ${characters.length} characters, ${Math.round(page.length / 1024)} KB`)
