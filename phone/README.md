# Touch Bass

An idle fishing game for iPhone that runs on exercise. It uses the fish, rods, avatars and buddies of [Vibe Fishing](../README.md).

| You do | You get | It buys |
|---|---|---|
| Walk | 1 step per step | Bait: 12 kinds, for rarer fish, faster bites or a better catch chance |
| Burn active calories | 1 per calorie | Rods: 50, each luckier, faster and surer than the last, most with a perk |
| Exercise | 1 minute of fishing energy per minute | Fishing itself |
| Catch fish | Coins | Luck and buddies |

Tap **Use Fishing Energy** and he fishes by himself, with the game open or closed, until the energy is used up or you stop him. No energy, no fishing, and buddies share yours. There are no streaks, and a day stops paying at 40,000 steps, 2,500 calories or 240 minutes, so there is no reason to overdo it.

## Two ways to play

**Web app.** Open the site in Safari, tap Share, then Add to Home Screen. It works offline. A web page may not read Apple Health, so exercise comes in one of two ways, both under Move:

- Start a workout. The clock runs with the phone locked and pays when you finish.
- Make the `Touch Bass` Shortcut once, following the steps in the game. It copies today's totals from Health, and Claim reads them.

**iPhone app** (`ios/`). Reads Apple Health by itself and has Home Screen and Lock Screen widgets, which start and stop fishing too. See [ios/README.md](ios/README.md) for installing it.

The two keep separate games. You, then Copy save, moves one to the other.

## Working on it

```
npm ci
npm test                          # the rules and the Health text
npm run build                     # dist/ (the site and core.js) and touch-bass.html (everything in one file)
python3 tests/play.py shots       # a bot plays the build on five phone sizes; needs Playwright
node --experimental-strip-types tools/pace.ts 7500 380 30    # a year of play at so many steps, calories and minutes a day
node --experimental-strip-types tools/preview.ts .           # every place as a picture
```

- `src/core.ts` holds the rules as pure functions of a save. `advance` works out every bite up to a moment from a seed in the save, so watching, coming back later and the widget all see the same catches; `src/data.ts` the bait, places, perks and goals.
- `src/scene.ts` draws the fishing spot into plain pixels, so the page and the native widget share it.
- `src/ui.ts` has the screens and `src/main.ts` the loop.
- `src/core-js.ts` is what the native app calls. It is JSON in and JSON out.
- Bait and icons are drawn in `art/`. Everything else comes from the repository's own `art/`.

Your save stays on your phone. The game makes no network requests after it has loaded.
