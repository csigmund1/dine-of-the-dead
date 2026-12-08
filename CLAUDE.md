# Dine of the Dead

Isometric pixel-art restaurant sim. The player feeds zombies. Browser first
(TypeScript, Phaser 4, Vite); iOS later.

- Design: `docs/design.md`. Build order: `docs/build-plan.md`. Art rules:
  `docs/art-style.md`.
- Stay inside v1 scope in `docs/design.md`. Don't add cut mechanics without
  asking.
- Work on branch `v1-build`, never on `main`.

## Starting a session

Read this file, `docs/build-plan.md` (Progress and "Notes for later steps"),
and `docs/design.md`. For art work, also read `docs/art-style.md`. The
Progress section says which step is next.

Derived art (a draft that reuses frames, e.g. "legs from the approved walk"):
before claiming it matches, diff the draft itself against the frames it reuses,
every frame (`node art/tools/diff-frames.cjs <source> <draft> se|ne [rows]`),
and report the counts. Never infer a match from comparing two drafts or from
intermediate files. Scripts that build derived frames must leave the reused
pixels alone outside the area they are meant to change.

PixelLab: never call its tools from the main session. Show the user the exact
call and its cost, get an OK, then hand the approved calls to the `pixellab`
subagent (`.claude/agents/pixellab.md`, recipes in `docs/pixellab-notes.md`)
and review its one contact sheet.

## Development process (required)

Build one step of `docs/build-plan.md` at a time: build → test → refactor →
retest (`npm run check`) → commit. Never start the next step until the current
one passes. Never build several features at once. Split a big step into
sub-commits (12a, 12b, …).

Testing, every step:

- Unit tests for rules in `src/sim` (and for pure helpers in `src/game`).
- A Playwright browser test in `tests/e2e/` for anything the player sees.
- A screenshot from that test, which you open and actually look at.

Refactor pass, every step, before committing:

1. Go through the checklist: duplication (including with code from earlier
   steps), dead code, unclear names, files getting too large, and missing or
   redundant tests.
2. Run `/simplify` on the step's changes (4 parallel review agents: reuse,
   simplification, efficiency, altitude). Apply the fixes and note any skips.
3. Retest with `npm run check`, then commit.

Every 3 steps, review the whole codebase, not just the latest diff.

Docs, as things change: update the Progress section of `docs/build-plan.md`
(and its "Notes for later steps"), the tables in `docs/design.md`, and
`docs/art-style.md` for art decisions (palette, anchor point).

Step summary, at the end of every step or sub-step:

- What was built and how it was tested.
- A **Refactor:** line: what the checklist and `/simplify` changed, what was
  skipped and why, or that nothing needed to change.
- A "try it" URL: `npm run dev` → http://localhost:5173/?dev&speed=2 (dev mode
  has "+100 coins" and "Level up" cheats).

Ask the user before pushing, and before starting each next step or sub-step.

## Code layout

- `src/sim/` — game rules in plain TypeScript. **Must not import Phaser** (lint
  enforces this). Deterministic: time comes in as an argument, never from
  `Date.now()` or `Math.random()` directly.
- `src/game/` — Phaser scenes and rendering. Reads sim state and sends player
  actions to the sim; holds no game rules.
- `tests/e2e/` — Playwright browser tests.

## Conventions

- Check/act pairs share the `Check` type (`src/sim/check.ts`): the check
  returns `{ result: 'ok', ...whatTheActionNeeds }` or `{ result: reason }`;
  the action uses what the check found instead of looking it up again. Menus
  read `.result`.
- Furniture rules live in the sim: `placeItem`/`moveItem`/`canMoveItem` enforce
  `canPlaceAt` (`src/sim/layout.ts`: nothing may be cut off from the door).
  Tests that need a layout the game would refuse use `placeAnyway`
  (`src/sim/testUtils.ts`).
- `jobs.ts` decides who takes which job; `tasks.ts` carries a task out.
  Pointer gestures are in `src/game/gestures.ts`.
- The HUD (`src/game/ui/hud.ts`) shows what it is given and reports clicks.
  Every panel goes through `openPanel`, which gives it a Close button.

## Standing UI rules

- Furniture moves only by dragging, and turns only with the curved arrows round
  its foot (left and right; only the turns it has art for show), all only in
  Edit mode.
- Tapping empty floor sends a worker there only with `?dev`.
- Plates from departing zombies go to the sink.
- Locked cookbook recipes show as "???" (with real art: a silhouette of the
  dish).

## Commands

- `npm run dev` — dev server
- `npm test` — unit tests (Vitest)
- `npm run e2e` — browser tests (Playwright)
- `npm run check` — typecheck, lint, format check, unit tests, browser tests
