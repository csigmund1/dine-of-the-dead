---
name: make-character
description: Make a brand-new zombie customer for Dine of the Dead from a short blurb, end to end. Interviews the user about look and movement, writes the PixelLab prompts from the recipe that made the police officer zombie, runs it through the pixellab subagent after one cost approval, imports idle, walk (SE/NE), sit and eat (SE/NE), shows it on /sprites.html, then pauses for tweaks or approval and only then wires it into the game as a new customer look. Use for "/make-character a zombie chef who …", "make a new zombie customer", "add a new character". For a single new animation on an existing character, or the worker, use make-sprite instead.
---

# Make a new character (a zombie customer look)

The user invokes this with a blurb (`/make-character a zombie mail carrier, lanky,
limps`). You turn it into a finished customer look the same way the police
officer zombie (`zombie-cop`) was made, in four stages with two stops for the
user:

1. Interview → 2. Generate (**stop: approve the calls and cost**) →
2. Import and show on /sprites.html (**stop: tweaks or approval**) →
3. Wire into the game.

Read first: `CLAUDE.md` (PixelLab and derived-art rules, step process),
`docs/pixellab-notes.md` (the police zombie section has every id and prompt),
`docs/art-style.md`. Never call PixelLab tools from the main session: the
`pixellab` subagent runs every call. Never skip either stop.

## What you already know (don't ask)

- **The game's characters:** the worker and the zombie customers. This skill
  makes a customer _look_: the game picks a look per customer
  (`customerSprite` in `src/game/pose.ts`) and every look has the same poses,
  `idle`, `walk`, `sit`, `eat`, drawn SE and NE (SW/NW are mirrors). If the
  blurb is a worker or anything that isn't a customer, say so and stop.
- **Name:** `zombie-<slug>` (e.g. `zombie-mailman`); drafts are
  `zombie-<slug>-drafts`. Ask only if the blurb gives no obvious slug.
- **Frames:** 56×52, anchor (28, 50), like `zombie-blonde` and `zombie-cop`;
  walk and eat keep all 13 frames, 6 fps; `sit` and `eat` are `seated`.
- **Style:** the look of the existing zombies: grey-green decaying skin,
  hunched, exaggerated zombie features, black outline, chunky 48 px pixel art.
  Hands are always empty: never name an object in any prompt (object words
  make PixelLab draw props: a badge is clothing, a gun or radio is a prop).
- **Cost:** 26 generations for a whole character (below). Check the balance in
  the brief's report; the plan has 2000 a month.

## 1. Interview (AskUserQuestion, 1–2 rounds of 1–4 questions)

Restate the blurb in one line, then ask only what the blurb leaves open, each
with concrete options, a recommendation first:

- **Build and silhouette** (it must read at 48 px against the other looks:
  the plain zombie, the blonde, the heavyset cop): e.g. lanky, stocky, tiny,
  hulking.
- **Outfit and colours**, and the one or two details that make it readable
  (a cap, an apron, a scarf, a colour block). Warn when a colour family isn't
  in the palette (it costs palette additions later).
- **How undead:** fresh (mostly human) to rotten (exposed bone, torn
  clothes).
- **Movement:** how the walk differs (shuffling, limping, stiff, hopping),
  and the eat (one hand to the mouth, both hands, gobbling). Keep it to the
  legs, head and torso; arms stay as the state holds them (see recipe).

Then show the three prompts you'll use (character, walk, eat), filled in, and
let the user edit them in the same question round as the approval below.

## 2. Generate (stop 1: approval)

Show the exact calls and their cost, then ask "Run these 7 calls (26
generations) to make <name>?" as its own paragraph. On an OK, brief the
`pixellab` subagent with the calls verbatim, ids filled in as they come back.

The recipe (the police zombie's, with the user's better walk):

1. `create_character` (2): `mode="v3", size=48, view="high top-down",
outline="single color black outline", detail="medium detail",
name="<Name>"`, description in the long style:
   > "A <build> zombie <who>, <silhouette words>, <outfit with colours>,
   > <one or two details>, grey-green decaying skin, <face: eyes, teeth,
   > hair>. <lower body: trousers/skirt, shoes>. Slumped shoulders, head
   > tilted slightly forward, arms hanging loosely a little in front of the
   > body, empty open hands, holding nothing. <Silhouette> silhouette with
   > exaggerated zombie features. Chunky 48px pixel art, limited color
   > palette, clean pixel clusters, and minimal shading. Full-body character
   > in a 2:1 isometric perspective, standing in a neutral idle pose.
   > Transparent background, no ground shadow."
2. `create_character_state` (10) on it, `state_name="Lurch forward with a"`:

   > "Lurch forward with a sluggish gait, dragging the trailing leg heavily
   > while the torso <and its build word, e.g. heavy belly> bob rhythmically.
   > Sway the stiffly extended arms slightly up and down before settling back
   > into the initial pose."

   This makes the walking _pose_ (arms held out); it worked as a state text.

3. `create_character_state` (10), `state_name="sitting down as if s"`:
   > "sitting down as if sitting at a dinner table, with no chair or table in
   > view. Arms are forward."
4. Walk, on the walking state (1 per direction): `animate_character(mode="v3",
directions=["south-east"], frame_count=12, keep_first_frame=true,
animation_name="walk", action_description=…)`, then `north-east` into the
   same `animation_group_id`:

   > "Walk forward with a sluggish gait while the torso bobs slightly; keep
   > both arms held stiffly straight out in front, still, the whole time."
   > (+ the interview's leg/head movement, e.g. "favouring the left leg")

   Rebuilt from the user's better walk (2026-12-14): see "Walk prompts" below.

5. Eat, on the sitting state (1 per direction), the same way,
   `animation_name="eat"`:
   > "Pull both hands inward toward the mouth with aggressive, hungry
   > chomping, then push the hands back out to the starting forward position."
   > (or the interview's variant)

**Brief for the subagent** (besides the calls): write the character's zip,
unpacked, to `art/review/<name>-export/` (git-ignored), keeping its state
folders (`Idle`, `Lurch_forward_with_a`, `sitting_down_as_if_s`) and its
animation folders (`walk`, `eat`); build one raw contact sheet
`art/review/<name>-raw.png` (idle SE/NE / walk SE+frame 0 / walk NE+frame 0 /
sit SE + eat SE+frame 0 / sit NE + eat NE+frame 0); report ids, group ids,
generations spent and left, frame counts and canvases. No cropping, snapping
or writing anywhere else.

### Walk prompts: what made the user's walk better

The police zombie's first walk (ours) swung the arms and twisted the body
toward the viewer mid-loop; the user's redo in the web UI ("Walk forward with
a sluggish gait while the torso…", same state, same 13 frames) kept both arms
straight out and the body facing its way. The difference:

- **Don't give the arms a verb.** "Sway the arms" made v3 swing them like a
  normal walk. Say they stay still; the walking state already holds them out.
- **"Walk", not "lurch … dragging the leg heavily".** Those read as big
  whole-body moves and caused the twist. A plain sluggish walk keeps the pose;
  the state supplies the zombie look.
- **Motion only in the animation text.** Pose belongs in the state text.

## 3. Import and show (stop 2: tweaks or approval)

1. Add the look to `LOOKS` in `art/tools/import-zombie.cjs`, with a comment
   (date, how it was made): `walkState: 'Lurch_forward_with_a'`,
   `walks: { se: 'walk', ne: 'walk' }`, `pad: 4`, `walkDx: 0`, `eat: 'eat'`,
   `eatFrames: 13`.
2. `node art/tools/import-zombie.cjs art/review/<name>-export art/sprites/<name>-drafts <name>`.
3. Add `<name>-drafts` to `art/sprites.json` after the last zombie: copy
   `zombie-cop`'s entry, without `sourceFolders`, with `"draft": true`.
4. `npm run sprites:check -- <name>-drafts` (ignore palette errors for now).
   For feet "centred at x=…" errors on walk frames, set `walkDx` to move the
   walk's feet centres onto x 28 (most frames within ±3), re-import, recheck.
   A walk wider than the frame (pixels lost on the right) needs `pad` 5–6 and
   a matching wider frame and anchor in the entry. Feet below the line are
   handled by the importer.
5. Palette: `node art/tools/palette-gaps.cjs art/sprites/<name>-drafts`. If
   it proposes colours, preview the snap with and without them (a contact
   sheet of raw vs snapped idle, walk and eat) and ask the user to approve the
   additions (append to `art/palette.hex`, `npm run sprites:swatch`). Never
   add colours without an OK.
6. `npm run sprites:snap -- <name>-drafts`, `npm run sprites:pack`,
   `npm run sprites:check` (no errors).
7. Review the draft contact sheet yourself (SE then NE rows, each ending with
   frame 0): seam, facing (SE toward the viewer, NE away), feet on the line,
   nothing held, no stray pixels, the arms steady in the walk. Then screenshot
   `/sprites.html` at the new section and look at it.
8. Show the user: what was made, generations spent and left, anything off,
   and the link (`npm run dev` → http://localhost:5173/sprites.html). **Stop
   and wait.**

**Tweaks:** redo one animation or state with a changed prompt (show the call
and cost, approve, run through the subagent into the same export, re-import);
or the user makes one in the PixelLab web UI and points at the download:
copy its `south-east`/`north-east` folders into the export's animation folder
under a new name, point `walks` (or `eat`) at it, re-import, snap, pack,
check, show again. Record what changed and why in `docs/pixellab-notes.md`.

## 4. Wire into the game (after approval)

Follow `CLAUDE.md`'s step process (tests, screenshots you look at,
`/simplify`, `npm run check`, ask before committing):

1. Move the frames to `art/final/<name>/`; in `art/sprites.json` rename the
   entry to `<name>`, add `"sourceFolders": ["<name>"]`, drop `draft`;
   delete the packed `<name>-drafts` files and index entry; `npm run sprites:pack`.
2. Add `'<name>'` to `CUSTOMER_SPRITES` in `src/game/pose.ts`. The unit tests
   (`spriteIndex.test.ts`, `pose.test.ts`) and the browser test
   (`tests/e2e/zombie-sprite.spec.ts`, every look comes in) cover a new look
   without changes (the looks test stocks one serving per look).
3. `npm run check`; open `test-results/zombie-sprite-looks-game.png` and find
   the new look in the restaurant.
4. Docs: the look's paragraph in `docs/art-style.md` (frames, palette
   additions), the Progress note in `docs/build-plan.md`, and the character's
   ids, prompts and lessons in `docs/pixellab-notes.md` (Characters table and
   a section like the police zombie's).
5. Summarise per `CLAUDE.md` (built, tested, **Refactor:** line, try-it URL)
   and ask before committing.
