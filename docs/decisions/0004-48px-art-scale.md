# 4. 48 px art scale

- **Status:** accepted (2026-12-06; "for the time being", `docs/art-style.md`)

## Context

Steps 2–11 ran with 32×16 placeholder tiles. Before real art, the same PixelLab
worker was generated at 32, 48 and 64 px to choose a scale.

## Decision

48 px: 48×24 floor tiles (2:1 isometric), 48×48 character frames with the feet
at (24, 46), 48×64 furniture frames anchored at the base centre (24, 52).

## Reasons (as recorded)

32 px was too coarse; at 64 px the floor no longer fit a screen.

## Consequences

- `TILE_W`/`TILE_H` in `src/game/iso.ts` and every measured offset
  (`HEAD_HEIGHT`, `CARRY_HANDS`, `ITEM_TOP`) follow from it.
- A 10×10 floor is about 480 px wide, so on a phone the player pans.
- Some zombie looks need wider frames (56×52) for reaching poses; anchors keep
  the feet on the tile.

## Related

`docs/art-style.md`, `docs/build-log.md` (step 12a/12b).
