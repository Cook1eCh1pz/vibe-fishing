// What can be caught: tiers, finishes, junk, and the fish themselves from the drawings.
import { FISH } from './art-data.ts'
import type { Sprite } from './art-data.ts'

export type Tier = { name: string; color: number; oneIn: number }

export const TIERS: Tier[] = [
  { name: 'Common', color: 0x9aa3b2, oneIn: 1 },
  { name: 'Uncommon', color: 0x6fcf7c, oneIn: 4 },
  { name: 'Rare', color: 0x5aa9ff, oneIn: 16 },
  { name: 'Epic', color: 0xb57bff, oneIn: 64 },
  { name: 'Legendary', color: 0xffc247, oneIn: 256 },
  { name: 'Mythic', color: 0xff5d73, oneIn: 1_000 },
  { name: 'Cosmic', color: 0x7d8bff, oneIn: 10_000 },
  { name: 'Glitched', color: 0x2ef2c8, oneIn: 100_000 },
  { name: 'Secret', color: 0xff7ad9, oneIn: 1_000_000 },
  { name: 'Singularity', color: 0xfff4d6, oneIn: 10_000_000 },
]

const CYCLE = [0xfff4d6, 0xffc247, 0xff7ad9, 0x7d8bff, 0x2ef2c8]

/** Past the last tier the ladder never ends: Singularity 2, 3 and so on, ten times rarer each. */
export const tier = (i: number): Tier => {
  const known = TIERS[i]
  if (known) return known
  const extra = i - TIERS.length + 2
  return { name: `Singularity ${extra}`, color: CYCLE[extra % CYCLE.length]!, oneIn: 10_000_000 * 10 ** (extra - 1) }
}

const LAST = FISH.length - 1
export const DEX = FISH.flatMap((list, t) => list.map(sprite => ({ sprite, tier: t })))

export const species = (t: number, pick: number): string => {
  const list = FISH[Math.min(t, LAST)]!
  const { name } = list[Math.floor(pick * list.length)]!
  return t <= LAST ? name : `${name} v${t - LAST + 1}`
}

/** The drawing of a fish by its caught name; later versions of a fish shift through the rainbow. */
export const fishArt = (name: string): Sprite | null => {
  const [, base = name, version] = /^(.*) v(\d+)$/.exec(name) ?? []
  const found = DEX.find(d => d.sprite.name === name) ?? DEX.find(d => d.sprite.name === base)
  if (!found) return null
  return version && found.sprite.name !== name ? { ...found.sprite, fx: [{ type: 'hue', keys: '', every: 5, spread: 0.05 } as { type: string }, ...found.sprite.fx] } : found.sprite
}

export const JUNK = ['node_modules (4.2 GB)', 'A Single Token', 'An Orange Starburst Logo', 'Unread Terms Of Service', 'console.log("here")', 'Someone\'s .env File', 'A Wet Stack Trace', 'final_FINAL_v7.zip', 'Yesterday\'s Context Window', 'You\'re Absolutely Right!', 'An Em Dash', 'Half A Semicolon']

export const FINISHES = [
  { name: 'Void', times: 50, oneIn: 25_000 },
  { name: 'Hallucinated', times: 25, oneIn: 8_000 },
  { name: 'Rainbow', times: 10, oneIn: 1_500 },
  { name: 'Glitched', times: 8, oneIn: 750 },
  { name: 'Golden', times: 5, oneIn: 250 },
  { name: 'Cached', times: 3, oneIn: 100 },
  { name: 'Shiny', times: 2, oneIn: 50 },
  { name: 'Wet', times: 1.5, oneIn: 20 },
]
