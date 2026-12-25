// Puts sprites into the page. Markup says <canvas data-art="rod:12">, and one slow clock keeps the lively ones moving.
import { AVATARS, BUDDIES, ICONS, RODS } from '../../hooks/art-data.ts'
import type { Sprite } from '../../hooks/art-data.ts'
import { DEX, fishArt } from '../../hooks/fish.ts'
import { BAIT_ART, UI_ART } from './icons-data.ts'
import { inFinish, newBuf, sizeOf, stamp } from './pixels.ts'
import { paintScene } from './scene.ts'

const JUNK_ART: Sprite = { name: 'Junk', about: '', palette: { o: '#4b3d33', f: '#a08a6c', e: '#d8c8a4' }, anchors: { grip: { x: 0, y: 0 } }, fx: [], frames: { idle: ['..oooooo..', '.offffffo.', 'offeeeeffo', 'offeffffeo', 'offfffeffo', 'offffeeffo', 'offffffffo', 'offffeeffo', '.offffffo.', '..oooooo..'] } }
export function spriteOf(ref: string): Sprite {
  const at = ref.indexOf(':'), kind = ref.slice(0, at), rest = ref.slice(at + 1)
  switch (kind) {
    case 'rod': return RODS[Number(rest)]!
    case 'avatar': return AVATARS[Number(rest)]!
    case 'buddy': return BUDDIES[Number(rest)]!
    case 'bait': return BAIT_ART[rest]!
    case 'dex': return DEX[Number(rest)]!.sprite
    case 'catch': { const [finish, name] = rest.split('|') as [string, string]; return inFinish(fishArt(name) ?? JUNK_ART, finish || null) }
    case 'luck': return ICONS.luck!
    default: return UI_ART[rest]!
  }
}
export const pic = (ref: string, extra = '') => `<canvas data-art="${ref.replace(/"/g, '&quot;')}" ${extra}></canvas>`

type Live = { el: HTMLCanvasElement; sprite: Sprite; pad: number }
let live: Live[] = []
function paint({ el, sprite, pad }: Live, t: number) {
  const { w, h } = sizeOf(sprite), W = w + pad * 2, H = h + pad * 2, b = newBuf(W, H)
  stamp(b, sprite, pad, pad, { t, frame: t % 1.4 > 0.7 && sprite.frames.idle2 ? 'idle2' : 'idle', margin: pad })
  if (el.width !== W) el.width = W
  if (el.height !== H) el.height = H
  el.getContext('2d')!.putImageData(new ImageData(b.px, W, H), 0, 0)
}
/** Draws every sprite and place picture under `root`. Those marked data-live keep moving while they are on the page. */
export function hydrate(root: ParentNode) {
  live = live.filter(l => l.el.isConnected)
  for (const el of root.querySelectorAll<HTMLCanvasElement>('canvas[data-art]')) {
    const sprite = spriteOf(el.dataset.art!), isLive = 'live' in el.dataset, one = { el, sprite: isLive ? sprite : { ...sprite, fx: sprite.fx.filter(f => f.type !== 'glow' && f.type !== 'sparks') }, pad: isLive && sprite.fx.length ? 5 : 0 }
    paint(one, 0.2)
    if (isLive) live.push(one)
  }
  for (const el of root.querySelectorAll<HTMLCanvasElement>('canvas[data-place]')) {
    const b = newBuf(120, 176)
    paintScene(b, { now: 1_766_620_000_000, shore: 142, place: Number(el.dataset.place), avatar: 0, rod: 0, buddy: null, act: { kind: 'wait' }, weather: 'clear' })
    el.width = el.height = 60
    el.getContext('2d')!.putImageData(new ImageData(b.px, b.w, b.h), -60, -92)
  }
}
let last = 0
export function animate(now: number) {
  if (now - last < 90) return
  last = now
  live = live.filter(l => l.el.isConnected)
  for (const l of live) paint(l, now / 1000)
}
