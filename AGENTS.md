# Dine of the Dead

Read [CLAUDE.md](CLAUDE.md) for existing project guidance and
[docs/art-style.md](docs/art-style.md) for sprite conventions.

## Blender-to-pixel-art workflow

Start with `$pixel-art-3d-pipeline` in Codex. Use `$pixel-art-modeling` for
silhouette, proportions, and materials, `$pixel-art-camera-lighting` for setup,
`$pixel-art-render-directions` for batches, `$pixel-art-cleanup` for finish, and
`$pixel-art-design-review` to inspect frames at game size and in motion.
Select the installed skills from the `$` menu if needed. See the
[upstream skill README](https://github.com/fabriciof807/pixel-art-skills) for
installation and skill roles.

Use these project settings when applying the skills:

- Use a fixed orthographic camera at 45° azimuth and 30° elevation. A floor
  edge projects at a slope of 1/2, or 26.565° on screen. One Blender unit along
  either ground axis gives a 24 px horizontal and 12 px vertical displacement
  at native size. A 1×1 unit square therefore fits one 48×24 tile.
- Keep the model centered at world origin with its ground contact at Z=0
  and its front facing +X for SE. Rotate the model around the origin for
  other views. Keep the upper-left key light, camera, and pixel density fixed.
  Use flat faces and simple materials with a short tone ramp. Keep ground,
  cast shadows, and scenery outside the model scene unless they are part of the
  asset being rendered.
- Use `prop` for furniture and environmental objects (48×64, base anchor
  24,52). Aim for a 44 px footprint on full-tile furniture. Use `tile`
  for flat ground (48×24, center 24,12). Use `character` for 48×48
  character cells (feet anchor 24,46, figures roughly 16–22×40–44 px).
  Keep a stable pivot and use in-place animation. Review the bounds of every
  pose to catch clipping.
- Render SE and NE for characters, with SW and NW mirrored by the game.
  Furniture uses SE and SW and normally mirrors the SE art. The renderer can
  render all four views for review or asymmetric assets. Keep the directions
  and frame counts expected by `art/sprites.json`. Sample each clip in play
  order, typically for 8 fps playback, and check the loop seam.
- Keep PNG backgrounds transparent and use `art/palette.hex`. Pillow makes
  alpha binary at 128, snaps using the same color distance as the game's
  sprite tools, and preserves hard edges with nearest-neighbor sampling.
  Review stray pixels and outlines at 1× and integer zoom. For contours that
  need part masks, use the render skill's matching flat-color ID pass and
  cleanup guidance. Keep character shadows separate.

### Setup and commands

Use the installed Blender application and a Python virtual environment for
Pillow. Python 3.14, Pillow 13.0.0, and Blender 5.3.0 were used for verification.
From the repo root:

```sh
python3 -m venv .venv-sprites
.venv-sprites/bin/python -m pip install -r art/tools/requirements-sprites.txt
```

For a real model, open its `.blend` file on the command line before
`--python`, omit `--demo`, and choose the profile, direction list, animation
key, and source frames. The active scene should contain the asset hierarchy
and rig only. The renderer uses its own camera and lighting and writes
`<animation>-<direction>-<n>.png` numbered from zero. For a static asset,
pass one source frame. Both commands take a fresh output directory.

Run this example to render a two-frame test crate in two directions. The
Pillow command takes the frame paths in sheet order, with one row per
direction in this example. For other sequences, list frames explicitly in
numeric order, especially when there are 10 or more frames.

```sh
/Applications/Blender.app/Contents/MacOS/Blender --background --factory-startup \
  --disable-autoexec --python-exit-code 1 --python art/tools/render-sprites.py -- \
  art/review/crate/raw --demo --animation open --directions se ne --frames 1 2

.venv-sprites/bin/python art/tools/postprocess-sprites.py art/review/crate/finished \
  art/review/crate/raw/open-se-0.png art/review/crate/raw/open-se-1.png \
  art/review/crate/raw/open-ne-0.png art/review/crate/raw/open-ne-1.png \
  --size 48 64 --columns 2 --zoom 4
```

The project renderer defaults to 3× raw rendering. Pass the native dimensions
for the chosen profile to Pillow. Pillow writes individual PNGs to `frames/`,
a native-size `sheet.png`, and a larger `sheet-zoom.png` for review when
requested. Keep drafts in `art/review/` and show them for approval before
integration. After approval, put the individual frames in the matching
`art/final/<asset>/` folder and list it in the atlas manifest's `sourceFolders`. Run
`npm run sprites:check` and let `npm run sprites:pack -- <sprite>` create
the Phaser atlas and index entry. Review playback at `/sprites.html`.
