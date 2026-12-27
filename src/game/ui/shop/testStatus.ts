import { createInitialState } from '../../../sim/state';
import { atLevel } from '../../../sim/testUtils';
import type { ShopStatus } from './goods';
import { shopStatusOf } from './status';

/** The shop's status for the starting diner at a level with some coins, for unit tests. */
export function statusAt(level: number, coins: number): ShopStatus {
  const state = atLevel(createInitialState(), level);
  state.coins = coins;
  return shopStatusOf(state);
}
