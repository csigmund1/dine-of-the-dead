# Build Plan

The game is built in small steps. Each step depends only on finished steps.
Every step follows the cycle in [CLAUDE.md](../CLAUDE.md) (build → test →
refactor → retest → commit; the `build-step` skill has the checklist). A step is
not started until the one before it is solid.

## Progress

_Update this section when a step or sub-step is finished, and add a dated entry
to [build-log.md](build-log.md) (the full history of steps 0–12 and T1–T4 is
there)._

**Done:** steps 0–11 (the full loop: cook, stock, zombies arrive, are served,
pay and leave, plates go to the sink; hiring, levels, shop, expansion,
cookbook), and T1–T4 (the brain skill tree, 2026-12-15).

**Step 12, real art (mostly done):** palette and sprite scripts (12a); the
worker's idle, fidget, walk, walk-carry, place and stand-carry (12b; `cook` is
shelved, a cooking worker stands idle); four zombie looks (12c; first, blonde,
police officer, dentist); all furniture, turning all ways for chairs (12d);
dishes, plates and cookbook covers (12e); the backdrop: street, walls,
graveyard (12f). Still drawn in code (`src/game/placeholderArt.ts`): the floor
tiles, door mat, tile select/blocked overlays, turn arrows, the pot and the
fallback bowl; also the brain screen's icons and the bell button.

**Next:** the user's review of the skill tree (not reviewed yet), then step 13.
Open review items are in [TECH_DEBT.md](TECH_DEBT.md). The next
whole-codebase review is due after step 13.

## Steps

| #   | Step                                                                                  | Done when                                                                                                                                                                                                                                      |
| --- | ------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 0   | Project setup: Vite, TypeScript, Phaser 4, Vitest, Playwright, ESLint, Prettier       | Page loads in the browser; `npm run check` passes                                                                                                                                                                                              |
| 1   | Game clock and save data: fixed time steps, dev-mode time scale, save and load        | Same inputs give the same results; a save loads back identically; time scale is correct                                                                                                                                                        |
| 2   | Isometric 6×6 floor: grid ↔ screen conversion, camera, tile tapping                   | Conversion tests pass; screenshot looks right                                                                                                                                                                                                  |
| 3   | Placing stove, counter and tables: tile occupancy, depth sorting                      | Placement tests pass; nearer objects draw in front                                                                                                                                                                                             |
| 4   | One worker walking to a tile: pathfinding, 4 facings, placeholder sprite              | Path tests pass; worker walks around obstacles                                                                                                                                                                                                 |
| 5   | Cooking: tap stove → pay → worker walks over and stays → timer → pot to counter       | Coin math correct; worker busy for the whole cook; dev-mode timing correct                                                                                                                                                                     |
| 6   | Zombie customers: arrive, take a free table, wait until patience runs out, leave      | Arrival and patience tests pass                                                                                                                                                                                                                |
| 7   | Serving and payment: job priorities, serve, price + tip, clear plates — **full loop** | Tip and priority tests pass; one complete loop runs. Generalise jobs first: one "carry from A to B" task (deliver/serve/clear) and one loop where each free worker takes its best job by (priority, distance); items carry kind-specific state |
| 8   | Several workers and a hire button                                                     | Jobs split across workers correctly                                                                                                                                                                                                            |
| 9   | XP and levels: unlocks, brains awarded                                                | Level-curve tests pass                                                                                                                                                                                                                         |
| 10  | Shop, buying equipment, expanding the floor                                           | Expansion keeps existing items in place                                                                                                                                                                                                        |
| 11  | Cookbook screen                                                                       | Shows exactly what is unlocked                                                                                                                                                                                                                 |
| 12  | Real art: PixelLab sprites that pass the style check                                  | Visual check                                                                                                                                                                                                                                   |
| T1a | Skill tree rules: brain rewards, node table, buying, reset, save                      | Reward totals match the design table; the tree has 60 nodes costing 92; buying and reset tests pass; a save loads back identically                                                                                                             |
| T1b | Number bonuses: all small nodes and the medium nodes except Stacked Plates            | Each bonus has a test that shows it changes play (every handling node saves a tick, tip fractions add up); the whole tree gives the design's totals                                                                                            |
| T2  | The brain screen: web, node details, Buy, Reset, Brains button                        | Browser test buys a node and resets; screenshots look right on desktop and an upright phone                                                                                                                                                    |
| T3  | Stacked Plates, Simmer, Two Hands and Regulars, one sub-step each                     | Tests for each, including a reset while one is in use; whole-codebase review after this step                                                                                                                                                   |
| T4  | Dinner Bell: the active node, its button and cooldown                                 | Rush and cooldown tests pass; the cooldown survives a save and a reset; browser test rings it                                                                                                                                                  |
| 13  | Offline catch-up and the return summary                                               | Simulated 8-hour absence tests pass; a long gap between frames (background tab) is handled by catch-up, not by running every tick in one frame; route searches cached by layout (or an occupancy grid) so idle ticks stay cheap                |

Art can be made alongside the code from step 4 onward.

## After v1

Rare customers (with the skill tree's "???" node), more monster types, feeding
and dish records with passive upgrades (earmarked 2026-12-15, see
`docs/design.md`), offline bonuses in the skill tree, decor, burning and the
upgrade that prevents it, worker traits, iOS (Capacitor).
