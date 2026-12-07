import { DIRECTION_NAMES, isOnFloor, neighbor, type Tile } from './grid';
import { placeItem, SHOP, type ItemKind, type ItemOf } from './items';
import { spend } from './ledger';
import { isTileFree, itemAt } from './occupancy';
import type { GameState } from './state';

export type BuyResult = 'ok' | 'needsLevel' | 'notEnoughCoins' | 'noRoom';

/** The order items are listed in the shop. */
export const SHOP_KINDS = Object.keys(SHOP) as ItemKind[];

/** Whether an item of this kind can be bought now, and if not, why. Changes nothing. */
export function buyCheck(state: GameState, kind: ItemKind): BuyResult {
  const { price, level } = SHOP[kind];
  if (state.level < level) return 'needsLevel';
  if (state.coins < price) return 'notEnoughCoins';
  return freeTile(state) ? 'ok' : 'noRoom';
}

export interface ShopOption {
  kind: ItemKind;
  price: number;
  level: number;
  /** 'ok' if it can be bought now; otherwise why not. */
  result: BuyResult;
}

/** Everything the shop sells, for a menu. */
export function shopOptions(state: GameState): ShopOption[] {
  return SHOP_KINDS.map((kind) => ({ kind, ...SHOP[kind], result: buyCheck(state, kind) }));
}

/**
 * Pays for an item and puts it on the free tile nearest the middle of the floor; the player then
 * moves it where they want. Returns the new item, or why it could not be bought.
 */
export function buyItem<K extends ItemKind>(
  state: GameState,
  kind: K,
): ItemOf<K> | Exclude<BuyResult, 'ok'> {
  const result = buyCheck(state, kind);
  const tile = freeTile(state);
  if (result !== 'ok') return result;
  const item = tile && placeItem(state, kind, tile);
  if (!item) return 'noRoom';
  spend(state, SHOP[kind].price);
  return item;
}

/**
 * The free tile nearest the middle of the floor that keeps a free neighbour, so a new item is
 * never boxed in where no one could reach it. Ties go to the lowest row, then column.
 */
function freeTile(state: GameState): Tile | null {
  const mid = (state.floorSize - 1) / 2;
  let best: Tile | null = null;
  let bestDistance = Infinity;
  for (let row = 0; row < state.floorSize; row++) {
    for (let col = 0; col < state.floorSize; col++) {
      const tile = { col, row };
      if (!isTileFree(state, tile) || !hasFreeNeighbour(state, tile)) continue;
      const distance = Math.abs(col - mid) + Math.abs(row - mid);
      if (distance < bestDistance) {
        best = tile;
        bestDistance = distance;
      }
    }
  }
  return best;
}

/** Whether some neighbouring floor tile has no item, so the tile can be walked up to. */
function hasFreeNeighbour(state: GameState, tile: Tile): boolean {
  return DIRECTION_NAMES.some((d) => {
    const next = neighbor(tile, d);
    return isOnFloor(next, state.floorSize) && !itemAt(state, next);
  });
}
