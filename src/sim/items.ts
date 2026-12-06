import type { Tile } from './grid';
import type { StoveJob } from './kitchen';
import { isClaimed, isTileFree, itemById } from './occupancy';
import type { Dish } from './recipes';
import type { GameState } from './state';

export type ItemKind = 'stove' | 'counter' | 'table' | 'chair' | 'sink';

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

/** Where workers take dirty plates. */
export interface Sink extends ItemBase {
  kind: 'sink';
}

/** Something placed on the floor. Every item takes exactly one tile and keeps its own state. */
export type PlacedItem = Stove | Counter | Table | Chair | Sink;
export type ItemOf<K extends ItemKind> = Extract<PlacedItem, { kind: K }>;

/** Narrows an item to one kind: `state.items.filter(ofKind('stove'))`. */
export const ofKind =
  <K extends ItemKind>(kind: K) =>
  (item: PlacedItem | undefined): item is ItemOf<K> =>
    item?.kind === kind;

/** The state each kind of item starts with (beyond id, kind and tile). */
const ITEM_DEFAULTS: { [K in ItemKind]: Omit<ItemOf<K>, 'id' | 'kind' | 'tile'> } = {
  stove: {},
  counter: {},
  table: { dirtyPlates: 0 },
  chair: {},
  sink: {},
};

export const STARTING_LAYOUT: ReadonlyArray<{ kind: ItemKind; tile: Tile }> = [
  { kind: 'stove', tile: { col: 1, row: 0 } },
  { kind: 'counter', tile: { col: 3, row: 0 } },
  { kind: 'sink', tile: { col: 5, row: 0 } },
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
  const item = {
    id: state.nextItemId++,
    kind,
    tile: { ...tile },
    ...ITEM_DEFAULTS[kind],
  } as ItemOf<K>;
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
