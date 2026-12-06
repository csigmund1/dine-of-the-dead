import { isOnFloor, type Tile } from './grid';
import type { GameState } from './state';

export const ITEM_KINDS = ['stove', 'counter', 'table', 'chair'] as const;
export type ItemKind = (typeof ITEM_KINDS)[number];

/** Something placed on the floor. Every item takes exactly one tile. */
export interface PlacedItem {
  id: number;
  kind: ItemKind;
  tile: Tile;
}

export const STARTING_LAYOUT: ReadonlyArray<{ kind: ItemKind; tile: Tile }> = [
  { kind: 'stove', tile: { col: 1, row: 0 } },
  { kind: 'counter', tile: { col: 3, row: 0 } },
  { kind: 'table', tile: { col: 1, row: 3 } },
  { kind: 'chair', tile: { col: 1, row: 4 } },
  { kind: 'table', tile: { col: 4, row: 3 } },
  { kind: 'chair', tile: { col: 4, row: 4 } },
];

const sameTile = (a: Tile, b: Tile): boolean => a.col === b.col && a.row === b.row;

export function itemAt(state: GameState, tile: Tile): PlacedItem | undefined {
  return state.items.find((item) => sameTile(item.tile, tile));
}

/** A tile is free if it is on the floor and holds no item (other than `ignoreId`, the item being moved). */
export function isTileFree(state: GameState, tile: Tile, ignoreId?: number): boolean {
  if (!isOnFloor(tile, state.floorSize)) return false;
  const occupant = itemAt(state, tile);
  return occupant === undefined || occupant.id === ignoreId;
}

/** Places a new item. Returns it, or null if the tile is not free. */
export function placeItem(state: GameState, kind: ItemKind, tile: Tile): PlacedItem | null {
  if (!isTileFree(state, tile)) return null;
  const item: PlacedItem = { id: state.nextItemId++, kind, tile: { ...tile } };
  state.items.push(item);
  return item;
}

/** Moves an existing item. Returns false (and changes nothing) if the move is not allowed. */
export function moveItem(state: GameState, id: number, tile: Tile): boolean {
  const item = state.items.find((i) => i.id === id);
  if (!item || !isTileFree(state, tile, id)) return false;
  item.tile = { ...tile };
  return true;
}
