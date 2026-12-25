# 6. Animations are finished in Aseprite, from layers

- **Status:** accepted (2026-12-25, user)

## Context

PixelLab redraws the whole figure in every frame. Faces, hats and stains flicker, and stray
pixels come and go. Prompts don't fix that, and each new try
brings new faults.

## Decision

PixelLab makes the raw material: looks, directions, hard poses, first animations. Aseprite is where an
animation is finished. Every original frame and the original speed stay. The body keeps its own
frames with the flicker taken out; the head is one clean picture that follows the original's movement.
The `.aseprite` file is the source; the PNG frames are exported from it. Scripts drive Aseprite's
command line and Lua (`npm run sprites:ase`).

The first three walks showed why that needs guarding: frames that looked like glitches were dropped, and
half of each step went with them, while every check passed. So a refinement must pass a gate (step chart,
lost poses, stiffness, gaps) and a blind review before the user sees it; `review` refuses otherwise.

## Consequences

- A face is drawn once per walk, and a fix to it is made once.
- The file is in indexed colour on `art/palette.hex`, so nothing off the palette gets in.
- Older sprites have no `.aseprite` file until someone refines them (`import` makes one).
- Exporting needs Aseprite installed; the checks and the game only need the PNGs.
- The PixelLab extension in Aseprite works through dialogs and can't be scripted. The user can use it
  by hand; agents use the MCP through the `pixellab` subagent.

## Related

[art-pipeline.md](../architecture/art-pipeline.md) ("Aseprite"), the `make-sprite` skill.
