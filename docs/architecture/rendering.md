# The game layer (`src/game/`)

Phaser 4 drawing, camera, input and HUD. It reads `GameState`, calls sim
checks and actions, and holds no game rules ([sim.md](sim.md)). Art sizes and
anchors are in [docs/art-style.md](../art-style.md).

## Entry points

- `src/main.ts`: reads the URL settings (`settings.ts`: `?dev`, `?speed=N`,
  `?dev&preset=…`, `?dev&look=…`, `?dev&vip=…`), makes the `Session` (`session.ts`: clock + state + save
  store from `storage.ts`) and starts `RestaurantScene`.
- `scenes/RestaurantScene.ts`: `preload` loads the packed sprites
  (`spriteArt.ts`); `create` builds the views; `update` runs the session and
  redraws. It is also where HUD clicks and gestures turn into sim calls.

## Parts

| Part                | Files                                                                                                                                                                                                                                             | Job                                                                                                                             |
| ------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| Geometry and camera | `iso.ts`, `camera.ts`, `view.ts`                                                                                                                                                                                                                  | Tile ↔ world (48×24 tiles), depth by the foot point, pan and zoom kept on the ground                                            |
| Input               | `gestures.ts`, `itemEditor.ts`                                                                                                                                                                                                                    | Tap vs drag; Edit mode: drag furniture, the turn arrows, red tint where a move is refused                                       |
| Figures             | `workerFigures.ts`, `customerFigures.ts`, `pose.ts`, `walkerView.ts`, `motion.ts`                                                                                                                                                                 | Which animation and frame each walker shows; drawing between ticks                                                              |
| Furniture and props | `furnitureArt.ts`, `dishArt.ts`, `statusOverlay.ts`, `props.ts`, `countLabel.ts`, `orderBubbles.ts`, `payments.ts`, `spriteSync.ts`                                                                                                               | Item frames per kind and facing; dishes, plates, pots, cooking progress bars; order bubbles; payment amounts and the coin burst |
| Backdrop            | `backdrop.ts`, `graveyard.ts`, `backdropView.ts`                                                                                                                                                                                                  | Ground, street, walls, graveyard props (pure placement in the first two)                                                        |
| Sprites             | `spriteArt.ts`, `spriteIndex.ts`, `artUrls.ts`                                                                                                                                                                                                    | Load `public/assets/sprites/index.json` and atlases; one Phaser animation per entry                                             |
| Placeholders        | `placeholderArt.ts`, `pixels.ts`                                                                                                                                                                                                                  | Art still drawn in code (floor tiles, overlays, turn arrows, pot, bowl, thought bubble)                                         |
| HUD                 | `ui/hud.ts`, `ui/hud.css`, `ui/bookcase/`, `ui/counterView.ts`, `ui/brain/`, `ui/shop/`, `ui/quests/`, `ui/sell/` (the Sell tag), `ui/encyclopedia/`, `ui/hitLayer.ts`, `ui/tags.ts`, `ui/dom.ts`, `ui/canvasArt.ts`, `ui/easing.ts`, `ui/shelf/` | HTML over the canvas: the shelves in the bottom corners, panels, banners                                                        |
| Save plumbing       | `session.ts`, `browserStore.ts`, `storage.ts`, `autosave.ts`, `preferences.ts` (the player's settings, kept apart from the save)                                                                                                                  | Real time → ticks; localStorage or preset; save every 5 s and on hide                                                           |

## Contracts and invariants

- **The HUD shows what it is given and reports clicks.** It never reads
  `GameState` or decides anything (it may use the sim's static tables for names
  and prices). Every panel goes through `openPanel`, which
  gives it a Close button.
- **The shelves** (`ui/shelf/`): `shelfView.ts` is the only part that needs a browser. It
  gets a `HudStatus` every frame, repaints a side only when what it shows changes, and
  puts a real, see-through `<button>` over each object. `paintShelf.ts` (what stands
  where), `wood.ts`, `spines.ts` (books and the parcel), `objects.ts`, `font.ts` and `pixels.ts` are pure and
  paint through a `Fill` callback, so tests can read the pixels. The jar opens the
  scrapbook; the coins never take a tap. One HUD pixel is 2 screen pixels, never scaled.
- **The bookcase** (`ui/bookcase/`, the cookbook) is one canvas over the game with real,
  see-through buttons on it (`ui/hitLayer.ts`), which also hold the words for screen readers.
  `bookcaseView.ts` gets a `BookcaseStatus` every frame and draws again only when something
  it shows changed. `bookcaseMotion.ts` is what it is doing (no drawing, unit tested),
  `layout.ts` where everything stands on any screen, `openBook.ts`, `printedPage.ts` and
  `pageBend.ts` the pages, `leaves.ts` which paper is in which book, `looks.ts` the pictures
  made once and kept. Art is brought to size by repeating its plain parts (`resized` in
  `canvasArt.ts`), never by stretching. One art pixel is 2 to 4 screen pixels.
- **The brain** (`ui/brain/`, the skill tree) is built the same way and fills the window.
  `brainView.ts` gets a `BrainStatus` every frame and joins: `brainMotion.ts` (opening, the camera's
  way, lightning, thoughts; unit tested), `camera.ts` (the layout for any window, and every zoom and
  drag as a pure step from one `Camera` to the next), `handling.ts` (pointers and the wheel),
  `wholeBrain.ts` and `closeUp.ts` (the two views), `front.ts` (count, tags, label) and
  `brainWords.ts`. What they draw with is in `cells.ts`, `cracks.ts`, `strike.ts`, `icons.ts` and
  `eyelids.ts`.
- **The brain's flesh has no picture.** `flesh.ts` colours every pixel from smooth fields
  (`public/assets/brain/folds.png`: light, distance to a crease, which patch), so it can be drawn at
  any zoom while its pixels stay as big as the rest. It is the slow part (about 5 ms a repaint at
  427×240), so it is kept until something it shows changes. The fields were traced round the nodes'
  places (`places.ts`); moving a node means tracing again ([how](../../art/final/brain/README.md)).
- **What a purchase changes waits for the lightning:** the sim owns the node at once, the screen
  shows it from `hasLanded` on (`shownState` in `scene.ts`).
- **The shop** (`ui/shop/`) is built like the brain. `shopView.ts` asks for a `ShopStatus` (`status.ts` makes it
  from the state) while it is open (four times a second, and whenever the coins change: whether an item fits depends
  on who stands where) and joins: `goods.ts` (what is for sale and every word about it),
  `layout.ts` (where everything stands in any window) and `shopMotion.ts` (doors, sheets, speech,
  the stamp), all three without drawing and unit tested; `counterScene.ts` (the counter and the
  walls), `sheets.ts` (catalogue, plan, staff board) and `doors.ts`. They draw with `boards.ts` and
  `materials.ts`. A new part of the catalogue is a line in each table of `goods.ts` and a colour in
  `boards.ts`. The sim owns what was bought at once; `onBought` puts it in the player's hand when
  the shop has closed.
- **The quest board** (`ui/quests/`) is built the same way. `questView.ts` asks for a `QuestStatus` every frame it is
  open and joins `layout.ts`, `questMotion.ts` and `questWords.ts` (all the words, the story's too), which draw nothing,
  with `notice.ts`, `speech.ts` and `boardArt.ts`. The rules replace a collected or swapped quest at once; the sheet
  shows the old one (`oldOn`) until it has dropped off. `onTold` marks a part of the story as told when its last line
  comes up. The hat's shelf is a third canvas of `shelfView.ts`, drawn by `questShelf.ts`.
- **The scrapbook** (`ui/encyclopedia/`, the zombie encyclopedia) is built the same way.
  `encyclopediaView.ts` asks for the `Guest`s and stats while it is up and joins: `spreads.ts` (its pages in
  order, and which are seen when several flip), `scrapbookMotion.ts` (rising, swinging open, pages in
  the air), `layout.ts` and `details.ts` (where everything is in any window), `statLines.ts` (what Stats says, and where), all without
  drawing and unit tested; `openScrapbook.ts` (the open book, the flips, the cover swinging over),
  `printedPages.ts`, `statsPage.ts`, `settingsPage.ts`, `photos.ts` and `bookArt.ts` (cover, paper and mounts at the sizes needed). It
  turns pages with the cookbook's `bookcase/turningPage.ts` and shows dishes with `dishPicture.ts`.
- **Who has been in** is counted and saved by the sim (`sim/guests.ts`); a first visit is a `met` event.
  `guestBook.ts` joins it with what is said about each zombie, in `zombieEntries.ts`; a new look without
  an entry there fails the typecheck.
- **Another screen like these** should share, not copy: `HitLayer` (give its parent the class
  `on-picture`), `Tags`, `canvasArt.ts` (`wiped` sizes and clears the canvas), `spritePictures.ts`
  (the game's sprites outside Phaser), `easing.ts` and the font; `window-canvas` and
  `window-picture` in `hud.css` make it fill the window.
- **Draw walkers through `Motion`.** The sim moves walkers once per 100 ms tick;
  `Motion` interpolates between ticks. Anything drawn on or over a walker uses
  `motion.drawn(walker)` (position, feet, depth, moving), never `walker.pos`.
- **Depth** sorts by the screen Y of each thing's foot point (`depthAt` in
  `iso.ts`). Special cases: a carried load draws behind a worker walking away
  (`frontDepth`); people on the sidewalk are behind the shopfront and someone
  in the doorway is between its jambs (`walkerDepth`, `wallSegments`); a chair
  seen from behind draws its backrest (`chair-back` sprite) over the sitter.
  The front cut-outs come from `art/tools/cut-fronts.cjs`: run it again if the
  chair or door art changes.
- **Animations play at real speed**, not the dev time scale (walks speed up only
  with the walking bonuses). The worker's `place` is stepped frame by frame from
  the sim's handling progress; the carried prop follows `PLACE_HANDS`.
- **A zombie's look** is `customer.look` (`sim/looks.ts`), which is also the name of its sprite. It is saved with
  the customer and in the guest book, so renaming one discards saves. `spriteOf` in
  `RestaurantScene.create` is the one place that picks a zombie's sprite;
  `?dev&look=<sprite>` overrides it for every zombie and changes no rules, so the scrapbook still counts who they really are. Idle fidgets are random in the game only (`FIDGET_GAP_MS`).
- **The DJ's sound waves** (`soundWaves.ts`) are arcs drawn in code from his speaker (`SPEAKER`,
  measured on the art), at real speed, over him facing the viewer and behind him facing away.
- **Pixel art is drawn at whole-number zoom** with no smoothing. The widest zoom
  depends on the window (`widestZoom`); the camera centre stays on the ground
  diamond (`clampCentre`), which reaches `GROUND_MARGIN` tiles past the floor.
- **Measured offsets:** `HEAD_HEIGHT` (44, payment amounts over heads, in `payments.ts`), `SEATED_HEAD_TOP` (each look's
  seated head, where the order bubble's tail rests; `pose.test.ts` re-measures it) in
  `statusOverlay.ts`, `CARRY_HANDS` and `PLACE_HANDS` in `pose.ts`, `SPEAKER` (the DJ's cone) in `soundWaves.ts`, `ITEM_TOP`
  (each item's top surface) in `furnitureArt.ts`. They were measured on the
  real art; re-measure them when that art changes.

## Standing UI rules

How the player edits furniture, taps the floor and sees locked recipes was
decided by the user: see `.claude/rules/game.md` (loaded automatically when
working in `src/game/`) and `docs/design.md`. Don't change them without asking.

## Tests

Pure helpers (`iso`, `camera`, `pose`, `backdrop`, `graveyard`, `motion`,
`camera`, …) have unit tests; everything the player sees has a Playwright
test in `tests/e2e/` with a screenshot ([testing.md](../guides/testing.md)).

## Pitfalls

- `RestaurantScene.ts` is over 400 lines; new features should go in their own
  view classes rather than grow it ([TECH_DEBT.md](../TECH_DEBT.md)).
- Browser tests click by screen position: changing an anchor, origin, zoom or
  the camera moves their targets.
- On an upright tablet at the largest floor the view is slightly wider than the
  screen at 2×; widen `GROUND_MARGIN` if that matters on iOS.
