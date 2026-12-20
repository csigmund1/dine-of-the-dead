# Handoff: the worker's walk-carry and cook animations (step 12b)

> **Archived handoff (2026-12-20).** walk-carry was finished another way; `cook`
> is still shelved. Read Part 2 before trying `cook` again.
> The paths and step notes it mentions may have moved: `docs/build-plan.md`'s
> old Progress notes are now in `docs/build-log.md`.

**Historical (2026-12-07):** walk-carry is done and wired in, and cook is
shelved. The next session starts from `docs/plans/completed/handoff-place-and-pause.md`. This
file stays as the log of the PixelLab calls tried.

Written 2026-12-07 at the end of a long session, to retry these animations in a
fresh context. Part 1 is the prompt to start the new session with. Part 2 lists
every PixelLab call made so far, word for word, with what came back, and where
the prompts seem to go wrong.

## Part 1: prompt for the new session

> Continue Dine of the Dead in ~/Desktop/projects/dine-of-the-dead on branch
> v1-build. Follow CLAUDE.md. Read docs/build-plan.md (Progress and the step-12
> notes), docs/art-style.md (Rules, Generation settings, PixelLab notes) and
> docs/plans/completed/handoff-worker-animations.md (all of it, especially Part 2: the exact
> PixelLab calls tried so far and why they failed) before starting.
>
> Goal: two worker animations for review, SE and NE (SW and NW are mirrors).
>
> 1. **walk-carry**: the approved 8-frame walk (`art/sprites/worker/walk-*`),
>    unchanged except the arms: both hands held still together in front of the
>    belly, as if carrying something. **Empty hands, no object** (the game draws
>    the pot, bowl or plates itself, in front of the body). The arms must not
>    swing. Starting point: draft `walk-carry-pixen1` on /sprites.html. The user:
>    "SE is very close, but a random object pops up and the arms swing around a
>    little too much. NE: the arms swing all over the place, redo it."
> 2. **cook**: a loop at a stove: standing still, both hands in front of the
>    belly making a small stirring motion. Every cook draft so far was rejected
>    (deleted from the drafts).
>
> Rules: PixelLab is on the trial plan (15 generations left on 2026-12-07, one
> job at a time; `edit_animation` and `edit_image` need a paid tier). Before
> each call, show me the exact prompt and parameters and its cost, and wait for
> my OK. Put every result in the `worker-drafts` sprite
> (`art/sprites/worker-drafts/`, shown on /sprites.html, never loaded by the
> game), check the loop seam (last → first frame) before showing it, and get my
> OK before moving anything into `art/sprites/worker/` and wiring it in.
>
> After these: `place` (SE and NE; pick-up may be `place` played backwards), and
> the ~1 s pause whenever a worker picks something up or puts it down (stove,
> counter, table, sink), which is game-rule work in src/sim (see the end of
> Part 2).

## Part 2: what was tried

Character: PixelLab `c57af13b-408d-480f-8681-850819d2c1c8` ("Worker cook 48",
48 px, high top-down). The approved walk is its `walk-loop` animation (group
`46f5f208-2aca-492d-97d3-fe101b96ca00`, `mode: "v3"`, `template_action:
"walking"`); our packed copy is `art/sprites/worker/walk-{se,ne}-{0..7}.png`.

Generations used in this session: 8 (15 left). Results that were kept as drafts are in
`art/sprites/worker-drafts/` under the names below.

### 1. walk-carry, v3 custom animation from the walk (draft `walk-carry-ai1`, rejected)

```
animate_character(
  character_id = "c57af13b-408d-480f-8681-850819d2c1c8",
  mode = "v3", directions = ["south-east"], frame_count = 8, keep_first_frame = false,
  animation_name = "walk-carry",
  custom_start_frame_url = <walk-loop SE frame 0>,
  end_frame_url = <walk-loop SE frame 7>,
  action_description = "walking forward at a steady pace while carrying something with both
    hands: forearms held forward in front of the belly at waist height, elbows bent, arms do not
    swing; the legs keep walking in a smooth repeating step cycle")
```

Result (1 generation): an ordinary walk. The arms swing at the sides and the
figure drifts sideways between frames.

### 2. A still carrying pose (draft `hold-pose`, rejected)

```
animate_character(
  character_id = "c57af13b-…", mode = "v3", directions = ["south-east"],
  frame_count = 4, keep_first_frame = false, animation_name = "hold-pose",
  action_description = "standing in place, raises both forearms forward in front of the belly
    with elbows bent and hands close together, as if holding a pot in front of him, then holds
    that pose still")
```

Result (1 generation): the hands stay at the hips and the body turns toward the
front. Meant as the start pose for a carry walk and for `place`; not usable.

### 3. walk-carry by hand (draft `walk-carry-hand`, rejected: "doesn't really look good")

No generation. `art/tools/composite-carry.cjs`: the passing frame's upper body
(arms against the body), shifted by each frame's bob, over each frame's legs;
swinging hands erased below the belt; two small hands drawn over the belt (SE).
Stiff, and the hands read poorly.

### 4. cook, v3 custom (draft `cook-ai1`, rejected and deleted)

```
animate_character(
  character_id = "c57af13b-…", mode = "v3", directions = ["south-east"],
  frame_count = 8, keep_first_frame = false, animation_name = "cook",
  end_frame_url = <SE rotation, i.e. the standing pose>,
  action_description = "standing in place cooking: holds a spoon in the right hand and stirs a
    pot in front of him at waist height with a small circular arm motion, left hand steady at
    his side; feet do not move, body barely moves, a calm repeating stir")
```

Result (1 generation): loops cleanly (first and last frames ≈ the standing
pose) but the motion is a gesture: a ladle raised at his right side, the left
arm swinging out.

### 5. walk-carry, v3 with the hand-made frames as start and end (draft `walk-carry-ai2`, rejected)

```
animate_character(
  character_id = "c57af13b-…", mode = "v3", directions = ["south-east"],
  frame_count = 8, keep_first_frame = false, animation_name = "walk-carry-ai2",
  custom_start_frame_url = <walk-carry-hand SE frame 0, padded to 64×64 at (8, 8)>,
  end_frame_url = <walk-carry-hand SE frame 7, padded the same way>,
  action_description = "walking forward in a smooth repeating step cycle while carrying
    something heavy in front: both forearms held forward together in front of the belt exactly
    as in the start pose, hands together, arms locked still and never swinging; only the legs
    move")
```

Result (1 generation): the hands come in slightly but hang at the sides, drawn
grey; a small swing remains.

### 6. cook again, stricter (draft `cook-ai2`, rejected and deleted)

```
animate_character(
  character_id = "c57af13b-…", mode = "v3", directions = ["south-east"],
  frame_count = 8, keep_first_frame = false, animation_name = "cook-ai2",
  end_frame_url = <SE rotation>,
  action_description = "standing still at a stove, stirring a pot that is directly in front of
    his belly: both hands held in front of the body at waist height, the right hand moving a
    spoon in a small slow circle in front of him; elbows close to the body, arms never reach out
    to the sides; head, legs and feet stay still")
```

Result (1 generation): frames 1–2 stir in front with both hands; then the arms
swing wide with a ladle again.

### 7. edit_animation on the approved walk (refused, nothing spent)

```
edit_animation(
  frames = [walk-loop SE frames 0–7 URLs, walk-loop NE frames 0–7 URLs],
  description = "both hands held together in front of the belly at waist height, forearms
    forward and elbows bent, as if carrying something in front; the arms stay in that held
    position and do not swing. Keep everything else exactly the same: the legs, steps, head,
    outfit and the walking motion.")
```

Refused: needs a tier 1 subscription (it would cost 10 per call).

### 8. edit_image_pixen on a sheet of all 16 walk frames (draft `walk-carry-pixen1` SE, mostly)

Input: a 192×192 sheet, 4×4 cells of 48×48: row 1–2 SE frames 0–7, rows 3–4 NE
frames 0–7 (our packed frames), uploaded with `get_upload_url`.

```
edit_image_pixen(
  image_url = "upload:<the sheet>",
  description = "This is a sheet of 16 walking frames of the same chef. On every frame, change
    only the arms: both hands held together in front of the belly at waist height, forearms
    forward, as if carrying something in front of him; arms do not swing. Keep everything else
    exactly the same: each frame's legs, step pose, head, outfit, position and size.")
```

Result (1 generation): SE frames 0, 1, 3–7 have the hands together in front and
keep the steps; frame 2 has the arms flung wide. NE: frames 0–3 stay back views,
frames 4–7 were turned to face the front (and one had its feet off the anchor).
NE was discarded.

### 9. edit_image_pixen, SE frame 2 alone (now `walk-carry-pixen1-se-2`)

```
edit_image_pixen(
  image_url = "upload:<walk-se-2.png, 48×48>",
  description = "Change only the arms: both hands held together in front of the belly at waist
    height, forearms forward and elbows close to the body, as if carrying something in front of
    him. Keep everything else exactly the same: the legs and step pose, head, outfit, position
    and size.")
```

Result (1 generation): matches the rest of the SE frames.

### 10. edit_image_pixen, NE only (draft `walk-carry-pixen1` NE, rejected: arms swing)

Input: 192×96 sheet, 4×2 cells: NE frames 0–7.

```
edit_image_pixen(
  image_url = "upload:<the NE sheet>",
  description = "A sheet of 8 walking frames of the same chef seen from behind, walking away up
    and to the right. On every frame change only the arms: both arms bent with the hands held
    together in front of his belly, hidden by his body, as if carrying something in front of
    him; the arms do not swing out to the sides. Keep everything else exactly the same: seen
    from behind, each frame's legs and step, head, outfit, position and size.")
```

Result (1 generation): all eight stay back views, but the arms still move
around from frame to frame.

### Where the prompts seem to go wrong (my reading)

- **Object words make objects.** "carrying something", "pot", "spoon", "stove"
  led to drawn objects: the ladle in both cook tries, the brown object that
  pops up between the hands in `walk-carry-pixen1` SE. The game draws the prop
  itself, so prompts should say **empty hands, holding nothing** and describe
  only where the hands are.
- **v3 animate_character follows its own idea of the motion.** "walking" and
  "stirring" pull toward a normal arm swing or a big gesture; arm constraints
  in the text, and start/end frames, mostly set the look, not the arms.
- **Each frame is edited on its own.** Even on one sheet, edit_image_pixen
  places the arms a little differently per frame, which reads as swinging, and
  on a sheet mixing SE and NE it lost track of which way half the figures face.
  Same-direction sheets work better than mixed ones.
- **Back views are hard to describe.** "Hands in front, hidden by the body"
  still left the NE arms visible and moving.

### Ideas not yet tried

- **One good frame, then composite.** Get a single good carry upper body per
  direction (edit_image_pixen on one passing-pose frame, "empty hands" wording),
  then paste that same upper body onto all 8 walk frames with each frame's bob
  (`art/tools/composite-carry.cjs` with that frame as the template and no
  drawn-in hands). The arms are then identical in every frame, so nothing
  swings and nothing pops up. Cost: 1 generation per direction.
- **Cook from key poses.** edit_image_pixen on a same-direction sheet of 3–4
  copies of the standing pose, asking for hands in front of the belly at
  slightly different stir positions (empty hands), then loop them (A-B-C-B) at
  4–6 fps. Or the composite trick with a single "hands in front" upper body and
  a 1 px hand offset per frame.

### Useful facts

- Trial plan: one job at a time ("rate limit exceeded (1/1 jobs)" otherwise).
  v3 animate_character at 48/64 px costs 1 per direction; edit_image_pixen 1
  per image (max 256×256 area, sides multiples of 4).
- v3 frames come on a 64×64 canvas with the figure at (8, 8); cook came on
  48×64 at (0, 8). `art/tools/crop-to-window.cjs` finds the window.
- After cropping: `npm run sprites:snap -- worker-drafts`, then
  `npm run sprites:pack`, then reload /sprites.html.
- Permission rule `mcp__pixellab__*` is in `.claude/settings.local.json`.

### Still to do after the art

- `place` (SE, NE). Pick-up could be `place` reversed.
- The ~1 s handling pause (user's request, 2026-12-07): in `src/sim/tasks.ts`,
  `visit` acts as soon as the worker stands beside the stop. Make the worker
  stand there about 1 s (whole ticks) first, at every pick-up and drop-off
  (stove → pot, counter, chair/table, table → plates, sink), and expose which
  (picking up or putting down) so the game can play `place` or its reverse.
  Unit tests in src/sim; check that saves still load (`SAVE_VERSION`).
