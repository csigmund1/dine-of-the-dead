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
police officer, dentist; five more came later); all furniture, turning all ways for chairs (12d);
dishes, plates and cookbook covers (12e); the backdrop: street, walls,
graveyard (12f). Still drawn in code (`src/game/placeholderArt.ts`): the floor
tiles, door mat, tile select/blocked overlays, turn arrows, the pot and the
fallback bowl, the order bubble, the coins of the High Roller's burst.

**VIP steps:** V1 (seat at the door), V2 (order bubble) and V3 (throw out) are
done (2026-12-20), with the whole-codebase review after V3. V4 (zombie kinds, the
VIP roll, `?dev&vip=`, the High Roller's 100× tip and coin burst) is done too, and V5 (the Glutton). V6 (the Sous-Chef, 2026-12-21) is done too, with its sprite. V7 (the Necronomicuisine, 2026-12-21) is done too: the secret book, its discovered dishes and save; its art is placeholder until approved. V8 (the Wandering Chef, 2026-12-21) is done too: its pot, the counter wait and send-away, and its approved look.

**The shelf HUD** (H1–H6, 2026-12-21) is done: the top bar is gone, hiring is in Shop, and
the art is final ([hud-baseline.md](plans/hud-baseline.md)). Offline catch-up (was step 13)
moved to [future work](future-work.md) the same day (user).

**The bookcase** (B1–B5): the cookbook window becomes a bookcase you take books out of. Design and
art approved by the user 2026-12-23 ([art](../art/final/bookcase/README.md)). Done (B1 to B5).

**Five more customer looks** (2026-12-23): pirate, astronaut, acrobat, DJ (with sound waves) and
clown are in the game ([record](plans/additional-characters/README.md)).

**Another five customer looks** (2026-12-26): hazmat, farmer, cowboy, basketball player and buccaneer are
in the game ([record](plans/additional-characters-2/README.md)).

**The brain screen** (BR1–BR4): the skill tree is a real brain that fills the window. Look
approved by the user 2026-12-23 after ten rounds ([art](../art/final/brain/README.md)). Done.

**The shop** (S1–S5): the Shop list becomes Mort's shop: a zombie merchant behind a counter with a
catalogue, a blueprint for a bigger floor, a staff board and a board for what is new. Look approved
by the user 2026-12-25 after six rounds ([art](../art/final/shop/README.md)). Decided with it: only
Kitchen and Seats have tabs in v1; buying goes straight to the floor, as before; the shop doors are
skipped for 20 seconds after buying; the New label on the blueprint is not saved, so it comes back
when the game loads. Done (S1 to S5).

**The zombie scrapbook** (Z1–Z5): pressing the level jar opens a scrapbook of every zombie that has
been in. Look approved by the user 2026-12-26 after four rounds
([art](../art/final/encyclopedia/README.md)); built in full on
branch `zombie-encyclopedia`. Its look in the game is waiting for the user's review.

**Furniture sets** (F1–F5): five sets of table, chair, stove, counter and sink, looks only; the oven
is gone and every dish cooks on a stove (user, 2026-12-26). Steps and decisions:
[furniture-sets.md](plans/furniture-sets.md). Done, on branch `furniture-sets`: F1 to F3, F5,
F6 (a page for each kind in the catalogue) and F7 (selling in Edit mode). F4 (a recoloured fifth set) and different shapes for each set are open.

**Next:** the furniture sets' own shapes, once PixelLab's generations renew (2027-01-07). The user's review of the skill tree is still open. Open review items are in
[TECH_DEBT.md](TECH_DEBT.md). The last whole-codebase sweep was Z5's (2026-12-26).

## Steps

| #   | Step                                                                                                                                                     | Done when                                                                                                                                                                                                                                      |
| --- | -------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 0   | Project setup: Vite, TypeScript, Phaser 4, Vitest, Playwright, ESLint, Prettier                                                                          | Page loads in the browser; `npm run check` passes                                                                                                                                                                                              |
| 1   | Game clock and save data: fixed time steps, dev-mode time scale, save and load                                                                           | Same inputs give the same results; a save loads back identically; time scale is correct                                                                                                                                                        |
| 2   | Isometric 6×6 floor: grid ↔ screen conversion, camera, tile tapping                                                                                      | Conversion tests pass; screenshot looks right                                                                                                                                                                                                  |
| 3   | Placing stove, counter and tables: tile occupancy, depth sorting                                                                                         | Placement tests pass; nearer objects draw in front                                                                                                                                                                                             |
| 4   | One worker walking to a tile: pathfinding, 4 facings, placeholder sprite                                                                                 | Path tests pass; worker walks around obstacles                                                                                                                                                                                                 |
| 5   | Cooking: tap stove → pay → worker walks over and stays → timer → pot to counter                                                                          | Coin math correct; worker busy for the whole cook; dev-mode timing correct                                                                                                                                                                     |
| 6   | Zombie customers: arrive, take a free table, wait until patience runs out, leave                                                                         | Arrival and patience tests pass                                                                                                                                                                                                                |
| 7   | Serving and payment: job priorities, serve, price + tip, clear plates — **full loop**                                                                    | Tip and priority tests pass; one complete loop runs. Generalise jobs first: one "carry from A to B" task (deliver/serve/clear) and one loop where each free worker takes its best job by (priority, distance); items carry kind-specific state |
| 8   | Several workers and a hire button                                                                                                                        | Jobs split across workers correctly                                                                                                                                                                                                            |
| 9   | XP and levels: unlocks, brains awarded                                                                                                                   | Level-curve tests pass                                                                                                                                                                                                                         |
| 10  | Shop, buying equipment, expanding the floor                                                                                                              | Expansion keeps existing items in place                                                                                                                                                                                                        |
| 11  | Cookbook screen                                                                                                                                          | Shows exactly what is unlocked                                                                                                                                                                                                                 |
| 12  | Real art: PixelLab sprites that pass the style check                                                                                                     | Visual check                                                                                                                                                                                                                                   |
| T1a | Skill tree rules: brain rewards, node table, buying, reset, save                                                                                         | Reward totals match the design table; the tree has 60 nodes costing 92; buying and reset tests pass; a save loads back identically                                                                                                             |
| T1b | Number bonuses: all small nodes and the medium nodes except Stacked Plates                                                                               | Each bonus has a test that shows it changes play (every handling node saves a tick, tip fractions add up); the whole tree gives the design's totals                                                                                            |
| T2  | The brain screen: web, node details, Buy, Reset, Brains button                                                                                           | Browser test buys a node and resets; screenshots look right on desktop and an upright phone                                                                                                                                                    |
| T3  | Stacked Plates, Simmer, Two Hands and Regulars, one sub-step each                                                                                        | Tests for each, including a reset while one is in use; whole-codebase review after this step                                                                                                                                                   |
| T4  | Dinner Bell: the active node, its button and cooldown                                                                                                    | Rush and cooldown tests pass; the cooldown survives a save and a reset; browser test rings it                                                                                                                                                  |
| V1  | Seat at the door: a zombie picks its chair once through the door, pauses 1 s, walks on                                                                   | Tests: a seat is held from the sidewalk but the chair is picked at the door; never overbooked; browser test shows the pause                                                                                                                    |
| V2  | Order bubble: a seated zombie shows a thought bubble with its dish                                                                                       | Browser test and screenshot show the bubble; it goes when the food arrives                                                                                                                                                                     |
| V3  | Throw out: tap a counter with food, confirm, unordered servings are thrown away                                                                          | Rule tests: ordered servings stay and the counter frees once they are served; browser test throws a dish out                                                                                                                                   |
| V4  | VIP roll and the High Roller: zombie kinds in the sim, the roll table, 100× tip, coin burst                                                              | Roll, level-gate and "comes only if" tests; kind survives a save; High Roller tip test; browser test (forced VIP in dev mode)                                                                                                                  |
| V5  | The Glutton: ×N order, plate stack as one load, 3 s a plate, one sink load                                                                               | Order cap, payment, Two Hands and Stacked Plates tests; browser test and screenshot of the stack and ×N                                                                                                                                        |
| V6  | The Sous-Chef: 2 h off the longest cooking dish, with a message                                                                                          | Tests: longest dish picked, a short dish finishes at once, Simmer unaffected; browser test shows the message                                                                                                                                   |
| V7  | Necronomicuisine: the secret book in the cookbook, discovered dishes, save                                                                               | Cookbook tests: "???" until discovered, never cookable, unlock levels; screenshot                                                                                                                                                              |
| V8  | The Wandering Chef: brings a pot, waits for a counter, can be sent away                                                                                  | Tests: random pick over unlocked dishes, counter wait and 5-minute limit, send-away keeps the discovery; browser test                                                                                                                          |
| H1  | HUD helpers: level progress, pixel font, coin formatter, shelf drawing                                                                                   | Nothing visible changes; unit tests for each                                                                                                                                                                                                   |
| H2  | HUD art copied into the game's assets by script; the jar renderer                                                                                        | The jar matches the approved renderer at every XP percentage                                                                                                                                                                                   |
| H3  | Right shelves: books, Shop, Edit, Brains, coins                                                                                                          | Browser tests; one spine per owned book; Edit ends when pressed again                                                                                                                                                                          |
| H4  | Hiring moves into Shop                                                                                                                                   | Hire, unlock level and full staff tested; no Hire button                                                                                                                                                                                       |
| H5  | Left shelf: jar and bell; the top bar goes                                                                                                               | Empty, partial and full jar, level rollover, bell states                                                                                                                                                                                       |
| H6  | Small screens, keyboard, taps through the display-only pieces                                                                                            | Screenshots at desktop and phone size; same three shelves on phones (user, 2026-12-21)                                                                                                                                                         |
| B1  | The bookcase's approved art, copied into the game's assets by script                                                                                     | The game's files are the approved ones                                                                                                                                                                                                         |
| B2  | Only books the player can have are listed; the HUD's new spines, and a parcel for a book on sale                                                         | Sim tests; browser test: the parcel hops with New until the case is opened; the banner says a parcel has come                                                                                                                                  |
| B3  | Drawing code: where the case, books and pages stand, a page's bend, spines, pages (nothing visible yet)                                                  | Unit tests: fits every screen size; no page shows the cover through a tear                                                                                                                                                                     |
| B4  | The bookcase replaces the cookbook window: choose, buy, unwrap, open, turn, cook                                                                         | Browser tests for each, from Cook and from a stove; every button named; screenshots match the mockup                                                                                                                                           |
| B5  | The Brain window follows the case's size; phones, keyboard, reduced motion; docs                                                                         | Browser tests and screenshots at desktop and both phone sizes; whole-codebase review                                                                                                                                                           |
| BR1 | Brain screen: the approved art and its copies                                                                                                            | The folds in `public/assets` equal `art/final/brain`; the scripts reproduce them                                                                                                                                                               |
| BR2 | Brain screen: shared buttons and tags moved to `ui/`, the font's missing signs, and the pure parts (places, camera, motion, words, icons, cracks, flesh) | Unit tests; nothing visible changes                                                                                                                                                                                                            |
| BR3 | Brain screen: the screen itself replaces the old window                                                                                                  | Browser tests on three screens; every action of the old window works; the old code is gone                                                                                                                                                     |
| BR4 | Brain screen: compared with the mockup, reviewed, docs                                                                                                   | Differing pixels are counted and explained; `npm run check` passes                                                                                                                                                                             |
| S1  | The shop: the approved art, copied into the game's assets by script                                                                                      | The game's files are the approved ones                                                                                                                                                                                                         |
| S2  | The shop's rules: the board on the left wall (what is new, or what the diner is short of), and the New label                                             | Sim tests: new until owned or the next level; each suggestion and its reason; no save change                                                                                                                                                   |
| S3  | The shop's drawing code: places on three screens, motion, words, the counter, the catalogue, the staff board, the doors (nothing visible yet)            | Unit tests: everything fits every screen size; every button at least 38 px; words stay on their paper                                                                                                                                          |
| S4  | The shop replaces the Shop list: buy, hire, expand, back, close                                                                                          | Browser tests for each on three screens; every action of the old list works; the old code is gone                                                                                                                                              |
| S5  | The shop: phones, keyboard, reduced motion, compared with the mockup, review, docs                                                                       | Differing pixels are counted and explained; `npm run check` passes                                                                                                                                                                             |
| Z1  | The zombie scrapbook: the approved art, copied into the game's assets by script                                                                          | The game's files are the approved ones                                                                                                                                                                                                         |
| Z2  | The 13 entries, and the guest book: who has been in, how often, and who is new (not saved)                                                               | Unit tests: a zombie counts once, at the door; New until looked at; a favorite stays hidden until its recipe is known                                                                                                                          |
| Z3  | The scrapbook's drawing code: places on every screen, its pages in order, motion (nothing visible yet)                                                   | Unit tests: everything fits every screen size; every button at least 38 px; words stay on their paper                                                                                                                                          |
| Z4  | The jar opens it: photos, a zombie's pages, tabs, the first-meeting notice                                                                               | Browser tests on three screens, screenshots compared with the mockup                                                                                                                                                                           |
| Z5  | Keyboard, reduced motion, review, docs                                                                                                                   | `npm run check` passes; differing pixels are counted and explained                                                                                                                                                                             |

Art can be made alongside the code from step 4 onward.

VIP steps V1–V8 (user, 2026-12-20; design in `design.md`, VIP customers):
VIPs use stand-in looks (an existing zombie with a tint) until their sprites
are made in separate sessions from the looks briefs.

## After v1

Rare customers (with the skill tree's "???" node), more monster types, feeding
and dish records with passive upgrades (earmarked 2026-12-15, see
`docs/design.md`), offline bonuses in the skill tree, decor, burning and the
upgrade that prevents it, worker traits, iOS (Capacitor).
