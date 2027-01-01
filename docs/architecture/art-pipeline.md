# The art pipeline

How a picture gets from a draft to the screen. The art rules (sizes, anchors,
palette, directions, loops) and the step-by-step sprite commands are in
[docs/art-style.md](../art-style.md), "Sprite pipeline"; PixelLab recipes in
[docs/pixellab-notes.md](../pixellab-notes.md).

```mermaid
flowchart LR
  pl[PixelLab via the pixellab subagent<br/>or Blender] --> drafts[art/review/, art/sprites/*-drafts/]
  drafts --> ase[Aseprite: layers, timing<br/>npm run sprites:ase]
  ase -->|export, review page| drafts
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

| Path                                   | What                                                                                                         | Git                                    |
| -------------------------------------- | ------------------------------------------------------------------------------------------------------------ | -------------------------------------- |
| `art/sprites.json`                     | The manifest: each sprite's kind, frame size, anchor, directions, `sourceFolders`, fps, `playOnce`, `seated` | committed                              |
| `art/final/<asset>/`                   | Approved frames, `<animation>-<direction>-<n>.png` from 0                                                    | committed                              |
| `art/final/<asset>/<asset>.aseprite`   | The editable source of an animation, once one is approved                                                    | committed                              |
| `art/gait/`                            | Step charts of the original walks, and the blind reviewer's verdicts                                         | committed                              |
| `art/sprites/<sprite>-refined-drafts/` | A proposed refinement: `recipe.json`, `.aseprite`, exported frames                                           | committed                              |
| `docs/art-reviews/`                    | Before-and-after pages (offline HTML)                                                                        | committed                              |
| `art/palette.hex`, `art/palette.png`   | The fixed palette (changing it needs the user's OK)                                                          | committed                              |
| `art/sprites/<sprite>/`                | Legacy and draft frames (e.g. `worker-drafts`)                                                               | committed; `worker-drafts/raw` ignored |
| `art/review/`                          | Contact sheets, mock-ups, experiments                                                                        | ignored                                |
| `art/tools/`                           | One-off helpers for making art ([README](../../art/tools/README.md))                                         | committed; not linted                  |
| `art/models/`                          | Blender sources ([blender-pipeline.md](../guides/blender-pipeline.md))                                       | committed                              |
| `scripts/sprites/`                     | `snap`, `check`, `pack`, `swatch` (`cli.ts`), with unit tests                                                | committed                              |
| `scripts/objects/`                     | Dish library import and build (`cli.ts`)                                                                     | committed                              |
| `public/assets/`                       | **Generated** by the scripts above. Never edit by hand                                                       | committed; Prettier ignores it         |

## Aseprite

`npm run sprites:ase -- <command>` drives the installed Aseprite without its window. It finds the app in
`/Applications` or Steam; set `ASEPRITE` for another place. Files use indexed colour on our palette, one
tag per animation and direction (`walk-se`), and an `anchor` slice at the feet.

| Command                               | What it does                                                                                                                     |
| ------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------- |
| `motion <sprite> [animation…]`        | Finds loops that stall or jump and heads that are redrawn; lists footprints. **Start here**                                      |
| `import <sprite> <out> [animation…]`  | Puts existing PNG frames in an editable file, one layer                                                                          |
| `build <recipe.json> <out>`           | Cleans up frames in layers (format: `scripts/sprites/recipe.ts`)                                                                 |
| `spread <file> <layer> <tag> <frame>` | Copies one frame's picture of a layer to the whole tag: fix a face once                                                          |
| `export <file> <sprite>`              | Writes the PNG frames of a draft sprite and checks them; refuses approved sprites                                                |
| `gate <review.json>`                  | Is everything the original did still there? Must pass                                                                            |
| `blind <review.json> <folder>`        | Unlabelled sheets, X and Y, for the blind reviewer                                                                               |
| `review <review.json> <out.html>`     | Makes the before-and-after page; refuses until gate and blind review pass ([example](../art-reviews/aseprite-first/review.json)) |

A refinement, step by step:

1. **Chart the action first.** Look at every original frame enlarged and write `art/gait/<sprite>.json`.
   For a walk: what each foot does in each frame (`land`, `planted`, `push`, `swing`) and the column of its toe. A walk
   has two steps, one per leg. A foot that seems to swap or jump halfway is usually the other leg's turn,
   not a fault. For eating and other actions in place: the hand (`rest`, `raise`, `hold`, `lower`, with the
   furthest column it reaches) and the mouth (`open`, `closed`, `hidden`), format in
   `scripts/sprites/actionChart.ts`. An animation with nothing to chart, such as a fidget, says `null`. Then run `motion` and list what is wrong.
2. Write a recipe with **every original frame, in order, at the original speed**. Remove flicker, not
   movement: a `still` head follows the movement measured in the originals (`match`), `settle` removes
   colours that flash for one frame, and `paint` repairs single pixels. Don't freeze a torso, add limbs or
   change the design. For eating, the still head stops above the lips: the mouth keeps its own frames, or
   the figure no longer chews. Leaving out a frame needs a reason in the recipe (`dropped`), and part of a step
   or a bite can never go. Another speed is the user's decision, before the work.
3. `build`, `export`, look at every frame again. Later changes can be made in the `.aseprite` itself, by
   hand or with Lua. **From then on don't run `build` again: it overwrites the file.**
4. Run `gate`. A single standing picture has no movement, so there the movement check is skipped. When it fails, fix the art. Changing a limit in `gate.ts` to get a walk through is only
   right if the check misreads the picture; `gate.test.ts` and `actionChart.test.ts` must still reject their bad examples (`fixtures/rejected-walks`,
   eating without the hands at the mouth, with a bite fewer or with a frozen mouth). An opening that
   belongs there, such as the background between a raised arm and the body, gets its reason in the
   recipe (`window`); smaller gaps still fail.
5. **Blind review.** Run `blind` into a temporary folder. It writes the reviewer's `brief.md` too. Give a fresh subagent
   only that folder, with the pairs renamed to `pair1`, `pair2`…, not what was changed or which letter is new,
   and slip in one bad version as a control: a reviewer who misses it doesn't count. Record its answer
   in `art/gait/<sprite>.verdict.json` (`Verdict` in `gate.ts`) as given. Fix the faults it names, or answer them in the review file (`answers`): the user's
   page shows those. A walk it finds worse never passes. Any change to a frame makes the verdict void.
6. `review` makes the page. Look at it playing, also with "Walking over the floor", and only then show the
   user. One review file can hold many characters. Under each pair the user picks the new one, the old one or
   "needs work"; "Copy decisions" gives you their answers as text. The gate finds missing steps and bites, stiffness and gaps; it can't tell flicker from a real bite in
   the chart, and whether a movement has charm is the user's call.
7. After the user's OK: replace that animation's PNGs in `art/final/<asset>/` (`sit` is frame 0 of `eat`:
   replace both), move the `.aseprite` there
   as `<asset>.aseprite` (a later animation of the same asset gets its own file, `<asset>-eat.aseprite`), remove the drafts sprite, and pack.

The game plays an animation at one speed, so every frame of a tag must last `1000 / fps` ms (`export`
checks it).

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
- Skills: `make-sprite` (a character or animation, or refining one), `make-character` (a new
  zombie look, end to end), `make-object` (furniture or a prop at the exact 2:1
  angle).

## Pitfalls

- Aseprite has one layer order for the whole file: put the animation that needs a layer under the figure
  first in the recipe.
- In Lua, add all frames before any tag: Aseprite stretches a tag when a frame is added after it.
- Aseprite exits with 0 when a script fails, and loads the user's extensions even without a window. Go
  through `scripts/sprites/aseprite.ts`, which handles both.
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
  `art/final/shop` to `public/assets/shop` by `node scripts/objects/cli.ts shop`, checked the same way,
  and the quest board's from `art/final/quests` by `node scripts/objects/cli.ts quests` (its hat with `hud`).
- Cookbook covers are single pictures, not sprites: they keep PixelLab's own
  colours and are copied by `scripts/objects/cli.ts build`.
