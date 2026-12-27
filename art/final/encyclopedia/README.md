# The zombie scrapbook · approved 2026-12-26

Final art for the window the level jar opens ([design](../../../docs/design.md), The zombie
encyclopedia). One art pixel is 2 or more screen pixels, always a whole number, and nothing is
stretched: plain parts are repeated or left out (`src/game/ui/encyclopedia/bookArt.ts`).
`node scripts/objects/cli.ts encyclopedia` copies these files to `public/assets/encyclopedia/`; a
test checks the copies, and that every colour is on the palette. The tabs, the backgrounds in the
photos and all words are drawn in code.

| File                               | What it is                                                                                                                                     |
| ---------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| [cover.png](cover.png)             | The front of the closed book; the game writes on its label. The edge seen round the open pages is cut from it                                  |
| [mount-large.png](mount-large.png) | The photo mount on a zombie's own page, its middle see-through                                                                                 |
| [mount-small.png](mount-small.png) | The same for the photos in the grid                                                                                                            |
| `page-1.png` to `page-4.png`       | Right-hand pages, 184×340: a bent corner, a crease, a tea stain, and a plain one. Shorter pages leave rows out of the middle; left is mirrored |

[pixellab/](pixellab/) has PixelLab's untouched pictures (`originals/`), the drawings it was given
(`guides/`), every call as it was sent (`calls.json`, 52 generations) and `clean.py`, kept as a
record (it ran in the review folder): it mends the pictures, moves the small mount's lower corners
to its foot and draws the pages' card grain, which the user asked for. The green cloth cover and the
taped prints were not picked.
