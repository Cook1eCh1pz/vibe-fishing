# Art brief

Goal: characters and rods for "vibe fishing", a cosy, slightly silly idle fishing game inside a terminal. Cool yet simple. The user rejected a stickman and anything that feels like a text RPG.

## Medium
Pixel art in text files. One letter is one square pixel; two stacked pixels share a terminal cell. True colour, `.` is transparent. The game paints its own dusk-blue sky and teal water behind the art, but the art must also read on #0C0C0C and #FAFAFA.

    name Tide Cat
    about One line of personality
    color o #3a2436
    anchor hand 17,16
    anchor hat 9,2
    frame idle
    ....oo....
    frame blink
    ....oo....

- `color <char> <#rrggbb>`: every letter used must be declared.
- Every frame has the same width and height; the height is even; the feet touch the last row.
- Tool, run from the `art` folder: `node sprite.mjs check <files>`, `node sprite.mjs png <out.png> <characters...> [--rod <file>] [--frame blink] [--bg #fafafa] [--scale 12] [--cols 3]`, `node sprite.mjs rods <out.png> <rods...>`.
- PNG is your eyes. Render, open it with the Read tool, criticise it honestly, fix it, and repeat at least three rounds. Also render at `--scale 3`, which is near the real size.
- Generating pixels with a small script (ellipses, mirrored halves, then hand edits) is fine; the text files are what counts. Keep scripts in your scratch directory.

## Craft
1. The silhouette alone must identify the character. Each one has a different head shape.
2. Big head (55-65% of the height), tiny body, stubby feet. Chunky, not thin.
3. Eyes dark, low on the head, at least 3 px apart, 1x2 or 2x2 or 2x3; white glint only on bigger eyes. Personality lives in eyes and mouth: deadpan, sleepy, smug, delighted.
4. 6-12 colours. Each material has base, shadow and one highlight. Light comes from the top left; shadows shift to blue or purple, highlights to yellow.
5. Outline in a dark tint of the local colour, never pure black. No stray pixels, no jagged curves, no identity in 1 px details.
6. Characters face right or three-quarters right and are clearly holding something: a near arm reaches forward and `hand` is the pixel of the paw or fist that closes around the rod, near the right edge, at chest height, opaque in every frame.
7. `hat` is the top centre of the head, where a hat would sit.
8. Original designs only. Do not copy WEBFISHING, Pokemon, Anthropic's Clawd or any other existing character.
