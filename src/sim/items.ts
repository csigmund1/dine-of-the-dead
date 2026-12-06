import type { Tile } from './grid';
import type { StoveJob } from './kitchen';
import { isClaimed, isTileFree, itemById } from './occupancy';
import type { Dish } from './recipes';
import type { GameState } from './state';

export const ITEM_KINDS = ['stove', 'counter', 'table', 'chair'] as const;
export type ItemKind = (typeof ITEM_KINDS)[number];

/** Something placed on the floor. Every item takes exactly one tile. */
export interface PlacedItem {
  id: number;
  kind: ItemKind;
  tile: Tile;
  /** Stoves only: the dish being made, if any. */
  job?: StoveJob;
  /** Counters only: the servings on offer, if any. */
  dish?: Dish;
}

export const STARTING_LAYOUT: ReadonlyArray<{ kind: ItemKind; tile: Tile }> = [
  { kind: 'stove', tile: { col: 1, row: 0 } },
  { kind: 'counter', tile: { col: 3, row: 0 } },
  { kind: 'table', tile: { col: 1, row: 3 } },
  { kind: 'chair', tile: { col: 1, row: 4 } },
  { kind: 'table', tile: { col: 4, row: 3 } },
  { kind: 'chair', tile: { col: 4, row: 4 } },
];

/** Places a new item. Returns it, or null if the tile is not free. */
export function placeItem(state: GameState, kind: ItemKind, tile: Tile): PlacedItem | null {
  if (!isTileFree(state, tile)) return null;
  const item: PlacedItem = { id: state.nextItemId++, kind, tile: { ...tile } };
  state.items.push(item);
  return item;
}

/**
 * Moves an existing item. Returns false (and changes nothing) if the move is not allowed, including
 * when someone is sitting on it.
 */
export function moveItem(state: GameState, id: number, tile: Tile): boolean {
  const item = itemById(state, id);
  if (!item || isClaimed(state, item.tile) || !isTileFree(state, tile, id)) return false;
  item.tile = { ...tile };
  return true;
}
