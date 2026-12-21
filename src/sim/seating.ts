import { DOOR_TILE, neighbor, type Tile } from './grid';
import { ofKind, type Chair, type Table } from './items';
import { itemAt } from './occupancy';
import type { GameState } from './state';
import { streetRoute } from './street';

/**
 * Seats: which chairs a zombie may sit on, and whether one is free for a zombie about to set off.
 * A zombie holds a seat only in the count until it picks its chair at the door (customers.ts).
 */

/**
 * A seat is a chair facing a clean table (no dirty plates). It is free if no customer is coming
 * to or sitting on it.
 */
export function freeSeats(state: GameState): Chair[] {
  return state.items
    .filter(ofKind('chair'))
    .filter(
      (chair) => tableFaced(state, chair)?.dirtyPlates === 0 && !isChairTaken(state, chair.id),
    );
}

/** The way from the door to a chair, or null if it can't be reached. */
export const wayToSeat = (state: GameState, chair: Chair): Tile[] | null =>
  streetRoute(state, DOOR_TILE, chair.tile, chair.tile);

/** The free seats a zombie can walk to from the door, each with its way there. */
export function seatsFromTheDoor(state: GameState): { chair: Chair; path: Tile[] }[] {
  return freeSeats(state)
    .map((chair) => ({ chair, path: wayToSeat(state, chair) }))
    .filter((s): s is { chair: Chair; path: Tile[] } => s.path !== null);
}

/**
 * Whether more seats reachable from the door are free than zombies on their way without a chair.
 * Counts free chairs first and searches routes only as far as it must: it runs every second while
 * zombies walk in.
 */
export function aSeatIsFree(state: GameState): boolean {
  const held = state.customers.filter((c) => c.stage === 'arriving' && c.chairId === null).length;
  const free = freeSeats(state);
  if (free.length <= held) return false;
  let reachable = 0;
  for (const chair of free) if (wayToSeat(state, chair) && ++reachable > held) return true;
  return false;
}

/** Whether a zombie is heading for this chair or sitting on it (one leaving no longer counts). */
export function isChairTaken(state: GameState, chairId: number): boolean {
  return state.customers.some((c) => c.chairId === chairId && c.stage !== 'leaving');
}

/** The table on the tile a chair faces, if any: the only table a zombie on that chair eats at. */
export function tableFaced(state: GameState, chair: Chair): Table | undefined {
  const item = itemAt(state, neighbor(chair.tile, chair.facing));
  return item?.kind === 'table' ? item : undefined;
}
