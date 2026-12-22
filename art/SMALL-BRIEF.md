# Brief: small art for the game panel

The user said the characters were huge and asked for bucket buddies and 100 fish, drawn in the same style as the characters. Read BRIEF.md for the file format and craft, and view `gallery.png` for the taste: cosy, chunky, one clear idea, not too much going on.

In the game, characters, buddies and fish are drawn with a grain texture, one letter = one square pixel. In the menu they are shown at double size, so every pixel counts. Dark backgrounds only (#0c0c0c); outlines must stay visible on it: a dark tint of the local colour, not near-black. Near-black is fine for pupils and mouths.

## Avatars: `mini/<same file name as in characters/>`
The eleven small characters `characters/a-*.txt` and `characters/c-*.txt`, redrawn (not scaled down) at 12 wide x 12 tall, up to 14x14 when ears or a hood need it. Same name, about, palette and personality. Frames `idle`, `idle2`, `blink`. `anchor hand x,y`: the near paw at the right edge, about 4 px above the feet. Facing right. Head about 60% of the height.

## Buddies: `buddies/<nn>-<slug>.txt`, 01 to 12
A helper that sits in a bucket behind the player and fishes by itself. 12 wide x 12 tall (up to 14x16 for the last three). The bucket fills the lower half; the creature peeks out of it holding a tiny stick rod that leans LEFT. Frames `idle`, `idle2`, `blink`, `catch` (delighted, arms or rod up). They get fancier: 01 a worm in a dented tin pail ... 12 something ridiculous in a glowing royal bucket. Vary bucket AND creature. `name`, `about` (funny, under 60 characters). From 08 on you may add one or two calm `fx` lines (see `FX` in fx.mjs; sizes at half of what the rods use). Anchors: `tip` (end of its stick), `reel` (centre of the bucket).

## Fish: `fish/<tier 01-10>-<nn 01-10>-<slug>.txt`
Ten per tier, 100 in all, facing right. Lines: `name`, `about` (one funny line under 60 characters: vibe coding, internet or fishing humour), colours, `anchor mouth x,y`, frames `idle` and `idle2` (tail or fin flick). Heights even.

| Tier | Size, about | Feel |
|---|---|---|
| 01 Common | 10x6 | simple little fish, muted colours |
| 02 Uncommon | 11x6 | brighter, a pattern |
| 03 Rare | 12x8 | odd shapes: ray, seahorse, puffer, squid |
| 04 Epic | 14x8 | wears or carries one thing |
| 05 Legendary | 16x10 | gold-class show-offs |
| 06 Mythic | 18x10 | leviathans, krakens, monsters; one `fx` |
| 07 Cosmic | 18x12 | space fish; one or two `fx` |
| 08 Glitched | 18x12 | broken fish: wrong colours, missing parts; `glitch`, `cycle` |
| 09 Secret | 20x12 | absurd, brainrot-level, unexpected; one or two `fx` |
| 10 Singularity | 22x14 | the end: awe, or a perfect tiny joke; two `fx` |

Rules: every silhouette in a tier is different; not ten recoloured ovals. Vary body plan, tail, fins, eyes and expression; use non-fish sea life and fish-shaped objects too. No real brands, people, existing game items or characters. Use these existing names, in their tier, and invent the rest:

01 Null Herring, Sardine Input, Typo Tetra, Minnow Viable Product, Lint Guppy, Todo Trout, Console Cod
02 Async Anchovy, Boolean Bass, Copy-Pasta Carp, Semi-Koi-lon, Localhost Loach, Stack Snapper
03 Regex Ray, Docker Dorado, Cache Catfish, Merge Mackerel, Vibe Tuna, Prompt Perch
04 Recursive Eel, Works-On-My-Machine Marlin, Force-Push Pike, Friday Deploy Flounder, Tab Hoarder Tang
05 Senior Sturgeon, Golden Retriever Augmented Fish, 10x Swordfish, Zero-Bug Barracuda
06 Legacy Leviathan, Kernel Kraken, The Rubber Duckfish
07 Halley's Codmet, Event Horizon Haddock, Dark Matter Manta
08 Undefined Fish, Fish Fish Fish, NaN-chovy
09 A Fish That Read The Docs, Fish Wearing A Smaller Fish, Your Manager (Fish)
10 The First Fish, The Last Commit, AGI (A Giant Ichthys), Fish.

## Tools, run from `art/`
- `node sprite.mjs check <files>` must pass.
- `node sprite.mjs strip <out.png> <files> --steps 2 --scale 8 --bg "#0c0c0c"` draws one file per row with effects. `node sprite.mjs png <out.png> <files> --cols 5 --scale 8 --bg "#0c0c0c" [--frame idle2]` tiles them. Look with the Read tool, criticise honestly, fix. At least two rounds, also once at `--scale 3`.
- Write only your own files, plus previews and scripts under `out/<your letter>/`. No git. Do not edit the tools.
- Report under 120 words: what is done, the best, the weakest.
