// The rules of Touch Bass as pure functions of a Save. No clock, storage or drawing in here.
import { AVATARS, BUDDIES, RODS } from '../../hooks/art-data.ts'
import { DEX, FINISHES, species, tier } from '../../hooks/fish.ts'
import { weatherAt } from '../../hooks/sky.ts'
import { BAITS, GOALS, JUNK, PLACES, WORKOUTS, baitOf, perkOf } from './data.ts'
import type { Goal, WorkoutId } from './data.ts'

export type Rng = () => number
/** What exercise produces: steps, active calories, minutes. */
export type Effort = { steps: number; kcal: number; min: number }
export type Days = Record<string, Effort>
export type Catch = { name: string; tier: number; finish: string | null; size: number; value: number; isNew: boolean }

export type Save = {
  v: 1
  /** Grows with every change, so the app and the widget can tell which save is newer. */
  rev: number
  steps: number
  kcal: number
  /** Fishing energy, in milliseconds of fishing. */
  ms: number
  /** Set while energy is being used: when the current wait for a bite began. */
  fishing: { at: number } | null
  /** Decides every bite to come, so the app and its widget work out the same catches. */
  seed: number
  coins: number
  total: Effort
  /** How much of each day has been paid out already. Syncing twice pays once. */
  days: Days
  /** Timed workouts with no steps in them, by day. A phone alone cannot see these, so they come on top of its walking. */
  still: Days
  /** Health pays from this day on: when the game began, or the Watch setting last changed. */
  since: string
  /** The last totals pasted from the Shortcut, so yesterday's clipboard is not paid as today. */
  pasted: { day: string; effort: Effort } | null
  hasWatch: boolean
  isOnboarded: boolean
  isMuted: boolean
  /** `base` is what the day had already paid when the clock started. */
  workout: { id: WorkoutId; from: number; base: Effort } | null
  rods: number
  rod: number
  avatar: number
  buddies: number
  buddy: number
  buddyMs: number
  luck: number
  bait: string
  bag: Record<string, number>
  place: number
  xp: number
  caught: number
  /** Energy used over a lifetime, in milliseconds. */
  used: number
  dex: Record<string, number>
  best: Record<string, number>
  log: Catch[]
  goals: string[]
}

const DAY_CAP: Effort = { steps: 40_000, kcal: 2_500, min: 240 }
/** A forgotten clock stops here. */
export const WORKOUT_CAP = 180
const DAYS_KEPT = 30
const LAST_TIER = 15
const BASE_VALUE = 10
export const JUNK_CHANCE = 0.06
const NONE: Effort = { steps: 0, kcal: 0, min: 0 }

export const newSave = (seed = 1): Save => ({
  v: 1, rev: 1, steps: 0, kcal: 0, ms: 3 * 60_000, fishing: null, seed: Math.floor(seed), coins: 0, total: NONE, days: {}, still: {}, since: '', pasted: null, hasWatch: false, isOnboarded: false, isMuted: false, workout: null,
  rods: 1, rod: 0, avatar: 0, buddies: 0, buddy: 0, buddyMs: 0, luck: 0, bait: 'worm', bag: { worm: 10 }, place: 0,
  xp: 0, caught: 0, used: 0, dex: {}, best: {}, log: [], goals: [],
})

const num = (v: unknown, or: number, max = Number.MAX_SAFE_INTEGER) => (typeof v === 'number' && Number.isFinite(v) ? Math.min(max, Math.max(0, v)) : or)
const int = (v: unknown, or: number, max?: number) => Math.floor(num(v, or, max))
const counts = (v: unknown): Record<string, number> => Object.fromEntries(Object.entries(typeof v === 'object' && v ? v : {}).filter((e): e is [string, number] => typeof e[1] === 'number' && Number.isFinite(e[1]) && e[1] >= 0))
const effort = (v: unknown): Effort => { const e = (typeof v === 'object' && v ? v : {}) as Partial<Effort>; return { steps: int(e.steps, 0), kcal: int(e.kcal, 0), min: num(e.min, 0) } }

/** Reads a stored or pasted save. Null when it is not one of ours. */
export function openSave(stored: unknown): Save | null {
  if (typeof stored !== 'object' || stored === null || (stored as Save).v !== 1) return null
  const s = stored as Partial<Save>, fresh = newSave()
  const rods = Math.max(1, int(s.rods, 1, RODS.length)), buddies = int(s.buddies, 0, BUDDIES.length), total = effort(s.total)
  const isCatch = (c: unknown): c is Catch => typeof c === 'object' && c !== null && typeof (c as Catch).name === 'string' && typeof (c as Catch).tier === 'number' && typeof (c as Catch).value === 'number'
  const workout = s.workout && WORKOUTS.some(w => w.id === s.workout!.id) && typeof s.workout.from === 'number' ? { id: s.workout.id, from: s.workout.from, base: effort(s.workout.base) } : null
  const place = int(s.place, 0, PLACES.length - 1), days = (v: unknown): Days => Object.fromEntries(Object.entries(typeof v === 'object' && v ? v : {}).filter(([k]) => isDay(k)).map(([k, e]) => [k, effort(e)]))
  return {
    v: 1, rev: int(s.rev, 1), steps: int(s.steps, 0), kcal: int(s.kcal, 0), ms: num(s.ms, 0), fishing: s.fishing && typeof s.fishing.at === 'number' && Number.isFinite(s.fishing.at) ? { at: s.fishing.at } : null, seed: int(s.seed, 1), coins: int(s.coins, 0), total,
    days: days(s.days), still: days(s.still), since: typeof s.since === 'string' ? s.since : '', pasted: s.pasted && isDay(s.pasted.day) ? { day: s.pasted.day, effort: effort(s.pasted.effort) } : null,
    hasWatch: s.hasWatch === true, isOnboarded: s.isOnboarded === true, isMuted: s.isMuted === true, workout,
    rods, rod: int(s.rod, 0, rods - 1), avatar: int(s.avatar, 0, AVATARS.length - 1), buddies, buddy: int(s.buddy, 0, Math.max(0, buddies - 1)), buddyMs: num(s.buddyMs, 0), luck: int(s.luck, 0, 500),
    bait: BAITS.some(b => b.id === s.bait) ? s.bait! : fresh.bait, bag: counts(s.bag), place: placeOpen(place, total.steps) ? place : 0,
    xp: int(s.xp, 0), caught: int(s.caught, 0), used: num(s.used, 0), dex: counts(s.dex), best: counts(s.best),
    log: Array.isArray(s.log) ? s.log.filter(isCatch).slice(0, 12) : [], goals: Array.isArray(s.goals) ? s.goals.filter(g => typeof g === 'string') : [],
  }
}
const change = (s: Save, to: Partial<Save>): Save => ({ ...s, ...to, rev: s.rev + 1 })

// --- Exercise in ---

const isDay = (k: string) => /^\d{4}-\d{2}-\d{2}$/.test(k)
export const dayOf = (now: number) => { const d = new Date(now); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}` }

/** An iPhone alone records few exercise minutes, so without a Watch 100 steps count as a minute's walk. */
function seen(e: Effort, still: Effort, hasWatch: boolean): Effort {
  return hasWatch ? e : { steps: e.steps, kcal: Math.max(e.kcal, Math.floor(e.steps * 0.04) + still.kcal), min: Math.max(e.min, Math.floor(e.steps / 100) + still.min) }
}
const cap = (e: Effort): Effort => ({ steps: Math.min(DAY_CAP.steps, Math.floor(e.steps)), kcal: Math.min(DAY_CAP.kcal, Math.floor(e.kcal)), min: Math.min(DAY_CAP.min, Math.floor(e.min)) })
const add = (a: Effort, b: Effort): Effort => ({ steps: a.steps + b.steps, kcal: a.kcal + b.kcal, min: a.min + b.min })
const recent = (days: Days): Days => Object.fromEntries(Object.entries(days).sort(([a], [b]) => (a < b ? 1 : -1)).slice(0, DAYS_KEPT))

/** Brings each day up to its total. A day never pays twice for the same step, and never takes anything back. */
function pay(s: Save, totals: Days): { save: Save; gained: Effort } {
  const gained = { ...NONE }, ledger = { ...s.days }
  for (const [day, total] of Object.entries(totals)) {
    const paid = ledger[day] ?? NONE, next = { ...paid }, now = cap(total)
    for (const k of ['steps', 'kcal', 'min'] as const) if (now[k] > paid[k]) { gained[k] += now[k] - paid[k]; next[k] = now[k] }
    ledger[day] = next
  }
  if (!gained.steps && !gained.kcal && !gained.min) return { save: s, gained }
  return { gained, save: change(s, { steps: s.steps + gained.steps, kcal: s.kcal + gained.kcal, ms: s.ms + gained.min * 60_000, days: recent(ledger), total: add(s.total, gained) }) }
}

/** Pays out day totals from Health. Only what a day has beyond its last sync counts, so it is safe to repeat. */
export function credit(s: Save, days: Days, now: number): { save: Save; gained: Effort } {
  const today = dayOf(now), oldest = dayOf(now - (DAYS_KEPT - 2) * 86_400_000)
  const known = Object.entries(days).filter(([k]) => isDay(k) && k <= today && k >= oldest && k >= s.since)
  return pay(s, Object.fromEntries(known.map(([k, v]) => [k, seen(effort(v), s.still[k] ?? NONE, s.hasWatch)])))
}
/** Pays out today's totals from the Shortcut. Null when they are an older day's, still on the clipboard. */
export function creditPasted(s: Save, e: Effort, now: number): { save: Save; gained: Effort } | null {
  const day = dayOf(now), old = s.pasted
  if (old && old.day !== day && old.effort.steps === e.steps && old.effort.kcal === e.kcal && old.effort.min === e.min) return null
  const r = credit(s, { [day]: e }, now)
  return { ...r, save: change(r.save, { pasted: { day, effort: e } }) }
}
/** Starts the game, or changes how minutes are counted. Either way earlier days stay as they were paid. */
export const setWatch = (s: Save, hasWatch: boolean, now: number): Save => change(s, { hasWatch, since: dayOf(now), isOnboarded: true })

export const startWorkout = (s: Save, id: WorkoutId, now: number): Save => change(s, { workout: { id, from: now, base: s.days[dayOf(now)] ?? NONE } })
export const dropWorkout = (s: Save): Save => change(s, { workout: null })
const effortOf = (id: WorkoutId, ms: number): Effort => { const kind = WORKOUTS.find(w => w.id === id)!, min = Math.max(0, ms) / 60_000; return { min: Math.floor(min), kcal: Math.floor(min * kind.kcal), steps: Math.floor(min * kind.steps) } }
export const workoutSoFar = (s: Save, now: number): Effort => (s.workout ? effortOf(s.workout.id, Math.min(WORKOUT_CAP * 60_000, now - s.workout.from)) : NONE)
/** Ends the timed workout. It adds to what its day had paid when it began, so Health seeing it too changes nothing. */
export function finishWorkout(s: Save, now: number): { save: Save; gained: Effort } {
  if (!s.workout) return { save: s, gained: NONE }
  const { id, from, base } = s.workout, to = Math.min(now, from + WORKOUT_CAP * 60_000), first = dayOf(from), last = dayOf(to)
  const midnight = new Date(to).setHours(0, 0, 0, 0), all = effortOf(id, to - from), late = first === last ? NONE : effortOf(id, to - midnight)
  const parts: [string, Effort, Effort][] = [[first, base, { steps: all.steps - late.steps, kcal: all.kcal - late.kcal, min: all.min - late.min }]]
  if (first !== last) parts.push([last, NONE, late])
  const isStill = WORKOUTS.find(w => w.id === id)!.steps === 0, still = { ...s.still }
  if (isStill) for (const [day, , did] of parts) still[day] = add(still[day] ?? NONE, did)
  return pay(change(s, { workout: null, still: recent(still) }), Object.fromEntries(parts.map(([day, was, did]) => [day, add(was, did)])))
}

// --- Prices ---

const neat = (n: number) => { const unit = 10 ** Math.max(0, Math.floor(Math.log10(n)) - 1); return Math.round(n / unit) * unit }
/** In calories. The first rod is free. */
export const rodPrice = (i: number) => (i === 0 ? 0 : neat(60 * 1.09 ** (i - 1)))
/** In coins, as are upgrades. */
export const buddyPrice = (i: number) => neat(400 * 2.3 ** i)
export const luckPrice = (s: Save) => neat(150 * 1.42 ** s.luck)

export const buyRod = (s: Save): Save => {
  const price = rodPrice(s.rods)
  return s.rods >= RODS.length || s.kcal < price ? s : change(s, { kcal: s.kcal - price, rods: s.rods + 1, rod: s.rods })
}
export const buyBuddy = (s: Save): Save => {
  const price = buddyPrice(s.buddies)
  return s.buddies >= BUDDIES.length || s.coins < price ? s : change(s, { coins: s.coins - price, buddies: s.buddies + 1, buddy: s.buddies })
}
export const buyLuck = (s: Save): Save => (s.coins < luckPrice(s) ? s : change(s, { coins: s.coins - luckPrice(s), luck: s.luck + 1 }))
export const buyBait = (s: Save, id: string, count: number): Save => {
  const price = baitOf(id).steps * count
  return price === 0 || s.steps < price ? s : change(s, { steps: s.steps - price, bag: { ...s.bag, [id]: (s.bag[id] ?? 0) + count }, bait: baitLeft(s) > 0 && s.bait !== 'crumb' ? s.bait : id })
}

export const useRod = (s: Save, i: number): Save => (i < s.rods ? change(s, { rod: i }) : s)
export const useBuddy = (s: Save, i: number): Save => (i < s.buddies ? change(s, { buddy: i }) : s)
export const useBait = (s: Save, id: string): Save => change(s, { bait: baitOf(id).id })
export const wearAvatar = (s: Save, i: number): Save => (i < AVATARS.length && levelOf(s.xp) >= avatarLevel(i) ? change(s, { avatar: i }) : s)
export const placeOpen = (i: number, lifetimeSteps: number) => i < PLACES.length && lifetimeSteps >= PLACES[i]!.steps
export const goTo = (s: Save, i: number): Save => (placeOpen(i, s.total.steps) ? change(s, { place: i }) : s)
export const setFlags = (s: Save, flags: Partial<Pick<Save, 'isMuted'>>): Save => change(s, flags)

export const isGoalReady = (s: Save, g: Goal) => !s.goals.includes(g.id) && g.have(s) >= g.need
export const claimGoal = (s: Save, id: string): Save => {
  const g = GOALS.find(x => x.id === id)
  if (!g || !isGoalReady(s, g)) return s
  return change(s, { goals: [...s.goals, id], coins: s.coins + g.coins, bag: g.bait ? { ...s.bag, [g.bait[0]]: (s.bag[g.bait[0]] ?? 0) + g.bait[1] } : s.bag })
}

// --- Levels ---

export const xpFor = (level: number) => Math.ceil(60 * (level - 1) ** 2.3)
export const levelOf = (xp: number) => Math.floor((xp / 60) ** (1 / 2.3) + 1e-9) + 1
const AVATAR_LEVELS = [1, 4, 8, 13, 19, 26, 34, 43, 53, 64, 77, 90]
export const avatarLevel = (i: number) => AVATAR_LEVELS[i]!
export const levelShare = (xp: number) => { const l = levelOf(xp), from = xpFor(l); return Math.min(1, (xp - from) / (xpFor(l + 1) - from)) }

// --- Fishing ---

/** Pieces of the chosen bait left. Crumbs never run out. */
export const baitLeft = (s: Save, id = s.bait) => (baitOf(id).steps === 0 ? Infinity : s.bag[id] ?? 0)
const perk = (s: Save, kind: string) => { const p = perkOf(s.rod); return p?.kind === kind ? p.amount : 0 }

export const rodLuck = (i: number) => 1.09 ** i
export const rodSpeed = (i: number) => 1 + 0.01 * i
export const rodChance = (i: number) => 0.6 + 0.005 * i
export const luckOf = (s: Save) => rodLuck(s.rod) * 1.1 ** s.luck * baitOf(s.bait).luck * (1 + perk(s, 'luck'))
/** How many bites become fish. */
export const chanceOf = (s: Save) => Math.min(0.98, rodChance(s.rod) + baitOf(s.bait).hold + perk(s, 'grip'))
/** Average milliseconds of energy a bite takes. */
export const paceOf = (s: Save) => (12_000 / baitOf(s.bait).speed / rodSpeed(s.rod)) * (1 - perk(s, 'quick'))

/** The chance of each tier for the next fish. This is the roll itself, so the odds shown are the real ones. */
export function oddsOf(s: Save, times = 1): number[] {
  const luck = luckOf(s) * times, bait = baitOf(s.bait), place = PLACES[s.place]!
  const atLeast = (t: number) => (t > LAST_TIER ? 0 : luck / (luck + tier(t).oneIn - 1))
  const aim = (t: number) => (bait.aim?.tiers.includes(t) ? bait.aim.times : 1) * (place.tiers.includes(t) ? place.times : 1)
  const raw = Array.from({ length: LAST_TIER + 1 }, (_, t) => (atLeast(t) - atLeast(t + 1)) * aim(t)), sum = raw.reduce((a, b) => a + b, 0)
  return raw.map(p => p / sum)
}

export function rollCatch(s: Save, rng: Rng, { luck = 1, noJunk = false } = {}): Catch {
  if (!noJunk && rng() < JUNK_CHANCE) return { name: JUNK[Math.floor(rng() * JUNK.length)]!, tier: -1, finish: null, size: 1, value: 1, isNew: false }
  const odds = oddsOf(s, luck)
  let left = rng(), t = 0
  while (t < LAST_TIER && (left -= odds[t]!) >= 0) t++
  const name = species(t, rng()), finish = FINISHES.find(f => rng() < (1 + perk(s, 'finish')) / f.oneIn) ?? null
  const size = Math.round((0.5 + 1.8 * rng() ** 2.2) * 100) / 100
  return { name, tier: t, finish: finish?.name ?? null, size, value: Math.max(1, Math.round(BASE_VALUE * 2.8 ** t * 1.06 ** s.rod * size * (finish?.times ?? 1) * (1 + perk(s, 'value')))), isNew: !(name in s.dex) }
}
export const xpOf = (c: Catch) => (c.tier < 0 ? 3 : Math.round(10 * 1.7 ** c.tier) * (c.isNew ? 5 : 1))

/** Puts a catch into a save that nobody else holds yet. */
function land(s: Save, c: Catch) {
  s.coins += c.value; s.caught++; s.xp += xpOf(c)
  if (c.tier >= 0) { s.dex[c.name] = (s.dex[c.name] ?? 0) + 1; s.best[c.name] = Math.max(s.best[c.name] ?? 0, c.size) }
  s.log = [{ ...c, isNew: false }, ...s.log].slice(0, 12)
}

/** Buddies share your energy, so they never earn on their own. */
export const buddyPace = (buddies: number) => 60_000 * 0.86 ** Math.max(0, buddies - 1)

export type Bite = { at: number; who: 'you' | 'buddy'; caught: Catch | null }
/** Fishes up to `now`: a minute of energy for each minute gone by, with the game open or closed, until the energy is used up. */
export function advance(s: Save, now: number): { save: Save; bites: Bite[] } {
  if (!s.fishing) return { save: s, bites: [] }
  const next: Save = { ...s, bag: { ...s.bag }, dex: { ...s.dex }, best: { ...s.best } }, bites: Bite[] = []
  let at = Math.min(s.fishing.at, now)
  for (;;) {
    const rng = seeded(next.seed), wait = paceOf(next) * (0.6 + 0.8 * rng()) * (weatherAt(at) === 'rain' ? 0.75 : 1)
    if (at + Math.min(wait, next.ms) > now) break
    if (next.ms < wait) { next.used += next.ms; next.ms = 0; next.fishing = null; bites.push(...buddies(next, 0, at, rng)); break }
    at += wait; next.ms -= wait; next.used += wait; next.seed = (next.seed + 1) % 2 ** 31
    // Out of the good bait, he goes on with crumbs, which cost nothing.
    if (baitLeft(next) <= 0) next.bait = 'crumb'
    const isFirst = next.caught === 0, caught = rng() < chanceOf(next) || isFirst ? rollCatch(next, rng, { noJunk: isFirst }) : null, extra = caught && rng() < perk(next, 'double') ? rollCatch(next, rng, { noJunk: true }) : null
    if (baitOf(next.bait).steps > 0 && rng() >= perk(next, 'saver')) next.bag[next.bait]!--
    for (const c of [caught, extra]) if (c) land(next, c)
    bites.push({ at, who: 'you', caught }, ...(extra ? [{ at, who: 'you' as const, caught: extra }] : []), ...buddies(next, wait, at, rng))
  }
  if (next.fishing) { if (at === s.fishing.at) return { save: s, bites } ; next.fishing = { at } }
  next.rev = s.rev + 1
  return { save: next, bites }
}
function buddies(s: Save, ms: number, at: number, rng: Rng): Bite[] {
  if (s.buddies === 0) return []
  const out: Bite[] = [], pace = buddyPace(s.buddies)
  for (s.buddyMs += ms; s.buddyMs >= pace; s.buddyMs -= pace) { const caught = rollCatch({ ...s, bait: 'worm' }, rng, { luck: 0.5 }); land(s, caught); out.push({ at, who: 'buddy', caught }) }
  return out
}
export const energyLeft = (s: Save, now: number) => Math.max(0, s.ms - (s.fishing ? Math.max(0, now - s.fishing.at) : 0))
export const startFishing = (s: Save, now: number): Save => (s.fishing || s.ms <= 0 ? s : change(s, { fishing: { at: now } }))
/** Puts the rod down and keeps the rest of the energy. Expects a save that is up to `now`. */
export const stopFishing = (s: Save, now: number): Save => { if (!s.fishing) return s; const ms = energyLeft(s, now); return change(s, { ms, used: s.used + s.ms - ms, fishing: null }) }

const UNITS = ['', 'K', 'M', 'B', 'T', 'Qa', 'Qi']
export function short(n: number): string {
  if (n < 10_000) return Math.floor(n).toLocaleString('en-GB')
  let u = 0
  while (n >= 999.5 && u < UNITS.length - 1) { n /= 1000; u++ }
  return `${n < 10 ? n.toFixed(2) : n < 100 ? n.toFixed(1) : Math.round(n)}${UNITS[u]}`
}
export const clock = (ms: number) => { const s = Math.ceil(ms / 1000), h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60; return h ? `${h}h ${String(m).padStart(2, '0')}m` : `${m}:${String(s % 60).padStart(2, '0')}` }
export const label = (c: Catch) => `${c.finish ? `${c.finish} ` : ''}${c.name}`
export const knownFish = (s: Save) => DEX.filter(d => s.dex[d.sprite.name]).length
/** Small, fast and seedable. */
export const seeded = (seed: number): Rng => () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }
