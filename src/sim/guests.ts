import type { SimEvent } from './ledger';
import { LOOKS, type Look } from './looks';
import type { GameState } from './state';

/** Who has been in the diner, for the scrapbook. Only counted: nothing here changes play. */
export interface GuestRecord {
  /** How often it has come in, served or not. */
  visits: number;
  /** How often it was given its food. */
  fed: number;
  /** The player has not looked at its pages yet. */
  isNew: boolean;
}

/** Those who have been in; anyone else has not been met. */
export type GuestBook = Partial<Record<Look, GuestRecord>>;

const firstVisit = (): GuestRecord => ({ visits: 1, fed: 0, isNew: true });

/** A zombie steps through the door. Its first time is reported as a 'met' event. */
export function countVisit(state: GameState, events: SimEvent[], { look }: { look: Look }): void {
  const guest = state.guests[look];
  if (guest) {
    guest.visits++;
    return;
  }
  state.guests[look] = firstVisit();
  events.push({ kind: 'met', look });
}

/** A zombie was given its food. */
export function countFed(state: GameState, look: Look): void {
  (state.guests[look] ??= firstVisit()).fed++;
}

/** The player has looked at its pages. */
export function lookAtGuest(state: GameState, look: Look): void {
  const guest = state.guests[look];
  if (guest) guest.isNew = false;
}

export const hasNewGuest = (state: GameState): boolean =>
  Object.values(state.guests).some(({ isNew }) => isNew);

/** Dev mode only: everyone who has not been in yet comes in once. */
export function meetEveryone(state: GameState): void {
  for (const look of LOOKS) state.guests[look] ??= firstVisit();
}
