---
paths:
  - 'src/sim/**/*'
---

# Working in src/sim

Map of the modules and their contracts: `docs/architecture/sim.md`.

- No Phaser, no `Date.now()`, no `Math.random()` (lint fails). Time arrives in
  ticks; randomness from `nextRandom` on `state.rngState`.
- Player actions are check/act pairs sharing `Check` (`check.ts`): the check
  returns `{ result: 'ok', ...whatTheActionNeeds }` or `{ result: reason }` and
  changes nothing; the action uses what the check found. Menus read `.result`.
- Furniture changes go through `placeItem`/`moveItem`/`canMoveItem`/`turnItem`,
  which enforce `canPlaceAt` (nothing may be cut off from the door). Tests that
  need a layout the game would refuse use `placeAnyway` (`testUtils.ts`).
- `jobs.ts` decides who takes which job; `tasks.ts` carries a task out.
  `workTiles` is the one answer to where a worker stands.
- Read tunable numbers through `boosted`/`bonus`/`hasPower` (`bonuses.ts`)
  wherever the skill tree can change them, never the base constant.
- Changing `GameState`'s shape: update the check in `save.ts`, bump
  `SAVE_VERSION`, and update `presets.ts`. Something new that unlocks with level
  goes into the presets that should have it.
- Changing a number or rule the player sees: update the matching table or text
  in `docs/design.md`.
- Every rule gets a unit test that shows it changes play (`testUtils.ts` has the
  state builders).
