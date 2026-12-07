# Art helper scripts (one-off, Node, run from the repo root)

Used while making the worker's animations in step 12b. Not part of the game or the
sprite pipeline (`scripts/sprites/`); kept so a later session can reuse them.

- `contact-sheet.cjs out.png scale x0 y0 w h frame.png...`: crops each frame and
  enlarges it side by side with a pixel grid (bright line every 4 px), to look at.
  A lone `/` starts a new row (SE row, then NE row). The standard review image:
  see `docs/pixellab-notes.md`.
- `dump-indices.cjs x0 x1 y0 y1 frame.png...`: prints frames as palette indices
  (0–9, a–z from `art/palette.hex`; `.` transparent), side by side.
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
  `se art/sprites/worker-drafts art/tools/templates/walk-carry-se.png 30 walk-carry-comp3 art/sprites/worker/walk`.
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
- `diff-frames.cjs sourcePrefix draftPrefix se|ne [fromBelowTop] [-v]`: per frame,
  how many pixels of a derived draft differ from the frames it reuses, and on
  which rows (`-v` lists them). Run it on the draft itself before saying it
  matches (e.g. walk-carry vs the walk, from the belt: `fromBelowTop` 27).
- `normalize-objects.cjs [--review-only]` (superseded by the box redraw; kept
  for the first set's rotations): places each furniture view
  (`object-drafts/raw/<kind>-rot/{1-south-east,7-south-west}.png`, stove from
  `stove-b-rot/`) in a 48×64 frame with its base centre on the anchor (24, 52),
  by whole-pixel shifts only, writing `object-drafts/<kind>-<se|sw>-0.png`, and
  draws `art/review/furniture-norm.png` (anchor, floor diamond, top height). It
  also reports each kind's top height (for `ITEM_TOP` in
  `src/game/furnitureArt.ts`). The approved frames were then moved to
  `art/sprites/furniture/`.
- `iso-box.cjs out.png baseWidth wallHeight [mask.png]`: an exact 2:1 box in
  the 48×64 furniture frame, base centred on the anchor (24, 52), flat tones
  lit from the top left: the starting image for the `make-object` redraw.
- `iso-angles.cjs object.png... [--sheet out.png]`: measures the back edges of
  an object's top against the floor's 26.6° and whether its top corner is
  centred (box-topped objects only); the sheet draws 2:1 guide lines from the
  highest and lowest points at 6×.
- `finish-object.cjs kind se.png [outDir]`: writes `<kind>-se-0` and its
  mirror `<kind>-sw-0` into the object drafts.
