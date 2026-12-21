# Handoff: furniture and prop art (steps 12d and 12e)

> **Archived handoff (2026-12-20).** 12d is done; of 12e, the dishes and plates
> are done but the pot (and fallback bowl) are still drawn in code. Kept for its
> history and lessons.
> The paths and step notes it mentions may have moved: `docs/build-plan.md`'s
> old Progress notes are now in `docs/build-log.md`.

Written 2026-12-07, after the worker's `place` and the handling pause were
wired in (`52ea3de`). The user chose to make the objects next, ahead of the
zombie (12c), and upgraded PixelLab to a paid plan with 2000 generations.

## Prompt for the next session

> Continue Dine of the Dead in ~/Desktop/projects/dine-of-the-dead on branch
> v1-build. Follow CLAUDE.md. Read docs/build-plan.md (Progress and notes),
> docs/design.md, docs/art-style.md, docs/pixellab-notes.md,
> art/tools/README.md and docs/plans/completed/handoff-objects.md first.
>
> We're making the objects now, before the zombie. Do these one at a time,
> asking me before starting each:
>
> 1. **Plan the PixelLab side (free):** check the balance and the new plan's
>    limits, then look up the object tools with `search_help`. Recommend one
>    tool and its settings, with costs, and update docs/pixellab-notes.md.
> 2. **One test object, the stove:** a 2–3 variant try. I choose the look,
>    and it sets the style for the rest.
> 3. **Furniture (12d):** oven, counter, table, chair and sink in the stove's
>    style. Show them all on one contact sheet. Then wire the approved art in
>    place of the placeholder blocks.
> 4. **Props (12e):** pot, bowl and dirty plate, wired into the status overlay
>    and the carried load.
>
> Use subagents where appropriate:
>
> - **PixelLab:** only through the `pixellab` subagent. Show me each exact call
>   and its cost first, then review its contact sheet yourself.
> - **Pixel work:** an Opus subagent for palette fixes, trims and anchor checks.
> - **Refactor pass:** the `/simplify` reviewers.
>
> Drafts go in `art/sprites/object-drafts/` until I approve them.

## What needs art

Each item stands on one floor tile and has no rotation, so each object needs
**one view only**: the 2:1 isometric view, lit from the top left. The tile is
48×24 px, and a one-tile object has a 48 px wide base (`docs/art-style.md`).

| Object      | Used for                                            | Notes                                                                                                         |
| ----------- | --------------------------------------------------- | ------------------------------------------------------------------------------------------------------------- |
| stove       | cooking (Brain Bites, Finger Fries, Gutbucket Stew) | Maybe a lit state while cooking (ask). The pot sitting on it is a prop.                                       |
| oven        | Eyeball Pie                                         | Taller than the stove.                                                                                        |
| counter     | serving; holds one dish and its servings            | A `×N` label sits above its top. The food on it is a prop.                                                    |
| table       | a zombie eats here                                  | Dirty plates sit on it.                                                                                       |
| chair       | a zombie sits here                                  | The seated zombie's art sits on it from the floor up (feet on the chair tile); a back view draws over him.    |
| sink        | dirty plates go here                                |                                                                                                               |
| pot         | on the stove, carried, on the counter               | Carried at the worker's hands (`PLACE_HANDS`, `CARRY_HANDS` in `src/game/pose.ts`). About 16 px wide or less. |
| bowl        | a serving, carried to the zombie                    | Small, about 10 px.                                                                                           |
| dirty plate | on the table after eating, carried to the sink      | Small.                                                                                                        |

Not in this handoff: floor tiles, the door mat and door, tile overlays, the
move arrow, and the cookbook pictures (also 12d/12e in the build plan). Ask
whether to do them after the props.

## Context

- **Placeholders:** `src/game/placeholderArt.ts` draws each item as a block
  (`ITEM_BLOCKS`: base width, height and colours). The rest of the game reads
  only three things: `itemTexture(kind)` (the texture key, used in
  `RestaurantScene`), `itemOriginY(kind)` (the origin) and `itemTopY(kind)`
  (how far the top surface is above the foot point: labels, the chair lift and
  props sit there). Real art must provide all three for each item. The best
  place for a per-object top height is probably `art/sprites.json` or the
  packed index, rather than a second table in the game.
- **Pipeline:** `art/sprites.json` already supports `"kind": "object"` (only
  size and palette are checked, with no figure or anchor rules). Choose a
  frame size and anchor for objects: for example, 48 px wide with the anchor
  at the base diamond's bottom point, which is the tile's foot point. Write it
  in `docs/art-style.md`. Snap with `npm run sprites:snap`. The packer writes
  one atlas per sprite. The 12a review suggested packing everything into one
  atlas once furniture arrives; decide that here.
- **Palette:** 35 colours in `art/palette.hex`, with room for 40. Metal
  (stove, sink) may need greys the palette lacks. Propose any additions and
  get an OK before adding them.
- **PixelLab:** the costs and limits in `docs/pixellab-notes.md` are from the
  trial plan (one job at a time, `edit_image` refused). Check them again on
  the paid plan. Object tools to compare with `search_help` (free):
  `create_map_object`, `create_1_direction_object`, `create_object_pro_flash`,
  `create_isometric_tile`, `create_object_state` (for a lit stove),
  `reduce_colors` (palette). Lessons from the worker that likely still apply:
  ask for the isometric view and a black outline, and snap results onto the
  palette afterwards rather than trusting the generator's colours. Keep food
  out of furniture prompts ("empty", "nothing on top"), because the game draws
  the props.
- **Browser tests click by screen position** (furniture menus, Edit mode
  drags, `tests/e2e/helpers.ts`), so watch origins when swapping the art. Take
  a screenshot of the starting layout with real furniture and look at it.
  `SEAT_SINK` and the bar gaps were scaled by eye for the placeholders; check
  them again here (build-plan notes).
- **Depth:** items sort by tile (`depth` in `src/game/iso.ts`). A taller
  object (oven) must not cover walkers standing behind it oddly. Check this
  in the screenshot.
