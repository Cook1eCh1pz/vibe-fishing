# Brief: sprites for the fine grid

The user finds the current avatars too big and cluttered, wants everything in the scene smaller "without ruining the detail or the look", and dislikes how the small frog's head sits (`mini/a-frog.txt`: eyes like horns on a box, head pushed off the body). They like the ORIGINAL art in `characters/` (view `gallery.png`).

The game now draws pixels four times finer. One terminal cell covers **2x4 pixels, but can only show two colours and one block shape**: ▀ ▄ ▌ ▐, quarters ▖▗▘▝▙▛▜▟▚▞, bottom quarter ▂, bottom three quarters ▆, full █. Pixels are square. Anything that needs three colours in one 2x4 cell gets simplified, so draw WITH the grid:

- Columns pair up as 0-1, 2-3, ...; rows group as 0-3, 4-7, 8-11, 12-15. Think in those cells.
- Eyes: a dark 1x2 block (or 2x2) filling the top or bottom half of one cell column, with skin around it, one eye per cell, eyes in different cells. That gives a crisp ▖ or ▘. The eyes and mouth ARE the character; get them perfect first.
- Outlines 1 px and only where they help the silhouette on #0c0c0c; often a slightly darker shade at the edge is better than an outline, since an outline eats one of the two colours.
- Few colours, big clean shapes, no dither, no single stray pixels.
- The head sits centred over the body, wide and round, about 60% of the height. Small feet on the last row. Facing right.

## Avatars: `small-avatars/<same file name as in mini/>`
All eleven. **16 wide x 16 tall** (hats, ears and gills included). Same name, about and personality as `mini/`; look and proportions from `characters/`. Frames `idle`, `idle2` (breathing: a small bob or ear or tail move), `blink`. `anchor hand x,y`: near paw at the right edge, y between 10 and 12, opaque in every frame.

## Buddies: `small-buddies/<same file name as in buddies/>`
All twelve. **14 wide x 12 tall**; the last three up to 14 x 16. Smaller and simpler than the avatars. Bucket in the lower half, creature peeking out with clear eyes, tiny stick leaning LEFT. Same names, abouts and frames (`idle`, `idle2`, `blink`, `catch`), anchors `tip` and `reel`, and `fx` lines (halve sizes where needed).

## Tools, run from `art/`
- `node sprite.mjs check <files>` must pass.
- `node fine-view.mjs <out.png> <files> [--frame blink] [--scale 3] [--cols 6]` shows exactly what the terminal will show. THIS is what counts, not the raw pixels. Look at it with the Read tool, criticise, fix. At least three rounds, and once at `--scale 1`, which is about real size: is it still obvious who it is, and cute?
- Write only your own folder, plus scratch under `out/<your letter>/`. No git. Do not edit tools.
- Report under 100 words: done, best, weakest.
