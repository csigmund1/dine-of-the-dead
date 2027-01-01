# The sim (`src/sim/`)

All game rules, in plain, deterministic TypeScript. The game layer draws what
the sim holds and calls its functions; it never decides anything itself. Rules
as the player sees them are in [docs/design.md](../design.md); this document is
about how the code is arranged.

## Contracts

- **No Phaser, no wall clock, no `Math.random`** (ESLint). Time advances only by
  `tick()` (100 ms, `TICK_MS`); randomness comes from `nextRandom` on
  `state.rngState` (`random.ts`). The same state and ticks give the same result.
- **`GameState` is plain JSON** (`state.ts`) and is mutated in place. Changing
  its shape means: the save check in `save.ts`, `SAVE_VERSION` + 1 (old saves
  are discarded; no migrations before release), and the presets.
- **Numbers live in data tables** and are tunable: `recipes.ts`, `books.ts`
  (cookbooks), `catalog.ts` (shop), `levels.ts` (XP curve, brains, unlocks),
  `skillNodes.ts`, `dinnerBell.ts`, `vips.ts`. The matching tables in `docs/design.md` must
  agree with them.

## Modules

| Area                | Files                                                                                           | Notes                                                                                            |
| ------------------- | ----------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------ |
| State, time, save   | `state.ts`, `clock.ts`, `save.ts`, `random.ts`, `presets.ts`                                    | `tick()` order: `stepWorkers`, `updateKitchen`, `updateJobs`, `updateCustomers`, `reachLevels`   |
| Floor and furniture | `grid.ts`, `items.ts`, `occupancy.ts`, `layout.ts`, `pathfinding.ts`, `walking.ts`, `street.ts` | Tiles, items and facings, where people stand, the "cut off from the door" rule, routes           |
| Workers             | `workers.ts`, `jobs.ts`, `tasks.ts`                                                             | `jobs.ts` decides who takes which job; `tasks.ts` carries a task out                             |
| Kitchen             | `kitchen.ts`, `recipes.ts`, `books.ts`, `cookbook.ts`, `throwOut.ts`                            | Cooking, pots, counters; `cookbook.ts` builds what the cookbook screen shows                     |
| Secret dishes       | `secretDishes.ts`                                                                               | The Necronomicuisine: never cookable; `discoverDish` records one the Wandering Chef brings       |
| Recipe challenges   | `challenges.ts`                                                                                 | What teaches each recipe, and how far each one is                                                |
| Quests              | `quests.ts`                                                                                     | The board's three quests, what counts for them, collecting, swapping, the story's chapters       |
| Chef hats           | `hats.ts`                                                                                       | Hats earned by servings, and what each one changes                                               |
| Frenzy              | `frenzy.ts`                                                                                     | The draining meter, its tiers, the frenzy and the bubbles                                        |
| Time away           | `away.ts`                                                                                       | What cooked and sold while the game was closed, worked out a minute at a time, not played        |
| Customers           | `customers.ts`, `vips.ts`, `offers.ts`, `favorites.ts`, `seating.ts`, `orders.ts`, `street.ts`  | Arrival, seating, patience, eating, paying, leaving                                              |
| Money and levels    | `ledger.ts`, `levels.ts`, `shop.ts`, `sell.ts`, `catalog.ts`                                    | `gainXp`, `earn`, `reachLevels`; buying items, books and expansions; selling items               |
| Lifetime stats      | `stats.ts`                                                                                      | Counted where each thing happens (`spend`, `earn`, a finished pot, food handed over); only shown |
| Guests              | `guests.ts`, `looks.ts`                                                                         | Who has been in, how often, who is New; which look a zombie has                                  |
| Skill tree          | `skillNodes.ts`, `skillTree.ts`, `bonuses.ts`, `dinnerBell.ts`                                  | Data; buy and reset; the bonus queries the rules use                                             |
| Shared              | `check.ts`, `testUtils.ts`                                                                      | The `Check` result type; helpers for unit tests only                                             |

## Check and act

Every player action is a pair sharing the `Check` type (`check.ts`):
`cookCheck`/`startCooking`, `hireCheck`/`hireWorker`, `buyCheck`/`buyItem`,
`expandCheck`/`expandFloor`, `turnCheck`/`turnItem`, `bellCheck`/`ringBell`,
`throwOutCheck`/`throwOut`, and so on. The check changes nothing and returns `{ result: 'ok', ...whatTheActionNeeds }`
or `{ result: reason }`; menus read `.result` to grey out a button and show why.
The action uses what the check found instead of looking it up again. New
actions follow the same shape.

## Furniture and the floor

- `placeItem`, `moveItem`, `canMoveItem` and `turnItem` (`items.ts`) all
  enforce `canPlaceAt` (`layout.ts`, which takes a `Placement`: kind, tile,
  facing): every item keeps a tile it is used from that a worker can walk to,
  and everyone on the floor keeps a way out. Walkers off the floor (on the
  sidewalk) are ignored. Tests that need a layout the game would refuse use
  `placeAnyway` (`testUtils.ts`).
- `workTiles` (`occupancy.ts`) is the one answer to "where does a worker stand
  to use this": the tile in front for stoves, counters and sinks; any
  side for tables. Jobs, tasks and the layout rule all go through it. Two
  appliances facing the same tile share it.
- Facings are per kind (`facingsOf`, `canFace`): chairs turn all four ways,
  everything else has its two front views. A zombie sits only on a chair that
  faces a table and eats there (`tableFaced` in `customers.ts`). A chair in use
  can't be moved or turned.
- `isRoomFor` (`occupancy.ts`) keeps workers from crowding: a worker heads for a
  work tile no other worker is on or heading for, and shares only when there is
  none. Idle workers step off the doorway and off each other (`spreadOut` in
  `jobs.ts`).

## Workers: jobs and tasks

- Each tick `updateJobs` lists open jobs most urgent first (serve, deliver a
  pot, clear plates, cook) and gives each to the free worker with the shortest
  walk (`assignNearest`); then every worker advances its `Task` (`tasks.ts`).
- `jobKeys` and `takenJobs` (`workers.ts`) are the one place that says which
  jobs a task covers (a waiter carrying two servings covers two).
- What a worker holds after a stop is what that stop's `act` returns; `Cargo`
  is a pot, servings or plates.
- **The handling pause** is timed by the art: `PLACE_ANIMATION` in `workers.ts`
  (frame count, fps, the frame where the hands are down) sets `HANDLING_MS` and
  `HANDOVER_MS`. Redrawing the `place` animation means changing it, and
  `PLACE_HANDS` in `src/game/pose.ts`; `spriteIndex.test.ts` fails if they
  disagree. `handling.elapsedMs` grows by `handlingPerTick`, so the handling
  nodes speed it up.

## Customers and the street

- The street is outside the floor (`street.ts`): the sidewalk at col −1, its two
  ends `STREET_REACH` past the floor. `streetRoute` is the only way between the
  sidewalk and the floor: through the door, never the wall. `findPath` refuses a
  start off the floor.
- A zombie sets off only when a seat is free and food is on a counter; it starts
  at a random end, leaves by `exitEnd`, and is removed there.
- Until it is through the door a zombie holds a seat only in the count
  (`aSeatIsFree` in `seating.ts`: free seats reachable from the door, minus zombies on their
  way with `chairId` null). At the door it stands `DOOR_PAUSE_MS`, then picks
  its chair (`atTheDoor`), or leaves if none is free. Read a zombie's chair
  through `customerChair`, which allows for one not picked yet.
- Demand: `spareServings` (`orders.ts`) is the one count of a dish's servings
  on the counters minus what the zombies still coming for it ordered
  (`customer.servings`: 1, or more for a Glutton) and no worker carries yet. `unclaimedDishes`
  (who may come in) and `unorderedOn` (one counter's share: what Throw out may
  take, whether a Glutton may come) both read it.
- **VIPs** (`vips.ts`): `rollKind` makes one `nextRandom` call per zombie setting
  off, after its order, path and seat succeed. `VIPS` holds each one's chance,
  level and "comes only if"; a VIP not in `BUILT` comes as a normal zombie. Dev
  mode forces a kind (`?dev&vip=<kind>`, `normal` for no VIPs) through `TickOptions`, which is not part of
  the state and never saved.
- **The Glutton's order** (`gluttonOrder`) comes from one counter, but orders are
  claims on the dish, so others may eat into that counter first: the waiter goes
  to a counter with enough (`counterWith`), or collects from several before
  serving. What it pays, its XP and its dirty plates all count `servings`.

## Money, levels and unlocks

- Every XP source calls only `gainXp`; levels are granted at the end of the tick
  by `reachLevels` (`ledger.ts`). What a level unlocks is listed by `unlocksAt`
  (`levels.ts`) from the tables in `recipes.ts`, `books.ts` and `catalog.ts`.
- `earn` pays whole coins and keeps the remainder in `state.coinFraction`, so
  small tip bonuses still pay.
- The cookbook reads `state.knownRecipes`, not the level, so recipes taught some
  other way later show up without changes.

## Skill tree and bonuses

- `skillNodes.ts` is the data, `skillTree.ts` buys and resets, `bonuses.ts`
  answers the rules: `boosted(state, stat, base)` for a number, `bonus` for the
  share alone, `hasPower` for a rule change. **Never read a base constant
  (`WORKER_SPEED`, `PATIENCE_MS`, …) where a bonus applies.** Later bonus
  sources (feeding and dish records) add to `bonuses.ts`.
- A dish's cost, cook time and servings come from `dishTerms` (`kitchen.ts`),
  in the cookbook too. A `CookJob` keeps the servings it was started with, so a
  purchase or reset never changes work under way.

## Presets (dev only)

`presets.ts` holds ready-made restaurants (`new`, `early`, `mid`, `late`,
`endgame`) as a small floor map plus level, coins, workers, books and nodes.
They open with `?dev&preset=…` and are never saved. **When something new
unlocks with level, add it to the stages that should have it.** Each has skill nodes bought one by one
as a player would, over more of the lobes at a higher level and with brains left to spend (endgame has
every node), and chairs facing all four ways, so that sitting and eating can be checked from every side
(user, 2026-12-28). `presets.test.ts` checks both. Late's floor is a copy of the user's own diner.

## Tests

Unit tests sit next to each module (`*.test.ts`) and build states with
`testUtils.ts`; see [testing.md](../guides/testing.md). Rules need a test that
shows they change play, not only that a number is set.

## Pitfalls

- `assignNearest` ignores crowding, so a worker sent to a taken tile re-plans
  on its first step ([TECH_DEBT.md](../TECH_DEBT.md)).
- The walk in from the street takes about 30 s, and the zombie holds a seat in
  the count all that time: fewer customers per chair. Worth a look when
  balancing.
