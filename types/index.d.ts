export type Catch = {
  name: string
  /** Index into the tiers; -1 is junk. */
  tier: number
  finish: string | null
  size: number
  value: number
  isNew: boolean
}

export type Save = {
  v: 1
  wallet: number
  /** Tokens earned from real work, ever. */
  worked: number
  caught: number
  /** How many rods are owned, always the cheapest ones first. */
  rods: number
  rod: number
  character: number
  bait: number
  luck: number
  buddy: number
  lastAt: number
  meteorUntil: number
  /** Meteors and good catches saved up while the panel was closed. */
  meteors: number
  treats: number
  dex: Record<string, number>
  log: Catch[]
}

/** What the buttons under the scene need; the scene itself is repainted without a redraw. */
export type Shop = { rod: string | null; bait: string; luck: string; buddy: string; canBuy: [boolean, boolean, boolean, boolean] }

declare module 'claude-code' {
  interface PluginState {
    'vibe-fishing': { isOpen: boolean; shop: Shaped<Shop> | null }
  }
}
