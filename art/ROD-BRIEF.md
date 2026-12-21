# Rod brief: 50 rods, each better than the last

Read BRIEF.md for the pixel file format, and fx.mjs (`FX` lists every effect and its options). The user loves the first rods: view `out/rod-dark.png`. They dislike things with "too much going on". So: ONE clear idea per rod, readable at small size, carried by the reel, tip and shaft shape. Effects support the idea; they never bury the rod.

## Ladder
| Slots | Tier | Effects budget |
|---|---|---|
| 01-05 | Common | none |
| 06-10 | Uncommon | none, or one slow `shimmer` |
| 11-15 | Rare | one gentle effect |
| 16-20 | Epic | soft glow plus one effect |
| 21-25 | Legendary | gold-class: glow, shimmer, one signature effect |
| 26-30 | Mythic | glow plus two effects; the silhouette gets bold |
| 31-35 | Cosmic | space and physics; orbiting or drifting parts |
| 36-40 | Glitched | broken reality: `glitch`, `cycle`, wrong colours, missing chunks |
| 41-45 | Secret | absurd jokes and forbidden objects, startling effects |
| 46-50 | Singularity | the end of the ladder; each must look unmistakably better than everything before it, up to rod 50, the best thing in the game |

Taken: 01 plain default, 02 Just A Stick, 03 Bamboo Pole, 04 Old Reliable, 05 Weekend Blue, 06 Rubber Ducky, 11 Sugar Rush, 16 Reef Whisperer, 17 The Prompt, 21 Golden Token, 31 Event Horizon.

## Rules
- File `rods/<nn>-<slug>.txt`: name, about (one funny line, under 60 characters, vibe-coding or internet humour, no real brands or people), colours, anchors, `fx` lines, then frames `idle` and `bend`, same canvas size.
- Canvas 32x28 for tiers up to Legendary; up to 40x34 from Mythic. Height even. The rod rises from lower left to upper right with a drooping tip. No fishing line.
- Anchors: `grip` (centre of the handle, 6 px from the left and about 5 px above the bottom, handle 2-3 px thick, with 6 px of free handle around it so a small character's fist fits), `tip`, `tipbend`, and `reel` (centre of the reel).
- Do not reuse one shaft for every rod. Vary curve, thickness, segments, reel shape and tip. A row of your rods as black silhouettes must be tellable apart. It must still read as a fishing rod: handle, reel, tapering shaft, drooping tip.
- Effects line example: `fx orbit colors=#ffc857,#6fd8f5 at=reel radius=9 every=3`. Glow size 2-3 and power 0.3-0.6 is plenty. Loops should feel calm, not strobing: no full-rod flashing faster than every 1.5 s.
- Original designs only: no existing game items, characters or logos.
- Look at your work with the Read tool: `node sprite.mjs rods <out.png> <files> --bg "#0c0c0c"` for the drawing and `node sprite.mjs strip <out.png> <files>` for effects over time (also `--frame bend`). At least three honest rounds. Redraw weak ones.
- Write only your own slots and previews named `out/<your letter>-*.png`. Keep scripts in `out/<your letter>/`. Do not edit sprite.mjs, fx.mjs, other files, or git. If an effect is missing, work with what exists and mention it in your report.
- Done when `node sprite.mjs check <your files>` passes and you would be proud of each rod.
- Report under 150 words: one line per rod, the strongest, the weakest, and missing effects.
