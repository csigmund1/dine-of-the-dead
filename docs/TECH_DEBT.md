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

- The counter opener is still in `RestaurantScene.ts` (about 400
  lines after the probes moved, 2026-12-21). Move it to a small panel
  controller when the next step adds to the scene.
- `tests/e2e/worker.spec.ts` ("clicking furniture does not send the worker")
  waits 200 ms to check nothing happened; a negative check, so kept.

## From the whole-codebase review after V6 (2026-12-21)

- Sim modules with no test file of their own: `ledger`, `occupancy`, `orders`,
  `seating`, `tasks`, `walking`, `check`. They are covered through other suites;
  add focused unit tests the next time one of them changes.

## From the whole-codebase review after the core loop's step 6 (2026-12-29)

- `src/sim/customers.ts` is over 400 lines. How zombies are let in (`admitCustomer`, the arrival rates,
  `servedPerMinute`) could be a module of its own, `arrivals.ts`; do it with the next change to who comes.
- Placeholder art, drawn in code: the frenzy meter, its bubbles, the chef hats and the VIPs' window.
- The common zombies' 6 to 8 reskins are not made: 85 to 90% of zombies are Morty or Rottina.

## Sim

- `assignNearest` (`src/sim/jobs.ts`) ignores crowding, so a worker sent to a
  taken tile re-plans on its first step. If that shows, let the task own the
  tile it stands on (as `deliver` owns its counter).

## Tests

- `tests/e2e/zombie-sprite.spec.ts` ("zombie-high-roller (a VIP) walks in…") timed
  out once in the full parallel run (2026-12-21, a NE sit and eat missing); it passed
  6 of 6 alone: timing-sensitive under load.
- `tests/e2e/powers.spec.ts` ("with Stacked Plates a worker carries a pile from
  several tables") fails under parallel load, before V1 too (7 of 8 with 4
  workers on the pre-V1 commit; 4 of 4 pass serially): the poll for a pile of
  2 times out. Give it a longer timeout or run it at a higher `?speed`.

- `tests/e2e/zombie-sprite.spec.ts` ("zombie-wandering-chef (a VIP) walks in…") timed out
  once in the full parallel run (2026-12-21); 3 of 3 alone. Same cause as above.
  "zombie-sous-chef walks in…" did the same on 2026-12-25; 2 of 2 alone.
- `tests/e2e/shop.spec.ts` ("there are no doors and nothing slides") timed out once in the full parallel run
  (2026-12-25): each click gets 500 ms. 6 of 6 alone.

## Art pipeline

- In several zombie walks the feet still slide or the legs pass in one frame, and hands change shape a little.
  Cleaning up can't fix that: it needs newly drawn poses. The "Still not right" lists on the
  [full review page](art-reviews/full-sprite-review/index.html) name them per character.
- `node scripts/objects/cli.ts build` no longer reproduces the committed dishes: on
  2026-12-21 all 189 files (`art/final/dishes`, `public/assets/dishes`, `objects/served`)
  came out with different pixels. Find out which is right before running it again
  (the palette or the library may have changed since). HUD art has its own `hud` command.

- Consider packing all sprites into one atlas (frame names `<sprite>/<frame>`)
  instead of a sheet each (deferred from the 12a review).

## Balance (to judge by playing)

- A zombie's walk in from the street takes about 30 s and holds a seat in the
  count all that time: fewer customers per chair.
- If the Kitchen lobe crowds out the others, start Simmer later than half way
  (`docs/design.md`, "Balance, first look").

## The Wandering Chef (V8)

- Walking in, the Chef carries no pot in its hands: only its bubble shows it.
  Needs a pot prop for the walk.
- The Chef needs food on the counters to come in at all (a zombie orders when it
  sets off), so with an empty restaurant it does not come.

## Necronomicuisine art (V7)

- The Necronomicuisine has no cover: the bookcase draws a stand-in (`secretCoverArt` in
  `src/game/ui/bookcase/spineArt.ts`). Needs a PixelLab cover like the others, approved by the user.
- The ten secret dishes have no pictures: each is under a silver cover (`drawCloche` in
  `src/game/ui/dishPicture.ts`). Needs dish art.

## The bookcase (B1 to B5)

- Which parcels the player has looked at is not saved: after a reload a book still on sale hops
  with its New sticker once more, until the bookcase is opened.

## The brain screen (BR1 to BR4)

- The user's review of the skill tree is still open.
- `camera.ts` takes the pixel size from the bookcase's `caseLayout`; the scale could move to a place
  of its own.
- The browser tests time out in many places at once when the computer goes to sleep during a run
  (2026-12-23, on battery). Run them with `caffeinate -i npm run check`.

## The shop (S1 to S5)

- The wall, the counter and the catalogue's pages are drawn in code, beside PixelLab's art.
- `bookcaseView.ts` is the only file well past 500 lines (675): its drawing could move out, as in the
  brain and the shop.
- `tests/e2e/customers.spec.ts` ("with no one to serve it, a zombie sits…") failed once in the full
  parallel run (2026-12-25): at 20× speed the zombie was still "arriving" when the 5 s poll ended.
  Passed alone.
- With the computer busy (Spotlight indexing, load near 30), a different browser test failed in each
  full run that day: `worker-place.spec.ts` (a missed animation frame), `sprite-preview.spec.ts` (Chromium could not take a picture). All pass
  alone; `npx playwright test --workers=3` gets through. The same on 2026-12-26, with another worktree's
  browser tests running at the same time: let one finish before starting the other.

## The zombie scrapbook (Z1 to Z5)

- Settings may be hard to find behind a level jar.
- It loads all 18 zombies' sheets a second time (from the browser's cache) for one frame of each.

## The quest board (step 8 of the core loop)

- All its art is a placeholder drawn by code (`art/final/quests/draw.py`, `ui/quests/boardArt.ts`): Digby, his hat and
  the board are to be painted when the user comes back to the look.
- On small sideways phones Digby's portrait is so low that it shows only his eyes and nose.
- The XP balance was measured with a bot that plays better than a person; judge it by playing.

## The full-window screens (review of 2026-12-28)

- `questView.ts` (2027-01-01) sets them up by hand too, which makes five.

- `encyclopediaView.ts`, `shopView.ts`, `brainView.ts` and `bookcaseView.ts` each set up their canvas, dialog,
  spoken words, key listener and returning focus by hand. A small helper they hold would make a focus fix one
  change; it needs a step of its own, because closing and focus order are easy to break.
- The cookbook and the scrapbook each have their own dashed line and page ink colours.
