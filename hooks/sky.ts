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

/** Paints everything above the water line and the light it throws on the sea. */
export function paintSky(put: Put, o: { now: number; width: number; shore: number; height: number; seaFrom: number; seaTo: number; top: number; weather?: Weather; moon?: Moon }) {
  const { now, width: W, shore, height: H } = o, t = (now / 1000) % 100_000
  const weather = o.weather ?? weatherAt(now), moon = o.moon ?? moonAt(now)
  const at = now % WEATHER_MS, strength = o.weather ? 1 : Math.min(1, at / FADE_MS, (WEATHER_MS - at) / FADE_MS)
  const veil = weather === 'rain' ? 0.75 * strength : weather === 'cloudy' ? 0.35 * strength : 0

  if (weather === 'aurora') for (let x = 0; x < W; x++) {
    const top = 3 + Math.sin(x * 0.09 + t * 0.25) * 2.5 + Math.sin(x * 0.23 - t * 0.17) * 1.5, tall = 7 + Math.sin(x * 0.31 + t * 0.5) * 2.5
    for (let k = 0; k < tall; k++) { const u = k / tall; put(x, top + k, [80 + 110 * u, 240 - 130 * u, 170 + 70 * u], (0.62 - u * 0.5) * strength) }
  }

  for (let i = 0; i < Math.round(W / 3); i++) {
    const x = Math.floor(noise(i + 9) * W), y = Math.floor(noise(i + 70) ** 1.2 * (shore - 5)), kind = noise(i + 200), color = STARS[Math.floor(noise(i + 300) * STARS.length)]!
    const beat = 0.5 + 0.5 * Math.sin(t * (0.6 + noise(i + 400)) + i * 2.4), light = (1 - veil) * (0.35 + 0.65 * beat)
    if (kind < 0.62) put(x, y, color, 0.6 * light)
    else if (kind < 0.8) put(x, y, color, light > 0.5 ? 1 : 0.6)
    else {
      // The showy ones flare into a cross at the top of their beat.
      const flare = Math.max(0, beat - 0.4) * 1.6 * (1 - veil)
      if (veil < 0.5) put(x, y, beat > 0.6 ? [255, 255, 255] : color, 1)
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
        put(x + dx, y + dy, color.map(c => c * 0.75), flare > 0.7 ? 1 : flare)
        put(x + dx * 2, y + dy * 2, color, flare * 0.8)
        if (flare > 0.8) put(x + dx * 3, y + dy * 3, color, 0.4)
      }
    }
  }

  const trip = Math.floor(t / 19), run = (t % 19) / 0.9
  if (run < 1 && veil < 0.5) {
    const x = (0.25 + noise(trip) * 0.6) * W + run * 20, y = 1 + noise(trip + 5) * 5 + run * 7
    for (let k = 0; k < 9; k++) put(x - k * 1.4, y - k * 0.5, k < 2 ? [255, 255, 255] : [170, 200, 255], k < 2 ? 1 : 0.8 - k * 0.08)
  }

  if (moon !== 'none') {
    const look = MOONS[moon], r = moon === 'ringed' ? 3.4 : 4.3, u = o.moon ? 0.35 : (now % NIGHT_MS) / NIGHT_MS
    const cx = W * (0.94 - u * 0.5), cy = o.top + 7.5 - Math.sin(u * Math.PI) * 2
    for (let y = -9; y <= 9; y++) for (let x = -9; x <= 9; x++) { const d = Math.hypot(x, y); if (d > r && d < r + 4) put(cx + x, cy + y, look.glow, 0.42 * (1 - (d - r) / 4) * (1 - veil * 0.6)) }
    for (let y = -5; y <= 5; y++) for (let x = -5; x <= 5; x++) {
      if (Math.hypot(x, y) > r) continue
      if ((moon === 'crescent' && Math.hypot(x + 2.4, y + 0.8) < r) || (moon === 'half' && x < 0) || (moon === 'gibbous' && Math.hypot(x - 3.5, y) > 6.4)) continue
      const isCrater = Math.hypot(x - 1.5, y + 1) < 1.2 || Math.hypot(x + 1.6, y - 1.6) < 1 || (x === 1 && y === 3)
      const c = isCrater || x + y > r + 0.6 ? look.shade : look.base
      put(cx + x, cy + y, c.map(v => v * (1 - veil * 0.5)), 1, 'c')
    }
    if (moon === 'ringed') for (let a = 0; a < 40; a++) { const x = Math.cos(a / 40 * 6.283) * 7.5, y = Math.sin(a / 40 * 6.283) * 2 + x * 0.25; if (y > x * 0.25 || Math.hypot(x, y) > r) put(cx + x, cy + y, [255, 190, 230], 1) }
    // Moonlight on the water: a bright path under the moon that breaks into glints towards the sides.
    for (let y = shore + 1; y < H; y++) for (let k = -9; k <= 9; k++) {
      const x = Math.round(cx) + k, wide = 3 + (y - shore) * 1.6, off = Math.abs(k) / wide
      if (off > 1 || x <= o.seaFrom || x >= o.seaTo) continue
      const spark = Math.sin((k >> 1) * 2.1 + y * 3.7 + t * 2.2) + Math.sin((k >> 1) * 0.9 - t * 1.4 + y), light = (1 - off * 0.55) * (1 - veil * 0.6)
      if (spark > off * 1.6 - 0.5) put(x, y, look.base.map(c => c * light), off < 0.55 && spark > 0.1 ? 1 : 0.85 * light)
    }
  }

  if (weather === 'rain' || weather === 'cloudy') for (let i = 0; i < 4; i++) {
    const cx = ((noise(i + 31) * W * 1.4 + t * (0.5 + noise(i) * 0.6)) % (W + 34)) - 17, cy = 1.5 + noise(i + 8) * 4, long = 9 + noise(i + 3) * 7
    for (let x = -long; x <= long; x++) for (let y = -3; y <= 2; y++) if ((x / long) ** 2 + ((y + Math.sin(x * 0.8 + i) * 0.8) / 2.6) ** 2 < 1) put(cx + x, cy + y, y < -1 ? [128, 138, 170] : [86, 94, 124], (weather === 'rain' ? 0.85 : 0.6) * strength)
  }
  if (weather === 'rain') {
    for (let i = 0; i < W * 0.55 * strength; i++) {
      const u = (t * (1.5 + noise(i) * 0.5) + noise(i + 50)) % 1, lane = noise(i + Math.floor(t * (1.5 + noise(i) * 0.5) + noise(i + 50)) * 7) * (W + 8), y = u * (shore + 2)
      for (let k = 0; k < 3; k++) put(lane - u * 5 + k * 0.35, y - k, [130, 170, 220], 0.7 - k * 0.15)
    }
    for (let i = 0; i < 7; i++) { const u = (t * 0.9 + noise(i)) % 1, x = o.seaFrom + 3 + noise(i + Math.floor(t * 0.9 + noise(i)) * 11) * (W - o.seaFrom - 8); put(x - u * 2.5, shore + 2, [150, 200, 235], 0.9 - u * 0.6); put(x + u * 2.5, shore + 2, [150, 200, 235], 0.9 - u * 0.6) }
  }
}
