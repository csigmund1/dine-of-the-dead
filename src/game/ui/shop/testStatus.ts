import { SHOP_KINDS } from '../../../sim/catalog';
import { shopOptions, expansionOption } from '../../../sim/shop';
import { shopBoard } from '../../../sim/shopBoard';
import { createInitialState } from '../../../sim/state';
import { atLevel } from '../../../sim/testUtils';
import { hireCheck, hireCost, MAX_WORKERS, nextSlotLevel } from '../../../sim/workers';
import type { ShopStatus } from './goods';

/** The shop's status for the starting diner at a level with some coins, for unit tests. */
export function statusAt(level: number, coins: number): ShopStatus {
  const state = atLevel(createInitialState(), level);
  state.coins = coins;
  const owned = new Map(
    SHOP_KINDS.map((kind) => [kind, state.items.filter((item) => item.kind === kind).length]),
  );
  return {
    coins,
    items: shopOptions(state).map((o) => ({ ...o, owned: owned.get(o.kind) ?? 0 })),
    hire: {
      result: hireCheck(state).result,
      cost: hireCost(state),
      slotLevel: nextSlotLevel(state),
    },
    workers: state.workers.length,
    maxWorkers: MAX_WORKERS,
    expansion: expansionOption(state),
    floorSize: state.floorSize,
    furniture: state.items.map(({ tile }) => tile),
    board: shopBoard(state),
  };
}
