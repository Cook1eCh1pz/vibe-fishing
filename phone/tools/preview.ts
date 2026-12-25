// Renders every place to PNG files: node --experimental-strip-types tools/preview.ts <folder>
import { writeFileSync } from 'node:fs'
import { DEX } from '../../hooks/fish.ts'
import { newBuf } from '../src/pixels.ts'
import { paintScene } from '../src/scene.ts'
import type { Act } from '../src/scene.ts'
import { png } from './png.ts'

const acts: Act[] = [{ kind: 'wait' }, { kind: 'leap', share: 0.2, sprite: null, finish: null }, { kind: 'idle' }, { kind: 'wait' }, { kind: 'leap', share: 0.7, sprite: DEX[60]!.sprite, finish: 'Golden' }, { kind: 'wait' }]
const W = 120, H = 260, all = newBuf(W * 6 + 10, H)
acts.forEach((act, i) => {
  const b = newBuf(W, H)
  paintScene(b, { now: 1_766_620_000_000 + i * 1234, shore: 142, place: i, avatar: [0, 5, 6, 11, 2, 7][i]!, rod: [0, 11, 24, 25, 43, 30][i]!, buddy: i === 0 ? null : i * 2 - 1, act, weather: i === 2 ? 'rain' : 'clear' })
  for (let y = 0; y < H; y++) all.px.set(b.px.subarray(y * W * 4, (y + 1) * W * 4), (y * all.w + i * (W + 2)) * 4)
})
writeFileSync(`${process.argv[2] ?? '.'}/scenes.png`, png(all, 2))
