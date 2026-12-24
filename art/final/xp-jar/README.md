# XP pickle jar · approved v4

The [HUD baseline](../../../docs/plans/hud-baseline.md) uses this jar in the lower left.
PixelLab object `c85c22a8-bad9-46ff-b3fa-5590ed83b917` supplied shell 0 and red eye 13.
The bone comes from the first Pro Flash pass. These are original source layers.
The visible wear, round eye, removal of the white patch, moving brine, foreground
paper and level digits are part of the [renderer](render.js).

Pass a 90×90 canvas and decoded shell, eye and bone images to
`createJarRenderer(canvas, shell, eye, bone)`. Call the returned function with
the current level fraction (0–1), time in seconds, level number and an optional
0–1 ripple impulse. Enlarge with nearest-neighbor scaling. The approved preview
eased toward the target at `1 - exp(-6 * elapsedSeconds)` per frame and decayed
the impulse by 1.4 per second. The jar is display-only.

The glass is clear (user, 2026-12-23): the renderer cuts the shell's painted shoulder and dark blue
middle out, leaving a faint tint, so whatever is behind the jar shows through. The brine keeps a
solid backing, so its colour is the same over any floor.

The chamber continues behind the paper. Draw the label last, even at zero XP.
Keep the brine 46 pixels wide across the straight section with three pixels of
glass on each side. The jar uses screen coordinates and has no atlas entry yet.
