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

- Before V4: split `src/sim/customers.ts` (about 350 lines): seating
  (`freeSeats`, `wayToSeat`, `seatsFromTheDoor`, `aSeatIsFree`, `isChairTaken`,
  `tableFaced`) to `seating.ts`; demand (`spareServings`, `unclaimedDishes`,
  `foodOnTheWay`) to `orders.ts`.
- V4: a zombie's look comes from its id (`customerSprite(id)`,
  `seatedHeadTop(id, …)`); make them take the `Customer` (kind first, then the
  hash), and update rendering.md's "looks are only drawn". `createCustomer` has
  5 positional parameters: use an options object when adding `kind`. `payment`
  should take the customer (the High Roller's tip). The VIP roll adds a
  `nextRandom` call: roll after the order, path and seat succeed, and expect
  seeded test expectations to move.
- V5: orders of more than one serving. `spareServings` takes 1 per zombie and
  `foodOnTheWay` assumes one serving per serve job; the Glutton's "a counter
  has at least 5 not yet ordered" is `throwOutSplit(...).thrown` (rename it,
  e.g. `unorderedOn`, and share it). The serve pickup uses the first counter
  with the dish (`counterWith`), which may hold fewer than N. `cargoParts` draws
  1 or 2 servings; `table.dirtyPlates += 1` is per zombie. `statusOverlay.ts`
  (about 300 lines) does five jobs: move `propLooks`/`cargoParts` to a
  `props.ts` and the payment floats to their own class.
- V6/V8: no sit-down hook and no message event. Pull the arriving → waiting
  code in `advance` into an `onSeated(state, customer, events)`; add a message
  `SimEvent` and a general `Hud.showMessage` (reuse `showLevelUp`'s banner).
- V8: `onTap` finds only items (tapping the Chef needs a customer under the
  pointer); waiting with a pot needs a stage or a `carrying` field.
  `RestaurantScene.ts` is about 440 lines: move its test probes to a probe
  class and the counter and cookbook openers to a small panel controller
  before adding more.
- `tests/e2e/worker.spec.ts` ("clicking furniture does not send the worker")
  waits 200 ms to check nothing happened; a negative check, so kept.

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
