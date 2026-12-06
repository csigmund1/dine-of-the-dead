import type { Tile } from './grid';
import type { StoveJob } from './kitchen';
import { isClaimed, isTileFree, itemById } from './occupancy';
import type { Dish } from './recipes';
import type { GameState } from './state';

export const ITEM_KINDS = ['stove', 'counter', 'table', 'chair'] as const;
export type ItemKind = (typeof ITEM_KINDS)[number];

interface ItemBase {
  id: number;
  tile: Tile;
}

export interface Stove extends ItemBase {
  kind: 'stove';
  /** The dish being made, if any. */
  job?: StoveJob;
}

export interface Counter extends ItemBase {
  kind: 'counter';
  /** The servings on offer, if any. */
  dish?: Dish;
}

export interface Table extends ItemBase {
  kind: 'table';
  /** Plates left by zombies who have eaten. A table with any is not used until cleared. */
  dirtyPlates: number;
}

export interface Chair extends ItemBase {
  kind: 'chair';
}

/** Something placed on the floor. Every item takes exactly one tile and keeps its own state. */
export type PlacedItem = Stove | Counter | Table | Chair;
export type ItemOf<K extends ItemKind> = Extract<PlacedItem, { kind: K }>;

/** Narrows an item to one kind: `state.items.filter(ofKind('stove'))`. */
export const ofKind =
  <K extends ItemKind>(kind: K) =>
  (item: PlacedItem | undefined): item is ItemOf<K> =>
    item?.kind === kind;

export const STARTING_LAYOUT: ReadonlyArray<{ kind: ItemKind; tile: Tile }> = [
  { kind: 'stove', tile: { col: 1, row: 0 } },
  { kind: 'counter', tile: { col: 3, row: 0 } },
  { kind: 'table', tile: { col: 1, row: 3 } },
  { kind: 'chair', tile: { col: 1, row: 4 } },
  { kind: 'table', tile: { col: 4, row: 3 } },
  { kind: 'chair', tile: { col: 4, row: 4 } },
];

/** Places a new item. Returns it, or null if the tile is not free. */
export function placeItem<K extends ItemKind>(
  state: GameState,
  kind: K,
  tile: Tile,
): ItemOf<K> | null {
  if (!isTileFree(state, tile)) return null;
  const base = { id: state.nextItemId++, tile: { ...tile } };
  const item = (
    kind === 'table' ? { ...base, kind, dirtyPlates: 0 } : { ...base, kind }
  ) as ItemOf<K>;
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
