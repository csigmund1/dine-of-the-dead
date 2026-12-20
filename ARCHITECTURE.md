# Architecture

A map of the code as it is now (v1 in progress). What the game should do is in
[docs/design.md](docs/design.md); what is built next is in
[docs/build-plan.md](docs/build-plan.md). Each layer has a deeper document,
linked in the table below.

## Layers

```mermaid
flowchart LR
  subgraph browser[Browser page]
    main[src/main.ts] --> session[Session<br/>src/game/session.ts]
    main --> scene[RestaurantScene<br/>src/game/scenes/]
    scene --> views[Views, figures, HUD<br/>src/game/*, src/game/ui/]
  end
  session -->|tick, save, load| sim[(src/sim<br/>GameState + rules)]
  scene -->|checks and actions| sim
  views -->|read state| sim
  session --> storage[localStorage<br/>or a preset]
  art[art/final + art/sprites.json] -->|npm run sprites:pack<br/>scripts/objects build| assets[public/assets]
  assets -->|loaded at preload| views
```

| Part         | Where                                                    | Owns                                                                                              | Detail                                                                        |
| ------------ | -------------------------------------------------------- | ------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------- |
| Sim          | `src/sim/`                                               | Every game rule and number; `GameState`; the tick; saving to a string                             | [sim.md](docs/architecture/sim.md)                                            |
| Game         | `src/game/`                                              | Phaser scene, drawing, camera, input, HUD; turns player input into sim calls                      | [rendering.md](docs/architecture/rendering.md)                                |
| Dev pages    | `src/preview/`, `sprites.html`, `objects.html`           | `/sprites.html` plays packed animations; `/objects.html` shows dishes, plates, covers             | [art-pipeline.md](docs/architecture/art-pipeline.md)                          |
| Art scripts  | `scripts/sprites/`, `scripts/objects/`                   | Snap, check and pack sprites; build dish frames and the objects page's files                      | [art-pipeline.md](docs/architecture/art-pipeline.md)                          |
| Art sources  | `art/`                                                   | Approved frames (`art/final/`), the manifest (`art/sprites.json`), the palette, one-off art tools | [art-style.md](docs/art-style.md), [art/tools/README.md](art/tools/README.md) |
| Built assets | `public/assets/`                                         | Generated atlases, `index.json`, dish and cover pictures. Committed, never edited by hand         | [art-pipeline.md](docs/architecture/art-pipeline.md)                          |
| Tests        | `src/**/*.test.ts`, `scripts/**/*.test.ts`, `tests/e2e/` | Vitest unit tests next to the code; Playwright browser tests                                      | [testing guide](docs/guides/testing.md)                                       |

## Dependency rules

- `src/sim` imports nothing from `src/game`, `src/preview` or Phaser, and never
  reads the wall clock or `Math.random` (ESLint enforces all of it for Phaser,
  `Date.now` and `Math.random`). Time comes in as ticks; randomness from the
  seeded generator in `GameState.rngState` (`src/sim/random.ts`).
- `src/game` reads sim state and calls sim functions; it holds no game rules.
  Randomness that only changes looks (fidget timing) may live here.
- `src/preview` and `scripts/` may import types and pure helpers from
  `src/game` (for example `spriteIndex.ts`, `artUrls.ts`); the game never
  imports from them.
- Only `src/main.ts` exposes globals (`window.__game`, `window.__session`), for
  the browser tests.

## State and time

- **All game state is `GameState`** (`src/sim/state.ts`): plain JSON data, one
  object, mutated in place by the sim. Nothing else holds rule state; the game
  layer keeps only drawing state (sprites, tweens, the open panel).
- **Time:** `FixedStepClock` (`src/sim/clock.ts`) turns real milliseconds ×
  the dev time scale into whole 100 ms ticks. `tick()` runs, in order:
  `stepWorkers`, `updateKitchen`, `updateJobs`, `updateCustomers`,
  `reachLevels`, and returns `SimEvent`s for the HUD and overlays.
- **Saving:** `Session.save` serializes the state with `SAVE_VERSION`
  (`src/sim/save.ts`) to a `SaveStore`: `localStorage` normally, or a preset
  store (`?dev&preset=…`) that never writes. A save with another version is
  discarded: there are no migrations before release, so **bump `SAVE_VERSION`
  whenever `GameState`'s shape changes**. Autosave runs every 5 s and when the
  page is hidden (`src/game/autosave.ts`).

## Main flows

**A frame.** `RestaurantScene.update` calls `Session.update(delta)`, which
runs the ticks due; just before the last one the scene records walker
positions so `Motion` can draw them smoothly between ticks. Then the figures,
editor, overlays and HUD redraw from the state and the tick's events.

**A player action** (cook, buy, hire, expand, buy a node, move furniture). The
HUD or a gesture reports the tap to the scene; the scene calls the sim's check
(`cookCheck`, `buyCheck`, `canMoveItem`, …) to grey out what can't be done, and
the matching action, which takes what the check found
([sim.md](docs/architecture/sim.md), "Check and act").

**The service loop** lives in the sim: zombies arrive along the street
(`street.ts`, `customers.ts`), `jobs.ts` hands each free worker its most
urgent job, `tasks.ts` walks it through the job's stops, `kitchen.ts` runs the
cooking, `ledger.ts` pays coins and XP and grants levels.

## Where new work goes

| You are adding…                                | Put it in                                                                                                                            |
| ---------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| A rule, number or unlock                       | `src/sim/` (numbers next to their table: `recipes.ts`, `books.ts`, `catalog.ts`, `skillNodes.ts`), and the table in `docs/design.md` |
| A player action                                | A check/act pair in `src/sim/`, then a button or gesture in `src/game/` that calls it                                                |
| A bonus from the skill tree (or later records) | `src/sim/bonuses.ts`; read numbers through `boosted()`                                                                               |
| A new field in `GameState`                     | `state.ts`, the save check in `save.ts`, `SAVE_VERSION` + 1, and the presets in `presets.ts`                                         |
| Something drawn                                | `src/game/` (a pure helper with a unit test, plus the Phaser part)                                                                   |
| A panel or menu                                | `src/game/ui/`; the Hud opens every panel through its `openPanel` (which adds Close)                                                 |
| A sprite or animation                          | `art/final/<asset>/` + `art/sprites.json`, then `npm run sprites:pack` (skills: `make-sprite`, `make-character`, `make-object`)      |

## Planned, not built

- **Offline catch-up** (step 13): simulate time away on load, with a return
  summary; must count bonuses, simmering dishes and the bell's cooldown, and
  keep idle ticks cheap.
- **VIP customers** (V1–V8): the first zombie types the sim knows; see
  `docs/design.md`, "VIP customers".
- **iOS** (after v1, through Capacitor).
