import type { Check } from './check';
import { DIRECTION_NAMES, turned, type Direction, type Tile, type TurnWay } from './grid';
import type { CookJob } from './kitchen';
import { canPlaceAt } from './layout';
import { isClaimed, itemById } from './occupancy';
import type { Dish } from './recipes';
import type { GameState } from './state';

export const ITEM_KINDS = ['stove', 'oven', 'counter', 'table', 'chair', 'sink'] as const;
export type ItemKind = (typeof ITEM_KINDS)[number];

/** The kinds of equipment dishes are cooked on. Each recipe names the one it needs. */
export const STATION_KINDS = ['stove', 'oven'] as const;
export type StationKind = (typeof STATION_KINDS)[number];

/** The way an item's front points: a direction on the grid. */
export type ItemFacing = Direction;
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

/** The starting furniture. Each chair faces its table (up-right), so zombies can sit there. */
export const STARTING_LAYOUT: ReadonlyArray<{ kind: ItemKind; tile: Tile; facing?: ItemFacing }> = [
  { kind: 'stove', tile: { col: 1, row: 0 } },
  { kind: 'counter', tile: { col: 3, row: 0 } },
  { kind: 'sink', tile: { col: 5, row: 0 } },
  { kind: 'table', tile: { col: 1, row: 3 } },
  { kind: 'chair', tile: { col: 1, row: 4 }, facing: 'rowMinus' },
  { kind: 'table', tile: { col: 4, row: 3 } },
  { kind: 'chair', tile: { col: 4, row: 4 }, facing: 'rowMinus' },
];

/**
 * Places a new item. Returns it, or null if it can't go there: the tile is not free or the item
 * would cut something off from the door (see canPlaceAt).
 */
export function placeItem<K extends ItemKind>(
  state: GameState,
  kind: K,
  tile: Tile,
  facing: ItemFacing = DEFAULT_FACING,
): ItemOf<K> | null {
  if (!canPlaceAt(state, { kind, tile, facing })) return null;
  const item = newItem(state, kind, tile, facing);
  state.items.push(item);
  return item;
}

/** A new item of this kind, with a fresh id and its starting state. Does not place it. */
export function newItem<K extends ItemKind>(
  state: GameState,
  kind: K,
  tile: Tile,
  facing: ItemFacing = DEFAULT_FACING,
): ItemOf<K> {
  return {
    id: state.nextItemId++,
    kind,
    tile: { ...tile },
    facing,
    ...ITEM_DEFAULTS[kind],
  } as ItemOf<K>;
}

/**
 * Whether an item may move to `tile`: no one is sitting on it, and it may go there (the tile is free
 * and nothing gets cut off from the door; see canPlaceAt).
 */
export function canMoveItem(state: GameState, id: number, tile: Tile): boolean {
  const item = itemById(state, id);
  return !!item && !isClaimed(state, item.tile) && canPlaceAt(state, { ...item, tile });
}

/** Moves an existing item. Returns false (and changes nothing) if canMoveItem says no. */
export function moveItem(state: GameState, id: number, tile: Tile): boolean {
  const item = itemById(state, id);
  if (!item || !canMoveItem(state, id, tile)) return false;
  item.tile = { ...tile };
  return true;
}

/** Both views that show an item's front to the player: down-right (+col) and down-left (+row). */
const FRONT_VIEWS: readonly ItemFacing[] = ['colPlus', 'rowPlus'];

/**
 * The facings each kind is drawn in. Most show only their front; the chair is also drawn from
 * behind, so it can face a table on any side.
 */
const KIND_FACINGS: Record<ItemKind, readonly ItemFacing[]> = {
  stove: FRONT_VIEWS,
  oven: FRONT_VIEWS,
  counter: FRONT_VIEWS,
  table: FRONT_VIEWS,
  chair: DIRECTION_NAMES,
  sink: FRONT_VIEWS,
};

export const facingsOf = (kind: ItemKind): readonly ItemFacing[] => KIND_FACINGS[kind];

/**
 * Where a worker stands to use each kind: in front of it (the tile it faces), or on any side. See
 * workTiles; the layout rules keep that tile reachable.
 */
const KIND_USED_FROM: Record<ItemKind, 'front' | 'anySide'> = {
  stove: 'front',
  oven: 'front',
  counter: 'front',
  table: 'anySide',
  chair: 'anySide',
  sink: 'front',
};

export const usedFrom = (kind: ItemKind): 'front' | 'anySide' => KIND_USED_FROM[kind];

/** Whether an item of this kind may face this way (is drawn that way). */
export const canFace = (kind: ItemKind, facing: unknown): facing is ItemFacing =>
  (facingsOf(kind) as readonly unknown[]).includes(facing);

/**
 * Whether an item can turn a quarter turn one way: only to a facing its kind is drawn in (so an
 * item with two facings turns only one way from each; a chair turns either way), and, like moving,
 * not while someone sits on it (a chair seats only at the table it faces) or if it would cut
 * something off (a stove turned to face a wall; see canPlaceAt).
 */
export function turnCheck(
  state: GameState,
  id: number,
  way: TurnWay,
): Check<'noItem' | 'notDrawn' | 'inUse' | 'cutOff', { item: PlacedItem; facing: ItemFacing }> {
  const item = itemById(state, id);
  if (!item) return { result: 'noItem' };
  if (isClaimed(state, item.tile)) return { result: 'inUse' };
  const facing = turned(item.facing, way);
  if (!canFace(item.kind, facing)) return { result: 'notDrawn' };
  if (!canPlaceAt(state, { ...item, facing })) return { result: 'cutOff' };
  return { result: 'ok', item, facing };
}

/** Turns an item a quarter turn one way. Returns false (and changes nothing) if turnCheck says no. */
export function turnItem(state: GameState, id: number, way: TurnWay): boolean {
  const check = turnCheck(state, id, way);
  if (check.result !== 'ok') return false;
  check.item.facing = check.facing;
  return true;
}
