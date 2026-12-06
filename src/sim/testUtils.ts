import type { ItemKind, PlacedItem } from './items';
import type { StoveJob } from './kitchen';
import { tick, type GameState } from './state';

/** Shared helpers for sim unit tests. */

export function itemOfKind(state: GameState, kind: ItemKind): PlacedItem {
  const item = state.items.find((i) => i.kind === kind);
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
