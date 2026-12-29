# Furniture sets

Five sets of table, chair, stove, counter and sink (user, 2026-12-26). Made with the
`make-object` skill, on branch `furniture-sets`.

## Decided

- **The oven is gone.** Every dish is cooked on a stove; recipe levels, costs, times and prices did not
  change.
- **Sets are looks only.** A piece works the same whatever its set. Dishes that need a certain stove are an
  idea for later ("Equipment upgrades" in [future work](../future-work.md)).
- **The grimy set replaces today's furniture**, and a new diner starts with it.

| #   | Set           | Look                                                                                                      | Made by                            |
| --- | ------------- | --------------------------------------------------------------------------------------------------------- | ---------------------------------- |
| 1   | Grimy         | Entry level. Very used, not excessively dirty; a place that would fail a health inspection. Barely works. | PixelLab, from today's pieces      |
| 2   | High-class    | Like the grimy set, but polished and in pristine condition: a high-class restaurant.                      | PixelLab                           |
| 3   | Midnight      | Black and dark table and chairs, sleek colours.                                                           | PixelLab                           |
| 4   | Retro diner   | 1950s: chrome edges, red vinyl, cream and red enamel, a checkered counter front.                          | PixelLab                           |
| 5   | A plainer one | Basic, close to the high-class set, with a twist on colour. More than one is possible.                    | Recolour of the approved set 2 (0) |

## Steps

| #   | Step                                                                       | Done when                                                                     |
| --- | -------------------------------------------------------------------------- | ----------------------------------------------------------------------------- |
| F1  | The oven goes; `make-object` learns sets, recolours and Aseprite finishing | Every recipe cooks on a stove; no oven in the shop, presets or art            |
| F2  | One stove for each of sets 1 to 4                                          | The user has approved each set's look                                         |
| F3  | The other pieces of sets 1 to 4, one set at a time                         | Each set approved on the floor, with pots, plates and zombies on it           |
| F4  | Set 5, recoloured from set 2                                               | Same shapes, pixel for pixel; the user has picked the colours                 |
| F5  | In the game: a set on each item, saved, and a way to choose it in the shop | Rules, save and browser tests; how the shop shows sets is the user's decision |

Done: F1, F2, F3 and F5 (2026-12-26). In the game each item has a `set` (`src/sim/items.ts`), and the
presets show one set each: new and early grimy, mid retro, late midnight, endgame high-class.

In the shop every piece is sold by itself, on a page for its kind (user, 2026-12-27).

## Open

- **A design of its own for each set** (user, 2026-12-26): the sinks, tables and chairs should be
  completely different styles, not one shape in other materials. The pieces in the game share their
  shapes, and stay until the redo. Grey proposals, not yet approved, are drawn by
  `art/tools/set-shapes.cjs` (`raw/guide-<piece>-<set>.png`): high-class a farmhouse sink, a round table
  under a cloth and an upholstered chair; midnight a bowl on a slab, a folded-slab table and a Z chair;
  retro a double basin on legs, a round column table and a swivel chair. 12 pictures, 60 generations; the
  plan renews on 2027-01-07. A round or draped piece changes what `cut-fronts.cjs` cuts from each chair.
- **Prices and levels:** every set costs the same for now (user, 2026-12-27), and is for sale from the item's own level.
- **F4,** the recoloured fifth set.
