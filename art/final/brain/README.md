# The brain screen · approved 2026-12-23

Final art for the skill tree ([design](../../../docs/design.md), Skill tree). Everything else on
the screen (cracks, holes, icons, lightning, eyelids) is drawn in code in `src/game/ui/brain/`.
`node scripts/objects/cli.ts brain` copies `folds.png` to `public/assets/brain/`;
`folds.json` is also `src/game/ui/brain/folds.json`. A test checks both copies.

| File                     | What it is                                                                                                                                                                              |
| ------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [brain.png](brain.png)   | The brain from above, awake, 340×435. The game does not load it: `folds.png` is traced from it                                                                                          |
| [folds.png](folds.png)   | Not a picture: smooth fields, two samples to a unit, that the game colours at any zoom. Red is light, green the distance to the nearest crease, blue the patch (0 is outside the brain) |
| [folds.json](folds.json) | For every patch its node or, for a plain one, the nodes round it, which wake it together                                                                                                |

[pixellab/](pixellab/) has PixelLab's untouched pictures, every call as it was sent
(`calls.json`; 42 generations in two batches) and the scripts, which run from that folder and
need numpy and scipy: `join.py` makes `brain.png` from `brain-8.png` and the edges of
`brain-2.png`, which the larger picture had cut off; `trace.py` makes the folds.

If a node moves (`src/game/ui/brain/places.ts`), write its place in `pixellab/nodes.json`, run
`trace.py` again and copy both files; a test fails when a node is not on its own patch.

The brain in the shelf HUD is [art/final/hud-shelf](../hud-shelf/)'s and is not changed.
