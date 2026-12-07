import type { Check } from './check';
import { tileDistance, type Tile } from './grid';
import { EXPANSIONS, SHOP, SHOP_KINDS, type Expansion } from './catalog';
import { placeItem, type ItemKind, type ItemOf } from './items';
import { spend } from './ledger';
import { canPlaceAt } from './layout';
import type { GameState } from './state';

export type BuyResult = 'ok' | 'needsLevel' | 'notEnoughCoins' | 'noRoom';

/**
 * Whether an item of this kind can be bought now: its price and where it would go (see
 * placementTile), or why not. Pass `tile` in when checking several kinds at once.
 */
export function buyCheck(
  state: GameState,
  kind: ItemKind,
  tile: Tile | null = placementTile(state),
): Check<BuyResult, { price: number; tile: Tile }> {
  const { price, level } = SHOP[kind];
  if (state.level < level) return { result: 'needsLevel' };
  if (state.coins < price) return { result: 'notEnoughCoins' };
  return tile ? { result: 'ok', price, tile } : { result: 'noRoom' };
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
  return SHOP_KINDS.map((kind) => ({
    kind,
    ...SHOP[kind],
    result: buyCheck(state, kind, tile).result,
  }));
}

/**
 * Pays for an item and puts it at placementTile; the player then moves it where they want.
 * Returns the new item, or why it could not be bought.
 */
export function buyItem<K extends ItemKind>(
  state: GameState,
  kind: K,
): ItemOf<K> | Exclude<BuyResult, 'ok'> {
  const check = buyCheck(state, kind);
  if (check.result !== 'ok') return check.result;
  const item = placeItem(state, kind, check.tile);
  if (!item) return 'noRoom';
  spend(state, check.price);
  return item;
}

/**
 * Where a bought item goes: the tile nearest the middle of the floor (ties: lowest row, then
 * column) where it can go without cutting anything off (see canPlaceAt), so it is never boxed in.
 */
function placementTile(state: GameState): Tile | null {
  const mid = (state.floorSize - 1) / 2;
  const distance = (t: Tile): number => tileDistance(t, { col: mid, row: mid });
  const tiles: Tile[] = [];
  for (let row = 0; row < state.floorSize; row++) {
    for (let col = 0; col < state.floorSize; col++) tiles.push({ col, row });
  }
  tiles.sort((a, b) => distance(a) - distance(b)); // stable: keeps row, then column order
  return tiles.find((t) => canPlaceAt(state, t)) ?? null;
}

export type ExpandResult = 'ok' | 'maxSize' | 'needsLevel' | 'notEnoughCoins';

/** The next expansion on sale, or undefined once the floor is as big as it gets. */
export function nextExpansion(state: GameState): Expansion | undefined {
  return EXPANSIONS.find((e) => e.size > state.floorSize);
}

/** Whether the floor can be expanded now: the expansion it would buy, or why not. */
export function expandCheck(state: GameState): Check<ExpandResult, { expansion: Expansion }> {
  const expansion = nextExpansion(state);
  if (!expansion) return { result: 'maxSize' };
  if (state.level < expansion.level) return { result: 'needsLevel' };
  return state.coins < expansion.price ? { result: 'notEnoughCoins' } : { result: 'ok', expansion };
}

/** Pays for the next expansion and grows the floor. See expandCheck for why it may refuse. */
export function expandFloor(state: GameState): ExpandResult {
  const check = expandCheck(state);
  if (check.result !== 'ok') return check.result;
  spend(state, check.expansion.price);
  state.floorSize = check.expansion.size;
  return 'ok';
}

export type ExpansionOption = Expansion & { result: ExpandResult };

/** The next expansion for a menu, or null once the floor is as big as it gets. */
export function expansionOption(state: GameState): ExpansionOption | null {
  const next = nextExpansion(state);
  return next ? { ...next, result: expandCheck(state).result } : null;
}
