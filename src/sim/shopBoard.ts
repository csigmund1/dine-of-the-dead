import { SHOP, SHOP_KINDS } from './catalog';
import type { ItemKind } from './items';
import type { GameState } from './state';

/** Why an item is on the shop's board: it is new, or what the diner is short of. */
export type BoardReason =
  'new' | 'tablesWithoutChairs' | 'fewCounters' | 'fewStoves' | 'fewSinks' | 'moreGuests';

export interface ShopBoard {
  kind: ItemKind;
  reason: BoardReason;
  /** How many tables have no chair, for 'tablesWithoutChairs'; otherwise 0. */
  bareTables: number;
}

/** More tables than this to a sink, and the shop suggests another sink. */
const TABLES_PER_SINK = 8;

/**
 * What the board on the shop's wall shows. The last item to unlock is new on the level it came, and
 * after that until the player owns one. When nothing is new it is the first thing the diner is
 * short of, of those on sale.
 */
export function shopBoard(state: GameState): ShopBoard {
  const owned = (kind: ItemKind) => state.items.filter((item) => item.kind === kind).length;
  const onSale = SHOP_KINDS.filter((kind) => SHOP[kind].level <= state.level);
  const newest = onSale
    .filter((kind) => SHOP[kind].level > 1)
    .reduce<ItemKind | null>(
      (best, kind) => (best && SHOP[best].level >= SHOP[kind].level ? best : kind),
      null,
    );
  if (newest && (SHOP[newest].level === state.level || owned(newest) === 0))
    return { kind: newest, reason: 'new', bareTables: 0 };

  const bareTables = Math.max(0, owned('table') - owned('chair'));
  const cookers = owned('stove') + owned('oven');
  const shortages: [boolean, ItemKind, BoardReason][] = [
    [bareTables > 0, 'chair', 'tablesWithoutChairs'],
    [owned('counter') < cookers, 'counter', 'fewCounters'],
    [cookers < state.workers.length, 'stove', 'fewStoves'],
    [owned('sink') * TABLES_PER_SINK < owned('table'), 'sink', 'fewSinks'],
  ];
  const short = shortages.find(([isShort, kind]) => isShort && onSale.includes(kind));
  if (!short) return { kind: 'table', reason: 'moreGuests', bareTables: 0 };
  const [, kind, reason] = short;
  return { kind, reason, bareTables: kind === 'chair' ? bareTables : 0 };
}
