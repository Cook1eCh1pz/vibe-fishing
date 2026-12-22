// The rules of the game as pure functions of a Save. No clock, storage or drawing in here.
import type { Catch, Save } from '../types'
import { AVATARS, BUDDIES, RODS } from './art-data.ts'
import { FINISHES, JUNK, species, tier } from './fish.ts'
import { weatherAt } from './sky.ts'

const JUNK_CHANCE = 0.07
const BASE_VALUE = 2_000
const FULL_ROLLS = 200
const METEOR_MS = 60_000

export type Upgrade = 'bait' | 'luck'
type Rng = () => number

export const newSave = (now: number): Save => ({
  v: 2, wallet: 0, worked: 0, caught: 0, xp: 0, rods: 1, rod: 0, avatar: 0, buddies: 1, buddy: 0,
  bait: 0, luck: 0, lastAt: now, buddyAt: now, meteorUntil: 0, meteors: 0, treats: 0, dex: {}, log: [],
})

/** Reads whatever was stored, version 1 included, or starts a new game. */
export function openSave(stored: unknown, now: number): Save {
  if (typeof stored !== 'object' || stored === null) return newSave(now)
  const old = stored as Partial<Save> & { v?: number }
  if (old.v === 2) return old as Save
  // Version 1 had buddy levels instead of buddies, no XP, and every avatar open.
  const { character: _, ...rest } = old as Record<string, unknown>
  return { ...newSave(now), ...(rest as Partial<Save>), v: 2, xp: (old.caught ?? 0) * 14, avatar: 0, buddies: Math.min(BUDDIES.length, 1 + (old.buddy ?? 0)), buddy: 0, buddyAt: old.lastAt ?? now }
}

/** Rod prices by index: the first is free, then each costs 1.3 times the one before. */
export const rodPrice = (i: number) => (i === 0 ? 0 : 500_000 * 1.3 ** (i - 1))
export const buddyPrice = (i: number) => (i === 0 ? 0 : 300_000 * 2.6 ** (i - 1))
export const upgradePrice = (s: Save, u: Upgrade) => (u === 'bait' ? 400_000 * 1.7 ** s.bait : 600_000 * 1.8 ** s.luck)

export const xpFor = (level: number) => Math.ceil(60 * (level - 1) ** 2.3)
export const levelOf = (xp: number) => Math.floor((xp / 60) ** (1 / 2.3) + 1e-9) + 1
const AVATAR_LEVELS = [1, 3, 6, 7, 10, 15, 20, 28, 38, 50, 70, 100]
export const avatarLevel = (i: number) => AVATAR_LEVELS[i] ?? 100 + (i - 11) * 50

export const isMeteor = (s: Save, now: number) => now < s.meteorUntil
export const luckOf = (s: Save, now: number) => 1.08 ** (s.rods - 1) * 1.12 ** s.luck * (isMeteor(s, now) ? 5 : 1)
/** Milliseconds between catches with the panel open. Fish bite faster in the rain. */
export const paceOf = (s: Save, now: number) => ((3_000 + 7_000 * 0.93 ** s.bait) / (isMeteor(s, now) ? 3 : 1)) * (weatherAt(now) === 'rain' ? 0.75 : 1)
/** Milliseconds between the buddy's catches, panel open or closed. */
export const buddyPaceOf = (s: Save) => 20_000 + 70_000 * 0.8 ** (s.buddies - 1)

export function rollCatch(s: Save, now: number, rng: Rng, minTier = 0): Catch {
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
  const value = Math.round(BASE_VALUE * 2.8 ** t * 1.12 ** (s.rods - 1) * size * (finish?.times ?? 1))
  return { name, tier: t, finish: finish?.name ?? null, size, value, isNew: !(name in s.dex) }
}

export const xpOf = (c: Catch) => (c.tier < 0 ? 3 : Math.round(10 * 1.7 ** c.tier) * (c.isNew ? 5 : 1))

const land = (s: Save, c: Catch): Save => ({
  ...s,
  wallet: s.wallet + c.value,
  caught: s.caught + 1,
  xp: s.xp + xpOf(c),
  dex: c.tier < 0 ? s.dex : { ...s.dex, [c.name]: (s.dex[c.name] ?? 0) + 1 },
  log: [c, ...s.log].slice(0, 6),
})

export type Bites = { save: Save; mine: Catch | null; buddys: Catch | null }

/** What is due with the panel open. Two windows sharing a save cannot both land the same bite. */
export function fish(s: Save, now: number, rng: Rng): Bites {
  let save = s, mine: Catch | null = null, buddys: Catch | null = null
  if (now - s.lastAt >= paceOf(s, now)) {
    const isTreat = s.treats > 0
    mine = rollCatch(s, now, rng, isTreat ? 2 : 0)
    save = { ...land(save, mine), lastAt: now, treats: s.treats - (isTreat ? 1 : 0) }
  }
  if (now - s.buddyAt >= buddyPaceOf(s)) {
    buddys = rollCatch(save, now, rng)
    save = { ...land(save, buddys), buddyAt: now }
  }
  return { save, mine, buddys }
}

export type Away = { count: number; earned: number; best: Catch | null }

/** What the buddy caught while nobody was looking, worked out in one go, and any saved-up meteor set off. */
export function catchUp(s: Save, now: number, rng: Rng): { save: Save; away: Away } {
  const count = Math.max(0, Math.floor((now - Math.max(s.lastAt, s.buddyAt)) / buddyPaceOf(s)))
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
    const times = count / rolls - 1
    save = { ...save, wallet: save.wallet + Math.round(earned * times), xp: save.xp + Math.round((save.xp - s.xp) * times), caught: s.caught + count }
    earned += Math.round(earned * times)
  }
  const hasMeteor = save.meteors > 0
  return {
    away: { count, earned, best },
    save: { ...save, lastAt: now, buddyAt: now, log: s.log, meteors: save.meteors - (hasMeteor ? 1 : 0), meteorUntil: hasMeteor ? now + METEOR_MS : save.meteorUntil },
  }
}

export const payTokens = (s: Save, tokens: number): Save => ({ ...s, wallet: s.wallet + tokens, worked: s.worked + tokens })
export const addTreat = (s: Save): Save => ({ ...s, treats: Math.min(5, s.treats + 1) })
export const callMeteor = (s: Save, now: number, isOpen: boolean): Save =>
  isOpen ? { ...s, meteorUntil: Math.max(now, s.meteorUntil) + METEOR_MS } : { ...s, meteors: Math.min(5, s.meteors + 1) }

export const buyRod = (s: Save): Save => {
  const price = rodPrice(s.rods)
  return s.rods >= RODS.length || s.wallet < price ? s : { ...s, wallet: s.wallet - price, rods: s.rods + 1, rod: s.rods }
}
export const buyBuddy = (s: Save): Save => {
  const price = buddyPrice(s.buddies)
  return s.buddies >= BUDDIES.length || s.wallet < price ? s : { ...s, wallet: s.wallet - price, buddies: s.buddies + 1, buddy: s.buddies }
}
export const buyUpgrade = (s: Save, u: Upgrade): Save => {
  const price = upgradePrice(s, u)
  return s.wallet < price ? s : { ...s, wallet: s.wallet - price, [u]: s[u] + 1 }
}
export const wearAvatar = (s: Save, i: number): Save => (i < AVATARS.length && levelOf(s.xp) >= avatarLevel(i) ? { ...s, avatar: i } : s)

const UNITS = ['', 'K', 'M', 'B', 'T', 'Qa', 'Qi', 'Sx', 'Sp', 'Oc', 'No', 'Dc']
export function short(n: number): string {
  let u = 0
  while (n >= 999.5 && u < UNITS.length - 1) { n /= 1000; u++ }
  if (n >= 1e6) return n.toExponential(1)
  return (u === 0 ? String(Math.round(n)) : n < 10 ? n.toFixed(2) : n < 100 ? n.toFixed(1) : String(Math.round(n))) + UNITS[u]
}
