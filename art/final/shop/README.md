# The shop · approved 2026-12-25

Final art for the Shop screen ([build plan](../../../docs/build-plan.md), S1 to S5): Mort, a zombie
merchant, behind his counter. One art pixel is 2 or 3 screen pixels, always a whole number.
`node scripts/objects/cli.ts shop` copies these files to `public/assets/shop/`; a test checks the
copies, and that every colour is on the palette. The wall, counter, lamp, doors, open catalogue and
all words are drawn in code.

| File                                     | What it is                                                                                                             |
| ---------------------------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| [merchant.png](merchant.png)             | Mort, leaning on the counter: drawn over the counter's far edge, his arms resting on it                                |
| [merchant-blink.png](merchant-blink.png) | The same picture with his eyes shut                                                                                    |
| [merchant-talk.png](merchant-talk.png)   | The same picture with his mouth open                                                                                   |
| [catalogue.png](catalogue.png)           | The catalogue lying flat and open. The game adds a coloured tab for each part                                          |
| [register.png](register.png)             | The cash register from behind: its keys face Mort                                                                      |
| [blueprint.png](blueprint.png)           | The plan for a bigger floor. The game adds a New label                                                                 |
| [poster.png](poster.png)                 | The board on the left wall, blank: the game writes the heading and draws what is new, or what Mort suggests            |
| [staff-board.png](staff-board.png)       | The staff board's frame, its middle see-through. Corners stay as they are, the edges repeat                            |
| [felt.png](felt.png)                     | The green felt behind that frame, 380×320: cut to size, never repeated, so no pattern shows on the board seen close up |

[pixellab/](pixellab/) has PixelLab's untouched pictures of the ones that were picked, every call as
it was sent (`calls.json`; 106 generations in two batches) and `finish.py`, which makes the files
above from them: it crops, paints the blink and the open mouth by hand, and takes the board apart.

Things on the counter lie at the counter's own low angle: a first catalogue drawn from higher up
looked as if it stood on end (user, 2026-12-25).
