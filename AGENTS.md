# Dine of the Dead — notes for other coding agents

The project's rules live in [CLAUDE.md](CLAUDE.md) and apply to every agent:
the scope, the sim/game boundary, the step-by-step process and the commands.
The parts about the PixelLab subagent, `/simplify` and `.claude/skills/` are
Claude Code tools; skip them if you can't run them, but keep the rules they
serve (the user approves generated art and its cost; review each step's changes
before committing). [docs/INDEX.md](docs/INDEX.md) says which document to read
for which task.

## Animations

Finish character animations in Aseprite with `npm run sprites:ase`; see "Aseprite" in
[docs/architecture/art-pipeline.md](docs/architecture/art-pipeline.md). The Blender workflow below is
an experiment for objects, not for character animation.

## Blender-to-pixel-art workflow (Codex)

Start with `$pixel-art-3d-pipeline`. Use `$pixel-art-modeling` for silhouette,
proportions, and materials, `$pixel-art-camera-lighting` for setup,
`$pixel-art-render-directions` for batches, `$pixel-art-cleanup` for finish, and
`$pixel-art-design-review` to inspect frames at game size and in motion. Select
the installed skills from the `$` menu if needed. See the
[upstream skill README](https://github.com/fabriciof807/pixel-art-skills) for
installation and skill roles.

The project's settings for these skills (camera, profiles and anchors, palette),
the Python setup and the render commands are in
[docs/guides/blender-pipeline.md](docs/guides/blender-pipeline.md).
