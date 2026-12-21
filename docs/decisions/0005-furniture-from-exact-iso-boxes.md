# 5. Furniture drawn over an exact 2:1 box; SW mirrored from SE

- **Status:** accepted (2026-12-07)

## Context

PixelLab's object tools can't draw a true 2:1 isometric view:
`create_object_pro_flash` gives front views, and `rotate_image` gave skewed
views (edges at 14°–60° instead of 26.6°). The first rotated furniture set was
not at the floor's angle and was redone.

## Decision

Each piece starts as an exact 2:1 box (`art/tools/iso-box.cjs`, base 44 px for a
full tile), which PixelLab `edit_image_pro_flash` redraws with the approved
stove as the style reference. `art/tools/iso-angles.cjs` checks the angle. Only
SE is drawn; SW is SE mirrored (`art/tools/finish-object.cjs`).

## Consequences

- Every piece sits at the floor's exact angle and matches the set.
- Mirroring flips the light for SW views; the user accepted this exception for
  now (`docs/art-style.md`).
- The recipe is the `make-object` skill. A Blender pipeline
  (`docs/guides/blender-pipeline.md`) is being tried as an alternative.

## Related

`.claude/skills/make-object/SKILL.md`, `docs/pixellab-notes.md` ("Objects").
