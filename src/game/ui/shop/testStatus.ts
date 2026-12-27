import { shopOptions, expansionOption } from '../../../sim/shop';
import { shopBoard } from '../../../sim/shopBoard';
import { createInitialState } from '../../../sim/state';
import { atLevel } from '../../../sim/testUtils';
import { hireCheck, hireCost, MAX_WORKERS, nextSlotLevel } from '../../../sim/workers';
import { ownedOf, type ShopStatus } from './goods';

/** The shop's status for the starting diner at a level with some coins, for unit tests. */
export function statusAt(level: number, coins: number): ShopStatus {
  const state = atLevel(createInitialState(), level);
  state.coins = coins;
  return {
    coins,
    level,
    items: shopOptions(state).map((o) => ({ ...o, owned: ownedOf(state.items, o.kind) })),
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
