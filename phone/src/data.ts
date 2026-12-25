// Everything that is a list: bait, places, rod perks, workouts, goals. Rules live in core.ts.
import { DEX } from '../../hooks/fish.ts'
import type { Save } from './core.ts'

export type Bait = {
  id: string
  name: string
  about: string
  /** Steps for one piece. Zero means it never runs out. */
  steps: number
  luck: number
  /** Bites this many times sooner. */
  speed: number
  /** Added to the reel's starting progress and to the widget's odds of landing the fish. */
  hold: number
  /** Tiers this bait is made for, and how much more often they bite. */
  aim?: { tiers: number[]; times: number }
}

export const BAITS: Bait[] = [
  { id: 'crumb', name: 'Bread Crumbs', about: 'Technically littering.', steps: 0, luck: 0.6, speed: 0.75, hold: 0 },
  { id: 'worm', name: 'Certified Worm', about: 'Signed the waiver.', steps: 15, luck: 1, speed: 1, hold: 0.05 },
  { id: 'cheese', name: 'Cheese Cube', about: 'Sticky. The fish hang on.', steps: 30, luck: 1.1, speed: 1, hold: 0.2 },
  { id: 'preworkout', name: 'Pre-Workout Pellet', about: 'The fish cannot feel their faces.', steps: 50, luck: 1.2, speed: 2.2, hold: 0.05 },
  { id: 'shrimp', name: 'Protein Shrimp', about: '40 grams of protein. Bros love it.', steps: 75, luck: 1.4, speed: 1.2, hold: 0.08, aim: { tiers: [2, 3], times: 3 } },
  { id: 'grub', name: 'Glow Grub', about: 'Has been near the reactor.', steps: 130, luck: 1.7, speed: 1.2, hold: 0.08, aim: { tiers: [3, 4], times: 4 } },
  { id: 'sock', name: 'Leg Day Sock', about: 'Nothing gets off this hook. Nothing wants to be near it.', steps: 180, luck: 1.8, speed: 1, hold: 0.4 },
  { id: 'golden', name: 'Golden Worm', about: 'Same worm. Better agent.', steps: 280, luck: 3.5, speed: 1.3, hold: 0.1 },
  { id: 'cricket', name: 'Creatine Cricket', about: 'Loading phase complete.', steps: 420, luck: 2.6, speed: 1.4, hold: 0.12, aim: { tiers: [4, 5], times: 6 } },
  { id: 'moon', name: 'Moon Cheese', about: 'One small bite for a fish.', steps: 750, luck: 4, speed: 1.4, hold: 0.12, aim: { tiers: [5, 6], times: 9 } },
  { id: 'cursor', name: 'Corrupted Cursor', about: 'It is loading. It has always been loading.', steps: 1300, luck: 6, speed: 1.6, hold: 0.15, aim: { tiers: [7, 8], times: 14 } },
  { id: 'nugget', name: 'Forbidden Nugget', about: 'Found under the seat. Do not ask which seat.', steps: 2500, luck: 10, speed: 1.8, hold: 0.2, aim: { tiers: [8, 9], times: 25 } },
]
export const baitOf = (id: string): Bait => BAITS.find(b => b.id === id) ?? BAITS[0]!

export type Place = { name: string; about: string; steps: number; tiers: number[]; times: number }
/** Opened by steps walked over a lifetime. Spending steps never closes one. */
export const PLACES: Place[] = [
  { name: 'Touch Grass Pond', about: 'You went outside. It is a start.', steps: 0, tiers: [], times: 1 },
  { name: 'Pier Pressure', about: 'Everyone else is fishing here, so.', steps: 20_000, tiers: [1, 2], times: 1.6 },
  { name: 'Cardio Coast', about: 'The tide goes out. So should you.', steps: 75_000, tiers: [2, 3], times: 1.8 },
  { name: 'Leg Day Lagoon', about: 'You will not be able to walk back.', steps: 200_000, tiers: [3, 4], times: 2 },
  { name: 'Rest Day Reef', about: 'Doing nothing, professionally.', steps: 450_000, tiers: [4, 5], times: 2.2 },
  { name: 'Low Orbit', about: 'A million steps, mostly up.', steps: 1_000_000, tiers: [6, 7, 8], times: 3 },
]

export type PerkKind = 'value' | 'double' | 'finish' | 'saver' | 'calm' | 'quick' | 'perfect'
export type Perk = { kind: PerkKind; amount: number; text: string }
const pct = (n: number) => `${Math.round(n * 100)}%`
const PERKS: { kind: PerkKind; amount: (tier: number) => number; text: (n: number) => string }[] = [
  { kind: 'value', amount: t => 0.15 + 0.1 * t, text: n => `Fish sell for ${pct(n)} more` },
  { kind: 'double', amount: t => 0.05 + 0.03 * t, text: n => `${pct(n)} chance of a second fish` },
  { kind: 'calm', amount: t => 0.08 + 0.03 * t, text: n => `Fish fight ${pct(n)} less` },
  { kind: 'saver', amount: t => 0.08 + 0.035 * t, text: n => `${pct(n)} chance to keep the bait` },
  { kind: 'finish', amount: t => 0.5 + 0.35 * t, text: n => `Finishes ${pct(n)} more often` },
  { kind: 'quick', amount: t => 0.1 + 0.06 * t, text: n => `Bites come ${pct(n)} sooner` },
  { kind: 'perfect', amount: t => 0.25 + 0.12 * t, text: n => `Perfect zone ${pct(n)} wider` },
]
/** The first five rods are plain. After that each has one perk, and a higher tier makes it stronger. */
export function perkOf(rod: number): Perk | null {
  if (rod < 5) return null
  const p = PERKS[rod % PERKS.length]!, amount = p.amount(Math.floor(rod / 5))
  return { kind: p.kind, amount, text: p.text(amount) }
}

/** Rough active burn for a 70 kg person. Health replaces these numbers when it is connected. */
export const WORKOUTS = [
  { id: 'walk', name: 'Walk', icon: 'shoe', kcal: 3.5, steps: 100 },
  { id: 'run', name: 'Run', icon: 'bolt', kcal: 10, steps: 160 },
  { id: 'gym', name: 'Gym', icon: 'dumbbell', kcal: 5, steps: 0 },
  { id: 'cycle', name: 'Cycle', icon: 'wheel', kcal: 7, steps: 0 },
  { id: 'sport', name: 'Sport', icon: 'ball', kcal: 7.5, steps: 90 },
  { id: 'other', name: 'Other', icon: 'heart', kcal: 4, steps: 0 },
] as const
export type WorkoutId = (typeof WORKOUTS)[number]['id']

const found = (s: Save) => DEX.filter(d => s.dex[d.sprite.name]).length
const foundIn = (s: Save, tier: number) => DEX.filter(d => d.tier >= tier && s.dex[d.sprite.name]).length
export type Goal = { id: string; name: string; about: string; need: number; have: (s: Save) => number; coins: number; bait?: [string, number] }
/** No goal expires, resets or depends on a streak. A rest day costs nothing. */
export const GOALS: Goal[] = [
  { id: 'c1', name: 'First Bite', about: 'Catch a fish', need: 1, have: s => s.caught, coins: 50, bait: ['worm', 5] },
  { id: 's1', name: 'Left The House', about: 'Walk 5,000 steps', need: 5_000, have: s => s.total.steps, coins: 100, bait: ['cheese', 10] },
  { id: 'm1', name: 'Broke A Sweat', about: 'Exercise for 30 minutes', need: 30, have: s => s.total.min, coins: 150, bait: ['preworkout', 10] },
  { id: 'r1', name: 'Rod Goblin', about: 'Own 5 rods', need: 5, have: s => s.rods, coins: 400, bait: ['shrimp', 8] },
  { id: 'p1', name: 'Clean Form', about: 'Land 10 perfect casts', need: 10, have: s => s.perfects, coins: 200, bait: ['cheese', 10] },
  { id: 'd1', name: 'Fishfluencer', about: 'Find 10 kinds of fish', need: 10, have: found, coins: 300, bait: ['shrimp', 10] },
  { id: 'k1', name: 'Slow Cooked', about: 'Burn 2,500 calories', need: 2_500, have: s => s.total.kcal, coins: 500, bait: ['grub', 10] },
  { id: 's2', name: 'Marathon, Eventually', about: 'Walk 50,000 steps', need: 50_000, have: s => s.total.steps, coins: 1_000, bait: ['grub', 15] },
  { id: 'e1', name: 'Epic, Bro', about: 'Catch an Epic or better', need: 1, have: s => foundIn(s, 3), coins: 600, bait: ['golden', 5] },
  { id: 'm2', name: 'Gym Rat', about: 'Exercise for 5 hours', need: 300, have: s => s.total.min, coins: 1_500, bait: ['golden', 8] },
  { id: 'c2', name: 'Net Positive', about: 'Catch 250 fish', need: 250, have: s => s.caught, coins: 1_500, bait: ['golden', 10] },
  { id: 'l1', name: 'Main Character', about: 'Catch a Legendary or better', need: 1, have: s => foundIn(s, 4), coins: 2_500, bait: ['cricket', 8] },
  { id: 'd2', name: 'Half The Sea', about: 'Find 46 kinds of fish', need: 46, have: found, coins: 5_000, bait: ['moon', 8] },
  { id: 'r2', name: 'Rod Dragon', about: 'Own 25 rods', need: 25, have: s => s.rods, coins: 12_000, bait: ['moon', 10] },
  { id: 'k2', name: 'Human Furnace', about: 'Burn 25,000 calories', need: 25_000, have: s => s.total.kcal, coins: 20_000, bait: ['moon', 20] },
  { id: 's3', name: 'Half A Million', about: 'Walk 500,000 steps', need: 500_000, have: s => s.total.steps, coins: 30_000, bait: ['cursor', 10] },
  { id: 'm3', name: 'Built Different', about: 'Exercise for 50 hours', need: 3_000, have: s => s.total.min, coins: 40_000, bait: ['cursor', 15] },
  { id: 'r3', name: 'Goodbye, World', about: 'Own every rod', need: 50, have: s => s.rods, coins: 100_000, bait: ['nugget', 10] },
  { id: 'd3', name: 'Touched Bass', about: 'Fill the Fishdex', need: DEX.length, have: found, coins: 250_000, bait: ['nugget', 25] },
]

export const JUNK = ['Expired Gym Membership', 'Left Sock', 'Wet Protein Bar', 'Unread Terms Of Service', 'Shaker Bottle (Do Not Open)', 'Somebody\'s 5K Medal', 'final_FINAL_v7.zip', 'Tangled Earphones', 'A Single Dumbbell', 'Old Fitness Tracker', 'An Em Dash', 'Your 2019 Resolution']
