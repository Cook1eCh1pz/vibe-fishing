// The rules of the game as pure functions of a Save. No clock, storage or drawing in here.
import type { Catch, Save } from '../types'
import { FINISHES, JUNK, species, tier } from './fish.ts'

export const STARTING_BONUS = 2_000_000
const JUNK_CHANCE = 0.07
const BASE_VALUE = 2_000
const FULL_ROLLS = 200
const METEOR_MS = 60_000

export type Upgrade = 'bait' | 'luck' | 'buddy'
type Rng = () => number

export const newSave = (now: number): Save => ({
  v: 1, wallet: STARTING_BONUS, worked: 0, caught: 0, rods: 1, rod: 0, character: 0,
  bait: 0, luck: 0, buddy: 0, lastAt: now, meteorUntil: 0, meteors: 0, treats: 0, dex: {}, log: [],
})

/** Rod prices by index: the first is free, then each costs 1.3 times the one before. */
export const rodPrice = (i: number) => (i === 0 ? 0 : 500_000 * 1.3 ** (i - 1))
export const upgradePrice = (s: Save, u: Upgrade) => ({ bait: 400_000 * 1.7 ** s.bait, luck: 600_000 * 1.8 ** s.luck, buddy: 300_000 * 1.6 ** s.buddy })[u]

export const isMeteor = (s: Save, now: number) => now < s.meteorUntil
export const luckOf = (s: Save, now: number) => 1.08 ** (s.rods - 1) * 1.12 ** s.luck * (isMeteor(s, now) ? 5 : 1)
/** Milliseconds between catches with the panel open. */
export const paceOf = (s: Save, now: number) => (3_000 + 7_000 * 0.93 ** s.bait) / (isMeteor(s, now) ? 3 : 1)
/** Milliseconds between the buddy's catches while the panel is closed. */
export const buddyPaceOf = (s: Save) => 20_000 + 70_000 * 0.92 ** s.buddy

export function rollCatch(s: Save, now: number, rng: Rng, minTier = 0): Catch {
  const power = 1.12 ** (s.rods - 1)
  if (minTier === 0 && rng() < JUNK_CHANCE) return { name: JUNK[Math.floor(rng() * JUNK.length)]!, tier: -1, finish: null, size: 1, value: 1, isNew: false }
  const luck = luckOf(s, now), r = rng()
  let t = 0
  while (r < luck / tier(t + 1).oneIn && t < 60) t++
  // Luck above a tier's odds would make every catch that tier, so the lower ones always keep a share.
  while (t > minTier && rng() < 0.35) t--
  t = Math.max(t, minTier)
  const name = species(t, rng())
  const finish = FINISHES.find(f => rng() < 1 / f.oneIn) ?? null
  const size = Math.round((0.5 + 1.8 * rng() ** 2.2) * 100) / 100
  const value = Math.round(BASE_VALUE * 2.8 ** t * power * size * (finish?.times ?? 1))
  return { name, tier: t, finish: finish?.name ?? null, size, value, isNew: !(name in s.dex) }
}

const land = (s: Save, c: Catch): Save => ({
  ...s,
  wallet: s.wallet + c.value,
  caught: s.caught + 1,
  dex: c.tier < 0 ? s.dex : { ...s.dex, [c.name]: (s.dex[c.name] ?? 0) + 1 },
  log: [c, ...s.log].slice(0, 6),
})

/** One catch with the panel open, or null when it is not due yet. Two sessions sharing a save cannot both land it. */
export function fish(s: Save, now: number, rng: Rng): { save: Save; caught: Catch } | null {
  if (now - s.lastAt < paceOf(s, now)) return null
  const isTreat = s.treats > 0
  const caught = rollCatch(s, now, rng, isTreat ? 2 : 0)
  return { caught, save: { ...land(s, caught), lastAt: now, treats: s.treats - (isTreat ? 1 : 0) } }
}

export type Away = { count: number; earned: number; best: Catch | null }

/** What the buddy caught since lastAt, worked out in one go, and any saved-up meteor set off. */
export function catchUp(s: Save, now: number, rng: Rng): { save: Save; away: Away } {
  const count = Math.max(0, Math.floor((now - s.lastAt) / buddyPaceOf(s)))
  const rolls = Math.min(count, FULL_ROLLS)
  let save = s, best: Catch | null = null, earned = 0
  for (let i = 0; i < rolls; i++) {
    const c = rollCatch(save, now, rng)
    save = land(save, c)
    earned += c.value
    if (!best || c.value > best.value) best = c
  }
  // A long absence is scaled up from the sample instead of being rolled fish by fish.
  if (count > rolls) {
    const extra = Math.round((earned / rolls) * (count - rolls))
    earned += extra
    save = { ...save, wallet: save.wallet + extra, caught: save.caught + count - rolls }
  }
  const hasMeteor = save.meteors > 0
  return {
    away: { count, earned, best },
    save: { ...save, lastAt: now, log: s.log, meteors: save.meteors - (hasMeteor ? 1 : 0), meteorUntil: hasMeteor ? now + METEOR_MS : save.meteorUntil },
  }
}

export const payTokens = (s: Save, tokens: number): Save => ({ ...s, wallet: s.wallet + tokens, worked: s.worked + tokens })
export const addTreat = (s: Save): Save => ({ ...s, treats: Math.min(5, s.treats + 1) })
export const callMeteor = (s: Save, now: number, isOpen: boolean): Save =>
  isOpen ? { ...s, meteorUntil: Math.max(now, s.meteorUntil) + METEOR_MS } : { ...s, meteors: Math.min(5, s.meteors + 1) }

export function buyRod(s: Save, rodCount: number): Save {
  const price = rodPrice(s.rods)
  return s.rods >= rodCount || s.wallet < price ? s : { ...s, wallet: s.wallet - price, rods: s.rods + 1, rod: s.rods }
}

export function buyUpgrade(s: Save, u: Upgrade): Save {
  const price = upgradePrice(s, u)
  return s.wallet < price ? s : { ...s, wallet: s.wallet - price, [u]: s[u] + 1 }
}

const UNITS = ['', 'K', 'M', 'B', 'T', 'Qa', 'Qi', 'Sx', 'Sp', 'Oc', 'No', 'Dc']
export function short(n: number): string {
  let u = 0
  while (n >= 999.5 && u < UNITS.length - 1) { n /= 1000; u++ }
  if (n >= 1e6) return n.toExponential(1)
  return (u === 0 ? String(Math.round(n)) : n < 10 ? n.toFixed(2) : n < 100 ? n.toFixed(1) : String(Math.round(n))) + UNITS[u]
}
