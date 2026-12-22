// Makes a character smaller for the scene without redrawing it: leaves out rows and columns that say little.
// Every pixel that stays is an original one, and faces are left alone.
/** What to leave out: [rows, columns]. Avatars lose body rows and a bit of arm, buddies only rows of their bucket. */
const CUTS = {
  'Captain Frost': [[9, 10], [10]], 'Clover': [[9, 10], [10]], 'Rex Ception': [[9, 10], [10]],
  'Mochi': [[9, 10], [7, 12]], 'Mister Bun': [[9, 10], [6, 9]], 'Marmalade': [[8, 10], [10]], 'Bobber': [[9, 10], [6, 10]],
  'Bandit': [[9, 10], [5, 10]], 'Cathode': [[9, 10], [10]], 'Debug Duck': [[8, 9], [10]], 'Zombie Process': [[8, 9], [4, 10]], 'Log Shroom': [[9, 10], [10]],
  'Bait Intern': [[7, 10], []], 'Pinch Request': [[8, 10], []], 'Scrum Hamster': [[9, 10], []], 'Multi-Thread': [[8, 10], []], 'Cold Start': [[8, 9], []],
  'Tech Debt': [[7, 10], []], 'Daemon': [[8, 9], []], 'First Contact': [[8, 10], []], 'Hoarder': [[9, 11], []], 'Series A': [[9, 11], []], 'His Royal Fishness': [[9, 11, 12, 14], []],
}
export function trim(sprite) {
  const [rows, columns] = CUTS[sprite.name] ?? [[], []], kept = cuts => (_, i) => !cuts.includes(i), before = (cuts, at) => cuts.filter(c => c < at).length
  return {
    ...sprite,
    frames: Object.fromEntries(Object.entries(sprite.frames).map(([k, f]) => [k, f.filter(kept(rows)).map(row => [...row].filter(kept(columns)).join(''))])),
    anchors: Object.fromEntries(Object.entries(sprite.anchors).map(([k, p]) => [k, { x: p.x - before(columns, p.x), y: p.y - before(rows, p.y) }])),
  }
}
