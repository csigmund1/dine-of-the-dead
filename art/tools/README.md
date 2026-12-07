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
- `diff-frames.cjs sourcePrefix draftPrefix se|ne [fromBelowTop] [-v]`: per frame,
  how many pixels of a derived draft differ from the frames it reuses, and on
  which rows (`-v` lists them). Run it on the draft itself before saying it
  matches (e.g. walk-carry vs the walk, from the belt: `fromBelowTop` 27).
