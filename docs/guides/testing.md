# Testing

Every step needs unit tests for its rules, a browser test for anything the
player sees, and a screenshot from that test that you open and look at
([CLAUDE.md](../../CLAUDE.md)). This guide covers how.

## Commands

| What                          | Command                                                                                  |
| ----------------------------- | ---------------------------------------------------------------------------------------- |
| Everything (the commit gate)  | `npm run check`: typecheck, lint, format, `sprites:check`, `docs:check`, unit, e2e       |
| All unit tests                | `npm test`                                                                               |
| One unit test file or name    | `npx vitest run src/sim/kitchen.test.ts` · `npx vitest run -t "simmer"`                  |
| All browser tests             | `npm run e2e`                                                                            |
| One browser test file or name | `npx playwright test tests/e2e/cooking.spec.ts` · `npx playwright test -g "dinner bell"` |
| Fix formatting                | `npm run format` (Prettier also formats Markdown)                                        |

Playwright starts `npm run dev` itself, or reuses one already on port 5173
(`strictPort`: a second dev server fails instead of moving ports). Install the
browser once with `npx playwright install chromium`.

## Unit tests (Vitest)

- Next to the code: `src/**/x.test.ts`, `scripts/**/x.test.ts`.
- Sim tests build states with the helpers in `src/sim/testUtils.ts`: `rich`,
  `atLevel`, `owning(...nodes)`, `oneSeat`, `noArrivals`, `stockBrainBites`,
  `seatZombie`, `runUntil`, and `placeAnyway` for a layout the game would refuse.
  `createInitialState(seed)` takes a fixed seed, so runs repeat exactly.
- Pure helpers in `src/game` (geometry, poses, the brain screen's camera) get
  unit tests too; keep Phaser out of them so they run without a browser.
- `src/game/spriteIndex.test.ts` reads the packed `public/assets/sprites/index.json`:
  it fails if the packed `place` animation no longer matches the sim's
  `PLACE_ANIMATION`.

## Browser tests (Playwright)

- `tests/e2e/helpers.ts` is the toolbox: `startGame(page, '?dev&speed=4')`
  (returns the console errors, which a test should expect to be empty),
  `clickTile`, `drag`, `enterEditMode`, `cookAt`, `stockCounter`,
  `noArrivals`, and readers for items, workers, customers, coins and what each
  figure is showing. Add new probes there rather than in a spec.
- Tests reach the game through `window.__game` and `window.__session`
  (`src/main.ts`) and the scene's public methods.
- **Clicks go by screen position** (`tileScreenPos`), so a change to anchors,
  origins, zoom or the camera can move them.
- **Less motion** is the game's own setting, so `emulateMedia` does nothing: call `reduceMotion(page)`
  before `startGame`.
- Headless Chrome renders in software and the ground is costly: tests that
  sample frames run at `?speed=0.5` (see `worker-place.spec.ts`).
- **Screenshots:** `page.screenshot({ path: 'test-results/<name>.png' })`, or
  `shotAround(page, tile, path)` for a close-up. `test-results/` is ignored by
  git. Open the picture and check it; a passing assertion is not a visual check.
- Dev URLs: `?dev` (cheats, debug readout, dishes cook in 3 s), `?speed=N`,
  `?dev&preset=new|early|mid|late|endgame` (a ready-made restaurant, never
  saved), `?dev&look=zombie-glutton` (every zombie drawn with that sprite; no
  rules change), `?dev&frenzy` (the prototype of the frenzy, never saved;
  [core-loop.md](../plans/core-loop.md)), `?dev&vip=high-roller` (every zombie is that VIP by the real
  rules, at any level; `vip=normal` for no VIPs). `startGame` lets only ordinary
  zombies come unless the address has `vip=`.
