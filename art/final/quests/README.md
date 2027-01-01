# The quest board · placeholder art, 2027-01-01

Everything here is drawn by [draw.py](draw.py) (`python3 draw.py` in this folder), without PixelLab. The user approved the
look **for now** and will come back to it ([the plan](../../../docs/plans/quest-board.md)): a painted Digby, hat and board
are still to be made. `node scripts/objects/cli.ts quests` copies Digby to `public/assets/quests/`, and
`node scripts/objects/cli.ts hud` the hat to `public/assets/hud/`. Tests check the copies and the palette.

| File                               | What it is                                                                    |
| ---------------------------------- | ----------------------------------------------------------------------------- |
| [digby.png](digby.png)             | Digby Graves, the grave keeper, who stands beside the board; or his head only |
| [digby-blink.png](digby-blink.png) | The same picture with his eyes shut                                           |
| [digby-talk.png](digby-talk.png)   | The same picture with his mouth open                                          |
| [top-hat.png](top-hat.png)         | His hat with a ticket in its band, on the HUD's shelf: it opens the board     |

The board, its roof, the notices, nails and the stamp are drawn in code (`src/game/ui/quests/boardArt.ts`).
