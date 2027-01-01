# Documentation index

Read only what your task needs. Paths are from the repo root.

## Start here

| Document                              | What it is                                                   | Read it when                                                           |
| ------------------------------------- | ------------------------------------------------------------ | ---------------------------------------------------------------------- |
| [CLAUDE.md](../CLAUDE.md)             | Rules, commands, process (loaded automatically)              | Always                                                                 |
| [ARCHITECTURE.md](../ARCHITECTURE.md) | Layers, dependency rules, state, main flows, where code goes | A change spans sim and game, or you don't know where something belongs |

## Product

[Restaurant HUD baseline](plans/hud-baseline.md) covers the approved layout,
visual reference and PixelLab versus code checklist.

| Document                         | What it is                                                        | Read it when                                                            |
| -------------------------------- | ----------------------------------------------------------------- | ----------------------------------------------------------------------- |
| [design.md](design.md)           | The game design: rules, numbers, recipes, skill tree, VIPs, scope | Changing anything the player sees or any tunable number                 |
| [future-work.md](future-work.md) | Ideas for later, rated by difficulty and value                    | Only when the user asks what to build next; never build from it unasked |

## Code

| Document                                                     | What it is                                                   | Read it when                                 |
| ------------------------------------------------------------ | ------------------------------------------------------------ | -------------------------------------------- |
| [architecture/sim.md](architecture/sim.md)                   | `src/sim`: modules, check/act, jobs and tasks, bonuses, save | Changing game rules                          |
| [architecture/rendering.md](architecture/rendering.md)       | `src/game`: scene, figures, depth, motion, camera, HUD       | Changing drawing, input or the HUD           |
| [architecture/art-pipeline.md](architecture/art-pipeline.md) | From draft to atlas: Aseprite, manifest, scripts, assets     | Adding or changing sprites, dishes or covers |
| [guides/testing.md](guides/testing.md)                       | Commands, targeted runs, test helpers, screenshots           | Writing or running tests                     |
| [TECH_DEBT.md](TECH_DEBT.md)                                 | Deferred clean-ups and known weak spots                      | Refactor passes and whole-codebase reviews   |
| [decisions/](decisions/)                                     | Why the big choices were made (records 0001–0006)            | Before changing one of them                  |

Decision records: [0001 pure sim](decisions/0001-pure-deterministic-sim.md) ·
[0002 ticks and drawing between them](decisions/0002-fixed-ticks-and-interpolated-drawing.md) ·
[0003 save versions](decisions/0003-saves-discarded-on-version-change.md) ·
[0004 48 px scale](decisions/0004-48px-art-scale.md) ·
[0005 furniture from iso boxes](decisions/0005-furniture-from-exact-iso-boxes.md) ·
[0006 Aseprite-first animation](decisions/0006-aseprite-first-animation.md).

## Art

| Document                                                      | What it is                                                                          | Read it when                                      |
| ------------------------------------------------------------- | ----------------------------------------------------------------------------------- | ------------------------------------------------- |
| [art-style.md](art-style.md)                                  | Art rules (scale, anchors, palette, animation), each asset's notes, sprite commands | Any art work                                      |
| [pixellab-notes.md](pixellab-notes.md)                        | PixelLab costs, character and object recipes, ids, what worked                      | Planning PixelLab calls                           |
| [guides/blender-pipeline.md](guides/blender-pipeline.md)      | The experimental Blender render pipeline (Codex)                                    | Making art with Blender                           |
| [art/tools/README.md](../art/tools/README.md)                 | One-off art helper scripts                                                          | Before writing a new art script                   |
| `.claude/skills/make-sprite`, `make-character`, `make-object` | Step-by-step art workflows                                                          | Invoked as skills                                 |
| `.claude/skills/make-ui-screen`, `make-hud-object`            | From mockup to game for a whole screen; HUD pictures and icons                      | Designing or redesigning UI                       |
| [Bookcase art](../art/final/bookcase/README.md)               | The cookbook screen's files and how each is used                                    | Changing the bookcase, or making a screen like it |
| [Brain art](../art/final/brain/README.md)                     | The skill tree's brain, its folds and how they are traced                           | Changing the brain screen, or moving a node       |
| [Scrapbook art](../art/final/encyclopedia/README.md)          | The zombie scrapbook's cover, pages and photo mounts                                | Changing the zombie encyclopedia                  |
| [Shop art](../art/final/shop/README.md)                       | The shop's merchant, counter and boards, and how each is used                       | Changing the shop screen                          |
| [Quest board art](../art/final/quests/README.md)              | Digby and his hat, placeholders, and the script that draws them                     | Changing the quest board                          |
| `.claude/agents/pixellab.md`                                  | The subagent that runs approved PixelLab calls                                      | Handing off PixelLab work                         |

## History

| Document                                                                  | What it is                                                                                                  | Read it when                                        |
| ------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------- | --------------------------------------------------- |
| [build-log.md](build-log.md)                                              | Dated record of steps 0–12 and T1–T4, with the user's decisions                                             | You need the reason or date behind something        |
| [build-plan.md](build-plan.md)                                            | The finished v1 step table (closed 2026-12-27)                                                              | You need what an old step id (B4, Z2) meant         |
| [plans/stats-and-settings.md](plans/stats-and-settings.md)                | The scrapbook's Stats and Settings pages: decisions, steps S1–S4                                            | Working on either page                              |
| [plans/core-loop.md](plans/core-loop.md)                                  | Draft after v1: frenzy, bubbles, favorites that attract, challenges, chef hats                              | Working on what players cook, collect or spend for  |
| [plans/decor.md](plans/decor.md)                                          | Decor, planned but not built: what the user decided, the pieces in words, steps 7a–7c                       | Building decor, or making its art                   |
| [plans/quest-board.md](plans/quest-board.md)                              | The quest board: the grave keeper, six chapters, steps 8a–8d, the XP problem                                | Working on quests or the story                      |
| [plans/furniture-sets.md](plans/furniture-sets.md)                        | The five furniture sets: looks, decisions, steps F1–F5                                                      | Working on furniture art or sets                    |
| [plans/vip-sprites/](plans/vip-sprites/README.md)                         | Handoff prompts for the four VIP looks, one per session (`/make-character`)                                 | Starting a VIP sprite session                       |
| [plans/additional-characters/](plans/additional-characters/README.md)     | The pirate, astronaut, acrobat, DJ and clown: prompts, PixelLab ids, frame picks, what failed               | Redoing one of their animations                     |
| [plans/additional-characters-2/](plans/additional-characters-2/README.md) | The hazmat zombie, farmer, cowboy, basketball player and buccaneer: prompts, PixelLab ids, reviews          | Redoing one of their animations                     |
| [plans/completed/](plans/completed/)                                      | Old session handoffs for step 12 art; `handoff-worker-animations.md` logs every failed worker-animation try | Before retrying the worker's `cook` or `walk-carry` |

## Path-scoped rules (loaded automatically)

`.claude/rules/sim.md` (`src/sim`), `game.md` (`src/game`, `src/preview`),
`art.md` (`art/`, sprite and object scripts, `public/assets`), `e2e.md`
(`tests/e2e`).
