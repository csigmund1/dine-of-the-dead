# PixelLab notes

How to use the PixelLab MCP server for this project: what works, what doesn't,
and the exact steps. Read this instead of calling `search_help`; call
`search_help` only for a tool or option not covered here, then add what you
learn. Art rules (sizes, palette, anchor) are in `docs/art-style.md`. The full
log of the step-12b worker tries is in `docs/plans/completed/handoff-worker-animations.md`
Part 2.

Generated animations are raw material: they are finished in Aseprite
([art-pipeline.md](architecture/art-pipeline.md), "Aseprite"). Refining the worker's, Glutton's and
Sous-Chef's walks (2026-12-25) cost no generations. The PixelLab extension inside Aseprite (0.4.137)
has only menu commands and dialogs, so agents can't use it; the user can.

PixelLab work runs in the `pixellab` subagent (`.claude/agents/pixellab.md`),
so its tool definitions, help text and long URL lists stay out of the main
session.

## Account (paid plan, from 2026-12-07)

- Tier 1 "Pixel Apprentice": **2000 generations**, renewed on the 7th of each
  month (next 2027-01-07). There are no credits as a fallback.
- Up to **8 background jobs at once** (help); 5 ran in parallel fine.
- `edit_image` should now be allowed (10 per call, or 16 frames at ≤64 px for
  the same price). Not tested yet.

## Costs and limits (trial plan, 2026-12-07)

- **One job at a time** (trial only, see above). Asking for 2 directions in one
  call failed with "needs 2 parallel generations … your plan allows 1 at a
  time". Animate one direction per call, then add the other with
  `animation_group_id`.
- **Costs:** `create_character` v3 = 2 generations (all 8 directions).
  `animate_character` v3 at 48/64 px = 1 per direction. `edit_image_pixen` = 1
  per image (at most 256×256 area, sides multiples of 4).
- `animate_with_skeleton_v3`: 1–3 frames = 2, 4–14 = 3, 15 = 4.
  `estimate_skeleton` = 0.1.
- `edit_animation` and `edit_image` need a paid tier (refused, nothing spent).
- Free: `get_character`, `get_balance`, `wait_for_jobs`, `get_upload_url`,
  `search_help`, `list_*`.
- The user approves every call that spends generations: the exact parameters
  and the cost, before it runs.

## Characters

| Character                | PixelLab id                            | Notes                                                                                                                           |
| ------------------------ | -------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| Worker cook 48           | `c57af13b-408d-480f-8681-850819d2c1c8` | The approved worker. Animate this one.                                                                                          |
| Zombie customer 48       | `18568d90-57f8-49e0-aaa6-c4c19b4612d1` | The approved zombie (idle, 2026-12-07). Animate this one.                                                                       |
| Zombie, walking          | `92609697-f718-4c6b-8378-b419eb49203d` | State of the zombie: walks (2026-12-09), wired in.                                                                              |
| Zombie, sitting          | `12bdd416-1e12-4641-8b6c-be60d3a4d219` | State of the zombie: seated, eat reach (2026-12-09).                                                                            |
| Police zombie 48         | `34644534-5a1d-4dab-b5b7-4ddccad9bdcf` | Idle (2026-12-13). Walking state `d69dee52-…`, sitting `53d920c6-…`.                                                            |
| Dentist zombie 48        | `8af474a8-485e-4fe5-ac27-c04324b09fd5` | Idle "Dentist 2" (2026-12-15), in the blonde's group. Walking state `aae0fc3d-…`, sitting `4cd8347b-…`.                         |
| Glutton zombie 48 C      | `d8575a04-ccf9-4bc7-83f7-777fc74c13db` | Idle (2026-12-20), a VIP, 56 px canvas. Walking state `cd4c1749-…`, sitting `fc792e98-…`.                                       |
| High Roller zombie 48 v3 | `bf385672-f99e-44a6-a6a6-d56f39a9e2c8` | Idle (2026-12-20), a VIP. Walking state `64c53b38-…`, sitting `a295b7fa-…`.                                                     |
| Sous-Chef zombie 48      | `c93b19a2-4c15-4c2a-941c-6590ac85814a` | Idle (2026-12-21), a VIP, the base. Walking `1ee4d10b-…`, sitting `40811134-…`. Groups `99a3e109-…` (walk), `45d029cd-…` (eat). |

Approved animations on it: `walk-loop` (group
`46f5f208-2aca-492d-97d3-fe101b96ca00`, v3 `template_action: "walking"`, SE
and NE, 8 frames). Our packed copy: `art/final/worker/walk-{se,ne}-{0..7}.png`.

Zombie (2026-12-07, 2 generations, job `11c86e3c-98e9-4bef-a579-da835f3cb107`):
`create_character` v3 with the usual settings and this description, text only:
"a shambling zombie man, same height and build as an ordinary adult man,
standing still, hunched with slumped shoulders and head tilted slightly
forward, arms hanging loosely a little in front of the body, empty open hands,
holding nothing. Grey-green sage skin, messy short black hair, a patch of
exposed pink brain on top of the head, pale round staring eyes, bare teeth.
Torn grey-blue jacket over a ripped white shirt, baggy dark brown-grey trousers
with ragged torn hems and a torn hole at one knee showing grey skin, black
shoes." The rotations came at 48×48, already centred between the feet. Snapping
onto the old palette turned the sage skin lime and the brain orange, so four
colours were added (see `docs/art-style.md`). The back foot stands 3–4 px
higher than the front one, which is why the check now centres on the bottom
6 rows.

Zombie animations (made by the user in PixelLab, 2026-12-09; group
`6d7b49be-8280-4fdb-ab84-70de3ac50585`, exported as `Zombie_customer_48`):
the walking state has two walks, "The zombie moves forward with a sluggish
rhythmic…" (used for SE) and "Lurch forward with a sluggish gait dragging the
trailing leg" (used for NE), 9 frames each on 64×64 canvases; the sitting
state's rotation is the seated still and "Reach the right hand forward and
pull it back to the mouth" its eat (SE 8 frames on 68×68, NE 9 on 64×64: the
9th repeats the start, so it is dropped). `art/tools/import-zombie.cjs` crops
and places them; colours were snapped after adding four to the palette (the
export uses ~190 near-duplicate colours).

Blonde zombie (made by the user in PixelLab, 2026-12-13; group
`af2cdf93-7559-4554-9e8c-cd60bbd52e3e`, exported as
`A_female_zombie_with_long_messy_golden_blonde_hair`): states Idle, "Lurch
forward with a…" (one walk, 13 frames on 64×64, for SE and NE) and "sitting
down as if s…" (rotation = the seated still; "Pull both hands inward toward
the mouth…", 13 frames on 60×60, = `eat`). Imported with
`node art/tools/import-zombie.cjs <export> art/final/zombie-blonde zombie-blonde`,
then `npm run sprites:snap zombie-blonde`.

Police officer zombie (made through the MCP on 2026-12-13, 26 generations, the
user's zombie recipe). The web exports keep state edits in full but cut
animation texts to ~36 characters, so the eat text is new.

1. `create_character` v3, 48, `high top-down`, single black outline, medium
   detail, the blonde's long prompt style: "A heavyset male zombie police
   officer, a desk cop gone to seed, with a big round pot belly straining his
   untucked, torn navy blue uniform shirt, a small gold badge on the chest, a
   navy peaked police cap pushed back on his head, short grey hair, grey-green
   decaying skin, sagging jowls, pale round staring eyes and bared teeth. Plain
   black belt under the belly, torn navy trousers with ragged hems, worn black
   shoes. Slumped shoulders, head tilted slightly forward, arms hanging loosely
   a little in front of the body, empty open hands, holding nothing. Wide,
   heavy silhouette with exaggerated zombie features. Chunky 48px pixel art,
   limited color palette, clean pixel clusters, and minimal shading. Full-body
   character in a 2:1 isometric perspective, standing in a neutral idle pose.
   Transparent background, no ground shadow." (2)
2. `create_character_state` "Lurch forward with a": "Lurch forward with a
   sluggish gait, dragging the trailing leg heavily while the torso and heavy
   belly bob rhythmically. Sway the stiffly extended arms slightly up and down
   before settling back into the initial pose." (10)
3. `create_character_state` "sitting down as if s": "sitting down as if
   sitting at a dinner table, with no chair or table in view. Arms are
   forward." (10)
4. `animate_character` v3 on each state, SE then NE in one group,
   `frame_count=12`, `keep_first_frame=true` (13 frames come back): walk with
   the state-2 text (group `283fab44-…`, 64/68 px canvases), eat "Pull both
   hands inward toward the mouth with aggressive, hungry chomping, then push
   the hands back out to the starting forward position." (group `5f1d1b25-…`,
   68 px). 1 per direction.
   The character zip was rebuilt into the web-export layout in
   `art/review/zombie-cop-export/`, then
   `node art/tools/import-zombie.cjs art/review/zombie-cop-export art/sprites/zombie-cop-drafts zombie-cop`
   and `npm run sprites:snap -- zombie-cop-drafts`.
   The walk in use is not step 4's: on 2026-12-14 the user made "Walking forward
   with a sluggis…" on the walking state in the web UI (13 frames, SE 64 px, NE
   68 px, downloaded as `Lurch forward with a_Walking forward with a sluggis`),
   which keeps both arms reaching forward. It sits in the export as
   `Lurch_forward_with_a/animations/Walking_forward_with_a_sluggis/`; the MCP walk
   stays there unused.

Why the user's police walk beat ours (2026-12-14, same state and settings,
first frame identical): ours said "Lurch … dragging the trailing leg heavily …
Sway the stiffly extended arms slightly up and down", and v3 swung the arms and
twisted the body toward the viewer mid-loop; theirs, "Walk forward with a
sluggish gait while the torso…" (the rest isn't recoverable: PixelLab keeps no
animation inputs), gave the arms no verb, so they stayed straight out and the
body kept its facing. Give the arms no motion in walk text; "walk", not
"lurch"; the pose comes from the state. The `make-character` skill uses a
rebuilt version: "Walk forward with a sluggish gait while the torso bobs
slightly; keep both arms held stiffly straight out in front, still, the whole
time." (untested as worded).

Dentist zombie (2026-12-15, 72 generations in all, 46 of them on the used one):

1. Rejected: `create_character` from scratch, "A short, petite female zombie
   dentist, small body under a big round halo of hair … head held up" plus all
   poses and animations (26). It came back as a cartoon child, its head half its
   height, and its walking state was mirrored (south-east faced left). Now only
   the standing sprite is made until the user approves it.
2. `create_character_state` "Dentist" on the blonde's Idle
   (`8aa85ee0-197d-4198-964a-2fc69ad2bcde`): "The same zombie woman with the same
   body, adult proportions, small head, hunched slumped pose, grim face and
   grey-green skin, now a dentist. Replace the blonde hair with … Replace the
   clothes with …" (10). Kept the figure to the pixel (22×44); the way to make a
   look that matches the cast.
3. `create_character_state` "Dentist 2" on that: "… Change only the mouth, hair
   and skin. Mouth: a wide, clearly visible mouth …" (10), then recoloured by the
   user in the web UI. Curls stay a texture at 48 px, whatever the prompt says.
4. Walking and sitting states with the usual texts (20), walk and eat SE and NE
   (4). The NE eat kicked a leg back and lunged the head; redone with "Stay seated
   and still from the waist down, both feet planted, legs not moving. Head stays
   upright, seen from behind. Only the arms move: …" (1), which fixed it. The NE
   walk was redone too ("… Head steady, upright and still … Both feet take turns
   stepping, staying low to the ground …", 1).
5. Unlike the blonde's and cop's, her 13-frame walks don't end on the first pose:
   the step is over at frame 10–11 and then replays. Compare every frame with
   frame 0 and cut there.
6. Nine pale pixels in the waist outline of four `walk-ne` frames are painted
   black by the importer (`outline` in its `LOOKS`). The export is in
   `art/review/zombie-dentist-export-final/`.

Glutton zombie (2026-12-20, 56 generations of ours, plus the user's redos in the
web UI):

1. Four base sprites. A: v3 from text at 48 (2), muscular with blue-grey skin and
   the belly covered. B: `mode="pro"`, size 72 (10), the right look but 62 px tall
   with a lime belly. **C: the same at size 56 (10), used.** D: size 48 (10),
   muddy face and dark skin.
2. The pro call takes three things v3 can't, all accepted together:
   `concept_image_url` (the user's reference), `style_character_id` (the plain
   zombie) and `palette`. The figure comes out about 87% of `size` tall.
3. To keep skin on the cast's colours, pass `art/palette.hex` without `#35552f
#5a7f3a #8aaa4a #c1d26a #4f7f7a #fde3a0 #f0cf4e #d3c1ad #f3aa75`. States take
   the palette too; animations don't, so snap them.
4. Walking and sitting states with the usual texts (20), walk and eat (4). The
   walking state laid one arm on the belly, and the walk text "keep both arms held
   stiffly straight out" then grew a third arm (SE). **Check that the walking
   state holds both arms out before animating it.** The user redid the walk (SE,
   NE) and the NE eat in the web UI, under the same animation groups; the SE eat is
   ours. The export in use is `art/review/zombie-glutton-user-export/`.
5. The importer takes `size`, `height` and `drop` for a look on a canvas bigger
   than 48 px.

High Roller zombie (2026-12-20, 46 generations of ours, plus the user's redos in
the web UI):

1. Three base sprites. v1: v3 from text (2), too clean, narrow and pale. v2 and
   v3: the same `mode="pro"`, size 48 call twice (10 each), with the user's render
   (golf club and background cut out, skin tinted sage) as `concept_image_url` and
   `art/final/zombie/idle-se-0.png` as `style_image_url`. **v3 is used**; v2's eyes
   and moustache were lost.
2. **Check the back view of a pro sprite:** v3's `north-east` came back facing left,
   a second `north-west`. Its walking state came back right, its sitting state did
   not. The importer's `mirroredBacks` flips `north-west` for those states instead;
   animate `north-west` there. Judge facing by which side of the head the face is on.
3. Walking and sitting states (20), walk and eat (4), with a stiff-gait walk text.
   The user redid the NE walk and SE eat in the web UI, under the same animation
   groups. The export in use is `art/review/zombie-high-roller-user-export/`.
4. A tiny pocket square, moustache and suit tears barely survive at 48 px.

Sous-Chef zombie (2026-12-21, a VIP; 1234 → 1171 generations left by the end,
with a 9-generation gap the account showed that we did not spend, see below):

1. The base is a new state on the plain zombie's character (`18568d90-…`, text
   from its Idle, 10 gen, state `Sous-Chef`); PixelLab then stores it as its own
   character, `c93b19a2-…`. **Animate the new character, not the plain zombie.**
   A first walking state was made on `18568d90` by mistake (10 gen, wasted, plain
   zombie look; state `54cc581e-…`).
2. Walking and sitting states on `c93b19a2` (10 each), walk and eat (1 each, 13 and
   9 frames). Both states passed the facing and outfit checks on the south-east view.
3. The user redrew the Idle (all eight rotations) and the walk (south-east) and the
   NE eat in the web UI. The NE eat's first version had white speckles around its
   middle frames, which the redo removed. The export in use is
   `art/review/zombie-sous-chef-user-export/` for the redone animations and the
   idle; the old export is `art/review/zombie-sous-chef-export/`.
4. Four colours were added to the palette for the white jacket and the bandana
   (see `docs/art-style.md`). The NE walk's frame 5 needed a 3 px nudge (its feet
   sat 3.5 px left of the anchor).
5. Generations: the base 10, the two states 20, four animations 4 (one of the
   animations redone in the web UI by the user, not by us).

Directions: PixelLab `south-east` = our `se`, `north-east` = `ne`. SW and NW are
mirrors in the game; never generate them.

The pirate, astronaut, acrobat, DJ and clown (2026-12-23) have their own record, with every id,
prompt and failed run: [plans/additional-characters](plans/additional-characters/README.md). So have the
hazmat zombie, farmer, cowboy, basketball player and buccaneer (2026-12-26):
[plans/additional-characters-2](plans/additional-characters-2/README.md). Lessons from those:

- **A start frame doesn't hold a pose that the character's state lacks.** The farmer's raised arm dropped
  within a few frames. Make a state with the pose first (10 generations), or draw the arm in Aseprite (free).
- **A held or bounced prop flickers, and the hand on it stays still.** Expect to replace the prop with one
  clean drawing and to move the hand yourself.

## Recipes

**New character** (2 generations):

```
create_character(name, description, mode="v3", size=48, view="high top-down",
  outline="single color black outline", detail="medium detail")
```

Describe looks only ("standing relaxed with arms at sides"); no props.

**Walk cycle** (1 per direction; loops seamlessly, keeps the look):

```
animate_character(character_id, mode="v3", template_action="walking",
  directions=["south-east"], animation_name="walk-loop")
# then the second direction into the same group:
animate_character(..., directions=["north-east"], animation_group_id=<group>)
```

**Custom motion** (1 per direction):

```
animate_character(character_id, mode="v3", directions=["south-east"],
  action_description="...", frame_count=8, keep_first_frame=false,
  animation_name="...", end_frame_url=<standing pose or last frame>,
  custom_start_frame_url=<optional first frame>)
```

`end_frame_url` = the SE rotation (standing pose) makes a loop that starts and
ends near the standing pose. Start/end frames must be PixelLab URLs or
`upload:<id>` refs; our 48×48 frames go in padded to 64×64 at (8, 8).

**Edit one image or a sheet** (1 per image), with an upload:

1. `get_upload_url()` gives a URL (valid 15 min, reusable).
2. `curl -sS -F "file=@sheet.png" "<upload url>"` returns JSON whose `ref`
   (`upload:<id>`) goes wherever a tool takes an image URL.
3. `edit_image_pixen(image_url="upload:<id>", description="...")`, then
   download the result URL with `curl`.

Sheets: keep one direction per sheet (a mixed SE+NE sheet lost track of which
way half the figures face).

## Getting frames onto disk

- `wait_for_jobs` until the job is done, then `get_character(character_id,
include_preview=false)`. Each animation lists one URL template per direction,
  `…/<direction>/<i>.png?t=…` with `(i=0..N)`; fetch each frame with
  `curl -sf -o <i>.png "<url>"`. The `download:` line is a zip of the whole
  character (`<state>/animations/<name>/<direction>/frame_000.png`, …).
- **Canvas:** v3 frames come on a 64×64 canvas with the 48 px figure at (8, 8).
  Custom animations may come on another canvas (cook came on 48×64 at (0, 8)).
  `node art/tools/crop-to-window.cjs <ref.png> <matchIndex> <outPrefix> <frames…>`
  finds the 48×48 window by matching a frame to a reference pose (e.g.
  `art/final/worker/idle-se-0.png`) and crops every frame there, writing
  `<outPrefix>-<n>.png` (e.g. outPrefix `art/sprites/worker-drafts/<name>-se`).
- Drafts go in `art/sprites/worker-drafts/` as `<name>-<se|ne>-<n>.png` (shown
  on /sprites.html, never loaded by the game). Then `npm run sprites:snap --
worker-drafts` and `npm run sprites:pack`.
- **Review image:** one contact sheet per animation, SE on one row, NE on the
  next, each row ending with frame 0 again so the loop seam is visible:

  ```
  node art/tools/contact-sheet.cjs art/review/<name>.png 4 0 0 48 48 \
    <se-0..7> <se-0> / <ne-0..7> <ne-0>
  ```

  `art/review/` is git-ignored. Look at this one image rather than each frame.

**Posed frames from a skeleton** (`place`; 0.1 + 3 per direction, up to 14
frames): keeps the look of the image you give it and puts the joints exactly
where you say.

1. Upload the start frame (e.g. `idle-se-0.png`, 48×48 as-is; the `upload:` ref
   lasts 3 days).
2. `estimate_skeleton(image="upload:<id>")`, then
   `estimate_skeleton(job_id=…)`: 18 COCO joints, `{label, x, y, z_index}`
   with x, y as fractions of the image. `ARM` is the wrist, `LEG` the ankle;
   LEFT/RIGHT are the character's own sides.
3. Copy that skeleton once per output frame and move only the joints that
   should move (keep hips, knees, ankles for planted feet). Plot them on the
   frame before spending (the script used for `place` drew joints over the
   sprite at 8×).
4. ```
   animate_with_skeleton_v3(first_frame_url="upload:<id>",
     first_frame_keypoints=<step 2>, keypoints=[<one skeleton per frame>],
     description="chef in a white jacket, … empty open hands",
     action="leans forward, reaching out with open empty hands, holding nothing",
     direction="south-east", view="high top-down", no_background=true)
   ```
   Returns one 48×48 frame per skeleton (the first frame is not returned).
   In a back view, `z_index` -5 on the wrists hides the hands behind the body
   (mostly: one still showed through and was painted out).

Results (2026-12-07): legs untouched below the belt, no props, heads moved
with the lean; frames still need a clean-up pass (stray pixels at the hands,
a hand showing through the back in NE). Two neighbouring skeletons less than
~1 px apart came back as identical frames.

## Objects (furniture and props, 12d/12e)

Compared with `search_help` on 2026-12-07 (free). None of the object tools has
a true 2:1 isometric view; `high top-down` is the closest, and the prompt has
to ask for the isometric look. Untested until the stove try.

| Tool                        | Cost (our sizes)                                        | Takes a style image | Palette         | Notes                                                                                                                                                                               |
| --------------------------- | ------------------------------------------------------- | ------------------- | --------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `create_object_pro_flash`   | 5 (1 direction, ≤96 px)                                 | yes, one            | yes             | **Chosen.** Pass `n_directions=1` (the default is 8). Width and height 16–256 in multiples of 4. Always faces south. 1 result per call. The style image must fit inside the canvas. |
| `create_map_object`         | 1 (said by the knowledge agent, not in the tool's help) | no                  | no              | Canvas 32–400 px. Its "style match" paints the object into a map crop, so it can't copy an approved object's style. Use it only for cheap sketches.                                 |
| `create_1_direction_object` | 10 (43–64 px)                                           | yes, up to 8        | yes             | Square canvas only. Gives 16–64 candidates to pick from (`select_object_frames` / `dismiss_review`): good for choosing among options, wasteful for matching.                        |
| `create_object_state`       | 10                                                      | (the source object) | yes             | The same object in another state (a lit stove), in the same group. A `pro_flash` call with the base stove as the style image costs 5 but may change the shape.                      |
| `create_isometric_tile`     | 1                                                       | no                  | no              | Floor tiles and blocks. Not for furniture; maybe for the floor later.                                                                                                               |
| `reduce_colors`             | 0.1                                                     | n/a                 | `palette_image` | Quantizes onto `art/palette.png`. Our `sprites:snap` does the same for free.                                                                                                        |
| `edit_image`                | 10                                                      | reference mode      | no              | Restyles a draft toward a reference. A costly fallback when a draft drifts.                                                                                                         |

**Recipe (furniture):** 5 generations per object.

```
create_object_pro_flash(
  description="<object>, isometric 2:1 pixel art game furniture, seen from
    the front-left corner, lit from the top left, single black outline,
    empty, nothing on top",
  n_directions=1, view="high top-down", width=48, height=64,
  palette=[<the hex colours of art/palette.hex>],
  style_image=<approved stove, after the stove try>)
```

- The **stove try** has no style image: 3 calls with different looks (3 × 5 =
  15). The approved stove then becomes the `style_image` of every later call,
  the same file each time, so the set matches.
- Canvas: 48×64 for every furniture item (the oven is taller, the chair and
  table shorter; the empty space is trimmed later). Props: 32×32 (the 16×16
  size is experimental), cropped down afterwards.
- Keep food and dishes out of furniture prompts ("empty, nothing on top"): the
  game draws the props.
- Snap the results onto the palette (`sprites:snap`) even with `palette`
  passed. Check that the output is on a 1 px grid: the tool may run an
  image-to-pixel-art step.
- Fetch with `get_object(object_id)` once the job is done, then `curl` the PNG.
  Drafts go in `art/sprites/object-drafts/`.

**Superseded (2026-12-07, later): use the box redraw.** The `pro_flash` +
`rotate_image` views below are not at the floor's angle (measured 14°–60°
against 26.6°; the user rejected them). What works: draw an exact 2:1 box
(`art/tools/iso-box.cjs`) and redraw it with `edit_image_pro_flash`
(`method="reference"`, the approved stove front as `reference_image`,
"keep the exact box shape"), 5 generations; check with
`art/tools/iso-angles.cjs`; SW is the mirror (`art/tools/finish-object.cjs`).
Tried the same day on the stove box: `inpaint_image_pro_flash` with the box
mask (5) kept the outline but drew a plain, different stove;
`create_image_pixflux` with `isometric=true` and the box as init image at
strength 250 (1) returned the box unchanged. The full steps are the
`make-object` skill (`.claude/skills/make-object/SKILL.md`). Approved so far:
stove (`raw/probe-2.png`), table (`raw/probe2-table.png`), chair
(`raw/probe2-chair.png`).

**What happened first (2026-12-07):** `pro_flash` with `high top-down` gave straight
**front views** for all three stove tries, whatever the prompt said about
isometric corners. `rotate_image` on the front view fixes that: its
`south-east` and `south-west` frames are proper isometric corner views (diamond
top, two sides) that keep the look. Its other six views are flat or warped;
ignore them. So the working recipe is:

1. `create_object_pro_flash` front view (5): `description` as above but
   "front view" instead of the corner words, `style_image` = the approved stove
   front (`object-drafts/raw/stove-b.png`, 48×64; for a 48×48 canvas a copy
   trimmed to 34×41, since the style image must fit).
2. Upload the PNG, then `rotate_image(image_url="upload:<id>",
direction="south", description="<short name>")` (1 at 48×64, all 8 views in
   one job; fetch with `get_image`). Use frame 1 (`south-east`: front toward
   screen down-right) and frame 7 (`south-west`: front toward down-left).
3. Placed each view on the anchor by whole-pixel shifts (script since removed), then `sprites:snap`.

Approved set: stove B (object `de5528ff-2d2e-4f9f-bf13-8fb21a2a8041`), oven
`fd646080-…`, counter `d76542bb-…`, sink `875a20b1-…`, table `87ba00fc-…`,
chair `05d535ee-…`. Every raw output and all 8 rotations are kept in
`art/sprites/object-drafts/raw/` (stoves A and C too). Parallel jobs work on
the paid plan (5 at once tested). The steel objects' footprints come out
31–36 px wide on the 48 px tile; their light sits on the front face.

**Chair back view (2026-12-07, 10 generations).** `edit_image_pro_flash` on
`raw/box-24x24.png`, `method="reference"`:

1. Reference `furniture/chair-se-0.png`, "this same wooden diner chair seen
   from behind ..." (job `5e1682cc-35a7-4dde-a3de-22af79f4cdf4`,
   `raw/chair-back.png`): another malformed front view. Rejected.
2. Reference `furniture/chair-sw-0.png`, "this same wooden diner chair, turned
   around so we see it from behind: the seat faces away from the viewer toward
   the upper right; the backrest is a plain solid wood panel standing upright
   on the seat's lower-left edge, the edge nearest the viewer, in front of the
   seat and hiding part of it; we see the plain back of the panel; four thin
   legs, open empty space between the legs, stay inside the box outline,
   single black outline, empty, nothing on the seat" (job
   `cd494c9d-7ca9-4056-94e2-050abf596980`, `raw/chair-back-2.png`): a true
   back view at the 2:1 angle, but a peach seat after snapping, a solid board
   for a backrest and feet 3 px high. Fixed by hand
   (`art/tools/fix-chair-back.cjs`: recolour, rail on two posts, down 3 px;
   `raw/chair-back-fixed.png`) and approved.

**Furniture sets (2026-12-26, 160 generations).** `edit_image_pro_flash`, `method="reference"`,
`no_background=true`, 5 each; raw results in `art/sprites/object-drafts/raw/<piece>-<set>-1.png`, the
stoves in `stove-<set>-3.png`.

- **Give it a grey guide with the layout, not a blank box** (`art/tools/set-guides.cjs`). From a blank box
  the stoves came out squat, with the cooktop and the door off centre. From a guide every shape matched
  within a few pixels. Keep the guide a neutral grey: a blue tint ended up in the counter.
- **Ask for every part in the first prompt.** Grates added to a finished stove by a second call became
  a speckled mesh; in the first prompt, on a guide that shows them, they are clean.
- The set's stove as the style reference holds the set together. A chair's back view takes the set's chair
  as its reference, and its colours must be spelled out.
- One guide for all sets gives all sets one shape: draw a guide for each set when they should differ.
- `no_background` can cut bright slim parts out (the midnight counter's handles).
- Jobs, stoves: grimy `ccac5cd7-2ae1-446c-973e-a9be11991b4d`, high-class
  `b06a5e59-4509-41db-b1c2-5ea6eceb152f`, midnight `3a4007bf-603b-4f38-a821-7363cd7c34af`, retro
  `04a8629b-ed70-408e-ace5-73357e90ea0a`.
- Jobs, the rest (counter, sink, table, chair, chair back):
  - grimy `643130ca-89b2-45d2-8c0a-130d401f1b76`, `332471d5-3209-4a44-ab2b-ddbdaa7ed283`,
    `ddd3c1db-edd6-4118-8e55-6ce293fc0509`, `848c7816-00fd-4eeb-b8c6-0a3e0ec9ed75`,
    `c429d49a-354d-4190-9462-0d4d1a5dcedb`
  - high-class `d7eb7539-3aae-4c02-a091-63617cadc6cf`, `1aba6b74-94b5-4c7f-accb-4c3fa2e4d3df`,
    `3000f8a0-c565-43cb-b0cb-ae3040b1de64`, `95fc8754-d9b2-4f19-9684-0acb96cb3123`,
    `7a7faa64-7ea0-4969-af1c-f9924eb5b61a`
  - midnight `e4a3eb9d-b9eb-4298-ae4e-226a56fefde5`, `4c90a118-cf66-47d2-b388-6a80b73e70a3`,
    `805d0dee-820c-4142-8355-269e1cf32203`, `2df836a2-d27e-4236-9ed9-f85caeb97fc4`,
    `bdbb651c-50b3-4456-a220-4d868107b7fb`
  - retro `87ca6e26-c6d1-4076-80db-f5be8f1ed4b4`, `c8044e00-951c-4e28-bca2-2c51ff4e82f2`,
    `d81d3800-ceb3-4fb6-8495-929d6bebcb7d`, `0016f6f3-48e6-4cef-abed-d717c450c8cd`,
    `7715c9e8-0841-47c0-997d-6f8e744c5a44`

## What works and what doesn't

- **Walks:** v3 `template_action: "walking"` gives an 8-frame loop that keeps
  the look. Template clips (`template_animation_id: "walking"`) drift toward a
  side view. A custom v3 `action_description` walk is one step that doesn't loop.
- **Idle:** generated idles were too bouncy (`breathing-idle`) or far too big (a
  v3 "subtle fidget" turned, looked down and stepped). Make subtle motion by
  hand from the standing pose.
- **Object words make objects.** "carrying something", "pot", "spoon", "stove"
  produced drawn props (a ladle, a brown lump between the hands). The game draws
  props itself: say **empty hands, holding nothing** and describe only where the
  hands are.
- **v3 follows its own idea of a motion.** "walking" and "stirring" pull toward a
  normal arm swing or a big gesture; arm constraints in the text and start/end
  frames mostly set the look, not the arms.
- **edit_image_pixen edits each frame on its own:** arms land a little
  differently per frame, which reads as swinging.
- **Back views (NE) are hard to describe:** "hands in front, hidden by the body"
  still left the arms visible and moving.
- **Object words make objects, even in an `action`:** "set something down on
  a counter" drew a plate of food in the hands. Say "open empty hands, holding
  nothing".
- **`edit_image_pixen` on one frame for a new pose** ("reach forward and
  down", `place` first try): redrew the whole figure, bigger and shifted, and
  turned the NE back view to the side. Use the skeleton recipe for poses.
- **Start poses must have planted feet:** a mid-stride walk frame as the
  standing base left one foot in the air.
- **What worked for walk-carry:** one good edited frame per direction as a
  template, composited onto every walk frame (`art/tools/composite-carry.cjs`,
  see `art/tools/README.md`). For cook (shelved), still untried: edit a same-direction sheet
  of 3–4 standing poses into stir key poses and loop them A-B-C-B.
- **Backdrop (2026-12-14, 98 generations in all):**
  - The box redraw (`edit_image_pro_flash`, reference mode) barely changes a small
    box (a 16 px headstone) or a flat wall plane: it adds texture, not shape.
  - `create_isometric_tile` (1 each) makes 48 px tiles whose top is our 48×24
    diamond (rows 16–40 of 48), but takes no palette: recolour afterwards.
  - `create_tiles_pro` (10, 16 tiles per call, `tile_type="isometric"`,
    `tile_view_angle=30`, `tile_depth_ratio=0`, `outline_mode="segmentation"`,
    a palette) gave matching, outline-free ground tiles on one flat base: the
    way to make ground. Number the tiles in the description ("1). … 2). …").
    The map tools only arrange tiles; they draw nothing.
  - `create_1_direction_object` refuses `size` together with `style_images`
    (the style image sets the size). 16 candidates per call.
  - `create_object_pro_flash` "dead tree … graveyard" drew graves at the foot;
    saying "on its own … nothing else: no headstones, no crosses, no graves,
    no ground mound" kept them out. A style image must fit inside the canvas
    (a 48×64 one can't go on 32×80).
  - The user's 8-direction headstone exports (from the PixelLab site) gave
    usable SW and NE views; SE and NW are their mirrors.

## UI frames (`create_ui_asset`), tried and rejected 2026-12-21

Two 256×256 calls, 10 generations each, made nine button frames apiece. Given a
drawing of ours as the style image, the result was almost a copy of it. From the
description alone it had more character but ignored several of the requested
sizes. So style-match with approved art of a **different** object, never with a
draft of the thing being made. Assets: `2e94cbaa-0da9-4e22-bf3e-cf08a9521627`,
`1a70095d-d69e-40f0-8581-c8b2222c8d6e`.

## UI screens (the bookcase, 2026-12-23)

104 generations in all: 51 on the bookcase, stand and first six pages, 48 on the parcels and six
more pages, 5 on the parcel's animations. Every call as sent is in
`art/final/bookcase/pixellab/calls.json`.

- **`create_image_pro_flash`** made all the stills. Price by the longest side: 5 up to 96 px, 6 for
  100 to 208 px, 9 for 212 to 256 px (the most it does). Sides are multiples of 4. It kept to the
  palette it was given every time. A style image adds nothing to the price but must fit the canvas.
- **It ignores sizes.** Asked for about 98×114, two parcels came 74×106 and 88×115; pages meant to
  fill 168×208 came anywhere from 114×151 up. Measure the visible box, and plan to grow art to size
  by repeating plain parts.
- **It draws the whole thing.** "One page" came once as a whole book with a binding; a one-shelf
  bookcase came with two shelves. Say what must not be there, and expect to cut.
- **Too plain fails.** A nearly blank page with `no_background: true` failed twice ("one flat
  colour", "background removal erased the whole image"; not charged). With `no_background: false`
  and the paper covering the whole canvas it worked.
- **Torn corners come filled.** Look at every corner over a bright colour: some tears had flat brown
  or tan painted behind them, and small holes elsewhere showed the background through.
- **Our own drawing as the style image** works for a layout, unlike in the note above, when `detail`
  and `shading` are false and the usage says to keep the shape and redraw the material (the stand).
- **A big change (paper torn off):** `animate_image` with a first and a last frame, 16 frames, 4
  generations at 128×128. The last frame was a flat bright blue block where the book is; the blue
  is cut out afterwards, so one animation serves every cover.
- **A small motion (the parcel knocking):** `animate_image_pixminimax`, 8 frames, 1 generation. It
  added comic shake marks round the parcel. The fix: keep only the moving part (the bow) from its
  frames, over the clean still. Neither tool takes a palette, so snap the frames afterwards.
- `animate_image`'s price for a size isn't in the help; ask for a cap instead of a price.

**The brain (2026-12-23), 42 generations.** Calls are in `art/final/brain/pixellab/calls.json`.

- **`create_image_pixflux` over our own drawing** is the best value there is for a redraw: 1
  generation at up to 400×400, on our palette through `color_image`. At `init_image_strength` 150 it
  cleaned the lines and kept every fold where it was; 250 and 350 hardly changed anything.
- **`create_image_pro` copies what a reference picture shows,** not only how it looks, whatever its
  usage note says. To change a layout, send only the drawing of the new layout.
- **It draws up to the canvas edge.** The brain's top, foot and one side were cut off. Ask for a
  margin, and compare the visible box with the canvas.
- **`animate_image_pixminimax` recolours** (a purple brain went pink, a strike turned everything
  magenta). Good for ideas of movement, which were then drawn in code (the lashes, the splinters).
- The account's balance also went down by amounts we did not spend (16 between two batches).

**The shop (2026-12-24 and 25), 106 generations.** Calls are in `art/final/shop/pixellab/calls.json`.

- **`create_image_pro_flash` with an approved picture as the style image** kept a character the same
  man in four new poses (6 generations each at 128×128). Sizes still wander: one came a quarter larger.
- **The angle follows the guide drawing.** A catalogue drawn from too high came back so; a flat guide
  gave a flat one. Try the guide in the mockup before paying. One of seven ignored its guide's angle.
- **`create_image_pixflux` over a small drawing** (under about 100 px) mostly adds specks, and it
  erased a cork board but for its outline. It is worth it for large pictures only.
- A blink and an open mouth are quicker painted over the still than bought.
