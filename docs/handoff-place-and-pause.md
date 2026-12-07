# Handoff: the worker's `place` animation and the handling pause (step 12b)

Written 2026-12-07, after `walk-carry` was approved and wired in (commit
`19ba213`). Part 1 is the prompt to start the next session with. Part 2 is the
context it needs: what exists, what worked, and what to watch for.

## Part 1: prompt for the new session

> Continue Dine of the Dead in ~/Desktop/projects/dine-of-the-dead on branch
> v1-build. Follow CLAUDE.md. Read docs/build-plan.md (Progress and "Notes for
> later steps", especially the walk-carry review note), docs/art-style.md,
> docs/pixellab-notes.md, art/tools/README.md and
> docs/handoff-place-and-pause.md (all of it) before starting.
>
> Goal, in this order, one at a time (ask me before starting each):
>
> 1. **`place`** for the worker, SE and NE (SW and NW are mirrors): standing
>    still, the hands go from held in front of the belly (the walk-carry pose)
>    forward and down to set something on a counter, table, stove or sink, and
>    the animation plays once. Empty hands: the game draws the pot, bowl or
>    plates. Pick-up is `place` played backwards. Build it the way walk-carry
>    was built (Part 2): as few PixelLab generations as possible, then
>    composite with our own scripts.
> 2. **The handling pause**: a worker stands about 1 s (whole ticks) at every
>    pick-up and drop-off (stove → pot, counter, table/chair, table → plates,
>    sink) before acting, and the sim exposes whether it is picking up or
>    putting down so the game plays `place` or its reverse. Game-rule work in
>    src/sim with unit tests; the usual step cycle in CLAUDE.md.
>
> Rules:
>
> - **PixelLab only through the `pixellab` subagent** (`.claude/agents/pixellab.md`).
>   Never call PixelLab tools from the main session. Before each generating
>   call, show me the exact call (tool, prompt, parameters, input image) and its
>   cost and wait for my OK; then hand exactly that call to the subagent and
>   review its contact sheet yourself. 14 generations are left (trial plan, one
>   job at a time; `edit_animation`/`edit_image` need a paid tier).
> - **Use subagents for heavy or checkable work** so the main context stays
>   small: the `pixellab` subagent for every generation and download; a
>   general-purpose (Opus) subagent when a frame-by-frame pixel audit or a
>   careful compositing fix is needed; the four `/simplify` reviewers at each
>   refactor pass. Give each a self-contained brief and relay what matters.
> - Every result goes into the `worker-drafts` sprite (`art/sprites/worker-drafts/`,
>   shown on /sprites.html, never loaded by the game). Check the loop seam or,
>   for a play-once animation, its first and last frames against the poses it
>   joins (walk-carry before, idle after). Get my OK before moving anything into
>   `art/sprites/worker/` and wiring it in.
> - **Derived art:** before saying a draft reuses frames exactly, diff the draft
>   itself against its source with `art/tools/diff-frames.cjs` and report the
>   counts (CLAUDE.md). When I point at a specific pixel, change only that pixel
>   and prove nothing else changed.

## Part 2: context

### What exists now

- Worker sprite (`art/sprites/worker/`): `idle` (1 frame), `fidget` (3 frames,
  3 fps, plays once), `walk` (8), `walk-carry` (8), SE and NE. PixelLab
  character `c57af13b-408d-480f-8681-850819d2c1c8`.
- `walk-carry` was made by **compositing**, not by generating an animation:
  one PixelLab `edit_image_pixen` per direction gave a single frame with the
  arms held in front (empty hands); `art/tools/composite-carry.cjs` pastes
  that frame's upper body (above the belt) onto every approved walk frame,
  shifted by each frame's 1 px bob, and erases the walk's swinging hands below
  the belt (filling apron or trouser where a hand covered it). Templates:
  `art/tools/templates/walk-carry-se.png` (belt row 30, hands redrawn 1 px
  smaller by hand) and `walk-carry-ne.png` (belt row 28). Two NE pixels were
  fixed by hand afterwards (see `art/tools/README.md`).
- `cook` is shelved: a cooking worker stands idle at the stove.
- Game: `choosePose` (`src/game/pose.ts`) takes the walk to use (`walk` or
  `walk-carry`) and picks idle/fidget when standing. `WorkerFigures`
  (`src/game/workerFigures.ts`) plays the animations; `PLAY_ONCE` in
  `src/game/spriteIndex.ts` lists the play-once ones (add `place`, or do the
  per-animation `loop` flag from the build-plan notes). The carried prop is
  drawn by `StatusOverlay` at `CARRY_HEIGHT` 16 above the feet, in front of a
  worker facing the viewer and behind one walking away (`carriedDepth` in
  `src/game/walkerView.ts`).
- Sim: `visit` in `src/sim/tasks.ts` acts as soon as the worker stands beside
  the stop (`goBeside`), so pick-up and drop-off take no time today.
  `SAVE_VERSION` is 11 (`src/sim/save.ts`); bump it if worker state changes,
  and check that saves still load.

### What worked and what didn't (PixelLab)

- **Worked:** `edit_image_pixen` on **one** 48×48 frame with wording that only
  places the hands and says "empty hands, holding nothing", then compositing.
  One direction per call; same-direction inputs only.
- **Didn't:** v3 `animate_character` custom actions (they follow their own idea
  of the motion: big gestures, swinging arms, invented ladles); editing a sheet
  of many frames (each frame is edited separately, so the arms jitter and back
  views turn to the front); any object word ("pot", "spoon", "carrying
  something") draws an object.
- The NE edit came back with the torso a little broader; the user accepted it.
  Expect to fix a few stray pixels by hand after compositing, and expect the
  user to look closely at the legs (they must stay the source's pixels).

### Suggested plan for `place` (to propose to the user, not decided)

- Frames: about 3–4, standing, played once at ~8 fps. Frame 0 = the carry pose
  standing; the last frame = arms reaching forward and down. Pick-up plays it
  backwards; afterwards the worker shows `walk-carry` (when walking) or idle.
- A standing carry pose does not exist yet. The standing idle pose sits about
  2 px left of the walk frames and has a wider apron, so the carry template
  does not drop onto it unchanged. Options: composite the carry upper body onto
  the idle legs and fix the join, or use the walk's passing frame (SE 6, legs
  together) as the standing base.
- Probably 1 `edit_image_pixen` per direction for the "reaching forward and
  down" key pose (2 generations), with the in-between frame(s) made by
  compositing or blending the two upper bodies. Show the user the calls first.
- The carried prop should follow the hands down during `place`; that is the
  "give each pose its own hand position" note in the build plan.

### The handling pause (game rules)

- In `visit`, after `goBeside` succeeds, keep the worker standing about 1 s of
  sim ticks before `stop.act()`. Every pick-up and drop-off goes through
  `visit` (stove → pot, counter, table/chair, table → plates, sink), so one
  change there covers them all.
- Expose on the worker whether it is picking up or putting down (and for how
  long), so the game can play `place` or its reverse and keep the prop at the
  hands. Keep it deterministic (whole ticks, no `Date.now`/`Math.random`).
- Unit tests in `src/sim` (pause length, every stop kind, a worker re-planned
  mid-pause, saves still loading), a browser test with a screenshot.
