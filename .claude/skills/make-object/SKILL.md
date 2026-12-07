---
name: make-object
description: Make a furniture item or prop for Dine of the Dead at the floor's exact 2:1 isometric angle. Interviews the user about the look (and takes reference images), draws an exact iso box, has PixelLab redraw it in the approved style, checks the angle, mirrors SE to SW, and lays out drafts for approval. Use when the user asks to make, redo or add an object, furniture piece or prop (e.g. "/make-object oven").
---

# Make an isometric object

The user names an item (`/make-object oven`). You interview them, then make it
by the recipe below. Read `CLAUDE.md` (PixelLab rules), `docs/art-style.md` and
the Objects section of `docs/pixellab-notes.md` first.

The recipe exists because the PixelLab object tools can't draw a true 2:1
view: `create_object_pro_flash` gives front views, and `rotate_image` gives a
skewed three-quarter view (edges at 14°–60° instead of 26.6°). Redrawing a box
that we draw ourselves keeps the box's exact geometry (proven 2026-12-07 on
the stove, the table and the chair).

## 1. Interview (AskUserQuestion, 1–4 questions per round)

Ask only what you can't take from the docs or the approved set. Typical
rounds:

1. **What it is and does in the game:** furniture (stands on a tile, one item
   per tile) or a prop (sits on furniture or in a worker's hands). For a new
   kind not in `ItemKind` (`src/sim/items.ts`), say that adding it to the game
   is a design change outside v1 scope (`docs/design.md`) and ask before going
   past art.
2. **Look:** material and colour (offer the set's own: brushed steel like the
   stove, brown diner wood like the table), wear (clean, grimy, chipped),
   details that read at 48 px (burners, knobs, a door, a tap). Offer 2–4
   concrete options per question with a recommendation first.
3. **Size and shape:** propose the box from the table below and ask to confirm
   or change it. The footprint is 44 px for a full-tile piece (2 px clear of
   the tile edge on each side), the wall height comes from real proportions
   against the 44 px tall worker.
4. **Which side is the front** (what faces the player: oven door, chair seat)
   and anything that sticks out of the box (a tap, a backrest).

**Reference images:** the user may give images for the aesthetic. Look at
them yourself and turn what you see into words for the prompt (palette,
shapes, detail level, outline). Send an image to PixelLab only if the user
confirms it is their own or licensed for use with AI tools. Never send
third-party asset packs or game art (for example Gridwright's packs, see
`docs/art-style.md`), even if the user provides them; say why and use words
instead. The default style reference for PixelLab is our approved stove,
`art/sprites/object-drafts/raw/stove-b.png`, so the set matches.

## 2. The box (free)

```
node art/tools/iso-box.cjs art/sprites/object-drafts/raw/box-<W>x<H>.png <W> <H>
```

`W` is the base diamond's width (multiple of 4, ≤ 48), `H` the wall height. The
box sits in the 48×64 furniture frame with its base centre on the anchor
(24, 52), lit from the top left. Draw the box for the object's bounding volume;
a chair's backrest or a sink's tap rises above it, and that is fine.

| Kind    | Box (W×H) | Notes                                                  |
| ------- | --------- | ------------------------------------------------------ |
| stove   | 44×20     | approved (`raw/probe-2.png`)                           |
| oven    | 44×28     | taller than the stove                                  |
| counter | 44×18     | flat empty top; food is a prop                         |
| sink    | 44×20     | the tap rises above the box                            |
| table   | 44×18     | approved (`raw/probe2-table.png`)                      |
| chair   | 24×24     | approved (`raw/probe2-chair.png`); 28 for a bigger one |

Props (pot, bowl, plate) use the same idea on a smaller canvas; the frame size
and anchor for props are decided with the user the first time (record them in
`docs/art-style.md`).

## 3. The PixelLab call (5 generations, approval first)

Show the user the exact call and its cost, wait for an OK, then hand it to the
`pixellab` subagent with a brief that names every path (it defaults to the
worker folders otherwise). The call:

```
edit_image_pro_flash(image=upload:<box>, method="reference",
  reference_image=upload:<style reference, default raw/stove-b.png>,
  description="turn this plain box into <the object in the user's words>:
    <parts and where they are>, <front details on the front faces>,
    keep the exact box shape, single black outline, empty, nothing on top",
  no_background=true)
```

- Shapes with open space (table, chair): say "open empty space between the
  legs" and "stay inside the box outline".
- Keep food and dishes out of furniture prompts; the game draws props.
- `edit_image_pixen` (1 generation) takes no reference image and is untested
  for keeping the look; `edit_image` (10 for up to 16 images) is untested too.
  Offer them only if the user asks to cut cost.
- Save the result unmodified as `art/sprites/object-drafts/raw/<kind>-<try>.png`.
- For 2–3 variants, make one call per variant (parallel jobs work).

## 4. Check (free)

```
node art/tools/iso-angles.cjs <box.png> <result.png> --sheet art/review/<kind>-iso.png
```

For box-topped objects (stove, oven, counter, sink, table) both back edges
must read about 26.6° with the top corner centred: `OK`. For other shapes (a
chair's backrest is its top) the numbers don't apply: judge the sheet's 2:1
guide lines against the seat or top edges. Open the sheet yourself and look at
it: geometry, front side, stray pixels, anything drawn that the game draws
itself.

## 5. Drafts and review

```
node art/tools/finish-object.cjs <kind> art/sprites/object-drafts/raw/<kind>-<try>.png
npm run sprites:snap -- object-drafts
npm run sprites:pack
```

`finish-object` writes `<kind>-se-0` and its mirror `<kind>-sw-0` (the user
accepted mirrors, 2026-12-07; the lit side flips). The drafts show on
`/sprites.html`. Measure the top-surface height (props, labels and a seated
zombie sit there) as `52 − y` of the top face's centre (a chair: the seat).
Show the user one sheet of everything made, with the costs and generations
left, and get an OK before anything leaves the drafts.

## 6. After approval

Move the frames to `art/sprites/furniture/`, set the kind's `ITEM_TOP` in
`src/game/furnitureArt.ts`, `npm run sprites:pack`, and follow `CLAUDE.md`'s
step process (tests, a screenshot you look at, `/simplify`, `npm run check`,
commit). Record the box size, the prompt and the PixelLab job id in
`docs/pixellab-notes.md`.
