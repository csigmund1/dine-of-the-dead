# XP pickle jar

Use the [stacked HUD reference](../../../../docs/plans/hud-baseline.png).
The [approved v4 renderer and sources](../../../../art/final/xp-jar/README.md) supersede the initial proof below. Reuse shell #0, round red eye #13 and the original bone. Keep the brine 46 pixels wide, the eye just submerged when depth allows and the label in front of the entire chamber. Preserve the fine scratches and lid wear. The original white patch was removed. See the [interactive example](../assets/jar.html).

## Historical first proof

The first trial used `create_object_pro_flash` with [these arguments](jar-shell.json).
The 48×48 canvas at 3× gives a 144 px square near the reference size. The
art should be taller than it is wide. Check the free quote before requesting
approval. The [MCP guide](https://api.pixellab.ai/mcp/docs) lists 5 generations
for this single facing. Refresh the palette from `art/palette.hex` if it changes.

Reject a tiny window, lettering, liquid baked into the glass, a lid seen from
above or heavy reflections across the center. Test the blank label with
single, double and triple digits. Check a temporary green fill and simple
stand-ins for the contents before buying inserts.

## Contents after shell approval

Measure the narrowest part of the usable chamber and the gap above the label.
Choose separate one-direction calls for these candidates. Start with 24×24
canvases and ask for the measured opaque bounds with transparent padding.
PixelLab may ignore bounds. Inspect the actual pixels before accepting.
A smaller native canvas or manual pixel cleanup may be needed. Avoid
downsampling a detailed image into the jar.

- Eye prompt seed — One isolated round cartoon eyeball facing the viewer,
  ivory sclera, dusty pink iris, dark pupil with one upper-left glint,
  slightly startled, single dark outline, no socket, gore, shadow or liquid.
- Bone prompt seed — One small ivory cartoon bone lying horizontally with
  knobby ends, simple two-tone shading, dark outline, no skull, shadow or liquid.
  Reuse the approved bone for several independently positioned pieces.

At the documented rate, one shell, one eye and one bone would total 15
generations before retries. Only the shell is specified for initial review.
An eyelid frame for blinking is optional future art.

## Assembly from back to front

Keep the two shell layers and interior mask on the original full canvas. Store
each insert's center pivot separately. Record the inner floor, fill ceiling,
label rectangle and safe horizontal range from the chosen art.

1. Draw the back glass. The empty interior is clear with a faint tint (since 2026-12-23), not dark.
2. Clip the contents to a binary interior mask traced inside the walls. Include
   the space behind the label. Draw the deep brine color up to the fill line.
3. Within the same mask, place bone instances with separate positions and
   angles, then the eye. Keep the bones near the floor. Follow the liquid
   surface with the eye, clamping its center by its radius at the lid and
   floor. At empty it rests on the bones. At full it can submerge.
4. Overlay a translucent green tint only below the surface. Draw a narrow
   meniscus behind the eye so a bright stripe never crosses the pupil.
   Hide the liquid and surface entirely at zero. Keep source PNG alpha binary.
5. Restore front highlights, rim, lid, outline and blank paper label from the
   same jar drawing. Render the live level last.

Use one shared fill fraction for the mask, surface and float position.
For cumulative XP, clamp (XP − current level threshold) / (next threshold −
current threshold) to 0–1 using bounds supplied by the simulation. Guard
missing or equal bounds. Snap positions to native pixels, disable smoothing,
and scale the finished composite once. Keep decorative movement in the view.

Review 0%, 10%, 50%, 90%, 100% and rollover with each moving layer hidden
in turn. Check for green leaks, a floating eye above an empty jar, a hidden
level, or a second copy of any insert. Keep bubbles, blinking and slosh
optional as described in [future work](../../../../docs/future-work.md).
