// Plays the game at full speed with the panel open and no paydays: node tools/pace.mjs
import { DEX } from '../hooks/fish.ts'
import { buddyPaceOf, buyBuddy, buyRod, buyUpgrade, fish, levelOf, newSave, paceOf } from '../hooks/game.ts'
let now = 1e12, s = newSave(now), seen = 0
const start = now, hours = () => ((now - start) / 3.6e6).toFixed(1).padStart(6)
while (s.rods < 50 && now - start < 1e9) {
  now = Math.max(now, Math.min(s.lastAt + paceOf(s, now), s.buddyAt + buddyPaceOf(s)) + 1)
  s = fish(s, now, Math.random).save
  s = buyBuddy(buyUpgrade(buyUpgrade(buyRod(s), 'bait'), 'luck'))
  if (s.rods >= seen + 5) { seen = s.rods; console.log(`${hours()} h: rod ${s.rods}, buddy ${s.buddies}, level ${levelOf(s.xp)}, fishdex ${DEX.filter(d => s.dex[d.sprite.name]).length}/${DEX.length}`) }
}
