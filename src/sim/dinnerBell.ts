import { hasPower } from './bonuses';
import type { GameState } from './state';

/** How long zombies hurry in after the bell is rung. */
export const RUSH_MS = 60_000;
/** Time from one ring to the next. */
export const BELL_COOLDOWN_MS = 10 * 60_000;
/** During the rush zombies come this many times as often. */
export const RUSH_ARRIVALS = 3;

export type BellResult = 'ok' | 'notOwned' | 'cooldown';

/** Sim time left of something lasting `ms` from the last ring (0 once over, or if never rung). */
const leftSinceRing = ({ bellRungMs, simTimeMs }: GameState, ms: number): number =>
  bellRungMs === null ? 0 : Math.max(0, bellRungMs + ms - simTimeMs);

/** Sim time left until the bell can be rung again (0 if it can). Runs on even through a reset. */
export const bellCooldownLeft = (state: GameState): number =>
  leftSinceRing(state, BELL_COOLDOWN_MS);

/** Sim time left of the rush the bell started (0 if there is none). */
export const rushLeft = (state: GameState): number => leftSinceRing(state, RUSH_MS);

/** Whether the bell can be rung now, or why not. */
export function bellCheck(state: GameState): BellResult {
  if (!hasPower(state, 'dinnerBell')) return 'notOwned';
  return bellCooldownLeft(state) > 0 ? 'cooldown' : 'ok';
}

/** Rings the dinner bell: zombies rush in for RUSH_MS, the first of them right away. */
export function ringBell(state: GameState): BellResult {
  const result = bellCheck(state);
  if (result !== 'ok') return result;
  state.bellRungMs = state.simTimeMs;
  state.nextArrivalMs = Math.min(state.nextArrivalMs, state.simTimeMs);
  return 'ok';
}
