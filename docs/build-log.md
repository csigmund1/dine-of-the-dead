# Build log (history)

What was built in each step, in the order it happened, with the user's decisions
and dates, moved here from `docs/build-plan.md` on 2026-12-20. This is a record,
not instructions: names and numbers in it may have changed since. For how the
code works now, read [ARCHITECTURE.md](../ARCHITECTURE.md) and
[docs/architecture/](architecture/); for the finished v1 step table, [build-plan.md](build-plan.md).
Read this when you need the reason behind something or the history of an asset.

Add a short dated entry here when a step or sub-step is finished.

## Steps 0–12 and T1–T4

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
`docs/plans/completed/handoff-worker-animations.md`. `place` and `stand-carry` are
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
switch to a set time later). Next (user, 2026-12-07): the objects first, **12d** furniture then **12e** props, before 12c the zombie; see `docs/plans/completed/handoff-objects.md`. PixelLab is now on a paid plan (2000 generations).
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

## VIP steps (V1–V8)

**V1, seat at the door (2026-12-20).** A zombie sets off with a seat held only
in the count (free seats reachable from the door, minus zombies on their way
with no chair yet), walks to the door tile, stands there 1 s (`DOOR_PAUSE_MS`;
the user changed it from 0.5 s), then picks a free chair at random and walks
to it. If none is free by then it turns round and leaves (user's choice over
waiting at the door). `Customer.chairId` is null until it picks, and
`Customer.doorMs` times the pause; save version 20. The pause stays in the
`arriving` stage. Follow-up (user, same day): during the pause the zombie
keeps the walk frame it stopped on instead of switching to idle
(`isPausingAtTheDoor`, `customerPose`'s `held`).

**V2, order bubble (2026-12-20).** A zombie seated waiting for its food shows a
thought bubble over its head with a picture of its dish (the serving picture
from the counter, centred in the box); it goes when the food arrives. The user
removed the patience bar over waiting zombies (same day), and asked for the
bubble's smallest dot to rest on the top centre of the seated zombie's head
(`SEATED_HEAD_TOP`, measured per look and view); it shows only once the zombie is drawn
seated, so it appears where it stays. Drawing only: the
order is still chosen at set-off. The bubble is placeholder art drawn in code
(`thoughtBubblePixels`, `OrderBubbles`); the user may change its look. Room is
left for the Glutton's ×N (V5).

**V3, throw out (2026-12-20).** Tapping a counter with food in play opens its
panel (dish, servings, how many ordered) with Throw out, which asks "Throw out
N servings of <dish>?". Orders hold a dish across counters, so a counter keeps
only what the dish's other counters can't cover (`throwOutSplit`, reading the
new `spareServings`); the rest go, never more than the player confirmed.
Check/act pair `throwOutCheck`/`throwOut` in `src/sim/throwOut.ts`; the panel
is `ui/counterView.ts`. The whole-codebase review after V3 found no contract
breaks; its small fixes went in (patience-bar leftovers, fixed waits in three
browser tests) and the larger ones, mostly preparation for V4–V8, are in
`TECH_DEBT.md`.

**V4a, zombie kinds and the VIP roll (2026-12-20).** Each customer has a saved
`kind` (`SAVE_VERSION` 21). `src/sim/vips.ts` holds the four VIPs' chance, level
and "comes only if"; one roll per zombie setting off. The user agreed that a VIP
whose effect is not built yet comes as a normal zombie (`BUILT`: only the High
Roller so far), and that `?dev&vip=<kind>` skips the chance and the level but
keeps "comes only if". No seeded test expectation moved.

**V4b, the High Roller's tip and coin burst (2026-12-20).** `payment` takes the
customer; a High Roller's tip is `HIGH_ROLLER_TIP` (100) times the normal one,
after the Regulars floor and tip bonuses; the price is not multiplied. When it
pays, 16 gold coins fly up and fall (a Phaser particle emitter, drawn in code,
as the user chose), however small the tip. Payment effects moved from
`statusOverlay.ts` to `payments.ts`.

**V5a, the Glutton's rules (2026-12-20).** A customer has `servings`
(`SAVE_VERSION` 22): 1, or a Glutton's 5–20 (`gluttonOrder`). One waiter brings
them all, from more than one counter if needed; Two Hands never adds to the
stack. It eats a plate in 3 s, pays, gives XP and leaves a dirty plate for every
serving. The Glutton is in `BUILT`, so it comes in normal games. Browser tests
let only ordinary zombies in unless they ask for a kind (`startGame`).

**V5b, drawing the Glutton's order (2026-12-20).** ×N in the corner of its order
bubble, then over its table, counting down as it eats. Piles are built in code
from the clean plate, dirty plate and dish pictures (the user's choice over new
art): 6 plates at most on a table, 4 in a worker's hands, because 6 hid the whole
head. What pots, food and plates look like moved from `statusOverlay.ts` to
`props.ts`.

**V6, the Sous-Chef (2026-12-21).** Its sprite is `zombie-sous-chef` (`VIP_SPRITES`,
`SEATED_HEAD_TOP`). When it sits down, `sousChefCut` takes 2 h (`SOUS_CHEF_CUT_MS`)
off the cooking dish with the most time left (a dish with less finishes at once) and
emits `sousChefCut`; the game shows "The Sous-Chef cut 2 h off <dish>." in the banner
stack (`HUD.showNotice`). With nothing cooking it does nothing. It is in `BUILT`.
Tests: three unit tests (`vips.test.ts`), a browser test (forced Sous-Chef, notice,
time left, the sprite, a seated screenshot). Palette: four colours added (59 now;
the cap in `scripts/sprites/palette.test.ts` moved from 55).

**V7, the Necronomicuisine (2026-12-21).** A seventh cover on the shelf, never for sale
and never cookable. Its ten dishes (`src/sim/secretDishes.ts`, the design table) show
"???" with their unlock level until found; `discoverDish` records one in
`state.discoveredDishes` (save version 23). The Wandering Chef (V8) will call it.
Tests: unit (`secretDishes.test.ts`: unlock levels, never in a cookbook, `cookCheck`
refuses it, the save round trip and a bad id refused; the shelf in `cookbook.test.ts`);
browser (`secret-book.spec.ts`: the seventh cover, ??? and a found dish, no Cook button,
three pages). Placeholders until art is approved: the cover is a plain panel, a found
dish shows a plate emoji in the picture frame (`TECH_DEBT.md`).

**Sous-Chef idle (2026-12-21).** The idle frames of `zombie-sous-chef` (SE and NE)
are now copies of walk frames, chosen by the user: `walk-se-9` and `walk-ne-1`, the
closest silhouettes to the old idle. Checked pixel for pixel: 0 differing pixels for
each. Packed; the sprites page shows it.

**Whole-codebase review after V6 (2026-12-21).** Metrics: no unused exports; no
`eslint-disable`, `any` or TODOs in `src`; `RestaurantScene.ts` at 478 lines. Fixed:
a constant declared between the scene's imports. Findings logged in `TECH_DEBT.md`
(probes, `hud.css`, the cover button, untested sim modules).

## Notes for later steps (as written during steps 7–T4)

The lasting parts of these notes are now in
[docs/architecture/](architecture/) and [TECH_DEBT.md](TECH_DEBT.md).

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

## VIP sprites

- **The Glutton's sprite** (2026-12-20): `zombie-glutton`, the first VIP look
  (idle, walk, sit, eat; SE and NE; 56 frames of 72×56). The user chose the third
  of four designs and redid the walk and the NE eat in the PixelLab web UI. VIP
  looks are in `VIP_SPRITES` (`pose.ts`), apart from the random looks. **Left for
  V4:** the sim has no zombie kinds yet, so in a normal game no Glutton comes in;
  V4 maps the kind to this sprite in `spriteOf` (`RestaurantScene.create`). Until
  then `?dev&look=zombie-glutton` draws every zombie with it. Left for V5: the ×N
  order, the worker's stack of plates and the stack of dirty plates.

- VIP sprite: the High Roller (2026-12-20). `zombie-high-roller` is packed and in
  `VIP_SPRITES` with its seated head. The user replaced the purple pinstripe brief
  with a torn 1940s suit, chose the third base sprite and redid two animations.
  Kind → sprite is left to V4; until then only `?dev&look=zombie-high-roller` shows
  him. The coin burst is separate work.

**V8, the Wandering Chef (2026-12-21).** Rules in `src/sim/wanderingChef.ts`. The Chef
carries a random secret dish's pot, unlocked at this level (`chefPot`, 10–80 servings),
and its dish is found as it walks in. Seated, the pot goes on the first free counter
(`placePot`, each tick); with none, the pot waits in the Chef, its bubble showing the pot
(`statusOverlay.bubbleOf`), and its patience does not run out. After it finishes eating
with the pot unplaced, it waits up to 5 minutes (`awaitingCounter`), then leaves with the
pot. `sendAway` (tap, `RestaurantScene.chefAt`) takes the pot; not while eating or leaving.
Dish ids are now `DishId` (recipes and secret dishes) on counters, orders and in the
save; cooking jobs stay recipe-only. Save version 24. Tests: `wanderingChef.test.ts`
(pot, placement, the wait, patience, the 5 minutes, send-away); `wandering-chef.spec.ts`
(browser). Probes moved to `SceneProbe` (`scene.probe`) before this step, as the
whole-codebase review asked.

**The Wandering Chef's look (2026-12-21).** Approved by the user: the draft frames
(`art/sprites/zombie-wandering-chef-drafts`) are now `art/final/zombie-wandering-chef`
(56 frames, 64×60), packed as `zombie-wandering-chef` and in `VIP_SPRITES`. Its seated
head offsets are measured as the other looks'. `sprites:pack` now also drops index
entries and files for sprites the manifest no longer lists (the draft's stale entry).

**The Chef's NE sit and eat mirrored (2026-12-21).** The user saw the NE eat facing NW.
Its frames (`eat-ne-0..12`, and `sit-ne-0`, which must match the eat when the Chef
switches to it) are mirrored from the approved frames; each mirrored frame checked
pixel for pixel against its original. The seated head offset for NE is measured again.
The NE walk and idle were not re-checked for facing.

**The shelf HUD, H1–H6 (2026-12-21).** The user rejected framed buttons in many styles
("still looks too ai generated") and picked objects standing on wooden shelves. The objects
are PixelLab candidates brain 3, bell 4, bag 11 and sign 13 at 75%, cleaned by hand; the
shelves, book spines, tags and font are drawn in code (`src/game/ui/shelf/`). Approved as one
go, with the same three shelves on phones. `levelProgress`, `booksOwned` and `bellStatus` are
new in the sim; no save change. The Edit sign is a toggle (no Done). Checked against the
approved picture: 0 differing pixels on both sides, and the jar at all 101 fills
(`hud.spec.ts`). Added on the way: panels scroll when the screen is too short, and on a
screen under 570 px wide the left shelf moves up, because the two sides would overlap.
Review: `hud.css` split into `cookbook.css` and `brain.css`; no unused exports found.
Offline catch-up moved to future work (user).

**The bookcase, B1 to B5 (2026-12-23).** The cookbook window became a bookcase: nine rounds of
free mockups with the user, then PixelLab art (bookcase, stand, 12 pages, the parcel and its two
animations), then built in one go. The user chose the book standing beside a row that never
moves, original covers, hidden locked books, a brown paper parcel for a new book, one big flop
per page turn with no bounce, dishes straight on the page, and torn pages that show the next one.
In the sim only `cookbookShelf` changed (books not on sale yet are left out; `isOwned` replaces
`booksOwned`); no save change. The game's canvas was compared with the approved mockup on three
screens: identical but for a page number one pixel over and the bookend's rounded corners. The
review split `bookcaseView.ts` and `openBook.ts` and removed `cookbookView.ts` and
`cookbook.css`. The Brain window now follows the bookcase's size and place.

**Five more customers (2026-12-23).** The pirate, astronaut, acrobat, DJ and clown are ordinary
zombies' looks (`CUSTOMER_SPRITES`, now nine), made over four PixelLab rounds with the user
([record](plans/additional-characters/README.md)). The approved frames were cleaned by hand, laid
out like an export and imported with `import-zombie.cjs`. The user approved eight palette colours
(now 67). The DJ's sound waves are drawn by the game (`src/game/soundWaves.ts`): arcs pulsing out
of his speaker the way he faces, behind him when he faces away. No sim or save change. Tests:
`soundWaves.test.ts`; `zombie-sprite.spec.ts` plays every pose of each new look, and the "every
look comes in" test uses the late preset, because nine looks take twelve customers.

**The brain screen, BR1 to BR4 (2026-12-23).** The skill tree's window became a brain that fills
the screen: ten rounds of free mockups with the user, whose goal was Baldur's Gate 3's illithid
powers, and two PixelLab batches (42 generations), then built in one go. The user chose the brain
from above, upright, whole at first with four parts to go into; dull purple flesh waking to pink;
eyes closing; lightning; cracks and black holes after BG3; plum holes and icons in the lobe's
colour. The Dining Room is gold now, because purple vanished on the sleeping flesh. No rule, cost or
save change. `HitLayer` and `Tags` moved up to `ui/` and are shared with the bookcase; the font got
`+ − × ! ( )`. The last wish, a dark pixel between every icon and the flesh, was not true of the
mockup and is now a test. Compared with the mockup in 60 views (four diners, three screens, five
views): identical but for that dark border (at most 136 of 82,290 pixels) and four corner pixels of
the greyed-out Reset tag. Removed: `brainView.ts`, `brainLayout.ts`, `brainIcons.ts`, `brain.css`,
`casePlace`, `.panel-wide` and the SVG helper. `docs:check` no longer asks for drafts in
`art/review/`, which git ignores: the new customers' notes failed it on a fresh checkout.

**The shop, S1 (2026-12-25).** The approved art for the new Shop screen: Mort the merchant (still,
blinking, talking), the catalogue, register, blueprint, poster and staff board, in `art/final/shop`
and copied by `node scripts/objects/cli.ts shop`. Six rounds of free mockups first: the user began
from Ocarina of Time's shops and Red Dead Redemption 2's catalogues and chose one catalogue with
tabs over a rack of several; two PixelLab batches (106 generations). Nothing shows in the game yet.

S2 (the same day): `shopBoard` in `src/sim/shopBoard.ts` picks what the board on the wall shows,
from the furniture and the level alone, so the save did not change. Nothing shows in the game yet.

S3 (the same day): the shop's parts in `src/game/ui/shop/`, not yet shown: what is said (`goods.ts`),
where everything stands (`layout.ts`), what it is doing (`shopMotion.ts`) and the drawing. The mockup
had three window sizes; the layout is tested in fourteen, and gives up the sign, the lamp or the
register on small phones so that no tag is covered.

S4 (the same day): the shop is in the game and the old list is gone from `hud.ts`. Compared with the
mockup in 60 views (five diners, three screens, four views): identical but for the plan of a floor
that is full size, where the mockup still marked a new row. Two more changes on purpose: on a small
phone held sideways there is no register and the coins move to the right, and what is picked stays
picked while its page slides away.

S5 (the same day): the list of dishes for screen readers moved out of the shared `HitLayer` into the
bookcase (`dishHits.ts`), now that three screens use it. A frame of the shop takes under 2 ms on
average, and 13 to 18 ms once, when its doors are first made. A sweep of `src` found no unused
exports or styles. The browser tests cover four phone sizes, the keyboard and less motion.

**The shop's doors (2026-12-25).** PixelLab doors instead of the ones drawn in code (user): three were
made and the plum one with an arched window of amber diamonds went in, with a narrow one for phones
held upright and a blank sign for the window (41 generations). They are never stretched: a wide
window gets a plain post beside them, a tall one more of their carved panels above.

## Aseprite-first animation (2026-12-25, branch `art/aseprite-first-pipeline`)

The user asked for animations to be finished in Aseprite instead of taken from PixelLab as they come
([decision 0006](decisions/0006-aseprite-first-animation.md)). New: `npm run sprites:ase` (import, build,
spread, export, motion, gate, blind, review). Shown on three
walks, as drafts: the worker, the Glutton and the Sous-Chef
([review page](art-reviews/aseprite-first/index.html)). No PixelLab generations. The approved art was
unchanged until the user decided.

The user rejected the first round: steadier, but half of each zombie step was missing. The walks were redone
from all their frames at the old speed. New: a quality gate and a blind review that must pass before the user
sees a walk; the four rejected walks are its test cases. The astronaut's walk
followed the same way ([review page](art-reviews/astronaut/index.html)).

The user approved the four walks (worker, Glutton, Sous-Chef, astronaut) the same day; they are in the game,
with their `.aseprite` files in `art/final`. The review pages above show them next to the frames they replaced.

**The gate for eating (2026-12-25, branch `art/eating-gate`).** The gate only knew steps, so an eating
animation could have lost its bites. New: an action chart (what the hand and the mouth do in each frame), a
check that every pose is the one it claims to be and that the mouth still moves, and support for animations
that play once. Tried on the astronaut's eating ([review page](art-reviews/astronaut-eat/index.html)),
which the user approved; it is in the game, with her sitting pose.

## Full sprite review (2026-12-25, branch `art/full-sprite-review`)

The user asked for every sprite to be looked at again, refined where it needs it, and shown before and after
before anything goes into the game. Thirteen characters got proposals (47 animations), all made
from their own frames at the original speed, without PixelLab
([review page](art-reviews/full-sprite-review/index.html)). The page now takes a decision per animation. Left
alone: the walks and eating approved before, the worker's other animations, and all furniture and scenery.

The user approved all 47 the same day; they are in the game, with their `.aseprite` files in `art/final` and
new sitting poses from frame 0 of eating. The walks of the cop, the blonde and the Wandering Chef and the High
Roller's eating are now 12 frames: the dropped one nearly repeated its neighbour. The Wandering Chef's
`idle-ne` faced the wrong way and is mirrored.

## The zombie scrapbook (Z1–Z5)

- **Z1, the art (2026-12-26).** Four rounds of mockups with the user: a scrapbook was picked over a
  specimen cabinet, a photo wall and a file drawer; then photos over both pages, several pages that
  flip to a zombie's own; then PixelLab art (52 generations), of which the leather cover and the
  photo mounts were picked, and more texture in the paper. Copied into the game by
  `node scripts/objects/cli.ts encyclopedia`.
- **Z2, entries and guest book (2026-12-26).** `src/game/zombieEntries.ts` has each zombie's name,
  favorite and sentence; `src/game/guestBook.ts` counts who comes through the door, once each. It is
  in the game layer because the sim doesn't know the ordinary zombies' looks and nothing in it
  changes play. Not saved (user, 2026-12-25). `knowsDish` in `src/sim/dishes.ts` says whether a
  favorite may be shown.
- **Z3, the drawing code (2026-12-26).** `src/game/ui/encyclopedia/`, taken over from the approved
  mockup into layout, page order, motion and drawing. On the smallest phones there are fewer photos
  to an upright page and long names move over instead of being cut. Page turning
  (`bookcase/turningPage.ts`) and dish pictures (`dishPicture.ts`) are now shared with the cookbook,
  which also cures a one-pixel jump the cookbook's pages made when they landed.
- **Z4, the window (2026-12-26).** The jar is a button with a Guests tag and a New sticker, and opens
  the scrapbook; a zombie met for the first time is announced. All 51 pages (photos, 13 zombies,
  Stats and Settings, on three screens) are the approved mockup's, pixel for pixel. The slowest frame
  took 10 ms, while the book opens. Dev mode has Meet everyone.
- **Z5, review (2026-12-26).** Checked on two sizes of phone each way up, with the keyboard and with
  less motion. Whole-codebase sweep: loading a set of pictures by name is one function now
  (`loadPictures` in `canvasArt.ts`; the shop and the shelves had their own), and a brain test that
  measured the canvas before it was redrawn waits for it. `bookcaseView.ts` is still the one long file.

## Another five customers (2026-12-26, branch `art/five-new-customers`)

The hazmat zombie, farmer, cowboy, basketball player and buccaneer are ordinary zombies' looks
(`CUSTOMER_SPRITES`, now fourteen). PixelLab made the raw frames, and every animation was finished in Aseprite
and passed the gate and a blind review ([record](plans/additional-characters-2/README.md),
[review page](art-reviews/five-new-customers/index.html)). The user's new rule: no animation is shown to them
before that, also not a first draft. No palette, sim or save change.

- The gate accepts a large opening in a figure when the recipe gives a reason (`window`), for the background
  between the farmer's raised arm and his pitchfork. Small gaps still fail.
- `sprites:check` leaves a moving prop (`propColors`, the ball) out when it looks for the feet.
- The basketball player's dribbling hand was drawn in Aseprite, as was the farmer's raised arm in the back view:
  PixelLab kept the one still and let the other drop.
- Each has a page in the zombie scrapbook, which came in from `main`: Nos. 10 to 14, before the VIPs. The photos
  now take three openings on a computer. The Sous-Chef and the Wandering Chef became neighbours, too wide
  together for the smallest phones, so there the caption is "Wandering Chef".

## The scrapbook is as large as the cookbook (2026-12-26, branch `encyclopedia-window-size`)

The user asked for the zombie scrapbook's window to be the cookbook's size. `scrapbookLayout` now starts from
`caseLayout` (scale, screen and the open book's cover, `coverRect`), so the two can't drift apart. The tabs are
within that size, and on an upright screen the arrows and Close too. On a computer the small photos are 12 art
pixels lower than in the approved mockup, so they show a zombie from the waist up.

## Furniture sets (F1–F5, branch `furniture-sets`)

- **F1, no more oven (2026-12-26).** The user removed it: every dish cooks on a stove, with its level, cost,
  time and price unchanged. Recipes no longer name their equipment, and the sim says "stove" where it said
  "station". Save version 25, so older saves are discarded. The mid and endgame presets have
  stoves where the ovens were. The `make-object` skill now covers sets, recolours and finishing in Aseprite,
  as `make-sprite` does.
- **F2, F3 and F5, four sets in the game (2026-12-26).** Grimy, high-class, midnight and retro diner: stove,
  counter, sink, table and chair (with its back view), drawn by PixelLab from grey guides and finished in
  Aseprite. The grimy set replaced the first furniture. Each item has a `set`, saved with it (save version
  26); `buyItem` takes one, and the catalogue has a tag that turns to the next. Four palette colours were
  added (user's OK). The first two rounds of stoves were rejected: proportions, then grates added
  afterwards. The user wants the sets to have different shapes too; that waits for new generations
  ([open points](plans/furniture-sets.md)). `PORT=5183 npm run e2e` now tests a second working folder.
- **F6, a page for each kind (2026-12-27).** The user turned down the tag that changed the whole catalogue's
  style: pieces are bought one by one, chairs with chairs. Kitchen and Seats now have a page for each kind, with
  the four styles on it. On a small phone held sideways the sinks have no price under them (their taps are
  too tall); it is on the Buy tag.
- **F7, selling in Edit mode (2026-12-27).** Asked for by the user: a button that sells the selected piece for
  half its price. The rules are `sellCheck`/`sellItem`; nothing on or at a piece is ever lost with it, and the
  last of a kind stays. The tag first hung at the item, where it covered the furniture next to it on a phone, so
  now it hangs over the Edit sign. The browser suite needs `--workers=3` on the 8-core laptop: with 5 or more,
  tests time out.
- **Clean-up after F1–F7 (2026-12-27),** the `/simplify` review of the whole furniture work. The shop loads the
  furniture sheet once instead of once per set; one `shopStatusOf` serves the game and the tests; the
  shop no longer works out levels itself. A catalogue page keeps two rows and adds columns, so a fifth
  set fits, and a test fails if a set has no chair back. Left alone: the one-off `clean-set-*` art scripts.

## Stats and Settings pages (S1 to S4, [plan](plans/stats-and-settings.md))

- **S1, Stats (2026-12-28).** Ten lifetime totals in `GameState.stats` (`src/sim/stats.ts`), so save version
  27: older saves are discarded (user's OK). The user went from eight photos to 22 lines to ten in four rounds
  of the mockup; the page is the approved one's, pixel for pixel, on four screens. `earn` now takes a bill, the
  price and the tip apart. The stats change all the time, so a screen reader hears them as they were when the
  page was opened.
- **S2, visit counts (2026-12-28).** Who has been in moved from the game layer into `GameState.guests`
  (`src/sim/guests.ts`), under the same save version. The zombies' looks are the sim's now (`looks.ts`); a
  look follows from the id and kind, so nothing more is saved with a zombie. With `?look=` the scrapbook counts
  who a zombie really is, not how it is drawn.
- **S3, the dev presets (2026-12-28).** Early, mid and late own 4, 10 and 19 skill nodes, bought through the
  game's own check, so a preset with an unreachable or unaffordable node fails; the endgame still has them
  all. The floors of early, mid and endgame are laid out again with chairs facing all four ways.
- **S4, Settings (2026-12-28).** Reduced motion is the player's choice now, in `src/game/preferences.ts` under a
  storage key of its own, and all five windows ask it instead of the device. Reset game writes a new diner
  to the store and loads the page again; the old one can no longer be saved over it.
- **Whole-codebase review (2026-12-28).** What the brain screen says a reset gives back comes from the sim's
  rule now, saves with bad stats or guests are tested to be refused, and the screens' layout tests share one
  list of windows. Left for later: the four full-window screens' common set-up (TECH_DEBT).

## Core loop ([plan](plans/core-loop.md))

- **Step 1, a prototype of the frenzy (2026-12-29).** The draining meter with its tiers, bubbles to pop and the
  frenzy, behind `?dev&frenzy`. Its state is an optional part of `GameState` that `serialize` leaves out, so the save
  version stays and nobody's diner is thrown away. The drain follows what the diner could serve
  (`servedPerMinute`). A press on a bubble counts when the pointer goes down, not when it lifts.
- **Step 2, zombie types and records (2026-12-29).** Who a zombie is, is rolled for as it sets off and saved with it
  (`Customer.look`) instead of following from its id. VIPs are 1 zombie in 100, down from 5. How often each was fed
  and the servings of each dish are counted. Save version 28: older saves are discarded. **Left out:** the 6 to 8
  common reskins, which need the user's eye; until then 85 to 90% of zombies are Morty or Rottina.
- **Step 3, favorites that attract and pay (2026-12-29).** The favorites moved from the scrapbook's words into the
  rules. Three changed, so that the early books have five of the twelve: Dr. Molar (Jawbreaker Burger), Tex Mortis
  (Ghost Pepper Poppers), Limber Lindy (Bone Pretzel); Farmer Mulch and DJ Decompose had theirs already.
- **Step 4, time away and the VIPs the player directs (2026-12-29).** `Session` knows up to which real moment its
  diner has been played, and catches up with any gap of a minute or more, on opening and between frames; a tab
  closed after hours hidden is saved as of its last frame. The Sous-Chef and the Glutton can be told what to do
  (`offers.ts`); the Sous-Chef helps by itself as it leaves, no longer as it sits down. Save version 29.
  Selling away from the game is within 0.8 to 1.3 of the live rate in a new diner (tested).
- **Step 5, the full frenzy (2026-12-29).** The prototype's flag is gone: the meter is on for everyone, saved and
  checked on loading (save version 30), and a frenzy brings twice as many specials. The meter and the VIPs' buttons
  share one column at the top. **Open:** the art is a placeholder, and full seats still keep a frenzy from serving
  many more zombies.
- **Step 6a, recipe challenges (2026-12-29).** Levels no longer teach recipes: a book teaches its first, and each of
  the other 57 has a challenge of one of five kinds. A test follows every book's challenges to check that all can be
  done with the books up to it. "Hold a frenzy for 3 minutes" from the draft can't be done (2½ minutes is the most),
  so those ask for 75 to 100 seconds. Save version 31.
- **Step 6b, chef hats (2026-12-29).** Three a dish, kept in the save (version 32) rather than worked out from the
  servings, so that a change of targets never takes one away. A bot with all favorites out feeds one fan 12 times an
  hour in the early preset and about 60 in the endgame, which set the later books' challenges.
- **A flaky test from step 2, fixed with step 4.** Two browser tests measured a zombie as a 52 px frame, but one in
  ten is a special now, and some of those are taller. They make it a Plain Morty first (`makePlain`).
- **Whole-codebase review (2026-12-29).** What a notice says about an event is in one place (`ui/notices.ts`), and
  the list of VIPs "whose effect is built" is gone, as all are. Left for later: splitting `customers.ts` (TECH_DEBT).
- **Step 7, decor, planned only (2026-12-30).** Nothing is built: the user is out of PixelLab generations and wants to
  go on with the next step. What was decided and 20 pieces in words are in [plans/decor.md](plans/decor.md).
- **Step 8a, the quest board's look (2027-01-01).** Three rounds of a free mockup. The user turned down a coffin and a
  zombie as the quest giver, and chose, for now, a notice board opened from a top hat on a HUD shelf, with the human
  grave keeper Digby beside it. All its art is drawn by code and is a placeholder.
- **Step 8b, quests in the rules (2027-01-01).** `src/sim/quests.ts`. What a quest asks for follows from how many
  zombies the diner can serve, so "about 15 minutes" holds in a small diner and a big one. Quests draw from a random
  sequence of their own, so they don't change who comes in. Levels cost more, measured with a bot: about two thirds of
  XP comes from quests from level 6 on ([the table](plans/quest-board.md)). Save version 33: older saves are discarded.
- **Steps 8c and 8d, the quest board and its story (2027-01-01).** One commit, because the board's first visit is the
  story's first chapter. `src/game/ui/quests/`, and the hat on a third HUD shelf. Drawn from the same quests, the screen
  has the same pixels as the approved mockup on a computer and an upright phone. Sideways 20 differ, on purpose: "Story
  3" instead of "Story 3/6", or +2430 XP does not fit beside it. A test puts every quest and every line of Digby's into
  15 window sizes; it found words that ran over on phones and a board wider than a 360 px screen. Dev mode has a Finish
  quests button to play through the story.
