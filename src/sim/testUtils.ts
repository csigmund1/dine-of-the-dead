import { ofKind, type ItemKind, type ItemOf } from './items';
import type { StoveJob } from './kitchen';
import { tick, type GameState } from './state';

/** Shared helpers for sim unit tests. */

export function itemOfKind<K extends ItemKind>(state: GameState, kind: K): ItemOf<K> {
  const item = state.items.find(ofKind(kind));
  if (!item) throw new Error(`no ${kind} in state`);
  return item;
}

/** Runs ticks until `done` is true and returns how many it took; throws after `max`. */
export function runUntil(state: GameState, done: () => boolean, max = 2000): number {
  for (let i = 0; i < max; i++) {
    if (done()) return i;
    tick(state);
  }
  throw new Error('condition never became true');
}

/** Whether a cook has started working on this dish. */
export const hasStarted = (job: StoveJob | undefined): boolean =>
  !!job && job.remainingMs < job.totalMs;
