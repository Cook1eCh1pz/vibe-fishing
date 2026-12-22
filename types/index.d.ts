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
  v: 2
  wallet: number
  /** Tokens spent on real work in any session since the plugin was added. Only ever grows. */
  worked: number
  caught: number
  /** From catching fish; unlocks avatars. */
  xp: number
  /** How many rods are owned, always the cheapest ones first; `rod` is the one in hand. */
  rods: number
  rod: number
  avatar: number
  buddies: number
  buddy: number
  bait: number
  luck: number
  lastAt: number
  buddyAt: number
  meteorUntil: number
  /** Meteors and good catches saved up while the panel was closed. */
  meteors: number
  treats: number
  dex: Record<string, number>
  log: Catch[]
}

/** What the row of buttons shows. The pictures are repainted without a redraw. */
export type Bar = { section: number | null; action: string | null; canAct: boolean }

declare module 'claude-code' {
  interface PluginState {
    'vibe-fishing': { isOpen: boolean; bar: Shaped<Bar> }
  }
}
