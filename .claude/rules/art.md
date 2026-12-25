---
paths:
  - 'art/**/*'
  - 'scripts/sprites/**/*'
  - 'scripts/objects/**/*'
  - 'public/assets/**/*'
---

# Working on art and the sprite scripts

Read `docs/art-style.md` (the rules) and `docs/architecture/art-pipeline.md`
(where things live). PixelLab recipes: `docs/pixellab-notes.md`.

- `public/assets/` is generated: change `art/final/` or `art/sprites.json`, then
  run `npm run sprites:pack -- <sprite>` (or `node scripts/objects/cli.ts build`
  for dishes and covers). Never edit the generated files by hand.
- Every sprite uses only `art/palette.hex` colours, fully opaque or fully
  transparent. Adding palette colours needs the user's OK.
- Drafts go in `art/review/` (ignored by git) or `art/sprites/<name>-drafts/`;
  only approved frames go in `art/final/`.
- A sprite with an `.aseprite` file is changed there, then exported (`npm run sprites:ase -- export`);
  don't edit its PNGs.
- After changing approved frames: `npm run sprites:check`, then pack, then look
  at them moving on http://localhost:5173/sprites.html.
- Changing the worker's `place` frame count means changing `PLACE_ANIMATION`
  (`src/sim/workers.ts`) and `PLACE_HANDS` (`src/game/pose.ts`) too.
- Changing the chair or door art: run `node art/tools/cut-fronts.cjs` again.
