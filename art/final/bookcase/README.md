# The bookcase · approved 2026-12-23

Final art for the cookbook screen ([design](../../../docs/design.md), Cookbook). One art
pixel is 2 to 4 screen pixels, always a whole number, and nothing is stretched: the
bookcase, shelf and pages are cut up and their plain middles repeated to reach any size
(`src/game/ui/bookcase/`). `node scripts/objects/cli.ts bookcase` copies these files to
`public/assets/bookcase/`.

| File                                   | What it is                                                                                                                            |
| -------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| [case.png](case.png)                   | The bookcase, 183×94. The game cuts it into crown, posts, planks, shelf, base board, corners and cobweb                               |
| [stand.png](stand.png)                 | The stand the chosen book rests on                                                                                                    |
| `page-1.png` to `page-12.png`          | Right-hand pages, from nearly new to scorched and torn. See-through where paper is missing, so the next page shows. Mirrored for left |
| [page-end.png](page-end.png)           | Page 7 with a whole corner: the blank leaf at either end of every book                                                                |
| [parcel.png](parcel.png)               | A new cookbook in its brown paper, as big as a cover. The game writes the label                                                       |
| [parcel-knock.png](parcel-knock.png)   | 7 frames of 128×128: the parcel jolts. The parcel's corner is at 15, 8                                                                |
| [parcel-unwrap.png](parcel-unwrap.png) | 15 frames of 128×128: the paper comes off. See-through where the cover shows                                                          |

Which pages are bound into which book is in `src/game/ui/bookcase/leaves.ts`.

[pixellab/](pixellab/) has PixelLab's untouched pictures, every call as it was sent
(`calls.json`) and the scripts that made the files above from them, kept as a record
(they ran in the review folder): `clean-pages.py`, `parcels.py`, `anim.py`. Pages 7
and 9 are the second try; the first came back empty and was not charged.

The Necronomicuisine still has no cover: the game draws a stand-in.
