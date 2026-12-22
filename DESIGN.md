# Vibe fishing: game design, version 1

An idle fishing panel inside Claude Code, opened with `/vibe-fishing`. It rolls up above the prompt, says whether Claude is working, and Esc puts it away. Feel: a Roblox "brainrot" game (nothing to manage, silly names, huge numbers, always one more thing to unlock) with WEBFISHING's charm.

## Decided with the user
- Currency is tokens already spent on real work. Real money is never involved.
- Prices are expensive: millions and billions.
- Never ending: fish, rarities and rods scale for ever.
- Small, cosy characters. One idea each, not too much going on. Java the mug is cut.
- The plain thin rod is the default. Rods are the main thing to chase, with animated auras on the better ones.
- Water is a concept, not a requirement: places can be anything that holds fish.
- Version 1 may be rough; it exists to show what feels wrong.

## The loop
1. The character fishes by itself. A catch lands every so often with no input.
2. Each catch is a reveal: species x finish x size. Rarity decides colour and fuss.
3. Fish sell by themselves for tokens. New ones go in the Fishdex first.
4. Buy the next rod, bait, luck or buddy. The next goal is always on screen.
5. Closed or away, a buddy keeps fishing more slowly, worked out from elapsed time.
6. "New Waters" (rebirth) trades rods and wallet for a permanent multiplier. Optional; the Fishdex is kept.

## Rarity (rods and fish share it)
| Tier | Fish odds, first guess |
|---|---|
| Common | most catches |
| Uncommon | 1 in 4 |
| Rare | 1 in 16 |
| Epic | 1 in 64 |
| Legendary | 1 in 256 |
| Mythic | 1 in 1K |
| Cosmic | 1 in 10K |
| Glitched | 1 in 100K |
| Secret | 1 in 1M |
| Singularity | 1 in 10M |

After that: Singularity II, III and so on, ten times rarer each time, with colours generated from the number. Odds are always shown.

## Finishes (one per fish, multiplies value)
Wet 1.5x, Shiny 2x, Cached 3x, Golden 5x, Glitched 8x, Rainbow 10x, Hallucinated 25x, Void 50x.

## Vibe-coding events
- Context compaction: the meteor. A short burst of rare fish.
- A long turn finishing: a guaranteed good catch.
- Tests failing or passing, a commit, a rate limit: small themed events. To decide.

## Prices, first guess
Rod 2 costs 500K tokens and each rod costs 1.3 times the one before; rod 50 is about 150B. For scale, December 2026 usage on this machine was about 1.2B tokens, mostly cached re-reads.

## Fairness rules
- No streaks, countdowns, timed exclusives, fake near misses, or losing fish.
- Closing the game never costs anything. Events wait until the player is back.
- Never suggest spending more tokens to progress.

## Chosen so far, easy to change
- One wallet for all sessions, starting at 0. Every token counts, cached re-reads included, paid at the end of each turn.
- Look: fine pixels (2 across, 4 down in a cell), dotted auras, sky and sea, grain on enlarged pictures. Avatars and buddies are drawn in big square pixels, two to a cell, because a smaller pixel has to share its colour with its neighbours and the faces fall apart. They get smaller by losing rows and columns instead, picked by hand in `art/trim.mjs` so no face is cut; a new character needs a line there. Scale: avatar and buddy about 10 by 10 big pixels, nothing leaping out of the sea wider than 14. The scene is 96 columns wide at most.
- Avatars come from levels, never from tokens. Rods, buddies and upgrades cost tokens.
- The sky follows the clock: weather changes every 4 minutes, the moon every 10. Only rain changes the game (fish bite faster).
- Simulated pace with the panel open and no paydays: about 100 hours to own all 50 rods (`tools/pace.mjs`).
- Not built yet: New Waters (rebirth), rod perks, more places to fish.
