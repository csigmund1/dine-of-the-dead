# HUD shelf objects · approved 2026-12-21

Final art for [the shelf](../../../docs/plans/hud-baseline.md#the-shelf). Each file
includes its 1 px outline and is trimmed to its visible pixels. Draw one art pixel
as one HUD pixel (2 screen pixels at 1280×720) and never stretch them.

| File                       | Size  | PixelLab candidate | Changes by hand                                                             |
| -------------------------- | ----- | ------------------ | --------------------------------------------------------------------------- |
| [brain.png](brain.png)     | 41×29 | 3                  | One nick at the top closed                                                  |
| [bell.png](bell.png)       | 35×34 | 4                  | None                                                                        |
| [bag.png](bag.png)         | 32×44 | 11                 | Sides straightened, skull evened out, two folds added                       |
| [sign.png](sign.png)       | 29×39 | 13                 | Redrawn from the original: straight frame, even arrows, slightly wider foot |
| [sign-on.png](sign-on.png) | 29×39 | 13                 | The same sign with a pale panel, for Edit mode                              |

They come from PixelLab object `bc7a20dd-8bc2-4341-b1ec-e19148c091ce` (one
`create_1_direction_object` call, 10 generations), reduced to 75% with the outline
redrawn.

[shelf.js](shelf.js) is the approved drawing code for everything else: shelves, book
spines, tags, lettering, contact shadows, button states and both layouts. It is a
reference to port, not code the game loads. Its book spines are out of date: since
the bookcase (2026-12-23) they are in `src/game/ui/shelf/spines.ts`.

Every object's lowest pixel sits 2 px behind the front edge of its shelf. Shadows
follow the object's own bottom edge, so nothing looks as if it floats.
