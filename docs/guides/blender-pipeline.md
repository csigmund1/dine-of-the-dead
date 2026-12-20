# Blender-to-pixel-art pipeline

An alternative to PixelLab for making sprites: model in Blender, render with a
fixed camera, and finish to the palette with Pillow. It is used from Codex
(see [AGENTS.md](../../AGENTS.md) for the Codex skills) and is still
experimental: the refrigerator, stove and worker below are drafts in
`art/review/`. The game's art rules are in
[art-style.md](../art-style.md); this guide adds only what is specific to
Blender.

The approved stove, oven, sink, counter, and worker set the scale and finish for
new assets. The refrigerator is a Blender pipeline draft staged in `art/review/`.

## Setup and a first render

Use the installed Blender application and a Python virtual environment for
Pillow (verified with Python 3.14, Pillow 13.0.0 and Blender 5.3.0). From the
repo root:

```sh
python3 -m venv .venv-sprites
.venv-sprites/bin/python -m pip install -r art/tools/requirements-sprites.txt
```

Render a two-frame test crate in two directions, then finish it. Both commands
take a fresh output directory. List frames in sheet order (one row per
direction here), and list them explicitly in numeric order when there are 10 or
more.

```sh
/Applications/Blender.app/Contents/MacOS/Blender --background --factory-startup \
  --disable-autoexec --python-exit-code 1 --python art/tools/render-sprites.py -- \
  art/review/crate/raw --demo --animation open --directions se ne --frames 1 2

.venv-sprites/bin/python art/tools/postprocess-sprites.py art/review/crate/finished \
  art/review/crate/raw/open-se-0.png art/review/crate/raw/open-se-1.png \
  art/review/crate/raw/open-ne-0.png art/review/crate/raw/open-ne-1.png \
  --size 48 64 --columns 2 --zoom 4
```

For a real model, open its `.blend` before `--python`, omit `--demo`, and choose
the profile, directions, animation key and source frames. The active scene holds
only the asset hierarchy and rig; the renderer brings its own camera and light
and writes `<animation>-<direction>-<n>.png` from zero (one source frame for a
static asset). It renders at 3×; pass the profile's native size to Pillow, which
writes `frames/`, a native `sheet.png` and, on request, `sheet-zoom.png`.

Keep drafts in `art/review/` and show them for approval. After approval, put the
frames in `art/final/<asset>/`, list the folder in the manifest's
`sourceFolders`, and run `npm run sprites:check` and
`npm run sprites:pack -- <sprite>` (see
[art-pipeline.md](../architecture/art-pipeline.md)). Review playback at
`/sprites.html`. Aim for a 44 px footprint on full-tile furniture, keep
character shadows separate, and keep the directions and frame counts that
`art/sprites.json` expects.

## Projection, scale, and anchors

| Profile     | Native cell | Anchor   | Reference                                                               |
| ----------- | ----------- | -------- | ----------------------------------------------------------------------- |
| `tile`      | 48×24 px    | (24, 12) | One floor diamond, centred on its tile                                  |
| `prop`      | 48×64 px    | (24, 52) | Base centre on the floor, with a 44 px envelope for full-tile furniture |
| `character` | 48×48 px    | (24, 46) | Feet end at row 45, with a figure about 16–22 px wide and 40–44 px tall |

Anchors are coordinates on pixel edges. The game places a furniture anchor at
the tile centre and sorts by the screen Y of that foot point. Preserve the
whole canvas and the same world origin in every facing and pose. Render at
native scale and enlarge with integer nearest-neighbor scaling for inspection.

The orthographic camera is 45° off either grid axis and 30° above the floor. A
one-unit move along either floor axis projects 24 px across and 12 px vertically.
The projected floor edges are therefore at ±26.565° on screen. One Blender unit
along Z projects about 29.4 px vertically. The game uses top offsets of 20 px
for the stove and sink, 28 px for the oven, and 18 px for the counter and table.
The chair's seat is 17 px high, and its full footprint is about
24 px across. The refrigerator's cabinet top is about 39 px above its base,
with a 44 px projected width across its top cap.

Model the asset around `(0, 0, 0)` with contact at Z=0 and the front toward +X.
SE points down-right, SW down-left, NE up-right, and NW up-left. Rotate the model
around Z with the camera and light held fixed. The game normally uses SE and SW
furniture frames, with SW mirrored from SE on the existing steel set. The chair
uses four views. Characters normally supply SE and NE for in-game mirroring.
Render all four views when handles, controls, backs, or lighting need to remain
consistent with the model.

## Palette, light, and detail

- Use only the colors in `art/palette.hex` . The steel references use blue-grey
  (`6c7992`, `8b9ab1`, `abbecf`) with pale highlights (`d9e0e4`, `f3f6ef`) and
  deep recesses (`272f3b`, `4c545d`). Wood uses warmer browns. Use accent colors
  sparingly. The refrigerator uses the existing `4f7f7a` teal for its indicator.
- Light the roof and upper-left side, with a darker face on the right. The
  shared Blender material maps flat face normals to a three-color ramp under a
  fixed world-space key. Keep broad color clusters and use small contiguous
  highlights for readable parts such as handles, trims, and burner edges.
- Use the near-black `0e0b14` for the approximately one-pixel silhouette and
  selected interior seams. Keep narrow gaps in open furniture transparent. Use
  alpha 0 or 255 and keep ground, scenery, and cast shadows separate from the
  asset. The existing mirrored furniture is the documented lighting exception.
- Judge details at 1×. The refrigerator reads from its tall steel cabinet,
  gasket, vertical pull, front compressor grille, and rear service cover. Its
  larger steel faces share the oven's colors and use restrained trim.

## Build and render

Use Blender 5.3 and the Pillow environment from "Setup" below.
The editable refrigerator is [art/models/refrigerator.blend](../../art/models/refrigerator.blend).
To regenerate the source model in a fresh location from Blender Python:

```sh
/Applications/Blender.app/Contents/MacOS/Blender --background --factory-startup \
  --disable-autoexec --python-exit-code 1 --python art/tools/build-refrigerator.py -- \
  art/review/refrigerator-source/refrigerator.blend
```

From the repo root, generate the four static facings in a fresh output directory:

```sh
.venv-sprites/bin/python art/tools/generate-sprites.py art/review/refrigerator-next \
  --blend art/models/refrigerator.blend --profile prop --animation refrigerator \
  --directions se sw ne nw --frames 1 --part-masks
```

`generate-sprites.py` calls the Blender renderer and Pillow finisher. It finds
Blender on `PATH` or at the standard macOS app path. Use `--blender` to point to
another installation. The active Blender scene should contain only the asset
hierarchy and its rig. Use `sprite_scene.palette_material()` when authoring with
Python, or match the same flat surfaces and ramp in the Blender material editor.
The renderer keeps its camera, key, and anchor independent of the model file.

For an animation, set `--animation` and pass Blender source frames to `--frames`
in play order. Use a fresh directory for each clip. Numbering starts at zero
within each direction. The sheet has one direction per row and one pose per
column, with the anchor and cell coordinates in `finished/sheet.json`. Use
in-place motion and sample for the target playback speed, generally 8 fps in the
game. Check the last-to-first transition and the frame margins in every pose.

```sh
.venv-sprites/bin/python art/tools/generate-sprites.py art/review/crate-animation \
  --demo --animation open --directions se ne --frames 1 2 --part-masks
```

Blender writes transparent renders to `raw/`, at 3× by default. The finisher
samples them at native size, thresholds alpha at 128, snaps colors using the
game's palette-distance metric, removes isolated pixels, and outlines the
silhouette inward so its footprint stays fixed. These cleanup steps can be
adjusted with `--no-outline` or `--keep-strays`. Tile jobs skip both by default.
`finished/frames/` contains the individual PNGs, with `sheet.png` and
`sheet-zoom.png` for review. The finisher flags prop and character frames that
touch a cell edge. Inspect the model pose and camera margins if a frame clips.

For optional part contours, `--part-masks` writes a flat, aligned ID pass in
`raw/parts/`. Give objects forming a single part the same `sprite_part` custom
property. Set `sprite_contour` to true on a member of a group that needs a
boundary against another visible part. A modeled seam can supply this separation
on its own, as in the refrigerator door gasket.

## Hand-finished pixel layers

Size limbs, hands and other silhouette details in Blender. Decide on a single
standing frame at 1× before rendering the whole animation. Use the optional
pixel finish pass to draw faces, seams, buttons and other high-contrast pixel
clusters that need direct control at the game's resolution.

1. Parent a Blender Empty to the moving part. Give it a `sprite_pin` custom
   property with a unique name. For a visible surface or collection of meshes,
   give the meshes one shared `sprite_part` name to use as a mask.
2. Draw a layer in a transparent PNG at 1×, or write pixel rows with `.` for
   transparent pixels and map the other characters to `art/palette.hex` under
   `inks`. Store the layer and recipe together. `origin` gives the layer pixel
   that sits on the pin. A layer can apply to a single `direction`, or an
   `animations` list, and can replace whole `erase_parts` or paint only within
   visible `clip_parts`. The renderer uses the original ID pass for each layer's
   masks so a sleeve in front of the jacket can hide the buttons behind it.
3. Pass `--pixel-finish path/to/recipe.json` to `generate-sprites.py`. This also
   renders the part IDs. The pixel layers are applied after the feet crop, with
   the same crop offset applied to each pin. The finisher checks the palette,
   alpha and cell bounds. Inspect the result in motion at 1×.

The [worker recipe](../../art/tools/pixel-finish/worker.json) redraws each facing's
toque and face and adds jacket detail. `generate-worker.py` uses that recipe by
default. To compare with the unpainted render, call `postprocess-sprites.py` on
the same `raw/render-job.json` without `--pixel-finish`. For a visually edited
layer, export a 1× transparent PNG from Aseprite or another pixel editor and
use `png` in place of `rows`. PNG paths are relative to the recipe.

## Review in the restaurant

With `npm run dev` running, capture a 1× comparison on the game's floor tile and
place the SW draft on an empty tile in a temporary Chromium session:

```sh
node art/tools/preview-sprite.mjs art/review/refrigerator/finished/sheet.json \
  art/review/refrigerator/preview --tile 2,0 --direction sw
```

Inspect `comparison-1x.png` next to `restaurant-1x.png`. Use the enlarged sheet
to check stair steps, silhouette, contours, ramp changes, and stray pixels. For
box-topped props, the repository's angle check measures the top perimeter:

```sh
node art/tools/iso-angles.cjs art/review/refrigerator/finished/frames/*.png
```

Keep drafts under `art/review/` for approval. Use [art/final/](../../art/final/) for
approved art, with one folder per asset. `sourceFolders` in `art/sprites.json`
feeds those folders into `npm run sprites:check` and `npm run sprites:pack` as
described in [docs/art-style.md](../art-style.md). The preview inserts a Phaser
image in the open browser page for capture and never adds an item to game state.

## Stove draft

The [editable stove](../../art/models/stove.blend) targets the installed stove's
44×48 px visible silhouette within the 48×64 px cell. The cooktop deck sits
24 px above the furniture anchor, with the rolled rim and cast grates rising
slightly above it. The game's existing 20 px placement offset is a separate
value. Four gas burners, four indexed knobs, the oven window, and a rear vent
are modeled as separate parts. SE and SW are the game's current stove facings.
NE and NW are available for review with the same fixed light.

```sh
/Applications/Blender.app/Contents/MacOS/Blender --background --factory-startup \
  --disable-autoexec --python-exit-code 1 --python art/tools/build-stove.py -- \
  art/review/stove-source/stove.blend

.venv-sprites/bin/python art/tools/generate-sprites.py art/review/stove-next \
  --blend art/models/stove.blend --animation stove --directions se sw ne nw
```

## Worker experiment

The new chef uses the approved worker's 48×48 cells, feet at `(24, 46)` and
drawn SE and NE views. SW and NW can use the game's existing mirrors. The
Blender model has keyed joints for standing, breathing, walking and handling
a load. The game uses the seven `place` frames backward for pickup. The review
export also writes that sequence in pickup order so it can be played on its own.
Hands are empty in the sprite frames so cookware can be drawn separately.

With `--fit-feet`, the character renderer captures a taller cell at the same
pixel density, then crops vertically to the feet line. The saved sheet still
has a 48×48 cell and a `(24, 46)` anchor. Walk clips use small direction-specific
pose adjustments to keep the head and carried hands steady after that crop.

```sh
/Applications/Blender.app/Contents/MacOS/Blender --background --factory-startup \
  --disable-autoexec --python-exit-code 1 --python art/tools/build-worker.py -- \
  art/review/worker-next/worker.blend

.venv-sprites/bin/python art/tools/generate-worker.py \
  art/review/worker-next/worker.blend art/review/worker-next/set
```

The export has individual frames, clip timing in `clips.json`, pose sheets for
both drawn views, and `motion-comparison.gif` alongside the approved worker.
