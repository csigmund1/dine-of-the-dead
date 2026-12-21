import { customerTable, servingsLeft } from '../sim/customers';
import { isStation } from '../sim/items';
import { isDone } from '../sim/kitchen';
import type { GameState } from '../sim/state';
import type { Cargo } from '../sim/workers';
import { CLEAN_PLATE, DIRTY_PLATE, servingLook } from './dishArt';
import type { Point } from './iso';
import { TEX } from './placeholderArt';
import type { Look } from './spriteSync';

/** What pots, food and plates are drawn as, on furniture and in workers' hands (no Phaser here). */

/** One picture of a prop, and where it is from the prop's own spot (y up is less), in world px. */
export interface Part extends Point {
  look: Look;
}

const POT: Look = { texture: TEX.pot };
/** How far (world px) two servings carried at once are drawn either side of the hands. */
const SERVING_APART = 8;
/** How far (world px) each plate of a pile is above the one under it. */
export const PLATE_STEP = 2;
/** The most plates drawn in a pile: on a table, and in a worker's hands (more would hide its head). */
export const MAX_PILE = { table: 6, hands: 4 } as const;

const single = (look: Look): Part[] => [{ look, x: 0, y: 0 }];

/** A pile of `count` plates (at most `max` drawn), bottom one first: `top` on plates like `under`. */
function pile(count: number, max: number, top: Look, under: Look): Part[] {
  const drawn = Math.min(count, max);
  return Array.from({ length: drawn }, (_, n) => ({
    look: n === drawn - 1 ? top : under,
    x: 0,
    y: 0 - n * PLATE_STEP,
  }));
}

/**
 * What is drawn on top of each item that has something on it, by item id: a serving of the dish on
 * a stocked counter, a finished pot on a station, the servings in front of an eating zombie, or
 * dirty plates. `dishes` lists the recipes with a serving picture.
 */
export function itemParts(state: GameState, dishes: ReadonlySet<string>): Map<number, Part[]> {
  const parts = new Map<number, Part[]>();
  for (const item of state.items) {
    if (item.kind === 'counter' && item.dish)
      parts.set(item.id, single(servingLook(item.dish.recipeId, dishes)));
    if (isStation(item) && item.job && isDone(item.job)) parts.set(item.id, single(POT));
    if (item.kind === 'table' && item.dirtyPlates > 0)
      parts.set(item.id, pile(item.dirtyPlates, MAX_PILE.table, DIRTY_PLATE, DIRTY_PLATE));
  }
  for (const customer of state.customers) {
    if (customer.stage !== 'eating') continue;
    const table = customerTable(state, customer);
    const dish = servingLook(customer.order, dishes);
    if (table)
      parts.set(table.id, pile(servingsLeft(state, customer), MAX_PILE.table, dish, CLEAN_PLATE));
  }
  return parts;
}

/** The servings to count (×N) over items: a counter's, and those left of a big order. */
export function servingCounts(state: GameState): Map<number, number> {
  const counts = new Map<number, number>();
  for (const item of state.items) {
    if (item.kind === 'counter' && item.dish) counts.set(item.id, item.dish.servings);
  }
  for (const customer of state.customers) {
    if (customer.stage !== 'eating' || customer.servings === 1) continue;
    const table = customerTable(state, customer);
    if (table) counts.set(table.id, servingsLeft(state, customer));
  }
  return counts;
}

/**
 * What a worker carries is drawn as: a whole pot, a serving, one for each of two zombies side by
 * side (Two Hands), a Glutton's order in a pile, or a pile of dirty plates.
 */
export function cargoParts(
  cargo: Cargo | null,
  forTwo: boolean,
  dishes: ReadonlySet<string>,
): Part[] {
  switch (cargo?.kind) {
    case 'pot':
      return single(POT);
    case 'serving': {
      const look = servingLook(cargo.recipeId, dishes);
      if (forTwo) return [-SERVING_APART, SERVING_APART].map((x) => ({ look, x, y: 0 }));
      return pile(cargo.count, MAX_PILE.hands, look, CLEAN_PLATE);
    }
    case 'plates':
      return pile(cargo.count, MAX_PILE.hands, DIRTY_PLATE, DIRTY_PLATE);
    default:
      return [];
  }
}
