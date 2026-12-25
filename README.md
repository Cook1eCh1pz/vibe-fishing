# Vibe Fishing

An idle fishing game that lives above your Claude Code prompt. Type `/vibe-fishing`, and a small character fishes by itself while Claude works.

![A polar bear in a yellow rain hat fishing at night beside a worm in a bucket](docs/scene.png)

**On a phone?** [Touch Bass](phone/README.md) is the same fish in a game you can only play by exercising: steps buy bait, calories buy rods, and workouts are fishing time.

## Install

Type this in Claude Code (2.1.275 or later):

```
/plugin install vibe-fishing --marketplace Cook1eCh1pz/vibe-fishing
```

Answer `y` to add the marketplace, choose a scope, then type `/vibe-fishing`.

## What is in it

- **Your wallet is your tokens.** Every turn in every session pays out the tokens it used, from the day you add the plugin. No real money, ever.
- **92 fish** in ten rarities that never run out, eight finishes that multiply a fish's value, and a Fishdex to fill.
- **50 rods**, from a plain pole to pure light, with animated auras on the good ones.
- **Avatars** unlock as you level up. You level up by catching fish.
- **Buddies** sit in a bucket behind you and fish on their own, even while the panel is closed.
- **A living sky**: twinkling stars, seven moons that glint on the water, clouds, aurora, and rain that makes fish bite faster.
- **When Claude compacts its context**, a meteor shower brings a minute of better luck.

## Playing

`/vibe-fishing` opens the panel. `1` opens the menu, `0` closes the panel, and both can be clicked.

In the menu, `1` to `5` pick a section, the left and right arrows browse, Enter or `6` buys or equips, and Esc goes back. The menu only uses the arrows and Enter while your prompt is empty.

It needs a terminal at least 64 columns wide. About 120 columns and a tall window look best. It only draws in the terminal.

## What it reads and stores

- After each turn it reads how many tokens the turn used, and whether the turn finished. It never reads your messages or Claude's.
- It checks whether your prompt box is empty before it uses the arrows or Enter. It does not keep or send what you type.
- Your save (wallet, catches, rods and so on) stays on your computer, in Claude Code's own plugin storage.
- It has no network access, runs no programs and opens no files. It never uses your Claude usage: buying things only spends the in-game wallet.

## Working on it

Try a copy from disk with `claude --plugin-dir <this folder>`.

- `art/` holds the drawings as text files. After changing one, run `node tools/build-art.mjs`, then `node art/catalog.mjs` for a page of all of them.
- `art/fine.mjs` turns pixels into characters, eight pixels to a cell. `node art/fine-view.mjs out.png <sprites>` shows what a terminal will show for fish and rods.
- `art/trim.mjs` makes avatars and buddies smaller in the scene by leaving out rows and columns; the drawings in `art/mini` and `art/buddies` stay as they are, and the menu shows them whole.
- `hooks/game.ts` has the rules, `hooks/menu.ts` the menu, `hooks/scene.ts` and `hooks/sky.ts` the drawing, `hooks/register.tsx` the plugin.
- `node tools/preview.mjs out.html scene` (or `menu`) shows real panel frames in a browser. `node tools/pace.mjs` plays through the prices.
- `claude plugin validate .` and `claude plugin test .` check it.
- `phone/` is Touch Bass. It reads the drawings from `hooks/art-data.ts`, and the plugin does not use anything in it.
- [DESIGN.md](DESIGN.md) explains the game design.

[MIT licence](LICENSE). An independent fan project, not made or endorsed by Anthropic.
