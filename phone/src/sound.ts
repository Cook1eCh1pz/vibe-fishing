// Every sound is made on the spot, so there are no audio files to load.
let ctx: AudioContext | null = null, isMuted = false
export const setMuted = (m: boolean) => { isMuted = m }
/** iOS only lets sound start from a touch. */
export const wake = () => { ctx ??= new AudioContext(); if (ctx.state !== 'running') void ctx.resume() }
type Note = { f: number; to?: number; at?: number; long?: number; type?: OscillatorType; loud?: number }
function play(notes: Note[]) {
  if (!ctx || isMuted || ctx.state !== 'running') return
  for (const { f, to = f, at = 0, long = 0.12, type = 'square', loud = 0.05 } of notes) {
    const o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime + at
    o.type = type; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + long)
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(loud, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t + long)
    o.connect(g).connect(ctx.destination); o.start(t); o.stop(t + long + 0.02)
  }
}
function splash(loud = 0.12, long = 0.35) {
  if (!ctx || isMuted || ctx.state !== 'running') return
  const n = Math.floor(ctx.sampleRate * long), buf = ctx.createBuffer(1, n, ctx.sampleRate), d = buf.getChannelData(0)
  for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n) ** 2
  const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain()
  s.buffer = buf; f.type = 'bandpass'; f.frequency.value = 900; f.Q.value = 0.6; g.gain.value = loud
  s.connect(f).connect(g).connect(ctx.destination); s.start()
}
const SCALE = [523, 659, 784, 1047, 1319, 1568, 2093, 2637]
export const sound = {
  tap: () => play([{ f: 660, to: 880, long: 0.05, loud: 0.03 }]),
  cast: () => play([{ f: 300, to: 900, long: 0.22, type: 'triangle', loud: 0.08 }]),
  perfect: () => play([{ f: 988, long: 0.08 }, { f: 1319, at: 0.07, long: 0.16 }]),
  plop: () => splash(0.1, 0.25),
  bite: () => { splash(0.16); play([{ f: 880, long: 0.09, loud: 0.08 }, { f: 880, at: 0.12, long: 0.12, loud: 0.08 }]) },
  tick: (u: number) => play([{ f: 300 + u * 700, long: 0.03, type: 'triangle', loud: 0.03 }]),
  lost: () => play([{ f: 330, to: 160, long: 0.35, type: 'sawtooth', loud: 0.04 }]),
  buy: () => play([{ f: 784, long: 0.07 }, { f: 1047, at: 0.06, long: 0.07 }, { f: 1568, at: 0.12, long: 0.18 }]),
  nope: () => play([{ f: 180, long: 0.1 }, { f: 140, at: 0.1, long: 0.14 }]),
  win: (tier: number) => { splash(0.14); const n = Math.min(SCALE.length, 3 + Math.max(0, tier)); play(SCALE.slice(0, n).map((f, i) => ({ f, at: i * 0.075, long: i === n - 1 ? 0.6 : 0.12, loud: 0.055 }))); if (tier >= 4) play([{ f: 65, to: 40, long: 0.9, type: 'sine', loud: 0.3 }]) },
  coins: () => play([{ f: 1319, long: 0.05, loud: 0.035 }, { f: 1760, at: 0.05, long: 0.12, loud: 0.035 }]),
}
