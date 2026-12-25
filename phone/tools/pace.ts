// Plays a year of an ordinary life and prints how the game unfolds: node --experimental-strip-types tools/pace.ts [steps] [kcal] [minutes]
import * as core from '../src/core.ts'
import { BAITS, GOALS, PLACES } from '../src/data.ts'
const [steps = 7_500, kcal = 380, min = 30] = process.argv.slice(2).map(Number)
const rng = core.seeded(5), start = new Date(2026, 0, 1, 20).getTime()
let s = core.setWatch(core.newSave(), true, start)
for (let d = 1; d <= 365; d++) {
  const now = start + d * 86_400_000, f = 0.5 + rng(), isRest = d % 7 === 0
  s = core.credit(s, { [core.dayOf(now)]: { steps: Math.round(steps * f), kcal: Math.round(kcal * f), min: isRest ? 0 : Math.round(min * f * 7 / 6) } }, now).save
  while (s.kcal >= core.rodPrice(s.rods) && s.rods < 50) s = core.buyRod(s)
  for (const g of GOALS) s = core.claimGoal(s, g.id)
  while (s.coins >= Math.min(core.luckPrice(s), s.buddies < 11 ? core.buddyPrice(s.buddies) : Infinity)) s = s.buddies < 11 && core.buddyPrice(s.buddies) <= core.luckPrice(s) ? core.buyBuddy(s) : core.buyLuck(s)
  s = core.goTo(s, PLACES.filter(p => s.total.steps >= p.steps).length - 1)
  const bites = Math.floor(s.ms / core.paceOf({ ...s, bait: 'worm' })) || 1, want = [...BAITS].reverse().find(b => b.steps * bites <= s.steps)!
  if (want.steps) s = core.useBait(core.buyBait(s, want.id, bites), want.id)
  const minutes = Math.round(s.ms / 60_000), had = s.caught
  s = core.advance(core.startFishing(s, now), now + 23 * 3_600_000).save
  const n = s.caught - had
  if ([1, 2, 3, 7, 14, 30, 60, 90, 120, 180, 270, 365].includes(d)) console.log(`day ${String(d).padStart(3)}  energy ${String(minutes).padStart(3)}m  fish ${String(n).padStart(3)}  rods ${s.rods}  buddies ${s.buddies}  luck +${s.luck}  level ${core.levelOf(s.xp)}  dex ${core.knownFish(s)}/92  best tier ${Math.max(...s.log.map(c => c.tier))}  bait ${want.id}  place ${s.place}  goals ${s.goals.length}  coins ${core.short(s.coins)}`)
}
