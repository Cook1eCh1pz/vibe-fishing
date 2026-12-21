# Vibe Fishing

An idle fishing game that lives above your Claude Code prompt. Type `/vibe-fishing`, and a small character fishes by itself while Claude works.

- **Your wallet is your tokens.** Every turn that finishes pays out the tokens it used. No real money, ever.
- **50 rods**, from a plain stick to pure light, with animated auras on the good ones.
- **Rarities that never run out**, eight finishes that multiply a fish's value, and a Fishdex to fill.
- **A buddy** keeps fishing, more slowly, while the panel is closed.
- **When Claude compacts its context**, a meteor shower brings a minute of better luck.

## Playing

`/vibe-fishing` opens the panel and puts it away; Esc also puts it away. With an empty prompt: `1` buys the next rod, `2` bait, `3` luck, `4` buddy, `5` changes character, `6` swaps rod.

It needs Claude Code in a terminal at least 50 columns wide. Try it with `claude --plugin-dir <this folder>`.

## Working on it

- `art/` holds the drawings as text files. After changing one, run `node tools/build-art.mjs`.
- `hooks/game.ts` has the rules, `hooks/scene.ts` the drawing, `hooks/register.tsx` the plugin.
- `node tools/preview.mjs out.html` shows real panel frames in a browser.
- `claude plugin validate .` and `claude plugin test .` check it.
- [DESIGN.md](DESIGN.md) explains the game design.

MIT licence.
