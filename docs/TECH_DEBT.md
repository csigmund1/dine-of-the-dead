# Tech debt and deferred work

Known issues in the code that are not bugs in play, and work put off on
purpose. Add an item when you defer something; remove it when it is done.
Product ideas belong in [future-work.md](future-work.md), not here.

## From the whole-codebase review after T3 (2026-12-15)

- `src/game/scenes/RestaurantScene.ts` is over 400 lines: move the browser-test
  probes and `syncItems` out of it.
- Move the destination lookups (`findCounter`, `counterWith`, `findSink`, …) out
  of `src/sim/tasks.ts`.
- Give the e2e tests one typed handle to the scene instead of repeating the
  `getScene('Restaurant') as RestaurantScene` lookup in `tests/e2e/helpers.ts`.
- Depth layers are scattered: `OVERLAY_DEPTH` lives in `itemEditor.ts`, and the
  order bubbles borrow `OVERLAY_DEPTH / 2` from it. A small table of layers
  (floor, world, bubbles, dragged, overlay) next to `FLOOR_DEPTH` in `iso.ts`
  would keep them in one place (from V2's `/simplify`, 2026-12-20).

## From the whole-codebase review after V3 (2026-12-20)

Mostly preparation for the next VIP steps; do each with the step named.

- V6/V8: no sit-down hook and no message event. Pull the arriving → waiting
  code in `advance` into an `onSeated(state, customer, events)`; add a message
  `SimEvent` and a general `Hud.showMessage` (reuse `showLevelUp`'s banner).
- The counter and cookbook openers are still in `RestaurantScene.ts` (about 400
  lines after the probes moved, 2026-12-21). Move them to a small panel
  controller when the next step adds to the scene.
- `tests/e2e/worker.spec.ts` ("clicking furniture does not send the worker")
  waits 200 ms to check nothing happened; a negative check, so kept.

## From the whole-codebase review after V6 (2026-12-21)

- `src/game/ui/hud.css` is 663 lines. Move the cookbook rules (`book-*`,
  `cookbook-*`, `dish-*`, `recipe-*`) into a `cookbook.css` the cookbook view imports.
- `cookbookView.ts`: `coverView` and `secretCoverView` each build the same open
  button. Extract it when a third kind of cover appears.
- Sim modules with no test file of their own: `ledger`, `occupancy`, `orders`,
  `seating`, `tasks`, `walking`, `check`. They are covered through other suites;
  add focused unit tests the next time one of them changes.

## Sim

- `assignNearest` (`src/sim/jobs.ts`) ignores crowding, so a worker sent to a
  taken tile re-plans on its first step. If that shows, let the task own the
  tile it stands on (as `deliver` owns its counter).
- Step 13 must make idle ticks cheap: cache route searches by layout, or keep an
  occupancy grid (in the step's "Done when").

## Tests

- `tests/e2e/zombie-sprite.spec.ts` ("a zombie walks in, sits on its chair
  behind the backrest…") failed once in the full parallel `npm run check`
  (2026-12-20) and passed 3 times alone: timing-sensitive under load.
- `tests/e2e/zombie-sprite.spec.ts` ("zombie-high-roller (a VIP) walks in…") timed
  out once in the full parallel run (2026-12-21, a NE sit and eat missing); it passed
  6 of 6 alone. The same kind of timing as the item above.
- `tests/e2e/powers.spec.ts` ("with Stacked Plates a worker carries a pile from
  several tables") fails under parallel load, before V1 too (7 of 8 with 4
  workers on the pre-V1 commit; 4 of 4 pass serially): the poll for a pile of
  2 times out. Give it a longer timeout or run it at a higher `?speed`.

## Art pipeline

- `sprites:pack` merges into the old `public/assets/sprites/index.json`, so a
  sprite removed from `art/sprites.json` leaves its files and entry behind.
  Derive the index from the manifest if that bites.
- Consider packing all sprites into one atlas (frame names `<sprite>/<frame>`)
  instead of a sheet each (deferred from the 12a review).

## Balance (to judge by playing)

- A zombie's walk in from the street takes about 30 s and holds a seat in the
  count all that time: fewer customers per chair.
- If the Kitchen lobe crowds out the others, start Simmer later than half way
  (`docs/design.md`, "Balance, first look").

## The Wandering Chef (V8)

- Its look: `art/sprites/zombie-wandering-chef-drafts` is a draft, not packed or
  in `VIP_SPRITES`, so the Chef is drawn in an ordinary zombie's look. Needs the
  user's approval, then a pack and a `VIP_SPRITES` entry.
- Walking in, the Chef carries no pot in its hands: only its bubble shows it.
  Needs a pot prop for the walk.
- The Chef needs food on the counters to come in at all (a zombie orders when it
  sets off), so with an empty restaurant it does not come.

## Necronomicuisine art (V7)

- The Necronomicuisine has no cover: a plain panel with its name (`hud.css`
  `.book-placeholder`). Needs a PixelLab cover like the others, approved by the user.
- The ten secret dishes have no pictures: a found one shows a plate emoji in its
  frame (`secretRow` in `cookbookView.ts`). Needs dish art, made when the Chef can
  bring them (V8).
