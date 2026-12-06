# Dine of the Dead

Isometric pixel-art restaurant sim. The player feeds zombies. Browser first
(TypeScript, Phaser 4, Vite); iOS later.

- Design: `docs/design.md`. Build order: `docs/build-plan.md`. Art rules:
  `docs/art-style.md`.
- Stay inside v1 scope in `docs/design.md`. Don't add cut mechanics without
  asking.

## Development process (required)

Build one step of `docs/build-plan.md` at a time: build → test → refactor →
retest (`npm run check`) → commit. Never start the next step until the current
one passes. Never build several features at once.

Refactor pass, every step, before committing:

1. Go through the checklist: duplication (including with code from earlier
   steps), dead code, unclear names, files getting too large, and missing or
   redundant tests.
2. Run `/simplify` on the step's changes.
3. Retest, then report a **Refactor** line in the step summary: what changed,
   or that nothing needed to.

Every 3 steps, review the whole codebase, not just the latest diff.

## Code layout

- `src/sim/` — game rules in plain TypeScript. **Must not import Phaser** (lint
  enforces this). Deterministic: time comes in as an argument, never from
  `Date.now()` or `Math.random()` directly.
- `src/game/` — Phaser scenes and rendering. Reads sim state and sends player
  actions to the sim; holds no game rules.
- `tests/e2e/` — Playwright browser tests.

## Commands

- `npm run dev` — dev server
- `npm test` — unit tests (Vitest)
- `npm run e2e` — browser tests (Playwright)
- `npm run check` — typecheck, lint, format check, unit tests, browser tests
