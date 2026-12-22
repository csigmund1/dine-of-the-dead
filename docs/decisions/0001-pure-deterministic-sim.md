# 1. Game rules in a pure, deterministic sim

- **Status:** accepted (2026-12-06, from the first commit of `CLAUDE.md`)

## Context

The game runs on real-time timers (dishes take up to 12 hours), must save and
load exactly, and may later simulate time spent away (offline catch-up, now in
future work). Rules mixed into Phaser scenes would be hard to unit test and would depend
on the frame rate.

## Decision

All rules live in `src/sim/`, in plain TypeScript that never imports Phaser and
never reads `Date.now()` or `Math.random()`. Time comes in as fixed ticks;
randomness from a seeded generator kept in the state. `src/game/` only draws the
state and sends player actions. ESLint enforces the imports and the two banned
calls (`eslint.config.js`).

## Consequences

- Rules are unit tested without a browser; the same state and ticks always give
  the same result (step 1's acceptance test).
- The game layer can't take shortcuts: a new action needs a sim function (a
  check/act pair) before it gets a button.
- Randomness that only affects looks (fidget timing, zombie looks from ids) is
  kept out of the sim so it never changes saves or play.

## Related

`ARCHITECTURE.md`, `docs/architecture/sim.md`, `eslint.config.js`.
