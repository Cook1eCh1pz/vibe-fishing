import assert from 'node:assert/strict'
import { test } from 'node:test'
import { RODS } from '../../hooks/art-data.ts'
import { DEX } from '../../hooks/fish.ts'
import * as core from '../src/core.ts'
import { BAITS, GOALS, PLACES } from '../src/data.ts'

const MIN = 60_000, NOON = new Date(2026, 11, 25, 12).getTime(), TODAY = '2026-12-25'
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

test('a clock left running stops after three hours, and a day has a ceiling', () => {
  assert.equal(core.finishWorkout(core.startWorkout(fresh(), 'gym', NOON - 11 * 3_600_000), NOON).gained.min, 180)
  assert.equal(core.credit(fresh({ hasWatch: true }), { [TODAY]: { steps: 90_000, kcal: 9_000, min: 900 } }, NOON).gained.min, 240)
})

test('Health seeing a timed workout before it is finished does not pay it twice', () => {
  let s = core.credit(fresh({ hasWatch: true }), { [TODAY]: { steps: 0, kcal: 50, min: 10 } }, NOON).save
  s = core.startWorkout(s, 'gym', NOON)
  s = core.credit(s, { [TODAY]: { steps: 0, kcal: 200, min: 40 } }, NOON + 30 * MIN).save
  assert.equal(core.finishWorkout(s, NOON + 30 * MIN).gained.min, 0)
  assert.equal(s.total.min, 40)
})
test('a workout across midnight is split between the days', () => {
  const night = new Date(2026, 11, 25, 23, 30).getTime(), end = night + 60 * MIN
  const { save, gained } = core.finishWorkout(core.startWorkout(fresh({ hasWatch: true }), 'gym', night), end)
  assert.equal(gained.min, 60)
  assert.deepEqual([save.days['2026-12-25']!.min, save.days['2026-12-26']!.min], [30, 30])
  assert.equal(core.credit(save, { '2026-12-25': { steps: 0, kcal: 0, min: 30 }, '2026-12-26': { steps: 0, kcal: 0, min: 30 } }, end).gained.min, 0)
})
test('without a Watch, gym and walking add up in either order', () => {
  const walk = { [TODAY]: { steps: 5_000, kcal: 0, min: 0 } }, gym = (s: core.Save) => core.finishWorkout(core.startWorkout(s, 'gym', NOON), NOON + 60 * MIN).save
  assert.equal(core.credit(gym(fresh()), walk, NOON + 61 * MIN).save.total.min, 110)
  assert.equal(gym(core.credit(fresh(), walk, NOON).save).total.min, 110)
  assert.equal(core.credit(gym(core.credit(fresh(), walk, NOON).save), walk, NOON + 61 * MIN).gained.min, 0)
})
test("yesterday's clipboard is not today's walk", () => {
  const e = { steps: 8_123, kcal: 400, min: 30 }, once = core.creditPasted(fresh({ hasWatch: true }), e, NOON)!
  assert.equal(once.gained.steps, 8_123)
  assert.equal(core.creditPasted(once.save, e, NOON + 24 * 60 * MIN), null)
  assert.equal(core.creditPasted(once.save, e, NOON + MIN)!.gained.steps, 0)
  assert.equal(core.creditPasted(once.save, { ...e, steps: 300 }, NOON + 24 * 60 * MIN)!.gained.steps, 300)
})
test('Health pays from the day the game began, and switching the Watch setting does not reopen old days', () => {
  const week = Object.fromEntries([19, 20, 21, 22, 23, 24, 25].map(d => [`2026-12-${d}`, { steps: 7_000, kcal: 300, min: 5 }]))
  const s = core.credit(core.setWatch(fresh(), true, NOON), week, NOON)
  assert.equal(s.gained.steps, 7_000)
  assert.equal(core.credit(core.setWatch(s.save, false, NOON), week, NOON).gained.min, 65)
})

const angler = (over: Partial<core.Save> = {}) => fresh({ ms: 30 * MIN, bag: { worm: 1_000 }, seed: 7, ...over })
const HOUR = 60 * MIN
test('no exercise, no fishing: without energy nothing starts, however long you wait', () => {
  const s = fresh({ bag: { worm: 5 }, buddies: 3 })
  assert.equal(core.startFishing(s, NOON), s)
  assert.equal(core.advance(s, NOON + 1_000 * HOUR).save, s)
})
test('energy unused is energy kept', () => assert.equal(core.advance(angler(), NOON + 9 * HOUR).save.ms, 30 * MIN))
test('30 minutes of energy is 30 minutes of fishing, closed or open, and then it stops', () => {
  const s = core.startFishing(angler(), NOON), closed = core.advance(s, NOON + 9 * HOUR)
  assert.deepEqual([closed.save.ms, closed.save.fishing, closed.save.used], [0, null, 30 * MIN])
  assert.ok(closed.save.caught > 60 && closed.save.caught < 160, `${closed.save.caught} fish`)
  assert.ok(closed.bites.every(b => b.at <= NOON + 30 * MIN))
  let open = s
  for (let t = NOON; t <= NOON + 31 * MIN; t += 777) open = core.advance(open, t).save
  assert.deepEqual({ ...open, rev: 0 }, { ...closed.save, rev: 0 }, 'watching changes nothing')
})
test('new energy is not spent on hours that have already passed', () => {
  const s = core.advance(core.startFishing(angler(), NOON), NOON + 5 * HOUR).save, fed = core.credit({ ...s, hasWatch: true }, { [TODAY]: { steps: 0, kcal: 0, min: 20 } }, NOON + 5 * HOUR).save
  assert.equal(core.advance(fed, NOON + 6 * HOUR).save.ms, 20 * MIN)
})
test('the very first bite always lands', () => { for (let seed = 0; seed < 200; seed++) assert.ok(core.advance(core.startFishing(angler({ seed }), NOON), NOON + 20_000).bites[0]!.caught!.tier >= 0) })
test('stopping keeps the rest', () => {
  const at = NOON + 10 * MIN, s = core.stopFishing(core.advance(core.startFishing(angler(), NOON), at).save, at)
  assert.ok(Math.abs(s.ms - 20 * MIN) < 5)
  assert.equal(core.advance(s, at + HOUR).save, s)
})
test('when the good bait runs out he goes on with crumbs', () => {
  const s = core.advance(core.startFishing(angler({ bag: { worm: 3 } }), NOON), NOON + HOUR).save
  assert.deepEqual([s.bait, s.bag.worm], ['crumb', 0])
  assert.ok(s.caught > 20)
})
test('buddies fish while you do, and only then', () => {
  const bites = core.advance(core.startFishing(angler({ buddies: 5 }), NOON), NOON + 9 * HOUR).bites.filter(b => b.who === 'buddy')
  assert.equal(bites.length, Math.floor(30 * MIN / core.buddyPace(5)))
})
test('better rods and stickier bait land more bites', () => {
  assert.ok(core.chanceOf(angler({ rods: 50, rod: 49 })) > core.chanceOf(angler()))
  assert.ok(core.chanceOf(angler({ bait: 'sock' })) > core.chanceOf(angler()) + 0.2)
})
test('a clock set back does not break or refund anything', () => {
  const s = core.advance(core.startFishing(angler(), NOON), NOON + 5 * MIN).save
  assert.ok(core.advance(s, NOON - HOUR).save.ms <= s.ms)
  assert.ok(core.energyLeft(s, NOON - HOUR) <= s.ms)
})
test('a week away is worked out quickly', () => {
  const t = performance.now(), s = core.advance(core.startFishing(angler({ ms: 28 * HOUR, buddies: 11, rods: 50, rod: 49, bait: 'preworkout', bag: { preworkout: 1e6 } }), NOON), NOON + 168 * HOUR).save
  assert.ok(s.caught > 10_000 && performance.now() - t < 1_500, `${s.caught} fish in ${Math.round(performance.now() - t)} ms`)
})

test('rods cost calories, bait costs steps, luck and buddies cost coins', () => {
  const s = fresh({ steps: 1_000, kcal: 1_000, coins: 1_000 })
  assert.deepEqual([core.buyRod(s).steps, core.buyRod(s).kcal, core.buyRod(s).coins], [1_000, 940, 1_000])
  assert.deepEqual([core.buyBait(s, 'worm', 10).steps, core.buyBait(s, 'worm', 10).kcal], [850, 1_000])
  assert.deepEqual([core.buyLuck(s).coins, core.buyBuddy(s).coins, core.buyBuddy(s).kcal], [850, 600, 1_000])
  const broke = fresh()
  for (const buy of [core.buyRod, core.buyLuck, core.buyBuddy, (x: core.Save) => core.buyBait(x, 'worm', 1)]) assert.equal(buy(broke), broke)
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
  assert.equal(core.openSave({ v: 1, place: 9, total: { steps: 9e9 } })!.place, PLACES.length - 1)
  assert.deepEqual([s.rods, s.rod, s.coins, s.place, s.bait, s.bag, s.log], [RODS.length, RODS.length - 1, 0, 0, 'worm', {}, []])
})
test('a real save survives a round trip', () => {
  let s = core.credit(core.newSave(), { [TODAY]: { steps: 9_000, kcal: 500, min: 40 } }, NOON).save
  s = core.advance(core.startFishing(core.buyBait(core.buyRod(s), 'shrimp', 10), NOON), NOON + 5 * MIN).save
  assert.deepEqual(core.openSave(JSON.parse(JSON.stringify(s))), s)
})

test('every goal can be reached and pays once', () => {
  const all = fresh({ caught: 1e6, used: 1e9, rods: 50, total: { steps: 1e7, kcal: 1e7, min: 1e7 }, dex: Object.fromEntries(DEX.map(d => [d.sprite.name, 1])) })
  const done = GOALS.reduce((s, g) => core.claimGoal(s, g.id), all)
  assert.equal(done.goals.length, GOALS.length)
  assert.equal(core.claimGoal(done, 'c1'), done)
  for (const g of GOALS) if (g.bait) assert.ok(BAITS.some(b => b.id === g.bait![0]))
})

test('places open with lifetime steps, not with the wallet', () => {
  assert.equal(core.goTo(fresh({ steps: 1e9 }), 1).place, 0)
  assert.equal(core.goTo(fresh({ total: { steps: PLACES[1]!.steps, kcal: 0, min: 0 } }), 1).place, 1)
})

