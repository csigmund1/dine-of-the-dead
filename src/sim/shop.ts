import { DOOR_TILE, type Tile } from './grid';
import { EXPANSIONS, SHOP, SHOP_KINDS, type Expansion } from './catalog';
import { placeItem, type ItemKind, type ItemOf } from './items';
import { spend } from './ledger';
import { besideTile, isTileFree, route } from './occupancy';
import type { GameState } from './state';

export type BuyResult = 'ok' | 'needsLevel' | 'notEnoughCoins' | 'noRoom';

/**
 * Whether an item of this kind can be bought now, and if not, why. Changes nothing. `tile` is
 * where it would go (see placementTile); pass it in when checking several kinds at once.
 */
export function buyCheck(
  state: GameState,
  kind: ItemKind,
  tile: Tile | null = placementTile(state),
): BuyResult {
  const { price, level } = SHOP[kind];
  if (state.level < level) return 'needsLevel';
  if (state.coins < price) return 'notEnoughCoins';
  return tile ? 'ok' : 'noRoom';
}

export interface ShopOption {
  kind: ItemKind;
  name: string;
  price: number;
  level: number;
  /** 'ok' if it can be bought now; otherwise why not. */
  result: BuyResult;
}

/** Everything the shop sells, for a menu. */
export function shopOptions(state: GameState): ShopOption[] {
  const tile = placementTile(state);
  return SHOP_KINDS.map((kind) => ({ kind, ...SHOP[kind], result: buyCheck(state, kind, tile) }));
}

/**
 * Pays for an item and puts it at placementTile; the player then moves it where they want.
 * Returns the new item, or why it could not be bought.
 */
export function buyItem<K extends ItemKind>(
  state: GameState,
  kind: K,
): ItemOf<K> | Exclude<BuyResult, 'ok'> {
  const tile = placementTile(state);
  const result = buyCheck(state, kind, tile);
  const item = result === 'ok' && tile && placeItem(state, kind, tile);
  if (!item) return result === 'ok' ? 'noRoom' : result;
  spend(state, SHOP[kind].price);
  return item;
}

/**
 * Where a bought item goes: the free tile nearest the middle of the floor (ties: lowest row,
 * then column) that a worker can walk up to from the door, so it is never boxed in.
 */
function placementTile(state: GameState): Tile | null {
  const mid = (state.floorSize - 1) / 2;
  const distance = (t: Tile): number => Math.abs(t.col - mid) + Math.abs(t.row - mid);
  const candidates: Tile[] = [];
  for (let row = 0; row < state.floorSize; row++) {
    for (let col = 0; col < state.floorSize; col++) {
      if (isTileFree(state, { col, row })) candidates.push({ col, row });
    }
  }
  candidates.sort((a, b) => distance(a) - distance(b)); // stable: keeps row, then column order
  return candidates.find((t) => route(state, DOOR_TILE, besideTile(t)) !== null) ?? null;
}

export type ExpandResult = 'ok' | 'maxSize' | 'needsLevel' | 'notEnoughCoins';

/** The next expansion on sale, or undefined once the floor is as big as it gets. */
export function nextExpansion(state: GameState): Expansion | undefined {
  return EXPANSIONS.find((e) => e.size > state.floorSize);
}

/** Whether the floor can be expanded now, and if not, why. Changes nothing. */
export function expandCheck(state: GameState): ExpandResult {
  const next = nextExpansion(state);
  if (!next) return 'maxSize';
  if (state.level < next.level) return 'needsLevel';
  return state.coins < next.price ? 'notEnoughCoins' : 'ok';
}

/** Pays for the next expansion and grows the floor. See expandCheck for why it may refuse. */
export function expandFloor(state: GameState): ExpandResult {
  const result = expandCheck(state);
  const next = nextExpansion(state);
  if (result !== 'ok' || !next) return result;
  spend(state, next.price);
  state.floorSize = next.size;
  return 'ok';
}

export type ExpansionOption = Expansion & { result: ExpandResult };

/** The next expansion for a menu, or null once the floor is as big as it gets. */
export function expansionOption(state: GameState): ExpansionOption | null {
  const next = nextExpansion(state);
  return next ? { ...next, result: expandCheck(state) } : null;
}
