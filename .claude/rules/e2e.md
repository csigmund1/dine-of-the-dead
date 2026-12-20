---
paths:
  - 'tests/e2e/**/*'
---

# Writing browser tests

Full guide: `docs/guides/testing.md`.

- Start with `startGame(page, '?dev…')` and expect its console errors to be
  empty. Probes into the scene belong in `helpers.ts`, not in a spec.
- Clicks go by screen position (`tileScreenPos`, `clickTile`): anchors, zoom and
  camera changes move them.
- Tests that sample animation frames run at `?speed=0.5` (software rendering is
  slow under the parallel run).
- Save a screenshot to `test-results/<name>.png` and open it: a passing
  assertion is not a visual check.
- Run one file while working: `npx playwright test tests/e2e/<file>.spec.ts`.
