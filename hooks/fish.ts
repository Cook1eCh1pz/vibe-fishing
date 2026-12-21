// What can be caught: tiers, species, finishes and the junk.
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

/** Past the last tier the ladder never ends: Singularity II, III and so on, ten times rarer each. */
export const tier = (i: number): Tier => {
  const known = TIERS[i]
  if (known) return known
  const extra = i - TIERS.length + 2
  return { name: `Singularity ${extra}`, color: CYCLE[extra % CYCLE.length]!, oneIn: 10_000_000 * 10 ** (extra - 1) }
}

export const SPECIES: string[][] = [
  ['Null Herring', 'Sardine Input', 'Typo Tetra', 'Minnow Viable Product', 'Lint Guppy', 'Todo Trout', 'Console Cod'],
  ['Async Anchovy', 'Boolean Bass', 'Copy-Pasta Carp', 'Semi-Koi-lon', 'Localhost Loach', 'Stack Snapper'],
  ['Regex Ray', 'Docker Dorado', 'Cache Catfish', 'Merge Mackerel', 'Vibe Tuna', 'Prompt Perch'],
  ['Recursive Eel', 'Works-On-My-Machine Marlin', 'Force-Push Pike', 'Friday Deploy Flounder', 'Tab Hoarder Tang'],
  ['Senior Sturgeon', 'Golden Retriever Augmented Fish', '10x Swordfish', 'Zero-Bug Barracuda'],
  ['Legacy Leviathan', 'Kernel Kraken', 'Tralalero Tuna-la', 'The Rubber Duckfish'],
  ['Halley\'s Codmet', 'Event Horizon Haddock', 'Dark Matter Manta', 'Space-Time Conturbotum'],
  ['Undefined Fish', 'F̶i̶s̶h̶', 'Fish Fish Fish', 'NaN-chovy'].map(s => s.replace(/[\u0300-\u036f]/g, '')),
  ['A Fish That Read The Docs', 'Fish Wearing A Smaller Fish', 'Your Manager (Fish)', 'Skibass Toilet'],
  ['The First Fish', 'The Last Commit', 'AGI (A Giant Ichthys)', 'Fish.'],
]

export const species = (t: number, pick: number): string => {
  const list = SPECIES[Math.min(t, SPECIES.length - 1)]!
  const name = list[Math.floor(pick * list.length)]!
  return t < SPECIES.length ? name : `${name} v${t - SPECIES.length + 2}`
}

export const JUNK = ['node_modules (4.2 GB)', 'A Single Token', 'An Orange Starburst Logo', 'Unread Terms Of Service', 'console.log("here")', 'Someone\'s .env File', 'A Wet Stack Trace', 'final_FINAL_v7.zip', 'Yesterday\'s Context Window', 'You\'re Absolutely Right!', 'An Em Dash', 'Half A Semicolon']

export const FINISHES = [
  { name: 'Void', times: 50, oneIn: 25_000, color: 0x8a5cff },
  { name: 'Hallucinated', times: 25, oneIn: 8_000, color: 0xff7ad9 },
  { name: 'Rainbow', times: 10, oneIn: 1_500, color: 0xff9d5c },
  { name: 'Glitched', times: 8, oneIn: 750, color: 0x2ef2c8 },
  { name: 'Golden', times: 5, oneIn: 250, color: 0xffc247 },
  { name: 'Cached', times: 3, oneIn: 100, color: 0x7fd1ff },
  { name: 'Shiny', times: 2, oneIn: 50, color: 0xffffff },
  { name: 'Wet', times: 1.5, oneIn: 20, color: 0x5aa9ff },
]
