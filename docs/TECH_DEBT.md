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

## Art pipeline

- `sprites:pack` merges into the old `public/assets/sprites/index.json`, so a
  sprite removed from `art/sprites.json` leaves its files and entry behind.
  Derive the index from the manifest if that bites.
- Consider packing all sprites into one atlas (frame names `<sprite>/<frame>`)
  instead of a sheet each (deferred from the 12a review).

## Balance (to judge by playing)

- A zombie's walk in from the street takes about 30 s and holds its seat all
  that time: fewer customers per chair.
- If the Kitchen lobe crowds out the others, start Simmer later than half way
  (`docs/design.md`, "Balance, first look").
