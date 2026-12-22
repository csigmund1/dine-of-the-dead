# 2. Fixed 100 ms ticks, with walkers drawn between ticks

- **Status:** accepted (ticks: step 1, 2026-12-06; drawing between ticks: step
  12b part 3, 2026-12-07)

## Context

The sim must advance the same way however real time is split into frames, and a
dev time scale must speed everything up. But a walker moved once per 100 ms tick
jumped about 7 px a few times a second when drawn straight from the sim.

## Decision

`FixedStepClock` (`src/sim/clock.ts`) turns real milliseconds × the time scale
into whole ticks of `TICK_MS` = 100, carrying the remainder. `Session.update`
calls back just before a frame's last tick so the game can remember positions,
and `Motion` (`src/game/motion.ts`) interpolates walkers between ticks.

## Consequences

- Anything drawn on or over a walker must use `motion.drawn(walker)`, not
  `walker.pos`.
- Rule timings are whole ticks: a 5% speed-up can round to nothing (why the
  handling nodes are 15% each, `docs/design.md`).
- A long gap between frames (a background tab) should be handled by offline
  catch-up (now in future work), not by running every tick in one frame.

## Related

`docs/architecture/rendering.md`, `docs/build-log.md` (12b part 3).
