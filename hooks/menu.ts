// The menu as data: its sections, and what one item of a section says and does. Nothing here draws.
import type { Save } from '../types'
import { AVATARS, BUDDIES, ICONS, RODS, SMALL_RODS } from './art-data.ts'
import type { Sprite } from './art-data.ts'
import { DEX, TIERS } from './fish.ts'
import { avatarLevel, buddyPaceOf, buddyPrice, buyBuddy, buyRod, buyUpgrade, levelOf, paceOf, rodPrice, short, upgradePrice, wearAvatar, xpFor } from './game.ts'

export type Item = {
  sprite: Sprite
  /** A half-size drawing, for things too big to show twice. */
  small?: Sprite
  title: string
  color: number
  about: string
  /** One or two short facts. */
  lines: string[]
  /** What Enter does, or null when there is nothing to do. */
  action: string | null
  canAct: boolean
  act: (s: Save) => Save
  /** Not owned or seen yet: only the shadow is shown. */
  isShadow: boolean
  /** Rods and icons are drawn solid, creatures with grain. */
  isGrain: boolean
}

export type Section = { name: string; count: number; start: (s: Save) => number; item: (s: Save, i: number, now: number) => Item }

const same = (s: Save) => s
const ago = (ms: number) => `${(ms / 1000).toFixed(ms < 20_000 ? 1 : 0)}s`
const WHITE = 0xdcdee8

export const SECTIONS: Section[] = [
  {
    name: 'Rods', count: RODS.length, start: s => s.rod,
    item: (s, i) => {
      const sprite = RODS[i]!, t = TIERS[Math.floor(i / 5)]!, price = rodPrice(i), isNext = i === s.rods, isOwned = i < s.rods
      return {
        sprite, small: SMALL_RODS[i]!, title: sprite.name, color: t.color, about: sprite.about, isShadow: i > s.rods, isGrain: false,
        lines: [t.name, isOwned ? (i === s.rod ? 'In your hands' : 'Yours') : `${short(price)} tokens`],
        action: isOwned ? (i === s.rod ? null : 'Use') : isNext ? 'Buy' : null,
        canAct: isOwned ? i !== s.rod : isNext && s.wallet >= price,
        act: isOwned ? x => ({ ...x, rod: i }) : isNext ? x => (x.rods === i ? buyRod(x) : x) : same,
      }
    },
  },
  {
    name: 'Avatars', count: AVATARS.length, start: s => s.avatar,
    item: (s, i) => {
      const sprite = AVATARS[i]!, need = avatarLevel(i), level = levelOf(s.xp), isOpen = level >= need
      return {
        sprite, title: sprite.name, color: isOpen ? WHITE : 0x8a90a4, about: sprite.about, isShadow: !isOpen, isGrain: true,
        lines: isOpen ? [i === s.avatar ? 'This is you' : 'Unlocked'] : [`Unlocks at level ${need}`, `You are level ${level}. Catch fish to grow`],
        action: isOpen && i !== s.avatar ? 'Wear' : null, canAct: isOpen && i !== s.avatar, act: x => wearAvatar(x, i),
      }
    },
  },
  {
    name: 'Buddies', count: BUDDIES.length, start: s => s.buddy,
    item: (s, i) => {
      const sprite = BUDDIES[i]!, price = buddyPrice(i), isOwned = i < s.buddies, isNext = i === s.buddies
      const pace = ago(buddyPaceOf({ ...s, buddies: Math.max(s.buddies, i + 1) }))
      return {
        sprite, title: sprite.name, color: WHITE, about: sprite.about, isShadow: i > s.buddies, isGrain: true,
        lines: [isOwned ? (i === s.buddy ? 'In the bucket behind you' : 'Yours') : `${short(price)} tokens`, isOwned ? `Your buddies catch one every ${pace}` : `Speeds buddies up to one every ${pace}`],
        action: isOwned ? (i === s.buddy ? null : 'Use') : isNext ? 'Buy' : null,
        canAct: isOwned ? i !== s.buddy : isNext && s.wallet >= price,
        act: isOwned ? x => ({ ...x, buddy: i }) : isNext ? x => (x.buddies === i ? buyBuddy(x) : x) : same,
      }
    },
  },
  {
    name: 'Upgrades', count: 2, start: () => 0,
    item: (s, i, now) => {
      const kind = i === 0 ? 'bait' : 'luck', sprite = ICONS[kind]!, price = upgradePrice(s, kind), after = { ...s, [kind]: s[kind] + 1 }
      return {
        sprite, title: `${sprite.name} level ${s[kind]}`, color: WHITE, about: sprite.about, isShadow: false, isGrain: true,
        lines: [kind === 'bait' ? `A bite every ${ago(paceOf(s, now))}, then ${ago(paceOf(after, now))}` : '12% more luck, for good', `${short(price)} tokens`],
        action: 'Buy', canAct: s.wallet >= price, act: x => buyUpgrade(x, kind),
      }
    },
  },
  {
    name: 'Fishdex', count: DEX.length, start: s => Math.max(0, DEX.findIndex(d => d.sprite.name === s.log.find(c => c.tier >= 0)?.name)),
    item: (s, i) => {
      const { sprite, tier: t } = DEX[i]!, times = s.dex[sprite.name] ?? 0, known = DEX.filter(d => s.dex[d.sprite.name]).length
      return {
        sprite, title: times ? sprite.name : '???', color: TIERS[t]!.color, about: times ? sprite.about : 'Not caught yet.', isShadow: !times, isGrain: true,
        lines: [`${TIERS[t]!.name}, 1 in ${short(TIERS[t]!.oneIn)}`, times ? `Caught ${short(times)}` : `${known} of ${DEX.length} found`],
        action: null, canAct: false, act: same,
      }
    },
  },
]

export const levelBar = (xp: number) => {
  const level = levelOf(xp), from = xpFor(level), to = xpFor(level + 1)
  return { level, share: Math.min(1, Math.max(0, (xp - from) / (to - from))) }
}
