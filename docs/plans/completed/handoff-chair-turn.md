# Handoff: chairs turn all 4 ways, then the props (12e)

> **Completed handoff (archived 2026-12-20).** Kept for its history and lessons.
> The paths and step notes it mentions may have moved: `docs/build-plan.md`'s
> old Progress notes are now in `docs/build-log.md`.

**Done (2026-12-07):** steps 1–3 below are wired in (the back view took two
PixelLab tries and a hand fix; see `docs/pixellab-notes.md`). Step 4 too (user,
2026-12-07): the starting chairs face their tables, and a zombie sits only on
a chair that faces a table (`tableFaced` in `src/sim/customers.ts`).

Written 2026-12-07, after the turn arrow (`f2fc854`).

## Where things stand

- **Furniture art is done and wired in** (`5476780`): stove, oven, counter,
  sink, table and chair, each an exact 2:1 iso box redrawn by PixelLab
  `edit_image_pro_flash` with the approved stove as reference. Each is drawn
  facing SE (`<kind>-se-0`) and mirrored for SW (`<kind>-sw-0`) in
  `art/sprites/furniture/`. Recipe and box table: the `make-object` skill
  (`.claude/skills/make-object/SKILL.md`). 82 of 2000 generations spent.
- **Turning** (`d94f092`, `f2fc854`): items have a `facing` (`ITEM_FACINGS` =
  `colPlus` (SE view) and `rowPlus` (SW view), `src/sim/items.ts`, save
  version 13). In Edit mode two curved arrows sit round the selected item's
  foot (`src/game/itemEditor.ts`): left calls `turnItem(state, id,
'clockwise')`, right `'counterclockwise'`, stepping with `turned`
  (`src/sim/grid.ts`); `turnCheck` hides an arrow whose turn reaches a facing
  that is not drawn. Furniture moves only by dragging (the move arrows are
  gone). The frame is
  `furnitureFrame(kind, facing)` (`src/game/furnitureArt.ts`).

## The open question (ask the user first)

The user wants **chairs to turn all 4 ways** (so a chair can face its table).
Both drawn views show the chair's front; the back views need new art. Proposed
call (5 generations), to show the user and get an OK before handing it to the
`pixellab` subagent:

```
edit_image_pro_flash(image=art/sprites/object-drafts/raw/box-24x24.png,
  method="reference",
  reference_image=art/sprites/furniture/chair-se-0.png,
  description="turn this plain box into this same wooden diner chair seen from behind:
    the backrest runs along the front-left edge nearest the viewer, the seat behind it
    facing away up-right, four thin legs, open empty space between the legs,
    stay inside the box outline, single black outline",
  no_background=true)
```

Save it unmodified as `art/sprites/object-drafts/raw/chair-back.png`; check
it on `node art/tools/contact-sheet.cjs art/review/chair-back.png 6 0 0 48 64
--iso-guides <box> <result>` and look at it (the seat should face up-right,
the backrest nearest the viewer, feet on the box floor).

## After the art is approved

1. Frames: `chair-ne-0` (the back view, front toward up-right = `rowMinus`)
   and `chair-nw-0` (its mirror, front toward up-left = `colMinus`). A small
   change to `art/tools/finish-object.cjs`, or call it with other names;
   `sprites:snap -- furniture`, `sprites:pack`. The furniture manifest's
   `directions` becomes `["se", "sw", "ne", "nw"]`; check the sprite preview
   (`src/preview/previewModel.ts` mirrors only undrawn directions).
2. Sim: facings per kind. Chairs take all four directions, everything else
   keeps `colPlus`/`rowPlus`. `turnCheck` checks the item's own list instead
   of `ITEM_FACINGS` (then a chair shows both arrows);
   the save check (`isPlacedItem` in `src/sim/save.ts`) accepts a facing only
   if that kind has it. Unit tests for both.
3. Game: `FACING_VIEW` in `furnitureArt.ts` maps the two new facings to `ne`
   and `nw`; the packed-frame test in `spriteIndex.test.ts` covers every kind
   and its facings.
4. Ask the user whether to also make the starting chairs face their tables
   (they stand in front of their tables at (1,4) and (4,4); facing `rowMinus`
   points them at the tables). Browser tests click those chairs.
5. Later, in 12c: a seated zombie faces its table, which is the way its chair
   faces (the sim already does this). On a chair facing away from the viewer
   (`ne`, `nw`), the backrest must draw over the seated zombie; today the
   placeholder zombie draws on top of it.
6. Known gap (from before this step): a table can still be moved or turned
   while a zombie sits facing it (nobody stands on a table), which leaves the
   zombie without a table. A chair can also be turned or moved while its zombie
   is still walking over (the zombie follows it). Ask the user before changing
   either.

Then follow `CLAUDE.md`'s step process (tests, a screenshot you look at,
`/simplify`, `npm run check`, commit), and ask before 12e: the props (pot,
bowl, dirty plate) with `/make-object`.
