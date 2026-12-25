// Writes a pixel buffer as a PNG file, with no dependencies.
import { crc32, deflateSync } from 'node:zlib'
import type { Buf } from '../src/pixels.ts'

export function png(b: Buf, scale = 1): Buffer {
  const W = b.w * scale, H = b.h * scale, raw = Buffer.alloc((W * 3 + 1) * H)
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = (Math.floor(y / scale) * b.w + Math.floor(x / scale)) * 4, a = b.px[i + 3]! / 255; for (let k = 0; k < 3; k++) raw[y * (W * 3 + 1) + 1 + x * 3 + k] = b.px[i + k]! * a + 40 * (1 - a) }
  const part = (type: string, data: Buffer) => { const body = Buffer.concat([Buffer.from(type), data]), n = Buffer.alloc(4), c = Buffer.alloc(4); n.writeUInt32BE(data.length); c.writeUInt32BE(crc32(body)); return Buffer.concat([n, body, c]) }
  const head = Buffer.alloc(13); head.writeUInt32BE(W, 0); head.writeUInt32BE(H, 4); head[8] = 8; head[9] = 2
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), part('IHDR', head), part('IDAT', deflateSync(raw)), part('IEND', Buffer.alloc(0))])
}
