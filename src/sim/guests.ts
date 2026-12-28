import type { SimEvent } from './ledger';
import { lookOf, LOOKS, type Look } from './looks';
import type { GameState } from './state';
import type { CustomerKind } from './vips';

/** Who has been in the diner, for the scrapbook. Only counted: nothing here changes play. */
export interface GuestRecord {
  /** How often it has come in, served or not. */
  visits: number;
  /** The player has not looked at its pages yet. */
  isNew: boolean;
}

/** Those who have been in; anyone else has not been met. */
export type GuestBook = Partial<Record<Look, GuestRecord>>;

const firstVisit = (): GuestRecord => ({ visits: 1, isNew: true });

/** A zombie steps through the door. Its first time is reported as a 'met' event. */
export function countVisit(
  state: GameState,
  events: SimEvent[],
  customer: { id: number; kind: CustomerKind },
): void {
  const look = lookOf(customer);
  const guest = state.guests[look];
  if (guest) {
    guest.visits++;
    return;
  }
  state.guests[look] = firstVisit();
  events.push({ kind: 'met', look });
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
