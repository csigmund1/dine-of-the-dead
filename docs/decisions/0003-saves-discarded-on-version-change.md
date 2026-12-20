# 3. Saves carry a version; other versions are discarded

- **Status:** accepted (before release; to revisit when the game ships)

## Context

`GameState` changes shape often while v1 is built (save version 19 by T4).

## Decision

`serialize` writes `{ version: SAVE_VERSION, savedAtMs, state }`
(`src/sim/save.ts`). On load, a save whose version differs, or whose state fails
the shape check, is ignored and a new game starts. There are no migrations
before release.

## Consequences

- Every change to `GameState`'s shape bumps `SAVE_VERSION` and updates the
  shape check in `save.ts`.
- Players (and the developer) lose their game on such a change; presets
  (`?dev&preset=…`) make it cheap to get back to a late-game state for testing.
- Before release, this needs replacing with migrations.

## Related

`src/sim/save.ts`, `src/sim/presets.ts`.
