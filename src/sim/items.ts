import type { Tile } from './grid';
import type { CookJob } from './kitchen';
import { isClaimed, isTileFree, itemById } from './occupancy';
import type { Dish } from './recipes';
import type { GameState } from './state';

export type ItemKind = 'stove' | 'oven' | 'counter' | 'table' | 'chair' | 'sink';

/** The kinds of equipment dishes are cooked on. Each recipe names the one it needs. */
export const STATION_KINDS = ['stove', 'oven'] as const;
export type StationKind = (typeof STATION_KINDS)[number];

interface ItemBase {
  id: number;
  tile: Tile;
}

/** Equipment a dish is cooked on. All stations work alike; recipes say which kind they need. */
interface StationBase extends ItemBase {
  /** The dish being made, if any. */
  job?: CookJob;
}

export interface Stove extends StationBase {
  kind: 'stove';
}

export interface Oven extends StationBase {
  kind: 'oven';
}

export type Station = Stove | Oven;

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
export type PlacedItem = Stove | Oven | Counter | Table | Chair | Sink;
export type ItemOf<K extends ItemKind> = Extract<PlacedItem, { kind: K }>;

/** Narrows an item to one kind: `state.items.filter(ofKind('stove'))`. */
export const ofKind =
  <K extends ItemKind>(kind: K) =>
  (item: PlacedItem | undefined): item is ItemOf<K> =>
    item?.kind === kind;

export const isStation = (item: PlacedItem | undefined): item is Station =>
  (STATION_KINDS as readonly string[]).includes(item?.kind ?? '');

/** The state each kind of item starts with (beyond id, kind and tile). */
const ITEM_DEFAULTS: { [K in ItemKind]: Omit<ItemOf<K>, 'id' | 'kind' | 'tile'> } = {
  stove: {},
  oven: {},
  counter: {},
  table: { dirtyPlates: 0 },
  chair: {},
  sink: {},
};

/** What each kind of item costs in the shop, and the level it can first be bought at. */
export const SHOP: Record<ItemKind, { price: number; level: number }> = {
  counter: { price: 80, level: 1 },
  table: { price: 60, level: 1 },
  chair: { price: 20, level: 1 },
  stove: { price: 150, level: 2 },
  sink: { price: 100, level: 3 },
  oven: { price: 600, level: 6 },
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
