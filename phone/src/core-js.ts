// The door for the native app: JSON in, JSON out, no DOM. Runs in JavaScriptCore inside the app and its widget.
import { RODS } from '../../hooks/art-data.ts'
import { tier } from '../../hooks/fish.ts'
import * as core from './core.ts'
import type { Catch, Days, Save } from './core.ts'
import { baitOf } from './data.ts'
import { hexOf, newBuf } from './pixels.ts'
import { paintScene } from './scene.ts'

const read = (json: string): Save => core.openSave(JSON.parse(json)) ?? core.newSave()
export const colorOf = (t: number) => (t < 0 ? '#a08a6c' : hexOf(tier(t).color))
const brief = (c: Catch | null | undefined) => c ? { name: core.label(c), tierName: c.tier < 0 ? 'Junk' : tier(c.tier).name, color: colorOf(c.tier), value: c.value, isNew: c.isNew } : null

export const newSave = () => JSON.stringify(core.newSave())
export const credit = (save: string, days: string, now: number) => JSON.stringify(core.credit(read(save), JSON.parse(days) as Days, now))
export const quickCast = (save: string, _now: number, seed: number) => { const r = core.quickCast(read(save), core.seeded(seed)); return JSON.stringify({ ...r, catch: brief(r.catch) }) }
export function widget(save: string, now: number, w: number, h: number, _seed: number) {
  const s = read(save), b = newBuf(w, h), left = core.baitLeft(s), canCast = s.ms >= core.QUICK_CAST_MS && core.canCast(s)
  paintScene(b, { now, shore: h - 17, place: s.place, avatar: s.avatar, rod: s.rod, buddy: s.buddies ? s.buddy : null, act: { kind: canCast ? 'wait' : 'idle' } })
  let px = ''
  for (let i = 0; i < b.px.length; i += 4) px += ((b.px[i]! << 16) | (b.px[i + 1]! << 8) | b.px[i + 2]!).toString(16).padStart(6, '0')
  return JSON.stringify({
    w, h, px, steps: s.steps, kcal: s.kcal, minutes: Math.floor(s.ms / 60_000), coins: s.coins, level: core.levelOf(s.xp),
    stepsText: core.short(s.steps), kcalText: core.short(s.kcal), coinsText: core.short(s.coins),
    bait: { name: baitOf(s.bait).name, count: Number.isFinite(left) ? left : -1 }, rod: RODS[s.rod]!.name, last: brief(s.log[0]), canCast,
    hint: s.workout ? 'Finish your workout' : s.ms < core.QUICK_CAST_MS ? 'Move to earn fishing time' : left <= 0 ? 'Out of bait' : '',
  })
}
