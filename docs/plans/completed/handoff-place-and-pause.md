# Handoff: the worker's `place` animation and the handling pause (step 12b)

> **Completed handoff (archived 2026-12-20).** Kept for its history and lessons.
> The paths and step notes it mentions may have moved: `docs/build-plan.md`'s
> old Progress notes are now in `docs/build-log.md`.

Written 2026-12-07, after `walk-carry` was approved and wired in (`19ba213`).

**Status (2026-12-07): done.** The `place` and `stand-carry` art is approved
and wired in with the handling pause (see build-plan Progress and Notes, and
`docs/pixellab-notes.md`, "Posed frames from a skeleton"). 2.7 PixelLab
generations remain. Kept for the history of how it was made.

## Prompt for the next session

> Continue Dine of the Dead in ~/Desktop/projects/dine-of-the-dead on branch
> v1-build. Follow CLAUDE.md. Read docs/build-plan.md (Progress and notes),
> docs/art-style.md, docs/pixellab-notes.md, art/tools/README.md and
> docs/plans/completed/handoff-place-and-pause.md first.
>
> Do these one at a time, asking me before starting each:
>
> 1. **`place`** (SE and NE): standing, the hands go from the walk-carry pose
>    forward and down to set something down. It plays once, and pick-up is
>    `place` played backwards. Empty hands, because the game draws the props.
> 2. **The handling pause**: about 1 s (whole ticks) standing at every pick-up
>    and drop-off before acting. The sim exposes whether the worker is picking
>    up or putting down.
>
> Use subagents where appropriate:
>
> - **PixelLab:** only through the `pixellab` subagent. Show me each exact call
>   and its cost first, then review its contact sheet yourself.
> - **Pixel work:** an Opus subagent for frame-by-frame audits or tricky
>   compositing fixes.
> - **Refactor pass:** the `/simplify` reviewers.
>
> Drafts go in `art/sprites/worker-drafts/` until I approve them.

## Context

- **How walk-carry was made:** one `edit_image_pixen` per direction gave a
  single frame with the arms in front ("empty hands, holding nothing").
  `art/tools/composite-carry.cjs` then pasted its upper body onto every walk
  frame and erased the walk's hands. This worked; generated animations and
  multi-frame sheets did not. Do `place` the same way: about 1 generation per
  direction for the "reaching forward and down" key pose, with in-betweens made
  by compositing. 14 generations are left.
- **No standing carry pose exists yet.** The idle body sits about 2 px left of
  the walk frames and has a wider apron, so the carry template doesn't drop
  onto it unchanged. Either fix that join, or use walk SE 6 (legs together) as
  the standing base.
- **Play-once list:** add `place` to `PLAY_ONCE` in `src/game/spriteIndex.ts`
  (or add the per-animation `loop` flag from the build-plan notes).
- **The carried prop:** `StatusOverlay` draws it at `CARRY_HEIGHT` 16. While
  standing or placing it should follow the hands. See the walk-carry review
  note in the build plan.
- **The pause:** `visit` in `src/sim/tasks.ts` acts as soon as the worker is
  beside the stop, and every pick-up and drop-off goes through it, so one
  change covers them all. Keep it deterministic. Bump `SAVE_VERSION` (11) if
  worker state changes, and test that saves still load.
