# Art helper scripts (one-off, Node, run from the repo root)

Used while making the worker's animations in step 12b. Not part of the game or the
sprite pipeline (`scripts/sprites/`); kept so a later session can reuse them.

- `contact-sheet.cjs out.png scale x0 y0 w h frame.png...`: crops each frame and
  enlarges it side by side with a pixel grid (bright line every 4 px), to look at.
  A lone `/` starts a new row (SE row, then NE row). The standard review image:
  see `docs/pixellab-notes.md`.
- `dump-indices.cjs x0 x1 y0 y1 frame.png...`: prints frames as palette indices
  (0–9, a–z from `art/palette.hex`; `.` transparent), side by side.
- `palette-gaps.cjs <frames dir> [max]`: the colours a new character's frames
  need that `art/palette.hex` lacks (pixels > 20 from every palette colour,
  outline blacks left out), clustered into at most `max` (default 4) proposed
  additions, printed as hex lines. A proposal: the user approves additions.
  Against the old 46 colours it finds the police zombie's navy (`455f87`).
- `crop-to-window.cjs ref.png matchIndex outPrefix in0.png...`: finds the 48×48
  window of a generated canvas (64×64 or 48×64) that best matches a reference
  frame's silhouette, then crops every frame there. Reports pixels lost outside.
- `composite-carry.cjs se|ne outDir template.png belt outName legsPrefix`: builds
  walk-carry. The template's rows above its belt row `belt` (arms held in front,
  empty hands), shifted by each frame's bob, go over each leg frame's rows from
  its belt down, which stay pixel-identical except within 2 px of the leg
  frame's swinging hands: those are erased (apron where they covered it, else
  transparent) along with their own outline. The arms are the same pixels in
  every frame, so they never swing. Inputs live in `templates/`:
  `walk-carry-se.png` (PixelLab `edit_image_pixen` frame, hands redrawn 1 px
  smaller; belt row 30). The legs are the approved walk's. SE draft:
  `se art/sprites/worker-drafts art/tools/templates/walk-carry-se.png 30 walk-carry-comp3 art/final/worker/walk`.
  NE: template `templates/walk-carry-ne.png` (PixelLab `edit_image_pixen` of
  walk-ne-1), belt row 28. After building NE, two pixels were fixed by hand (lone
  outline dots left inside a leg): frame 0 (28, 33) and frame 1 (26, 33), both
  `0` → `p`. Redo them if NE is rebuilt.
- `make-stand-carry.cjs [outDir]`: builds `stand-carry-{se,ne}-0` in the drafts:
  walk-carry's torso and arms (walk-carry-se-6 up 1 row, walk-carry-ne-4 down 1
  row) between idle's head (rows 0–18 SE, 0–17 NE) and idle's legs (from row
  29); idle's hanging hands below the belt are erased and the seam closed.
- `fix-pickup.cjs [outDir] [se|ne ...]`: cleans the PixelLab skeleton frames of
  the pick-up (frames 1–5, read from `worker-drafts/raw/pickup-<dir>-v1/`, which
  is local and not in git): idle's head shifted by each frame's lean, listed
  pixel patches, hidden hands in NE, legs from row 37 copied from idle. Frame 0
  is idle, frame 6 `stand-carry`. Its output is in pick-up order; the packed
  `place` frames are the same seven in reverse (`place-<dir>-n` =
  `pickup-<dir>-(6-n)`).
- `make-fidget.cjs idle.png seam outPrefix [count]`: the hand-made idle fidget
  (1 px breath): rows above `seam` move down 1 px, the rest stay. Worker: seam
  31 (rebuilds its approved fidget exactly); the zombie drafts it was made for are gone (2026-12-09).
- `diff-frames.cjs sourcePrefix draftPrefix se|ne [fromBelowTop] [-v]`: per frame,
  how many pixels of a derived draft differ from the frames it reuses, and on
  which rows (`-v` lists them). Run it on the draft itself before saying it
  matches (e.g. walk-carry vs the walk, from the belt: `fromBelowTop` 27).
- `iso-box.cjs out.png baseWidth wallHeight`: an exact 2:1 box in
  the 48×64 furniture frame, base centred on the anchor (24, 52), flat tones
  lit from the top left: the starting image for the `make-object` redraw.
- `iso-angles.cjs object.png...`: measures the back edges of an object's top
  against the floor's 26.6° and whether its top corner is centred (box-topped
  objects only; a tap or backrest reads OFF).
- `contact-sheet.cjs … --iso-guides`: adds 2:1 guide lines through each
  frame's highest (red) and lowest (cyan) point.
- `finish-object.cjs kind se.png [outDir]`: writes `<kind>-se-0` and its
  mirror `<kind>-sw-0` (into the object drafts by default). The approved set:
  `stove:probe-2 counter:counter-iso sink:sink-iso table:probe2-table chair:probe2-chair`
  (raw names in `object-drafts/raw/`), with approved frames in `art/final/<kind>/`.
- `set-guides.cjs`: the plain grey guides PixelLab redrew for the furniture sets, one for each piece:
  right angle, size and layout, so the prompt only says what it looks like.
- `set-shapes.cjs`: grey guides built from small solid models, seen at the exact 2:1 angle; for new
  shapes. A chair's back view comes from the same model.
- `clean-set-stoves.ts` and `clean-set-pieces.ts` (each with a `.lua`): put PixelLab's raw furniture on
  the palette, cut it to its guide and write the layered `.aseprite` files, into the drafts folder.
- `cut-fronts.cjs`: cuts the parts drawn over whoever is in the middle of a
  piece: the chair's backrest (`chair-back-{ne,nw}-0`) and the doorway's near
  jamb and lintel (`door-front-0`). Then `npm run sprites:pack chair-back wall-left`.
- `import-zombie.cjs <export dir> <out dir> [look]`: brings a
  zombie look's PixelLab export (settings per look in `LOOKS`; the first one's
  shown here, the blonde one's in `docs/pixellab-notes.md`;
  `Zombie_customer_48`) into 48×52 frames: `idle` and `sit` from the Idle and
  sitting rotations, `walk` (SE the sluggish rhythmic walk, NE the lurch) and
  `eat` (8 frames) from the animations, each canvas matched to its rotation's
  window. Standing frames get their feet on row 49 (the walk 1 px right);
  pixels are only moved, never redrawn. Then `npm run sprites:snap -- zombie`.
- `downscale-dish.cjs in.png out.png nearest|area|mode`: scales a 24×24 dish
  picture to 20×20 (5/6), its lowest pixels on the last row. `mode` (majority
  colour per pixel) made the brain burger; then snap it and recolour edge
  pixels that aren't dark to the outline brown `3b2418`.
- `draw-plates.py art/final/plates` (Python 3 with Pillow): draws the plate
  (`clean-0`, under every served dish) and the dirty plate (`dirty-0`) by hand-set
  spans, 20×12, in palette colours. Then `node scripts/objects/cli.ts build` and
  `npm run sprites:pack dishes plates`.

Backdrop (graveyard street, 2026-12-14; drafts in `art/sprites/object-drafts/backdrop/`, raw
PixelLab results in `art/sprites/object-drafts/raw/`). Run in this order:

- `backdrop-fix.cjs`: the dirt tile cut to the 48×24 diamond and recoloured onto the palette;
  hand-drawn street tiles (`sidewalk-near` with its curb on the upper-left edge, `sidewalk-far`
  with it on the lower-right, `road`, `road-centre` with the lane dash); the back walls from
  PixelLab's `wall-back.png` (padding trimmed, wallpaper recoloured): `wall-store-corner`,
  `wall-store` (shopfront windows with empty panes), `wall-door` (doorway), `wall-right`,
  `wall-right-mid`. The `-mid` and trimmed segments drop their up-right end so a row of
  segments shows no seams.
- `backdrop-batch2.cjs`: snaps the batch-2 objects onto the palette: `dead-tree-{2,3,4}`,
  `street-lamp`, the rotated headstones (`headstone-{a,b,c}-{sw,se,ne,nw}`, SE and NW mirrored
  from SW and NE), and the gate and one 24 px fence section skewed onto the 2:1 line.
- `shear-2to1.cjs in.png out.png [up|down]`: skews a flat front-view object (fence, gate) onto
  the floor's 2:1 line by moving columns up or down; no pixel is redrawn.
- `backdrop-mock.cjs [out.png] [scale]`: the approved review mock-up, frozen (default
  `art/review/backdrop-mock.png`, 2×): the 6×6 floor with furniture, the walls, the street, the
  graveyard (graves round a loose, scattered grid), trees and lamps, ground from the
  `grass-pro-*` tiles (PixelLab `create_tiles_pro`) picked per tile by position.
- `backdrop-final.cjs`: the approved frames in `art/final/` (then `npm run sprites:pack`): the
  headstones as they are, the trees moved so each trunk foot is at one anchor (plus mirrors), the
  gate, fence and lamp moved to the gate's anchor, the dirt tile. Pixels are only moved or
  mirrored; it compares each written figure with its draft. The ground and wall frames were copied from the drafts as they
  are. The game places the props by `src/game/graveyard.ts`, the live copy of the
  mock-up's rules.
- `import-batch2.py`, `refine-batch2.py <look> [preview dir]`, `batch2_parts.py`: imported the five customers of
  2026-12-26 and wrote their Aseprite recipes: one clean head, prop or arm per animation follows its own movement in
  the generated frames. See `docs/plans/additional-characters-2/README.md`.
