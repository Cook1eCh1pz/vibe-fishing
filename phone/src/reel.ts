// The tug of war after a bite. Hold to push the marker right, let go and it drifts left; keep it over the fish.
import type { Rng } from './core.ts'

export type Reel = {
  /** Centres and widths are shares of the bar, 0 to 1. */
  fish: number
  goal: number
  turnIn: number
  bar: number
  speed: number
  width: number
  progress: number
  isOn: boolean
  /** How hard this fish fights: 0 for a Common, about 1 per tier. */
  fight: number
  power: number
}
export type ReelEnd = 'playing' | 'landed' | 'lost'

export const newReel = (o: { tier: number; control: number; power: number; hold: number; calm: number }): Reel => ({
  fish: 0.5, goal: 0.5, turnIn: 0.7, bar: 0.5, speed: 0, width: o.control, progress: 0.35 + o.hold * 0.5, isOn: true, fight: Math.max(0, o.tier) * o.calm, power: o.power,
})

export function stepReel(r: Reel, dt: number, isHeld: boolean, rng: Rng): Reel {
  let { goal, turnIn } = r
  turnIn -= dt
  if (turnIn <= 0) { goal = 0.08 + rng() * 0.84; turnIn = (1.5 - Math.min(0.9, r.fight * 0.08)) * (0.6 + rng() * 0.8) }
  const pace = 0.22 + r.fight * 0.045, fish = r.fish + Math.sign(goal - r.fish) * Math.min(Math.abs(goal - r.fish), pace * dt)
  let speed = (r.speed + (isHeld ? 1.9 : -1.9) * dt) * (1 - 0.9 * dt), bar = r.bar + speed * dt
  const edge = r.width / 2
  if (bar < edge) { bar = edge; speed = Math.abs(speed) * 0.25 }
  if (bar > 1 - edge) { bar = 1 - edge; speed = -Math.abs(speed) * 0.25 }
  const isOn = Math.abs(fish - bar) <= edge + 0.02
  const progress = r.progress + dt * (isOn ? (0.27 * r.power) / (1 + r.fight * 0.24) : -(0.15 + r.fight * 0.012))
  return { ...r, goal, turnIn, fish, bar, speed, isOn, progress: Math.min(1, Math.max(0, progress)) }
}
export const reelEnd = (r: Reel): ReelEnd => (r.progress >= 1 ? 'landed' : r.progress <= 0 ? 'lost' : 'playing')
