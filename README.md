# Dine of the Dead

An isometric pixel-art restaurant sim where the customers are zombies.

```sh
npm install
npx playwright install chromium   # once, for browser tests
npm run dev                       # http://localhost:5173
npm run check                     # typecheck, lint, format, sprite + doc checks, unit + browser tests
```

Address options while developing:

- `?dev` shows the debug readout and dev controls (tap an empty tile to send the worker there).
- `?speed=N` runs the game clock N times faster, e.g. `?dev&speed=10`.
- `?dev&preset=late` opens a ready-made restaurant instead of your own game: `new`, `early`, `mid`,
  `late` or `endgame` (also under the Presets button). Nothing is saved, so a reload starts it
  afresh. Add or change stages in `src/sim/presets.ts`.
- `?dev&look=zombie-glutton` draws every zombie with that sprite, to see a look in the game.

## Documentation

- [ARCHITECTURE.md](ARCHITECTURE.md): how the code is organised.
- [docs/INDEX.md](docs/INDEX.md): every document and when to read it (game
  design, build plan, art style, guides, decision records).
- [CLAUDE.md](CLAUDE.md) and [AGENTS.md](AGENTS.md): instructions for coding
  agents, including the required step-by-step process.
