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
- `composite-carry.cjs se|ne outDir`: builds walk-carry from the approved walk:
  the upper body of one template frame (arms against the body), shifted by each
  frame's bob, over each frame's own legs; hands below the belt removed; for SE,
  two hands drawn together over the belt. The user found the result stiff.
