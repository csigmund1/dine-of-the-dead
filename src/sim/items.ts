import type { Check } from './check';
import { turned, type Tile, type TurnWay } from './grid';
import type { CookJob } from './kitchen';
import { canPlaceAt } from './layout';
import { isClaimed, itemById } from './occupancy';
import type { Dish } from './recipes';
import type { GameState } from './state';

export type ItemKind = 'stove' | 'oven' | 'counter' | 'table' | 'chair' | 'sink';

/** The kinds of equipment dishes are cooked on. Each recipe names the one it needs. */
export const STATION_KINDS = ['stove', 'oven'] as const;
export type StationKind = (typeof STATION_KINDS)[number];

/**
 * The two ways an item can face: its front toward screen down-right (+col) or down-left (+row).
 * Only these two are drawn, so items always show their front to the player.
 */
export const ITEM_FACINGS = ['colPlus', 'rowPlus'] as const;
export type ItemFacing = (typeof ITEM_FACINGS)[number];
/** New items face down-left: away from the back-right wall, where the kitchen starts. */
export const DEFAULT_FACING: ItemFacing = 'rowPlus';

interface ItemBase {
  id: number;
  tile: Tile;
  facing: ItemFacing;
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
const ITEM_DEFAULTS: { [K in ItemKind]: Omit<ItemOf<K>, 'id' | 'kind' | 'tile' | 'facing'> } = {
  stove: {},
  oven: {},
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

/**
 * Places a new item. Returns it, or null if it can't go there: the tile is not free or the item
 * would cut something off from the door (see canPlaceAt).
 */
export function placeItem<K extends ItemKind>(
  state: GameState,
  kind: K,
  tile: Tile,
): ItemOf<K> | null {
  if (!canPlaceAt(state, tile)) return null;
  const item = newItem(state, kind, tile);
  state.items.push(item);
  return item;
}

/** A new item of this kind, with a fresh id and its starting state. Does not place it. */
export function newItem<K extends ItemKind>(state: GameState, kind: K, tile: Tile): ItemOf<K> {
  return {
    id: state.nextItemId++,
    kind,
    tile: { ...tile },
    facing: DEFAULT_FACING,
    ...ITEM_DEFAULTS[kind],
  } as ItemOf<K>;
}

/**
 * Whether an item may move to `tile`: no one is sitting on it, and it may go there (the tile is free
 * and nothing gets cut off from the door; see canPlaceAt).
 */
export function canMoveItem(state: GameState, id: number, tile: Tile): boolean {
  const item = itemById(state, id);
  return !!item && !isClaimed(state, item.tile) && canPlaceAt(state, tile, id);
}

/** Moves an existing item. Returns false (and changes nothing) if canMoveItem says no. */
export function moveItem(state: GameState, id: number, tile: Tile): boolean {
  const item = itemById(state, id);
  if (!item || !canMoveItem(state, id, tile)) return false;
  item.tile = { ...tile };
  return true;
}

/** Whether a value is one of the drawn facings. */
export const isFacing = (value: unknown): value is ItemFacing =>
  (ITEM_FACINGS as readonly unknown[]).includes(value);

/**
 * Whether an item can turn a quarter turn one way: only to a facing it is drawn in (so an item
 * with two facings turns only one way from each). Facing is only how it looks, so nothing else
 * stops it.
 */
export function turnCheck(
  state: GameState,
  id: number,
  way: TurnWay,
): Check<'noItem' | 'notDrawn', { item: PlacedItem; facing: ItemFacing }> {
  const item = itemById(state, id);
  if (!item) return { result: 'noItem' };
  const facing = turned(item.facing, way);
  if (!isFacing(facing)) return { result: 'notDrawn' };
  return { result: 'ok', item, facing };
}

/** Turns an item a quarter turn one way. Returns false (and changes nothing) if turnCheck says no. */
export function turnItem(state: GameState, id: number, way: TurnWay): boolean {
  const check = turnCheck(state, id, way);
  if (check.result !== 'ok') return false;
  check.item.facing = check.facing;
  return true;
}
