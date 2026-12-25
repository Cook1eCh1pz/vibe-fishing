import assert from 'node:assert/strict'
import { test } from 'node:test'
import { RODS } from '../../hooks/art-data.ts'
import { DEX } from '../../hooks/fish.ts'
import * as core from '../src/core.ts'
import { BAITS, GOALS, PLACES } from '../src/data.ts'
import { newReel, reelEnd, stepReel } from '../src/reel.ts'

const NOON = new Date(2026, 11, 25, 12).getTime(), TODAY = '2026-12-25'
const fresh = (over: Partial<core.Save> = {}): core.Save => ({ ...core.newSave(), ms: 0, bag: {}, ...over })

test('health pays steps, calories and minutes into three separate wallets', () => {
  const { save, gained } = core.credit(fresh({ hasWatch: true }), { [TODAY]: { steps: 8_000, kcal: 400, min: 30 } }, NOON)
  assert.deepEqual(gained, { steps: 8_000, kcal: 400, min: 30 })
  assert.deepEqual([save.steps, save.kcal, save.ms, save.coins], [8_000, 400, 30 * 60_000, 0])
})

test('syncing again pays only what is new', () => {
  const once = core.credit(fresh({ hasWatch: true }), { [TODAY]: { steps: 3_000, kcal: 100, min: 10 } }, NOON).save
  assert.equal(core.credit(once, { [TODAY]: { steps: 3_000, kcal: 100, min: 10 } }, NOON).save, once)
  assert.deepEqual(core.credit(once, { [TODAY]: { steps: 3_500, kcal: 90, min: 12 } }, NOON).gained, { steps: 500, kcal: 0, min: 2 })
})

test('spending does not let the same steps be claimed twice', () => {
  let s = core.credit(fresh({ hasWatch: true }), { [TODAY]: { steps: 3_000, kcal: 0, min: 0 } }, NOON).save
  s = core.buyBait(s, 'worm', 100)
  assert.equal(s.steps, 1_500)
  assert.equal(core.credit(s, { [TODAY]: { steps: 3_000, kcal: 0, min: 0 } }, NOON).save.steps, 1_500)
})

test('future days, old days and nonsense pay nothing', () => {
  const bad = { '2026-12-26': { steps: 9, kcal: 9, min: 9 }, '2020-01-01': { steps: 9, kcal: 9, min: 9 }, hello: { steps: 9, kcal: 9, min: 9 }, [TODAY]: { steps: NaN, kcal: -5, min: Infinity } }
  assert.deepEqual(core.credit(fresh({ hasWatch: true }), bad, NOON).gained, { steps: 0, kcal: 0, min: 0 })
})

test('without a Watch, walking still earns fishing time', () => {
  const day = { [TODAY]: { steps: 6_000, kcal: 0, min: 0 } }
  assert.equal(core.credit(fresh(), day, NOON).gained.min, 60)
  assert.equal(core.credit(fresh({ hasWatch: true }), day, NOON).gained.min, 0)
})

test('a timed workout pays by the clock, and Health does not pay for it again', () => {
  const s = core.startWorkout(fresh({ hasWatch: true }), 'run', NOON - 20 * 60_000), { save, gained } = core.finishWorkout(s, NOON)
  assert.deepEqual(gained, { steps: 3_200, kcal: 200, min: 20 })
  assert.equal(save.workout, null)
  assert.deepEqual(core.credit(save, { [TODAY]: { steps: 3_200, kcal: 200, min: 20 } }, NOON).gained, { steps: 0, kcal: 0, min: 0 })
})

test('one day has a ceiling, so nobody is nudged to overdo it', () => {
  const s = core.startWorkout(fresh(), 'gym', NOON - 11 * 3_600_000)
  assert.equal(core.finishWorkout(s, NOON).gained.min, 240)
})

test('no exercise, no fishing', () => {
  assert.equal(core.canCast(fresh({ bag: { worm: 5 } })), false)
  assert.equal(core.quickCast(fresh({ bag: { worm: 5 } }), Math.random).ok, false)
  assert.equal(core.buddyFish(fresh(), 1e9, Math.random).caught, null)
})

test('rods cost calories, bait costs steps, luck and buddies cost coins', () => {
  const s = fresh({ steps: 1_000, kcal: 1_000, coins: 1_000 })
  assert.deepEqual([core.buyRod(s).steps, core.buyRod(s).kcal, core.buyRod(s).coins], [1_000, 940, 1_000])
  assert.deepEqual([core.buyBait(s, 'worm', 10).steps, core.buyBait(s, 'worm', 10).kcal], [850, 1_000])
  assert.deepEqual([core.buyLuck(s).coins, core.buyBuddy(s).coins, core.buyBuddy(s).kcal], [850, 600, 1_000])
  const broke = fresh()
  for (const buy of [core.buyRod, core.buyLuck, core.buyBuddy, (x: core.Save) => core.buyBait(x, 'worm', 1)]) assert.equal(buy(broke), broke)
})

test('a cast uses one bait, and crumbs never run out', () => {
  assert.equal(core.castOff(fresh({ bag: { worm: 3 } }), false, () => 0.99).bag.worm, 2)
  assert.equal(core.baitLeft(core.castOff(fresh({ bait: 'crumb' }), false, () => 0.99)), Infinity)
})

test('odds add up to one, and better bait finds rarer fish', () => {
  const share = (s: core.Save, from: number) => core.oddsOf(s).slice(from).reduce((a, b) => a + b, 0)
  for (const b of BAITS) assert.ok(Math.abs(core.oddsOf(fresh({ bait: b.id })).reduce((a, x) => a + x, 0) - 1) < 1e-9)
  assert.ok(share(fresh({ bait: 'golden' }), 2) > share(fresh({ bait: 'worm' }), 2) * 2)
  assert.ok(share(fresh({ bait: 'cricket' }), 4) > share(fresh({ bait: 'golden' }), 4))
  assert.ok(share(fresh({ rods: 20, rod: 19 }), 3) > share(fresh(), 3) * 3)
})

test('catches follow the odds on show', () => {
  const s = fresh({ bait: 'shrimp', rods: 10, rod: 8 }), rng = core.seeded(7), N = 40_000, seen = Array(16).fill(0)
  for (let i = 0; i < N; i++) seen[core.rollCatch(s, rng, { noJunk: true }).tier]++
  core.oddsOf(s).forEach((p, t) => assert.ok(Math.abs(seen[t] / N - p) < 0.012, `tier ${t}: ${seen[t] / N} against ${p}`))
})

test('a broken save is refused or repaired, never trusted', () => {
  assert.equal(core.openSave(null), null)
  assert.equal(core.openSave({ v: 2 }), null)
  const s = core.openSave({ v: 1, rods: 999, rod: 999, coins: 'lots', place: 5, bait: 'plutonium', bag: { worm: -3 }, log: [1], dex: 4 })!
  assert.deepEqual([s.rods, s.rod, s.coins, s.place, s.bait, s.bag, s.log], [RODS.length, RODS.length - 1, 0, 0, 'worm', {}, []])
})
test('a real save survives a round trip', () => {
  let s = core.credit(core.newSave(), { [TODAY]: { steps: 9_000, kcal: 500, min: 40 } }, NOON).save
  s = core.land(core.buyBait(core.buyRod(s), 'shrimp', 10), core.rollCatch(s, core.seeded(3), { noJunk: true }))
  assert.deepEqual(core.openSave(JSON.parse(JSON.stringify(s))), s)
})

test('every goal can be reached and pays once', () => {
  const all = fresh({ caught: 1e6, perfects: 1e6, rods: 50, total: { steps: 1e7, kcal: 1e7, min: 1e7 }, dex: Object.fromEntries(DEX.map(d => [d.sprite.name, 1])) })
  const done = GOALS.reduce((s, g) => core.claimGoal(s, g.id), all)
  assert.equal(done.goals.length, GOALS.length)
  assert.equal(core.claimGoal(done, 'c1'), done)
  for (const g of GOALS) if (g.bait) assert.ok(BAITS.some(b => b.id === g.bait![0]))
})

test('places open with lifetime steps, not with the wallet', () => {
  assert.equal(core.goTo(fresh({ steps: 1e9 }), 1).place, 0)
  assert.equal(core.goTo(fresh({ total: { steps: PLACES[1]!.steps, kcal: 0, min: 0 } }), 1).place, 1)
})

/** A person with a slow thumb: reacts 0.18 s late and is a bit sloppy. */
export function playReel(tier: number, rod: number, hold: number, rng: core.Rng) {
  let r = newReel({ tier, control: core.controlOf(rod), power: core.powerOf(rod), hold, calm: 1 }), t = 0
  const seen: { at: number; fish: number; bar: number; speed: number }[] = []
  let isHeld = false
  while (reelEnd(r) === 'playing' && t < 60) {
    seen.push({ at: t, fish: r.fish, bar: r.bar, speed: r.speed })
    const old = seen.find(p => p.at >= t - 0.18)!
    isHeld = old.bar + old.speed * 0.35 < old.fish + (rng() - 0.5) * 0.1
    r = stepReel(r, 1 / 60, isHeld, rng); t += 1 / 60
  }
  return { end: reelEnd(r), t }
}
test('reeling is easy at first, tense later, and never endless', () => {
  const rng = core.seeded(11), run = (tier: number, rod: number, hold = 0.05) => { const all = Array.from({ length: 200 }, () => playReel(tier, rod, hold, rng)); return { wins: all.filter(x => x.end === 'landed').length / 200, time: all.reduce((a, x) => a + x.t, 0) / 200, longest: Math.max(...all.map(x => x.t)) } }
  const table = [0, 2, 4, 6, 9].map(t => ({ tier: t, starter: run(t, 0), fitting: run(t, Math.min(49, t * 5 + 2), 0.12) }))
  if (process.env.SHOW) console.dir(table, { depth: 4 })
  assert.ok(table[0]!.starter.wins > 0.9)
  for (const row of table) { assert.ok(row.fitting.wins > 0.6, `tier ${row.tier} with a fitting rod: ${row.fitting.wins}`); assert.ok(row.fitting.longest < 45) }
  const idle = Array.from({ length: 50 }, () => { let r = newReel({ tier: 2, control: 0.25, power: 1, hold: 0, calm: 1 }); for (let i = 0; i < 3600 && reelEnd(r) === 'playing'; i++) r = stepReel(r, 1 / 60, false, rng); return reelEnd(r) })
  assert.ok(idle.filter(e => e === 'lost').length > 45, 'doing nothing must lose the fish')
})
