---
name: make-object
description: Make a furniture item, a prop or a whole matching furniture set for Dine of the Dead at the floor's exact 2:1 isometric angle, or restyle or recolour an existing piece. Interviews the user about the look (and takes reference images), draws an exact iso box, has PixelLab redraw it in the approved style, checks the angle, mirrors SE to SW, and lays out drafts for approval. Use when the user asks to make, redo or add an object, furniture piece or prop (e.g. "/make-object stove", "a midnight set").
---

# Make an isometric object

The user names an item (`/make-object stove`) or a set. You interview them, then
make it by the recipe below. PixelLab makes raw material; the finished piece is
touched up in Aseprite. To **recolour or refine an existing piece**, skip to
step 5: usually no PixelLab. Read `CLAUDE.md` (PixelLab rules), `docs/art-style.md` and
the Objects section of `docs/pixellab-notes.md` first.

The recipe exists because the PixelLab object tools can't draw a true 2:1
view: `create_object_pro_flash` gives front views, and `rotate_image` gives a
skewed three-quarter view (edges at 14°–60° instead of 26.6°). Redrawing a box
that we draw ourselves keeps the box's exact geometry (proven 2026-12-07 on
the stove, the table and the chair).

## What you already know (don't ask)

- **Frame:** 48×64, base centre on the anchor (24, 52); a full-tile piece is 44 px wide.
  Floor tiles are 48×24, 2:1 iso.
- **Views:** SE is drawn, SW is its mirror. Only the chair also has back views (NE, and NW its
  mirror), and `chair-back` holds its backrest alone (`art/tools/cut-fronts.cjs`).
- **Light** from the top left, black single-colour outline, palette `art/palette.hex` (propose
  additions, get an OK).
- **Tops stay put:** a new look for an existing kind keeps that kind's box and top height, so
  pots, plates and seated zombies still land on it (`ITEM_TOP`, `src/game/furnitureArt.ts`).
- **The game draws** pots, plates and food itself: tops are empty.

## A set (several pieces, one look)

1. Agree the look in words: materials, three or four palette colours, wear, one detail that
   repeats on every piece (a trim, a handle).
2. Make the set's **stove first** and get it approved. It is then the `reference_image` for the
   set's other pieces, so they match each other.
3. Make the rest: counter, sink, table, chair, then the chair's back view with this set's own SW
   chair as reference. That is six calls a set (30 generations).
4. Show the whole set together, on the floor, beside the other sets and the worker.
5. A colour twist on an approved set is a recolour (step 5), not new calls.

Drafts are named `<kind>-<set>` (`stove-grimy-se-0`). The sets and what was decided about them are in
`docs/plans/furniture-sets.md`.

## Pick the recipe (cheapest first)

| Need                                   | Recipe                                                    | Cost        |
| -------------------------------------- | --------------------------------------------------------- | ----------- |
| Another colour of an approved piece    | recolour its frames (step 5)                              | 0           |
| Dirt, chips, polish, a handle, a fault | by hand in Aseprite, on the approved frame (step 5)       | 0           |
| A new look or a new piece              | draw the box, PixelLab redraws it (steps 2–4)             | 5           |
| Its back view                          | the same call with the piece's own SW view ("Back views") | 5, and work |

What didn't work (don't repeat; the log is in `docs/pixellab-notes.md`): the object tools and
`rotate_image` for a 2:1 angle, `inpaint_image_pro_flash` on the box (plain, off-style),
`create_image_pixflux` from the box (unchanged), a front view as the reference for a back view.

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
   details that read at 48 px (burners, knobs, a door, a tap). For a set, ask about
   the set, not piece by piece. Offer 2–4
   concrete options per question with a recommendation first.
3. **Size and shape:** propose the box from the table below and ask to confirm
   or change it. The footprint is 44 px for a full-tile piece (2 px clear of
   the tile edge on each side), the wall height comes from real proportions
   against the 44 px tall worker.
4. **Which side is the front** (what faces the player: stove door, chair seat)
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

The current set (all approved 2026-12-07; raw redraws in
`art/sprites/object-drafts/raw/`). This table is the one record of the boxes;
the top height (`ITEM_TOP` in `src/game/furnitureArt.ts`) is the wall height H,
except where the surface things sit on isn't the box top.

| Kind       | Box (W×H) | Top | Raw redraw             | Notes                                                             |
| ---------- | --------- | --- | ---------------------- | ----------------------------------------------------------------- |
| stove      | 44×20     | 20  | `probe-2.png`          |                                                                   |
| counter    | 44×18     | 18  | `counter-iso.png`      | flat empty top; food is a prop                                    |
| sink       | 44×20     | 20  | `sink-iso.png`         | the tap rises above the box                                       |
| table      | 44×18     | 18  | `probe2-table.png`     |                                                                   |
| chair      | 24×24     | 17  | `probe2-chair.png`     | top = the seat, measured on the art                               |
| chair back | 24×24     | 17  | `chair-back-fixed.png` | NE + NW mirror (`finish-object --back`); fixed by hand, see below |

Props (pot, bowl, plate) use the same idea on a smaller canvas; the frame size
and anchor for props are decided with the user the first time (record them in
`docs/art-style.md`).

**Better than the bare box: a grey guide** (2026-12-26). Draw the parts on it too, in neutral grey, with
their layout: `art/tools/set-guides.cjs` (the sets' pieces) or `art/tools/set-shapes.cjs` (new shapes from
small solid models). From a bare box, proportions and centring go wrong. Show the user the grey shapes
and get an OK before any call, above all when sets or variants should differ in shape. The furniture in
the game is at `art/final/<kind>/<kind>-<set>.aseprite`; the stoves' box is 44×24.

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
node art/tools/iso-angles.cjs <result.png>
node art/tools/contact-sheet.cjs art/review/<kind>-iso.png 6 0 0 48 64 --iso-guides <box.png> <result.png>
```

For box-topped objects (stove, counter, sink, table) both back edges
must read about 26.6° with the top corner centred: `OK`. For other shapes (a
chair's backrest is its top) the numbers don't apply: judge the sheet's 2:1
guide lines against the seat or top edges. Open the sheet yourself and look at
it: geometry, front side, stray pixels, anything drawn that the game draws
itself.

## 5. Finish it, then drafts and review

Generated pictures are raw material. Before the user sees one:

- Snap it, then look at it enlarged next to the approved pieces: stray pixels, broken outlines,
  a wobbly edge, muddy colours, a detail lost at real size.
- Fix faults in Aseprite on the SE view (and NE for the chair) and mirror again, so both views stay
  the same. Keep the `.aseprite` file with the frames.
- **Recolours:** map each palette colour of the approved piece to another, ramp for ramp, so
  light and dark stay in order. Only colours change: the drafts' transparent pixels must equal
  the source's in every frame, and `node art/tools/diff-frames.cjs` tells you which pixels
  differ. Report it; never infer a match.
- A new look for an existing kind: put a pot, a plate and a seated zombie on it.

```
node art/tools/finish-object.cjs <kind> art/sprites/object-drafts/raw/<kind>-<try>.png
npm run sprites:snap -- object-drafts
npm run sprites:pack
```

`finish-object` writes `<kind>-se-0` and its mirror `<kind>-sw-0` (the user
accepted mirrors, 2026-12-07; the lit side flips). The drafts show on
`/sprites.html`. The top height (where props, labels and a seated zombie sit)
is the box's H; measure it only when the surface isn't the box top (a seat:
`52 − y` of its centre), and add the row to the table above.
Show the user one sheet of everything made, before and after for a changed piece, with the
costs and generations left, and get an OK before anything leaves the drafts.

When presenting alternatives, follow the [visual comparisons](../make-hud-object/SKILL.md#visual-comparisons) workflow for a numbered sheet and interactive HTML preview. Show each facing at tile scale alongside an enlarged view. Keep the same floor, light and neighboring furniture.

## Back views (an item that turns all 4 ways)

Only the chair has one (approved 2026-12-07). The same call on the item's box,
with the approved **SW view of the item itself** as the reference (the stove
or the SE view gave another front view), and a prompt that says where the
back part goes: "turned around so we see it from behind: the seat faces away
from the viewer toward the upper right; the backrest ... on the seat's
lower-left edge, the edge nearest the viewer, in front of the seat". Check the
feet against the approved views (the chair's came out 3 px high) and the
colours after `sprites:snap`. `finish-object --back` writes `<kind>-ne-0` and
its mirror `<kind>-nw-0`; list the kind's four facings in `KIND_FACINGS`
(`src/sim/items.ts`). The furniture sprite lists `ne`/`nw` as
`optionalDirections` in `art/sprites.json`.

## 6. After approval

Move the frames (and the `.aseprite` file, if there is one) to `art/final/<kind>/`, add the folder to `furniture.sourceFolders`
in `art/sprites.json`, and set the kind's `ITEM_TOP` in
`src/game/furnitureArt.ts`, `npm run sprites:pack`, and follow `CLAUDE.md`'s
step process (tests, a screenshot you look at, `/simplify`, `npm run check`,
commit). Record the box size, the prompt and the PixelLab job id in
`docs/pixellab-notes.md`.
