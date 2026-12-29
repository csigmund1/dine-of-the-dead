---
name: build-step
description: Build one feature, or one step of a bigger one, for Dine of the Dead the required way - build, test (unit, Playwright, a screenshot you look at), refactor checklist plus /simplify, npm run check, commit, update the docs, and write the step summary. Use when starting or finishing a feature or a step of its plan ("build the stats page", "next step", "finish step 2"), or when the user asks for the step summary.
---

# Build one step

The required cycle for every feature and every step of one. Never
start the next step until this one passes, and never build several features at
once. A big step is split into sub-commits (2a, 2b, …), each a full cycle.

## 0. Before you start

- Ask the user before starting each step or sub-step, unless they have said to build
  the whole plan; then report each step as it is committed.
- Agree with the user what "done" means: that is the acceptance test. A feature that
  needs several steps gets a plan in `docs/plans/` with a "Done when" for each.
- Read the relevant part of `docs/design.md`, and the architecture
  doc for the code it touches (`docs/INDEX.md` says which).
- Check the branch: never work on `main`.

## 1. Build

The smallest version of the feature. Rules in `src/sim` (check/act pairs,
bonuses through `bonuses.ts`), drawing and input in `src/game`.

## 2. Test

- Unit tests for every rule in `src/sim`, and for pure helpers in `src/game`.
- A Playwright test in `tests/e2e/` for anything the player sees.
- A screenshot from that test, which you open with Read and actually look at. Each run
  empties `test-results/`, so look before running anything else.
- When there is an approved mockup, count the pixels that differ from it.
- Iterate with targeted runs (`npx vitest run <file>`,
  `npx playwright test <file>`); see `docs/guides/testing.md`.

## 3. Refactor

1. Checklist: duplication (including with code from earlier steps), dead code,
   unclear names, files getting too large, missing or redundant tests.
2. Run `/simplify` on the step's changes (reuse, simplification, efficiency,
   altitude). Apply the fixes and note any you skip, with the reason.
3. Every 3 steps, review the whole codebase, not just the latest diff, and
   note the date in `docs/build-log.md`.

## 4. Retest and commit

`npm run check` (typecheck, lint, format, sprites check, unit, e2e) must pass.
Then commit, chained so that a failure stops it (`npm run check && git commit …`). If a
test you didn't touch fails, run it alone: if it passes, run the check again and note it in
`docs/TECH_DEBT.md`. Ask the user before pushing.

## 5. Update the docs (only what changed)

- A dated entry in `docs/build-log.md`, and the feature's plan in `docs/plans/`
  if it has one. An idea that is now built leaves `docs/future-work.md`.
- `docs/design.md` tables and text if numbers or behaviour changed.
- `docs/architecture/*.md` and `ARCHITECTURE.md` if a contract, module or
  dependency changed; `docs/TECH_DEBT.md` for anything deferred.
- `docs/art-style.md` for art decisions (palette, anchors, sizes).
- A new significant architectural choice: a record in `docs/decisions/`.

## 6. Step summary (end of every step or sub-step)

- What was built and how it was tested.
- **Refactor:** what the checklist and `/simplify` changed, what was skipped and
  why, or that nothing needed to change.
- Try it: `npm run dev` → http://localhost:5173/?dev&speed=2 (dev mode has
  "+100 coins" and "Level up" cheats; `&preset=late` opens a ready-made diner).

Then ask the user before starting the next step.
