# Build Plan

The game is built in small steps. Each step depends only on finished steps.

## The cycle for every step

1. **Build** the smallest version of the feature.
2. **Test** it: unit tests for rules in `src/sim`, and a browser check
   (Playwright smoke test or screenshot) for anything visual.
3. **Refactor**: checklist (duplication incl. earlier steps, dead code, names,
   file size, test gaps) plus `/simplify` on the step's changes. Every 3 steps,
   review the whole codebase.
4. **Retest**: the full suite (`npm run check`) must pass, so earlier features
   still work.
5. **Commit**, then move to the next step.

A step is not started until the one before it is solid.

## Progress

Steps 0–9 are done on branch `v1-build` (2026-12-06): the full loop runs
(cook, stock, zombies arrive, are served, pay, leave; plates go to the sink),
up to 4 workers can be hired, and XP raises the level, which grants brains,
recipes and worker slots. Next: **step 10**. The last whole-codebase
review was after step 7; the next is due after step 10.

Notes for later steps:

- Busy workers can still share a tile (e.g. two neighbouring stoves with one
  tile between them); only idle workers spread out (`isRoomFor` in
  `src/sim/occupancy.ts`). If it shows, prefer free tiles in `goBeside`.
- Levels are granted at the end of each tick (`reachLevels` in
  `src/sim/ledger.ts`): any XP source, offline catch-up included, only calls
  `gainXp`. Step 10's equipment and expansion unlocks go in `unlocksAt`
  (`src/sim/levels.ts`).
- Step 10 (shop): cooking is tied to the `stove` kind (`Stove`, `StoveJob`,
  `stoveId`, `canTakeOrder`). Before adding the oven, generalise to "stations"
  that share a cooking job. New item kinds add their starting state to
  `ITEM_DEFAULTS` in `src/sim/items.ts`.
- Step 10 (more sinks): `findSink` in `src/sim/jobs.ts` takes the first sink. Pick
  the nearest and keep it on the clear task (as deliver keeps `counterId`), with
  one dropoff finder shared by offering the job and walking to it.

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
| 12  | Offline catch-up and the return summary                                               | Simulated 8-hour absence tests pass; a long gap between frames (background tab) is handled by catch-up, not by running every tick in one frame; route searches cached by layout (or an occupancy grid) so idle ticks stay cheap                |
| 13  | Real art: PixelLab sprites that pass the style check                                  | Visual check                                                                                                                                                                                                                                   |

Art can be made alongside the code from step 4 onward.

## After v1

Rare customers, more monster types, the brains skill tree, decor, burning and
the upgrade that prevents it, worker traits, iOS (Capacitor).
