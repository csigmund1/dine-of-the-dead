---
name: make-sprite
description: Make a character sprite or a character animation for Dine of the Dead (a new worker look, the zombie, a new animation such as walk, eat or sit), or refine an existing one that flickers, slides or loops badly. PixelLab makes raw frames, Aseprite finishes them. Interviews the user about look and motion (and takes reference images), knows the 48 px scale, anchor, directions and loop rules, runs PixelLab through the pixellab subagent with approval, and reviews drafts before wiring. Use for "refine the cop's walk", "/make-sprite zombie", "/make-sprite worker cook animation" and the like.
---

# Make a character sprite or animation

A brand-new zombie customer look from a blurb, end to end: use the
`make-character` skill instead.

The user names what they want (`/make-sprite zombie`, `/make-sprite zombie eat`).
You interview them, then follow the steps below. To **refine an existing
animation**, skip to step 4: no interview, and usually no PixelLab.
Read first: `CLAUDE.md` (PixelLab and derived-art rules), `docs/art-style.md`,
`docs/pixellab-notes.md`, `art/tools/README.md`, and
`docs/architecture/rendering.md` and `docs/architecture/art-pipeline.md` (what
the game expects from the sprite).

## What you already know (don't ask)

- **Scale:** 48 px. Frames are 48×48; a standing figure is 16–22 px wide and
  40–44 px tall (the worker: 16–21 × 44). Floor tiles are 48×24, 2:1 iso.
- **Anchor:** `{ x: 24, y: 46 }`: feet end on row 45, centred between columns
  23 and 24, in every frame. `sprites:check` enforces it.
- **Directions:** SE and NE are drawn (PixelLab `south-east`, `north-east`);
  SW and NW are mirrors in the game. Never generate SW or NW.
- **Light** from the top left; black single-colour outline; palette
  `art/palette.hex` (propose additions, get an OK).
- **Motion rules** (the user's standards): every loop is seamless, the last
  frame flowing into the first (a walk ends on the pose just before frame 0);
  the head faces the direction of travel; idle is a still pose with a rare,
  very subtle fidget (the worker's: a hand-made 1 px breath, 3 frames at 3 fps,
  played every 3–8 s), never a bouncy breathing loop. 8 fps unless set in
  `art/sprites.json`.
- **The approved reference:** the worker, PixelLab character
  `c57af13b-408d-480f-8681-850819d2c1c8`; packed frames in
  `art/final/worker/`, shown on `/sprites.html`. Match its proportions,
  outline and detail level.
- **What the game draws itself:** props (pot, bowl, plates). Characters hold
  nothing: "empty hands, holding nothing".
- **The zombie** (12c, done 2026-12-09): `idle`, `walk`, `sit` and `eat` in
  `art/final/zombie/` (48×52 frames, anchor (24, 50), imported by
  `art/tools/import-zombie.cjs`), drawn by `CustomerFigures` with
  `customerPose` (`src/game/pose.ts`). Seated animations are listed in
  `seated` in `art/sprites.json` (no feet check) and drawn with their feet on
  the chair tile's floor point.

## 1. Interview (AskUserQuestion, 1–4 questions per round)

- **A new character:** who it is, silhouette and build, clothes and colours,
  how undead or how human, one or two details that read at 48 px. Offer
  concrete options, a recommendation first, and tie them to the worker so the
  cast matches.
- **An animation:** what the body does, which parts move and which stay still,
  how big and how fast, loop or play-once, what it starts and ends on (idle,
  `stand-carry`), whether the game times it (like `place`, stepped by the
  sim's handling pause).
- **Reference images:** look at them yourself and put what you see into words.
  Send an image to PixelLab only if the user confirms it is their own or
  licensed for AI use; never third-party asset packs or game art (e.g.
  Gridwright, `docs/art-style.md`). Our own approved frames are always fine.

## 2. Pick the recipe (costs in `docs/pixellab-notes.md`)

Cheapest first: reuse approved frames in
Aseprite (0), then a skeleton or edit from an approved frame, then a new
generation. Simple motion (a fidget, a nod, a sway) is always made in Aseprite.

| Need                                     | Recipe that worked                                                                                                         | Cost        |
| ---------------------------------------- | -------------------------------------------------------------------------------------------------------------------------- | ----------- |
| New character                            | `create_character` v3, size 48, `high top-down`, single black outline, medium detail; describe looks only, no props        | 2           |
| Standing pose / idle                     | the character's SE and NE rotation, 1 frame                                                                                | 0           |
| Subtle fidget                            | by hand from idle (shift head and shoulders 1 px for 3 frames), not generated                                              | 0           |
| Walk                                     | `animate_character` v3 `template_action="walking"`, one direction per call, NE into the same `animation_group_id`          | 1 per dir   |
| A pose change (place, sit)               | skeleton recipe: `estimate_skeleton` on the start frame, move only the joints that should move, `animate_with_skeleton_v3` | 0.1 + 3/dir |
| Same motion, different arms (walk-carry) | edit one frame per direction (`edit_image_pixen`), composite onto the approved frames (`art/tools/composite-carry.cjs`)    | 1 per dir   |

What didn't work (don't repeat): generated idles (too bouncy or far too big),
template clips (drift to a side view), custom v3 walks (one step, no loop),
object words anywhere in a prompt (they draw props), `edit_image_pixen` for a
new pose (redraws the figure), back-view descriptions of hidden hands, start
poses with a foot in the air. Full log: `docs/plans/completed/handoff-worker-animations.md`.

## 3. Run it (approval first)

Show the user each exact call and its cost; on an OK, brief the `pixellab`
subagent with the exact calls, character id, directions and draft name. It
crops frames to 48×48 (`art/tools/crop-to-window.cjs`), writes them to the
drafts sprite, snaps, packs and makes one contact sheet. A new character gets
its own drafts sprite in `art/sprites.json` (`"draft": true`, like
`worker-drafts`); never write into an approved sprite's folder.

## 4. Finish it in Aseprite

Follow "A refinement, step by step" in `docs/architecture/art-pipeline.md`, on
the drafts from step 3 or on the approved frames. Generated frames are never the
final animation, and **the user never sees them before this step is done**, also not as a first
draft (their rule, 2026-12-26). Ask PixelLab for more (step 3, with approval) only when a pose
is missing that the existing frames can't give.

## 5. Review before showing

- Open the contact sheet (SE row, then NE row, each ending with frame 0 again)
  and check the seam, the facing, the feet on the anchor, nothing held, no
  stray pixels.
- Derived frames (reusing approved ones): diff the draft itself against every
  reused frame (`node art/tools/diff-frames.cjs <source> <draft> se|ne [rows]`)
  and report the counts; never infer a match from intermediate files.
- Fix-ups (stray pixels, trims, a face) are made in the `.aseprite` file or its
  recipe, not in the PNGs.
- For a refinement, pass `gate` and the blind review, make the before-and-after
  page (`npm run sprites:ase -- review`), and look at it in a browser before the user does.
- Show the user the sheet, the costs and generations left, and the preview
  link (`npm run dev` → http://localhost:5173/sprites.html).

When presenting alternatives, follow the [visual comparisons](../make-hud-object/SKILL.md#visual-comparisons) workflow for a numbered sheet and interactive HTML preview. Compare loops at the same speed, scale and foot anchor. Include facing, pause and frame stepping.

## 6. After approval

Move the frames and the `.aseprite` file into the sprite's folder, `npm run sprites:pack`, wire it in
following `CLAUDE.md`'s step process (unit and browser tests, a screenshot you
look at, `/simplify`, `npm run check`, commit), and record the calls, ids and
lessons in `docs/pixellab-notes.md`.
