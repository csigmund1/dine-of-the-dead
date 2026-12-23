---
name: make-hud-object
description: Plan, generate and review front-facing PixelLab HUD art for Dine of the Dead, including layered indicators such as the XP pickle jar and standalone button icons. Build interactive comparisons for HUD layouts, borders and icon choices. Use make-ui-screen for a whole window such as the bookcase or the brain, make-object for isometric furniture and make-sprite for characters.
---

# Make a HUD object

Read [project rules](../../../CLAUDE.md), the [approved HUD](../../../docs/plans/hud-baseline.md),
[art style](../../../docs/art-style.md) and [PixelLab notes](../../../docs/pixellab-notes.md).
For a whole window, use [make-ui-screen](../make-ui-screen/SKILL.md), which also lists what this user looks for in UI.
For the XP jar, start with the [pickle jar recipe](references/pickle-jar.md).

## Plan the parts

- Inspect the approved mockup at game size. Reuse decisions on silhouette, label, location and behavior. Ask only about unresolved details that affect the artwork.
- Pick a native pixel canvas and preview at integer scales. Use straight-on screen art, upper-left lighting and a single dark outline. Skip floor perspective, character anchors and direction sheets.
- List fixed pixels, moving pieces, masks, occluders and live text in draw order. For a simple icon, request one isolated sprite. Let code supply frames, typography, counters and changing state unless the brief specifically needs illustrated trim.
- For layered objects, generate the outer object empty. Keep moving parts separate. Derive aligned front and back layers from one approved drawing. Measure usable space before choosing canvas sizes and pivots for inserts.

## Visual comparisons

Use this review format when the user is choosing art or UI treatments. Work in a fresh folder under `art/review/` and preserve earlier rounds. The bundled examples are self-contained snapshots. Open them locally and adapt a copy. Treat the [HUD baseline](../../../docs/plans/hud-baseline.md) and approved assets as the source of truth when older examples differ.

| Decision                    | Diagram                                                                   | Interactive reference                                                                           |
| --------------------------- | ------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------- |
| Several independent choices | [Numbered shortlist](assets/icons.png)                                    | [Mix and match icons](assets/icons.html) with previous set, reset, copy picks and points toggle |
| One asset at small scale    | [Enlarged and game-size pairs](assets/coins.png)                          | [Swap stacks and balances](assets/coins.html)                                                   |
| Layers or motion            | [Label on/off](assets/layers.png) and [XP progression](assets/levels.png) | [Jar controls](assets/jar.html) with pause, zoom, layer visibility and rollover                 |

1. Hold the scene, camera, scale, lighting and unrelated art fixed. Show a few distinct options at native or game size and enlarged with nearest-neighbor scaling. Use stable IDs across the sheet, controls, source files and response. Retain the mapping if a sheet needs realignment.
2. For visual choices, deliver a self-contained HTML comparison with embedded local assets and no server dependency. Include direct selection and keyboard navigation, a default recommendation, reset and a copyable selection summary. Allow independent choices when combining assets. Use relevant state controls for motion, progress, interactions or lighting. Keep previews independent of saves and live game code.
3. For HUD borders, start with code-only variants over the same diner and the approved icons. Let the user switch all frames together, then inspect Cook and Edit at their different sizes. Show normal, pressed, focus, disabled and active states, including Brains with and without points. Preserve the unframed balance and passive jar. Label simulated interactions clearly.
4. Open the actual HTML, exercise controls and inspect screenshots at 1280×720 and a narrower viewport. Check cropping, pixel alignment, legibility and that the pick summary matches what is shown. Compare motion in sync where relevant. Show the numbered diagram and recommended full-scene screenshot inline, link the HTML and full set, and explain one concrete tradeoff. Leave choices open until approved.

## Prepare and review a generation

1. Check the [PixelLab MCP guide](https://api.pixellab.ai/mcp/docs) and current tool schema. For a single front-facing object use `create_object_pro_flash` with `n_directions: 1`, `view: "side"` and the project's current hex palette. Describe a straight-on view explicitly. Use only approved project art or references cleared for AI use. A style reference must fit its output canvas.
   - For a batch of small HUD icons, the approved set used `create_1_direction_object` with per-item descriptions, the project palette, `view: "top-down"` and six unplated 16×16 references from `art/final/dish-library/` (brainDumpling, boneMarrowRoll, fingerFries, creepyChiliBowl, bleedingWaffle, eyeballSoup). Omit `size` when using `style_images`. Preserve the broad shapes, slight depth and simple shading. Verify current batch pricing separately.
2. Have the project's `pixellab` subagent check the free `get_pro_flash_capabilities` quote for the chosen dimensions and direction count. If tools are unavailable, deliver the proposed payload and documented estimate. Never report an estimate as a receipt.
   - `create_image_pro_flash` made the bookcase's stills well (5, 6 or 9 generations by size). It ignores the size of the object you ask for: measure what comes back. More in [PixelLab notes, UI screens](../../../docs/pixellab-notes.md).
3. Show the exact tool, parameters and cost before spending. Pass only approved calls to the [PixelLab agent](../../agents/pixellab.md). Specify a draft folder under `art/review/`, preserve originals and job IDs, and request a contact sheet. Skip the worker crop and pack steps. Stop on failure or mismatch and report actual spend. A retry needs fresh approval.
   - The same object must be the same size and colours in every state (closed and open, wrapped and unwrapped) and everywhere it appears.
4. Check palette, binary alpha, silhouette, label clearance and edges at native and display sizes. For moving parts, inspect extremes and intermediate states on light and dark backgrounds. Compare the reconstructed static object pixel by pixel with its source and report changes outside the intended edit area. Keep drafts out of production.
5. Show the sheet and cost before requesting approval for the next part. Record accepted calls and lessons in the project notes. Follow the project's separate build-step process for integrating approved art. Never edit generated public assets by hand.
