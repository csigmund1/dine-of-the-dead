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
`docs/handoff-worker-animations.md`. `place` and `stand-carry` are
**approved (2026-12-07)** and wired in with the handling pause (12b-place,
2026-12-07): `place` is 7 frames per
direction from `stand-carry` (feet planted, hands held in front) bending to set
the load down and back up to idle; pick-up plays it backwards and ends on
`stand-carry`, then walk-carry. `stand-carry` is walk-carry's torso and arms on
idle's head and legs (`art/tools/make-stand-carry.cjs`); the frames between are
PixelLab `animate_with_skeleton_v3` poses from idle, cleaned by
`art/tools/fix-pickup.cjs`. The handling pause (user's request, 2026-12-07):
at every pick-up and drop-off the worker stands for one run of `place`
(`HANDLING_MS`, 875 ms of sim time, 9 ticks) and the load changes hands when
the hands reach the counter (`HANDOVER_MS`); `worker.handling` says which
and how far (save version 12). The game shows the frame of `place` the
handling has reached (forwards to put down, backwards to pick up), and the
carried prop follows the hands. The pause is frame-based for now (the user may
switch to a set time later). Next (user, 2026-12-07): the objects first, **12d** furniture then **12e** props, before 12c the zombie; see `docs/handoff-objects.md`. PixelLab is now on a paid plan (2000 generations).
**12d furniture art is wired in (2026-12-07):** the user chose the steel
stove (B of three tries); the oven, counter, sink, table and chair were made
in its style (PixelLab front view, then `rotate_image` for two isometric
views; recipe in `docs/pixellab-notes.md`). The game draws them from the packed
`furniture` sprite (`src/game/furnitureArt.ts`: frame per kind and facing, and
`ITEM_TOP`, each item's top height); the placeholder blocks are gone. Items
now have a `facing` (`colPlus` = SE view, `rowPlus` = SW view; save version
13); the user wants both views usable. Every item faces `rowPlus` for now:
**12d-turn is done (2026-12-07):** in Edit mode a turn arrow (↻) floats
above the selected item (user's request, replacing a top-bar Turn button);
tapping it switches the item between its two facings
(`turnItem` in `src/sim/items.ts`; facing is only looks, so anything may turn
any time). **Reworked (user, 2026-12-07):** the move arrows are gone
(furniture moves only by dragging), and the ↻ is replaced by two curved arrows
round the item's foot, left and right, drawn like the user's sketch
(`turnArrowPixels` in `src/game/pixels.ts`). Left turns the item clockwise as
seen from above (`turnItem(state, id, way)`, `turnCheck`), right
counterclockwise; an arrow shows only if that turn reaches a drawn facing, so
a two-facing item shows one arrow. **Chairs turn all 4 ways (2026-12-07):**
the chair's back view (PixelLab, fixed by hand; `chair-ne-0` and its mirror
`chair-nw-0`) is approved and wired in. Facings are per kind (`facingsOf`,
`canFace` in `src/sim/items.ts`; the save check uses `canFace`): chairs all
four, everything else its two front views. **Seating rule (user,
2026-12-07):** a zombie sits only on a chair that faces a table, and eats at
that table (`tableFaced` in `src/sim/customers.ts`; it replaced "any table
beside the chair"). The starting chairs face their tables (`STARTING_LAYOUT`
gives a facing). A chair someone sits on can't be turned, as it can't be moved
(`turnCheck` → `inUse`). Save version 14 (old saves had chairs facing away). Next: 12e props (pot, bowl, dirty plate) with
`/make-object`.
**Redone and wired in (user, 2026-12-07):** the rotated set was not at the
floor's angle. Every piece is now an exact 2:1 box (`art/tools/iso-box.cjs`)
redrawn by `edit_image_pro_flash` with the stove as reference, SE drawn and SW
mirrored (`art/tools/finish-object.cjs`); `ITEM_TOP` is each box's wall height
(chair: its seat). The `make-object` and `make-sprite` skills (`.claude/skills/`)
hold the processes. 92 of 2000 generations spent (10 on the chair's back view). The next whole-codebase review is due after step 13.
**12c zombie art is wired in (2026-12-09):** the user made the zombie in
PixelLab (export `Zombie_customer_48`: states Idle, Walking with one leg,
sitting down; ids in `docs/pixellab-notes.md`) and
`art/tools/import-zombie.cjs` brings it into `art/final/zombie/`: `idle`,
`walk` (9 frames; SE the sluggish rhythmic walk, NE the lurch dragging a leg,
the user's pick), `sit` (the seated rotation) and `eat` (the reach to the
mouth, 8 frames, looped), at 6 fps. Frames are 48×52 with the anchor at
(24, 50): the zombie is up to 49 px tall. The palette gained four colours for
its jacket and trousers (43, user's OK). The old drafts and the placeholder
zombie are gone. `CustomerFigures` (`src/game/customerFigures.ts`) draws
zombies: `customerPose` (`src/game/pose.ts`) walks while moving, sits while
waiting, eats while eating, stands otherwise. A seated zombie's feet are on
its chair tile's floor point (the art sits on the chair from the floor up; no
more lifting onto the seat); seated with its back to the viewer it draws
over its chair and under the chair's backrest (12f-e).
**A second zombie look, the blonde zombie, is wired in (2026-12-13):** the
user's PixelLab export (ids in `docs/pixellab-notes.md`) imported with
`import-zombie.cjs … zombie-blonde` into `art/final/zombie-blonde/` (56×52
frames, anchor (28, 50); walk and eat at their full 13 frames; see
`docs/art-style.md`). `customerSprite(id)` (`src/game/pose.ts`) gives each
zombie a look from its id; `CustomerFigures` draws it with that look's sprite.
Looks are only drawn: no sim or save change. An earlier hand-drawn
`female-zombie` draft was removed (user, 2026-12-13). Animations keep their full
length (user, 2026-12-13): the 4–9 frame limit on walks is gone (only idle is
held to 1 frame).
**A third look, the police officer zombie, is wired in (2026-12-14):** made
through the MCP (ids and prompts in `docs/pixellab-notes.md`) with the user's
own web-UI walk, imported with `import-zombie.cjs … zombie-cop` into
`art/final/zombie-cop/` (56×52, anchor (28, 50), 13-frame walk and eat). The
palette gained four navy colours for his uniform. `customerSprite` now picks a
look from the hash's top bits (Fibonacci hashing), which spreads ids evenly
over any number of looks; the old remainder gave 3 looks a 8/16/16 split over
40 ids.
**A fourth look, the dentist zombie, is wired in (2026-12-16):** made through
the MCP from the blonde's Idle and recoloured by the user (ids and prompts in
`docs/pixellab-notes.md`), in `art/final/zombie-dentist/` (56×52, anchor
(28, 50), 11-frame walk, 13-frame eat).
**Brain Bites has its serving art (2026-12-09):** the user's PixelLab brain
burger (20×20: the user's redone 24 px drawing scaled down to 5/6, see
`docs/art-style.md`; `art/final/dishes/brainBites-0.png`, so it
stands on its bottom edge) is the `dishes` sprite. A serving of a recipe with
a frame there (`<recipeId>-0`) is drawn with it on the counter, in the
waiter's hands and in front of the eating zombie (`servingLook` in
`src/game/dishArt.ts`); other recipes still show the placeholder bowl. The
cookbook does not show dish pictures yet.
**Dish library and /objects page (2026-12-13):** the user's 63 PixelLab dishes
are in `art/final/dish-library/` and shown on the dev page `/objects`
(shelved by cookbook, as the cookbook and the game draw them). See
`docs/art-style.md`.
**Cookbooks (2026-12-13):** the 63 dishes are the game's recipes, in six
themed books (`src/sim/books.ts`, numbers in `src/sim/recipes.ts`, tables in
`docs/design.md`). Recipe ids are the dish ids (Brain Bites is now Brain
Burger; Gutbucket Stew and Eyeball Pie are gone). Books are bought with coins
from their level (`buyBook` in `src/sim/shop.ts`); owned books teach recipes
by level. Save version 15 (`ownedBooks`). The cookbook is a shelf of covers
and a two-page spread with Cook buttons (`src/game/ui/cookbookView.ts`),
imitating the user's reference until their menu art arrives. Tapping a free
stove or oven opens the cookbook for that station (the old cook menu is gone).
**Cookbook covers (2026-12-14):** the user's six PixelLab covers
(`art/final/cookbooks/`, three with their see-through fronts filled, see
`docs/art-style.md`) are the shelf's covers; books not yet owned are greyed
out. Palette +2 (amber `945124`, bubblegum pink `eb9cb4`; Gut Noodle House and
Sweet Rot Sweets covers redone the same day). Every dish has
its in-game frame in the `dishes` sprite.
**Plates (2026-12-13):** every served dish stands on a white plate (the user's
PixelLab plate redrawn by hand at the 2:1 angle, `art/tools/draw-plates.py`,
approved). The plate is baked under each dish when the dish frames are built
(`servedFrame` in `scripts/objects/dishes.ts`), so it shows on the counter, in the
waiter's hands and in front of the eating zombie; the cookbook keeps the plain
dish. When a zombie has eaten, its table shows the dirty plate (the same plate
with patches of pale green film and food scraps) until a worker carries it,
still shown, to the sink. Both are the `plates` sprite (`DIRTY_PLATE` in
`src/game/dishArt.ts`); the placeholder dirty plate is gone. The `/objects` page
lists the plates first and shows each dish in the cookbook and served; each
cookbook's cover has its own row above its dishes (2026-12-14: the as-made
picture was dropped, and the /sprites page shows characters only).
**The brain skill tree is built (steps T1–T4, 2026-12-15):** 60 nodes bought
with brains (now 3 per level and 3 more at every 5th), each changing play; the
brain screen (Brains button) with Buy and Reset; the powers Simmer, Stacked
Plates, Two Hands and Regulars; and the Dinner Bell with its button. Rules and
balance notes are in `docs/design.md`, "Skill tree". Save version 19. The user
has not reviewed it yet. The brain, its icons and the bell button are placeholder
looks. Next: the user's review, then step 13.

Notes for later steps:

- Where workers stand (user, 2026-12-07): `workTiles` in
  `src/sim/occupancy.ts` says where a worker uses an item: the tile in front
  for stoves, ovens, counters and sinks; any side for tables. Tasks, job
  assignment and the layout rule (`canPlaceAt` now takes a `Placement`: kind,
  tile, facing) all go through it, so placing, moving or turning anything
  that blocks an appliance's front is refused. Serving goes to the table (it
  used to go to the chair, so the waiter stood at a corner of the table). Two
  appliances facing the same tile share it; their workers may stand together.
- The handling pause is timed by the art: `PLACE_ANIMATION` in
  `src/sim/workers.ts` (frames, fps, hands-down frame) sets `HANDLING_MS` and
  `HANDOVER_MS`, and a unit test (`spriteIndex.test.ts`) fails if the packed
  `place` differs. Redrawing `place` with another frame count means changing that
  constant too (and `PLACE_HANDS` in `src/game/pose.ts`, the hand heights per
  held frame). A standing worker holding a load shows `stand-carry`.
- `sprites:pack` merges into the old
  `index.json`, so a sprite removed from `art/sprites.json` leaves its files
  and entry behind (an empty draft is already left out); derive the index from
  the manifest if that ever bites.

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
  (`canPlaceAt` in `src/sim/layout.ts`). Edit mode tints a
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
  floor tiles, door mat, door; tile select/blocked overlays and the turn
  arrows; pot, bowl and dirty
  plate (`src/game/statusOverlay.ts`); stove, oven, counter, table, chair,
  sink; and a picture per recipe for the cookbook (silhouette when locked).
  The palette and the snap/check/pack scripts exist (12a; how to use them is
  in `docs/art-style.md`, "Sprite pipeline").
  The game runs at the 48 px scale (`TILE_W = 48`, `TILE_H = 24` in
  `src/game/iso.ts`). The world-px offsets for props, bars and seats
  (`statusOverlay.ts`, `walkerView.ts`, `itemEditor.ts`) were scaled by eye for
  the placeholders. Rechecked against the real worker in 12b part 3:
  `HEAD_HEIGHT` is 44 and `CARRY_HEIGHT` 16 (walk-carry holds the hands 16–19 px
  above the feet; the load draws behind a worker walking away, `carriedDepth`). `HEAD_HEIGHT` 44 fits the seated zombie too (its head
  top is 44 px above the floor). `itemEditor.ts` offsets are per tile,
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
  `worker:walk-se`; animations listed in `playOnce` in `art/sprites.json`
  play once, the rest loop). `WorkerFigures`
  (`src/game/workerFigures.ts`) draws the workers; `choosePose`
  (`src/game/pose.ts`) picks walk/walk-carry/idle/fidget, with the fidget's
  randomness in the game only. Animations
  play at real speed, not the dev time scale. Walkers are drawn between sim
  ticks (`Motion` in `src/game/motion.ts`): the sim moves them once per
  100 ms tick, so drawing them straight from the sim made them jump about 7 px
  a few times a second. Anything drawn on or over a walker must use
  `motion.drawn(walker)` (position, feet, depth, moving), not
  `walker.pos`. Workers and zombies share the drawn views (`FIGURE_FACING`
  in `walkerView.ts`) and the sprite-index helpers (`animationKeys`,
  `requireAnimation`); `CustomerFigures` stays separate from `WorkerFigures`,
  which also handles fidgets, loads and the handling pause. PixelLab is on a trial plan (40 generations, plus a
  small daily bonus): `create_character` v3 at ≤90 px costs 2, and only
  `mode: "pro"` (10+) takes our `palette`, so prefer v3 and `sprites:snap`.
  `reduce_colors` (0.1) can quantize frames onto `art/palette.png`.
  `sprites:pack` writes `public/assets/sprites/index.json` (types in
  `src/game/spriteIndex.ts`): load animations from it. The dev page
  `/sprites.html` (`src/preview/`) lists the characters; each one's page plays
  its animations for review.
  Deferred from the 12a review: once
  furniture, tiles and props arrive (12d/12e), consider packing all sprites
  into one atlas (frame names `<sprite>/<frame>`) instead of a sheet each.
  Sub-steps: 12a palette and scripts (done), 12b
  48 px scale, palette and worker, 12c zombie, 12d floor, door and furniture, 12e props, overlays and
  cookbook pictures. Keep placeholders for anything not yet replaced. Browser
  tests click by screen position, so watch anchors and origins.
- Backdrop (user, 2026-12-14; art and mock-up approved; see
  `docs/art-style.md`, "Backdrop"). Step 12f puts it in the game: 12f-a
  (done) customers walk in along the sidewalk, 12f-b (done) ground, street and
  walls, 12f-c (done) graveyard and props. The design: a graveyard at
  night. The diner's back-left wall is a shopfront (windows with empty panes
  over a wainscot, the doorway at `DOOR_TILE`) on a street running from the
  screen's NE corner to its SW corner: near sidewalk at col -1, road lanes at
  cols -2 and -3, far sidewalk at col -4, graveyard from col -5. The
  back-right wall is solid wallpaper. Customers walk in along the near
  sidewalk from both ends (and leave the same way) instead of appearing at
  the door. The street never moves: expansion grows the floor away from it.
  Drafts: `art/sprites/object-drafts/backdrop/` (`art/tools/backdrop-fix.cjs`),
  mock-up: `node art/tools/backdrop-mock.cjs` (writes
  `art/review/backdrop-mock.png`, which git ignores).
  12f-a (2026-12-14): `src/sim/street.ts` has the sidewalk (`isSidewalk`,
  its two ends, `sidewalkPath`) and
  `streetRoute`, the one way to route to or from the sidewalk: it goes
  through the door, never the wall. `findPath` refuses a start off the floor
  (its tile numbers would mix tiles up). A zombie starts at a random end and
  leaves by `exitEnd` (odd ids NE, even SW; nothing new saved), and is
  removed there. The layout check ignores walkers off the floor. Workers
  still appear at the door.
  12f-b (2026-12-14): sprites `ground` (16 grass tiles, the sidewalks, the
  road and road-centre), `wall-left` (corner, store, door) and `wall-right`
  (corner, mid), from `art/final/`. `src/game/backdrop.ts` (pure) says which
  ground frame each tile gets, the wall segments and their depth (a quarter
  tile behind their tile's walkers; for zombies outside see 12f-e). `BackdropView` stamps the ground, `GROUND_MARGIN`
  tiles past the floor each way (`floorBounds(size, margin)`), into one
  RenderTexture under the floor, and draws the floor tiles and walls; it
  redraws when the floor grows. Headless Chrome renders in software: the ground costs
  about a quarter of its frame rate under the parallel e2e run, so
  frame-sampling tests run at `speed=0.5`.
  12f-c (2026-12-14): sprites `headstones`, `trees` (each trunk foot moved
  to one anchor, mirrors as frames) and `street-props` (gate, fence, lamp),
  built from the drafts by `art/tools/backdrop-final.cjs` (pixels only moved;
  it checks), and `dirt-0` in `ground`. `src/game/graveyard.ts` (pure) has
  the placing rules (`backdropProps`); the mock-up script is frozen. Everything across the road
  is stamped into the ground texture (nothing can stand in front of it but
  sidewalk zombies, who are nearer); the trees by the diner stand, sorted
  with the furniture, and those the floor grows into are left out.
  12f-d (2026-12-14): the camera stays on the ground (`clampCentre` and
  `widestZoom` in `src/game/camera.ts`, used by every move in `View`). The
  ground is a diamond, so the centre is kept in a smaller diamond; a drag
  into the edge slides along it. The widest zoom depends on the window: 2×
  at 1280×720, 1× on an upright phone (`GROUND_MARGIN` is 24 for that).
  Tablets held upright start at 2× on the largest floor, where it is a
  little wider than the screen; widen the margin if that matters on iOS. The placeholder door is
  gone (the door mat stays).
  12f-e (2026-12-14), clipping fixes: a chair seen from behind is drawn in two
  layers, the whole chair under the zombie and its backrest (`chair-back`
  sprite) over it. Everyone on the sidewalk is behind the whole shopfront, and
  whoever steps through the doorway is drawn between its far jamb (`door-0`)
  and its near jamb and lintel (`door-front-0`): `walkerDepth` in
  `walkerView.ts`, `wallSegments` in `backdrop.ts`. Both cut-outs come from
  `art/tools/cut-fronts.cjs`; run it again if the chair or door art changes.
  Customers come from and leave by the sidewalk's last tiles (`streetEnds`,
  `STREET_REACH` past the floor, so the SW end moves as the floor grows). The
  walk in takes about 30 s (was about 10), and a zombie holds its seat all that
  time: fewer customers per chair, worth a look when balancing.

- Skill tree (user, 2026-12-15): how it fits together.
  - `src/sim/skillNodes.ts` is the data (nodes, links, texts); `skillTree.ts`
    buys and resets; `bonuses.ts` answers the rules: `boosted(state, stat, base)`
    for a number, `bonus` for the share alone, `hasPower` for a rule change. Never
    read a base constant (`WORKER_SPEED`, `PATIENCE_MS`, …) where a bonus applies.
    The later feeding and dish records add their bonuses in `bonuses.ts`.
  - A dish's cost, cook time and servings come from `dishTerms` (`kitchen.ts`),
    in the cookbook too. A `CookJob` keeps the servings it was started with.
  - `payment` may be a fraction of a coin; `earn` pays whole coins and keeps the
    rest in `coinFraction`.
  - `handling.elapsedMs` grows by `handlingPerTick`, so `place` plays faster with
    the handling nodes; walk animations speed up with the walking.
  - `jobKeys` and `takenJobs` (`workers.ts`) are the one place that says which
    jobs a task covers: a waiter with two servings has two.
  - What a worker holds after a stop is what the stop's `act` returns
    (`tasks.ts`). `cargoParts` (`statusOverlay.ts`) draws it.
  - Offline catch-up (step 13) must count bonuses, simmering dishes and the bell's
    cooldown; then offline nodes can be added.
- Presets (user, 2026-12-15): ready-made restaurants for testing, dev mode only
  (Presets button, or `?dev&preset=late`). `src/sim/presets.ts` holds each stage
  as a small floor map plus level, coins, workers, books and nodes. "Late" is the
  user's own diner from a screenshot. Presets never touch the player's save and
  start afresh on reload. When something new unlocks with level, add it to the
  stages that should have it.
- From the whole-codebase review after T3 (2026-12-15), not done yet: move the
  browser-test probes and `syncItems` out of `RestaurantScene.ts` (over 400
  lines); move the destination lookups out of `tasks.ts`; give the e2e tests one
  typed handle to the scene instead of repeating the lookup.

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
