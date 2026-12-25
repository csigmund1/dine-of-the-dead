# The art pipeline

How a picture gets from a draft to the screen. The art rules (sizes, anchors,
palette, directions, loops) and the step-by-step sprite commands are in
[docs/art-style.md](../art-style.md), "Sprite pipeline"; PixelLab recipes in
[docs/pixellab-notes.md](../pixellab-notes.md).

```mermaid
flowchart LR
  pl[PixelLab via the pixellab subagent<br/>or Blender] --> drafts[art/review/, art/sprites/*-drafts/]
  drafts -->|user approves| final[art/final/&lt;asset&gt;/]
  final --> snap[npm run sprites:snap]
  snap --> check[npm run sprites:check]
  check --> pack[npm run sprites:pack]
  manifest[art/sprites.json] --> check
  pack --> sprites[public/assets/sprites/<br/>atlases + index.json]
  lib[art/final/dish-library, cookbooks] -->|node scripts/objects/cli.ts build| dishes[art/final/dishes + public/assets/dishes, cookbooks, objects]
  sprites --> game[src/game/spriteArt.ts]
  sprites --> preview[/sprites.html/]
  dishes --> objects[/objects.html, cookbook screen/]
```

## Where things live

| Path                                 | What                                                                                                         | Git                                    |
| ------------------------------------ | ------------------------------------------------------------------------------------------------------------ | -------------------------------------- |
| `art/sprites.json`                   | The manifest: each sprite's kind, frame size, anchor, directions, `sourceFolders`, fps, `playOnce`, `seated` | committed                              |
| `art/final/<asset>/`                 | Approved frames, `<animation>-<direction>-<n>.png` from 0                                                    | committed                              |
| `art/palette.hex`, `art/palette.png` | The fixed palette (changing it needs the user's OK)                                                          | committed                              |
| `art/sprites/<sprite>/`              | Legacy and draft frames (e.g. `worker-drafts`)                                                               | committed; `worker-drafts/raw` ignored |
| `art/review/`                        | Contact sheets, mock-ups, experiments                                                                        | ignored                                |
| `art/tools/`                         | One-off helpers for making art ([README](../../art/tools/README.md))                                         | committed; not linted                  |
| `art/models/`                        | Blender sources ([blender-pipeline.md](../guides/blender-pipeline.md))                                       | committed                              |
| `scripts/sprites/`                   | `snap`, `check`, `pack`, `swatch` (`cli.ts`), with unit tests                                                | committed                              |
| `scripts/objects/`                   | Dish library import and build (`cli.ts`)                                                                     | committed                              |
| `public/assets/`                     | **Generated** by the scripts above. Never edit by hand                                                       | committed; Prettier ignores it         |

## Contracts

- The game never parses frame names: it reads `public/assets/sprites/index.json`
  (types in `src/game/spriteIndex.ts`), which lists each sprite's files, frame
  size, anchor, animations in play order and fps. Animation keys are
  `<sprite>:<animation>-<direction>`, e.g. `worker:walk-se`.
- Each frame's anchor becomes its Phaser origin; the game puts that point on the
  tile's foot point. Changing an anchor moves everything drawn with it, and the
  browser tests' click targets.
- `npm run check` runs `sprites:check`, so an off-palette pixel, a gap in frame
  numbers or feet off the anchor fails the build.
- The worker's `place` frame count is tied to the sim's `PLACE_ANIMATION`
  ([sim.md](sim.md)).

## Rules for making art

- The PixelLab and derived-art rules are in [CLAUDE.md](../../CLAUDE.md)
  ("Art and PixelLab").
- The user designs the look and approves every sprite before it is wired in.
- Gridwright's pack and other reference art are never given to any tool.
- Skills: `make-sprite` (a character or animation), `make-character` (a new
  zombie look, end to end), `make-object` (furniture or a prop at the exact 2:1
  angle).

## Pitfalls

- `sprites:pack` merges into the old `index.json`: a sprite removed from the
  manifest leaves its files and entry behind ([TECH_DEBT.md](../TECH_DEBT.md)).
- After packing, press "Reload sprites" on `/sprites.html`.
- The HUD's art (`art/final/hud-shelf`, `coin-stack`, `xp-jar`) is copied to
  `public/assets/hud` by `node scripts/objects/cli.ts hud`. A unit test fails if the
  copies are out of date.
- The cookbook screen's art goes from `art/final/bookcase` to `public/assets/bookcase` by
  `node scripts/objects/cli.ts bookcase`; the same unit test checks the copies. The brain screen's
  folds go from `art/final/brain` to `public/assets/brain` by `node scripts/objects/cli.ts brain`;
  they are data, not a picture ([rendering.md](rendering.md)). The shop's art goes from
  `art/final/shop` to `public/assets/shop` by `node scripts/objects/cli.ts shop`, checked the same way.
- Cookbook covers are single pictures, not sprites: they keep PixelLab's own
  colours and are copied by `scripts/objects/cli.ts build`.
