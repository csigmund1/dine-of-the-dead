import { SHOP } from './catalog';
import type { Check } from './check';
import { ofKind, type ItemKind, type PlacedItem } from './items';
import { refundCoins } from './ledger';
import { isClaimed, itemById } from './occupancy';
import { isChairTaken, tableFaced } from './seating';
import type { GameState } from './state';

/** Selling furniture back, for part of its price. */

/** What the player gets back of an item's price (docs/design.md). */
export const SELL_SHARE = 0.5;

/** What an item of this kind sells for, in whole coins. */
export const sellPrice = (kind: ItemKind): number => Math.floor(SHOP[kind].price * SELL_SHARE);

export type SellResult =
  'ok' | 'noItem' | 'lastOne' | 'inUse' | 'cooking' | 'hasFood' | 'dirtyPlates';

/**
 * Whether an item can be sold now, and for how much, or why not. Nothing is lost with it: food,
 * plates and zombies have to be gone first. The last of its kind stays: a diner without a stove can't
 * earn the coins, or may not have the level, to buy another.
 */
export function sellCheck(
  state: GameState,
  id: number,
): Check<SellResult, { item: PlacedItem; price: number }> {
  const item = itemById(state, id);
  if (!item) return { result: 'noItem' };
  if (!state.items.some((other) => other.kind === item.kind && other.id !== id))
    return { result: 'lastOne' };
  if (isInUse(state, item)) return { result: 'inUse' };
  if (item.kind === 'stove' && item.job) return { result: 'cooking' };
  if (item.kind === 'counter' && item.dish) return { result: 'hasFood' };
  if (item.kind === 'table' && item.dirtyPlates > 0) return { result: 'dirtyPlates' };
  return { result: 'ok', item, price: sellPrice(item.kind) };
}

/** Takes an item off the floor and pays for it. See sellCheck for why it may refuse. */
export function sellItem(state: GameState, id: number): SellResult {
  const check = sellCheck(state, id);
  if (check.result !== 'ok') return check.result;
  state.items = state.items.filter((item) => item !== check.item);
  refundCoins(state, check.price);
  return 'ok';
}

/** Someone is on it, or a zombie has picked the chair, or a chair at the table. */
function isInUse(state: GameState, item: PlacedItem): boolean {
  if (isClaimed(state, item.tile)) return true;
  if (item.kind === 'chair') return isChairTaken(state, item.id);
  if (item.kind !== 'table') return false;
  return state.items
    .filter(ofKind('chair'))
    .some((chair) => tableFaced(state, chair) === item && isChairTaken(state, chair.id));
}
