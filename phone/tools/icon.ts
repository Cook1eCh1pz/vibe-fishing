// Draws the app icon: Captain Frost and the fish that got away with it. node --experimental-strip-types tools/icon.ts <folder>
import { writeFileSync } from 'node:fs'
import { AVATARS } from '../../hooks/art-data.ts'
import { DEX } from '../../hooks/fish.ts'
import { box, hex, line, mix, newBuf, put, stamp } from '../src/pixels.ts'
import type { Buf } from '../src/pixels.ts'
import { png } from './png.ts'

const S = 45, b = newBuf(S, S)
for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
  const ray = Math.floor((Math.atan2(y - 20, x - 22) + Math.PI) / (Math.PI / 8)) % 2
  put(b, x, y, mix(hex(ray ? '#7fdcff' : '#53c4fb'), hex('#2a8df0'), Math.hypot(x - 22, y - 20) / 40))
}
for (let x = 0; x < S; x++) { const top = 33 + Math.round(Math.sin(x * 0.42) * 0.9); for (let y = top; y < S; y++) put(b, x, y, y === top ? hex('#ffffff') : mix(hex('#2bd0d8'), hex('#1260b4'), (y - top) / 12)) }
line(b, 25, 27, 35, 12, 0, hex('#8a5232')); line(b, 26, 27, 36, 12, 0, hex('#e0a05c')); line(b, 36, 12, 38, 22, 0, hex('#ffffff'))
box(b, 3, 34, 27, 2, hex('#f6c885')); box(b, 3, 36, 27, 2, hex('#a8683a')); box(b, 6, 38, 3, 7, hex('#8a5232')); box(b, 23, 38, 3, 7, hex('#8a5232'))
stamp(b, AVATARS[0]!, 3, 10, { scale: 2 })
stamp(b, { ...DEX.find(d => d.sprite.name === 'Golden Ratio Nautilus' || d.tier === 4)!.sprite, fx: [] }, 28, 21, {})
const enlarge = (size: number): Buf => { const out = newBuf(size, size); for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) { const i = (Math.floor(y * S / size) * S + Math.floor(x * S / size)) * 4; put(out, x, y, [b.px[i]!, b.px[i + 1]!, b.px[i + 2]!]) } return out }
for (const size of [180, 512, 1024]) writeFileSync(`${process.argv[2] ?? '.'}/icon-${size}.png`, png(enlarge(size)))
