// Draws the app icon from the repo's own sprites: node phone/ios/scripts/icon.mjs
// A 32 x 32 picture, every pixel 32 across, so it stays crisp at 1024.
import { writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { crc32, deflateSync } from 'node:zlib'
import { parse } from '../../../art/sprite.mjs'

const here = dirname(fileURLToPath(import.meta.url)), art = join(here, '../../../art')
const N = 32, px = Array(N * N).fill('#000000')
const dot = (x, y, c) => { if (c && x >= 0 && y >= 0 && x < N && y < N) px[y * N + x] = c }
const box = (x, y, w, h, c) => { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) dot(x + i, y + j, c) }
const stamp = (file, X, Y, size = 1) => {
  const s = parse(join(art, file))
  Object.values(s.frames)[0].forEach((row, y) => [...row].forEach((k, x) => k !== '.' && box(X + x * size, Y + y * size, size, size, s.palette[k])))
}

// Sky and a cloud
const sky = ['#35b7f1', '#4cc3f5', '#66cff8', '#83dbfa', '#a5e7fb']
for (let y = 0; y < N; y++) box(0, y, N, 1, sky[Math.min(4, y >> 2)])
box(18, 1, 4, 1, '#ffffff'); box(16, 2, 9, 1, '#ffffff'); box(17, 3, 6, 1, '#d5f3ff')

// Sea
const SEA = 24
box(0, SEA, N, 1, '#e8fdff')
for (let y = SEA + 1; y < N; y++) box(0, y, N, 1, y < 27 ? '#1fc4c8' : y < 30 ? '#14a6b8' : '#0f86a4')

// Captain Frost on his ice floe
;['#ffffff', '#e6f7ff', '#c4e8f8', '#8fcfe8'].forEach((c, y) => box(y > 1 ? 1 : 0, 27 + y, 23 - y * 2, 1, c))
stamp('mini/01-bear.txt', -1, 4, 2)

// Rod from his fist, the line from its tip, and a Boolean Bass on the end
const rod = [[21, 20], [21, 19], [22, 18], [22, 17], [23, 16], [23, 15], [24, 14], [24, 13], [25, 12], [25, 11], [26, 10], [26, 9], [27, 8], [27, 7], [28, 6], [28, 5], [29, 4]]
for (const [x, y] of rod) { dot(x, y, y > 16 ? '#7a4320' : '#d98a35'); dot(x - 1, y, '#5b2f18') }
for (let y = 5; y < 15; y++) dot(30, y, '#ffffff')
stamp('fish/02-02-boolean-bass.txt', 21, 15)
for (const [x, y] of [[23, 22], [27, 21], [30, 22], [25, 23], [29, 23]]) dot(x, y, '#ffffff')
box(22, 24, 9, 1, '#ffffff'); box(24, 26, 6, 1, '#8ff0ec')

const S = 1024 / N, raw = Buffer.alloc((1024 * 3 + 1) * 1024)
for (let y = 0; y < 1024; y++) for (let x = 0; x < 1024; x++)
  raw.writeUIntBE(parseInt(px[Math.floor(y / S) * N + Math.floor(x / S)].slice(1), 16), y * 3073 + 1 + x * 3, 3)
const chunk = (type, data) => {
  const body = Buffer.concat([Buffer.from(type), data]), out = Buffer.alloc(body.length + 8)
  out.writeUInt32BE(data.length); body.copy(out, 4); out.writeUInt32BE(crc32(body), body.length + 4)
  return out
}
// Colour type 2: no alpha, which app icons may not have.
const head = Buffer.alloc(13); head.writeUInt32BE(1024); head.writeUInt32BE(1024, 4); head.set([8, 2], 8)
writeFileSync(join(here, '../App/Assets.xcassets/AppIcon.appiconset/icon.png'), Buffer.concat([
  Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', head), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]))
