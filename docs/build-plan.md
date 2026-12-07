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

Steps 0–11 are done on branch `v1-build` (2026-12-06): the full loop runs
(cook, stock, zombies arrive, are served, pay, leave; plates go to the sink),
up to 4 workers can be hired, XP raises the level (brains, recipes, worker
slots, shop items, bigger floors), and the shop sells equipment, including
the oven, and floor expansions. The Cookbook button lists every recipe:
known ones with their stats, locked ones with their level. The whole-codebase
review after step 10 is done. Step 12 (real art; swapped with offline
catch-up, now step 13, on 2026-12-06) is under way: 12a (palette in
`art/palette.hex`, sprite snap/check/pack scripts in `scripts/sprites/`) is
done. The art scale is now **48 px** (48×24 floor tiles, 48×48 character
frames; chosen 2026-12-06, see `docs/art-style.md`), and the worker's look is
approved. 12b is under way: the game runs at the 48 px scale (tiles 48×24;
placeholder figures and props drawn with 2 px pixels, blocks and the door
redrawn larger); the palette is revised to 35 colours; and the worker's still
idle, 1 px breath fidget and 8-frame looping walk are packed and **approved
by the user (2026-12-07)**, after a first idle and walk were rejected for
jerky walk loops and a bouncy idle. The dev page `/sprites.html` previews
packed animations. 12b part 3 is done: the game loads the packed sheets and
draws the worker with its real sprite (walk while moving, still idle with a
random fidget every 3–8 s); everything else is still placeholder.
`walk-carry` is **approved and wired in (2026-12-07)**: 8 frames per
direction, the approved walk's legs under still arms held in front (PixelLab
edits of one frame per direction composited onto the walk,
`art/tools/composite-carry.cjs`); a worker walks with it while carrying, and the
carried prop sits at its hands. `cook` is shelved (user, 2026-12-07): a
cooking worker stands idle at the stove for now; every try so far is in
`docs/handoff-worker-animations.md`. Next: `place` (PixelLab, ask before
spending generations; start from `docs/handoff-place-and-pause.md`) and the ~1 s pause at every pick-up and drop-off (user's
request, 2026-12-07), then **12c**, the zombie (see the step-12 notes below). The next whole-codebase review is due after step 13.

Step 13 (offline catch-up and the return summary) was built on its own branch
while step 12 continued (2026-12-07), to be merged after it. Time now comes
from the wall clock (`Session.update(Date.now())`), so a background tab or a
closed page is caught up by `catchUp` (`src/sim/offline.ts`) and a "Welcome
back" panel shows the summary; route searches use a furniture grid cached per
layout (`layoutGrid` in `src/sim/occupancy.ts`).

Notes for later steps:

- From the walk-carry review (2026-12-07): a worker standing still while
  carrying shows `idle` (hands at its sides) with the load still at walk-carry
  hand height (`CARRY_HEIGHT`); settle that with `place` and the handling
  pause, ideally by giving each pose its own hand position read by both
  `WorkerFigures` and `StatusOverlay`. `sprites:pack` merges into the old
  `index.json`, so a sprite removed from `art/sprites.json` leaves its files
  and entry behind (an empty draft is already left out); derive the index from
  the manifest if that ever bites.

- Offline (step 13): `catchUp` is the only way the game skips time. A gap of
  up to `EXACT_CATCH_UP_MS` runs every tick; a longer one winds down with the
  door closed, then sells counter food at `offlineServingsPerMs` and cooks
  every queued dish (finished pots stay on their stations). Its result ends
  with an `away` SimEvent carrying the summary; payments during the wind-down
  are not passed on (the zombies are gone). The level used for the arrival
  rate is the one at the start of the absence. Anything that changes what a
  restaurant can serve (new monster types, decor) should feed
  `offlineServingsPerMs`. The level-up banners shown on return sit on top of
  the summary panel until they fade.

- Workers on a job head for a tile beside it that no other worker is on or
  heading for (`goBeside` in `src/sim/tasks.ts`); they share a tile only when
  there is no other. Idle workers spread out (`spreadOut` in `jobs.ts`). Job
  assignment (`assignNearest`) still ignores crowding, so a worker sent to a
  taken tile re-plans on its first step; if that shows, let the task own the
  tile it stands on (as `deliver` owns its counter).
- Levels are granted at the end of each tick (`reachLevels` in
  `src/sim/ledger.ts`): any XP source, offline catch-up included, only calls
  `gainXp`. What each level unlocks is listed by `unlocksAt`
  (`src/sim/levels.ts`) from the tables in `recipes.ts` and `catalog.ts`.
- Placing or moving furniture may not cut anything off from the door: every
  item keeps a reachable tile beside it and everyone on the floor a way out
  (`canPlaceAt` in `src/sim/layout.ts`). Edit mode hides arrows and tints a
  drag red where a move would do that.
- Check/act pairs (`cookCheck`/`startCooking`, `hireCheck`/`hireWorker`,
  `buyCheck`/`buyItem`, `expandCheck`/`expandFloor`) share the `Check` type
  (`src/sim/check.ts`): the check returns what the action needs. New actions
  should follow the same shape.
- The cookbook (`cookbook` in `src/sim/cookbook.ts`) reads
  `state.knownRecipes`, not the level, so recipes taught another way later
  (rare customers) show up without changes. Locked recipes show as "???";
  with real art (step 12) their picture should be a silhouette of the dish.
- Step 12 (real art) starts from placeholders. All art is made at runtime in
  `src/game/placeholderArt.ts` (`TEX` keys, `itemTexture`, `itemOriginY`,
  `itemTopY`, `DOOR`) from pixel grids in `src/game/pixels.ts`. Needing art:
  floor tiles, door mat, door; tile select/blocked overlays and the move
  arrow; zombie (front/back, mirrored for the other facings in
  `src/game/walkerView.ts`, walking faked with `walkBob`); pot, bowl and dirty
  plate (`src/game/statusOverlay.ts`); stove, oven, counter, table, chair,
  sink; and a picture per recipe for the cookbook (silhouette when locked).
  The palette and the snap/check/pack scripts exist (12a; how to use them is
  in `docs/art-style.md`, "Sprite pipeline").
  The game runs at the 48 px scale (`TILE_W = 48`, `TILE_H = 24` in
  `src/game/iso.ts`). The world-px offsets for props, bars and seats
  (`statusOverlay.ts`, `walkerView.ts`, `itemEditor.ts`) were scaled by eye for
  the placeholders. Rechecked against the real worker in 12b part 3:
  `HEAD_HEIGHT` is 44 and `CARRY_HEIGHT` 16 (walk-carry holds the hands 16–19 px
  above the feet; the load draws behind a worker walking away, `carriedDepth`); `SEAT_SINK` and the bar gaps only concern zombies and
  furniture, so recheck them in 12c/12d. `itemEditor.ts` offsets are per tile,
  not per figure. The 10×10 floor is about 480 px
  wide: on a phone it no longer fits at 1×, and the player pans (`view.pan`).
  The palette: the
  32-colour one doesn't hold the 48 px worker's skin and apron (see
  `docs/art-style.md`); propose about 40 colours and get the user's OK. The
  approved worker is PixelLab character
  `c57af13b-408d-480f-8681-850819d2c1c8`; animate it (template `breathing-idle`
  4 frames, `walking` 6 frames, 1 generation per direction each) rather than
  generating a new one. 6 of the 40 trial generations are spent (three test
  workers at 32, 48 and 64 px).
  Wiring (12b part 3, done): `RestaurantScene.preload` calls `loadSprites`
  (`src/game/spriteArt.ts`: index.json, then one atlas per sprite; Phaser
  reads each frame's `anchor` as its origin), and `createSpriteAnimations`
  makes a Phaser animation per index entry (key `<sprite>:<key>`, e.g.
  `worker:walk-se`; `fidget` plays once, the rest loop). `WorkerFigures`
  (`src/game/workerFigures.ts`) draws the workers; `choosePose`
  (`src/game/pose.ts`) picks walk/walk-carry/idle/fidget, with the fidget's
  randomness in the game only; the zombie will reuse `choosePose` in 12c. Animations
  play at real speed, not the dev time scale. Walkers are drawn between sim
  ticks (`Motion` in `src/game/motion.ts`): the sim moves them once per
  100 ms tick, so drawing them straight from the sim made them jump about 7 px
  a few times a second. Anything drawn on or over a walker must use
  `motion.drawn(state, walker)` (position, feet, depth, moving), not
  `walker.pos`. For 12c (from the 12b review):
  generalise `WorkerFigures` into a figures class taking the sprite name,
  facing table and walkers, rather than copying it for the zombie; have the
  packer write a `loop` flag per animation (from `art/sprites.json`) instead
  of the `PLAY_ONCE` name set in `spriteIndex.ts` (the zombie's `eat`, the
  worker's `place`); and retune `HEAD_HEIGHT` for the real zombie (it is set
  to the worker's 44). PixelLab is on a trial plan (40 generations, plus a
  small daily bonus): `create_character` v3 at ≤90 px costs 2, and only
  `mode: "pro"` (10+) takes our `palette`, so prefer v3 and `sprites:snap`.
  `reduce_colors` (0.1) can quantize frames onto `art/palette.png`.
  `sprites:pack` writes `public/assets/sprites/index.json` (types in
  `src/game/spriteIndex.ts`): load animations from it. The dev page
  `/sprites.html` (`src/preview/`) plays every packed animation for review.
  Deferred from the 12a review: once
  furniture, tiles and props arrive (12d/12e), consider packing all sprites
  into one atlas (frame names `<sprite>/<frame>`) instead of a sheet each.
  Sub-steps: 12a palette and scripts (done), 12b
  48 px scale, palette and worker, 12c zombie, 12d floor, door and furniture, 12e props, overlays and
  cookbook pictures. Keep placeholders for anything not yet replaced. Browser
  tests click by screen position, so watch anchors and origins.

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
| 13  | Offline catch-up and the return summary                                               | Simulated 8-hour absence tests pass; a long gap between frames (background tab) is handled by catch-up, not by running every tick in one frame; route searches cached by layout (or an occupancy grid) so idle ticks stay cheap                |

Art can be made alongside the code from step 4 onward.

## After v1

Rare customers, more monster types, the brains skill tree, decor, burning and
the upgrade that prevents it, worker traits, iOS (Capacitor).
