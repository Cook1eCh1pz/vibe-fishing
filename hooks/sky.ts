// The night outside: which weather and moon it is, and how to paint them. All of it follows from the time alone,
// so every window shows the same sky and nothing has to be saved.
export type Weather = 'clear' | 'cloudy' | 'rain' | 'aurora'
export type Moon = 'full' | 'gibbous' | 'half' | 'crescent' | 'blood' | 'blue' | 'ringed' | 'none'
export type Put = (x: number, y: number, color: readonly number[], alpha?: number, layer?: string) => void

const NIGHT_MS = 10 * 60_000, WEATHER_MS = 4 * 60_000, FADE_MS = 8_000
export const noise = (n: number) => { const s = Math.sin(n * 127.1 + 11.7) * 43758.5453; return s - Math.floor(s) }
const pick = <T,>(list: readonly (readonly [T, number])[], roll: number): T => {
  for (const [value, share] of list) if ((roll -= share) < 0) return value
  return list[0]![0]
}

export const weatherAt = (now: number): Weather =>
  pick([['clear', 0.58], ['cloudy', 0.14], ['rain', 0.18], ['aurora', 0.1]], noise(Math.floor(now / WEATHER_MS) % 100_003))
export const moonAt = (now: number): Moon =>
  pick([['full', 0.24], ['gibbous', 0.16], ['half', 0.16], ['crescent', 0.2], ['blood', 0.06], ['blue', 0.06], ['ringed', 0.05], ['none', 0.07]], noise((Math.floor(now / NIGHT_MS) % 100_003) + 0.5))

const MOONS: Record<Moon, { base: number[]; shade: number[]; glow: number[] }> = {
  full: { base: [255, 244, 208], shade: [222, 204, 160], glow: [255, 236, 180] },
  gibbous: { base: [250, 240, 212], shade: [214, 200, 168], glow: [230, 220, 190] },
  half: { base: [240, 238, 226], shade: [204, 202, 196], glow: [200, 206, 226] },
  crescent: { base: [255, 238, 190], shade: [226, 200, 150], glow: [220, 200, 160] },
  blood: { base: [232, 92, 70], shade: [170, 52, 56], glow: [230, 80, 60] },
  blue: { base: [170, 214, 255], shade: [112, 160, 226], glow: [120, 180, 255] },
  ringed: { base: [244, 206, 160], shade: [204, 146, 120], glow: [236, 170, 220] },
  none: { base: [0, 0, 0], shade: [0, 0, 0], glow: [0, 0, 0] },
}
const STARS = [[226, 232, 255], [255, 240, 205], [168, 200, 255], [255, 205, 226]]

/** Dots stay dots: just short of solid, so the renderer draws them as fine points. */
const DOT = 0.94

/** Paints everything above the water line and the light it throws on the sea. All sizes are in fine pixels. */
export function paintSky(put: Put, o: { now: number; width: number; shore: number; height: number; seaFrom: number; seaTo: number; top: number; weather?: Weather; moon?: Moon }) {
  const { now, width: W, shore, height: H } = o, t = (now / 1000) % 100_000
  const weather = o.weather ?? weatherAt(now), moon = o.moon ?? moonAt(now)
  const at = now % WEATHER_MS, strength = o.weather ? 1 : Math.min(1, at / FADE_MS, (WEATHER_MS - at) / FADE_MS)
  const veil = weather === 'rain' ? 0.75 * strength : weather === 'cloudy' ? 0.35 * strength : 0

  if (weather === 'aurora') for (let x = 0; x < W; x++) {
    const top = 6 + Math.sin(x * 0.045 + t * 0.25) * 4 + Math.sin(x * 0.11 - t * 0.17) * 2.5, tall = 13 + Math.sin(x * 0.16 + t * 0.5) * 5
    for (let k = 0; k < tall; k++) { const u = k / tall; put(x, top + k, [80 + 110 * u, 240 - 130 * u, 170 + 70 * u], (0.5 - u * 0.45) * strength) }
  }

  for (let i = 0; i < Math.round(W / 6); i++) {
    const x = Math.floor(noise(i + 9) * W), y = Math.floor(noise(i + 70) ** 1.2 * (shore - 14)), color = STARS[Math.floor(noise(i + 300) * STARS.length)]!
    const beat = 0.5 + 0.5 * Math.sin(t * (0.5 + noise(i + 400) * 0.9) + i * 2.4), light = (1 - veil) * (0.4 + 0.6 * beat), dim = color.map(c => c * light)
    put(x, y, dim, DOT)
    if (noise(i + 200) < 0.72 || veil > 0.5) continue
    // The showy ones open into a four-pointed star and close again.
    const reach = Math.round(beat * 3.4)
    for (let k = 1; k <= reach; k++) for (const [dx, dy] of [[k, 0], [-k, 0], [0, k], [0, -k]] as const) put(x + dx, y + dy, color.map(c => c * light * (1 - k * 0.16)), DOT)
    if (reach >= 3) for (const [dx, dy] of [[1, 1], [-1, 1], [1, -1], [-1, -1]] as const) put(x + dx, y + dy, dim, DOT)
  }

  const trip = Math.floor(t / 19), run = (t % 19) / 1.1
  if (run < 1 && veil < 0.5) {
    const x = (0.25 + noise(trip) * 0.6) * W + run * 46, y = 2 + noise(trip + 5) * 10 + run * 16
    for (let k = 0; k < 22; k++) put(x - k * 1.1, y - k * 0.4, [255 - k * 6, 255 - k * 4, 255], DOT - k * 0.03)
  }

  if (moon !== 'none') {
    const look = MOONS[moon], r = moon === 'ringed' ? 6.6 : 8.4, u = o.moon ? 0.35 : (now % NIGHT_MS) / NIGHT_MS
    const cx = Math.round(W * (0.93 - u * 0.45)), cy = Math.round(o.top + 13 - Math.sin(u * Math.PI) * 2)
    for (let y = -16; y <= 16; y++) for (let x = -16; x <= 16; x++) { const d = Math.hypot(x, y); if (d > r && d < r + 7) put(cx + x, cy + y, look.glow, 0.3 * (1 - (d - r) / 7) * (1 - veil * 0.6)) }
    for (let y = -9; y <= 9; y++) for (let x = -9; x <= 9; x++) {
      if (Math.hypot(x, y) > r) continue
      if ((moon === 'crescent' && Math.hypot(x + 4.6, y + 1.6) < r) || (moon === 'half' && x < 0) || (moon === 'gibbous' && Math.hypot(x - 7, y) > 12.5)) continue
      const isCrater = Math.hypot(x - 3, y + 2.5) < 2.3 || Math.hypot(x + 3.4, y - 3) < 1.8 || Math.hypot(x - 2, y - 5) < 1.3
      const c = isCrater || x + y > r + 1.6 ? look.shade : look.base
      put(cx + x, cy + y, c.map(v => v * (1 - veil * 0.5)))
    }
    if (moon === 'ringed') for (let a = 0; a < 110; a++) { const x = Math.cos(a / 110 * 6.283) * 14, y = Math.sin(a / 110 * 6.283) * 3.4 + x * 0.25; if (y > x * 0.25 || Math.hypot(x, y) > r) put(cx + x, cy + y, [255, 190, 230]) }
    // Moonlight on the water: a glittering path that widens towards the viewer.
    for (let y = shore + 2; y < H; y++) for (let k = -20; k <= 20; k++) {
      const x = cx + k, wide = 5 + (y - shore) * 1.3, far = Math.abs(k) / wide
      if (far > 1 || x <= o.seaFrom || x >= o.seaTo) continue
      const spark = Math.sin((k >> 2) * 2.1 + y * 2.3 + t * 2.1) + Math.sin((k >> 1) * 0.7 - t * 1.3 + y * 1.7)
      if (spark > far * 1.5 - 0.2) put(x, y, look.base.map(c => c * (1 - far * 0.5) * (1 - veil * 0.6)), spark > 1.2 && far < 0.6 ? 1 : DOT)
    }
  }

  if (weather === 'rain' || weather === 'cloudy') for (let i = 0; i < 4; i++) {
    const cx = ((noise(i + 31) * W * 1.4 + t * (1 + noise(i) * 1.2)) % (W + 70)) - 35, cy = 4 + noise(i + 8) * 9, long = 18 + noise(i + 3) * 15
    for (let x = -long; x <= long; x++) for (let y = -6; y <= 5; y++) if ((x / long) ** 2 + ((y + Math.sin(x * 0.35 + i) * 1.6) / 5.2) ** 2 < 1) put(cx + x, cy + y, y < -1 ? [128, 138, 170] : [92, 100, 132], (weather === 'rain' ? 0.62 : 0.42) * strength)
  }
  if (weather === 'rain') {
    for (let i = 0; i < W * 0.3 * strength; i++) {
      const pace = 1.4 + noise(i) * 0.5, go = t * pace + noise(i + 50), u = go % 1, x = noise(i + Math.floor(go) * 7) * (W + 16) - u * 10, y = u * (shore + 4)
      for (let k = 0; k < 4; k++) put(x + k * 0.35, y - k, [120, 156, 204], DOT)
    }
    for (let i = 0; i < 8; i++) { const go = t * 0.9 + noise(i), u = go % 1, x = o.seaFrom + 6 + noise(i + Math.floor(go) * 11) * (o.seaTo - o.seaFrom - 12); for (const d of [-1, 1]) for (const e of [0, 1]) put(x + d * (1 + u * 4) + e * d, shore + 5, [150, 200, 235].map(c => c * (1 - u * 0.6)), DOT) }
  }
}
