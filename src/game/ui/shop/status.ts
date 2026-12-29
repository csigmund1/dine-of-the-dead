import { FURNITURE_SETS, type FurnitureSet, type ItemKind } from '../../../sim/items';
import { expansionOption, shopOptions } from '../../../sim/shop';
import { shopBoard } from '../../../sim/shopBoard';
import type { GameState } from '../../../sim/state';
import { hireCheck, hireCost, MAX_WORKERS, nextSlotLevel } from '../../../sim/workers';
import type { ShopStatus } from './goods';

/** How many of a kind the player has in each style. */
function ownedOf({ items }: GameState, kind: ItemKind): Record<FurnitureSet, number> {
  const count = (set: FurnitureSet) =>
    items.filter((item) => item.kind === kind && item.set === set).length;
  return Object.fromEntries(FURNITURE_SETS.map((set) => [set, count(set)])) as Record<
    FurnitureSet,
    number
  >;
}

/** The restaurant as the shop shows it. */
export function shopStatusOf(state: GameState): ShopStatus {
  return {
    coins: state.coins,
    items: shopOptions(state).map((option) => ({ ...option, owned: ownedOf(state, option.kind) })),
    hire: {
      result: hireCheck(state).result,
      cost: hireCost(state),
      slotLevel: nextSlotLevel(state),
    },
    workers: state.workers.length,
    maxWorkers: MAX_WORKERS,
    expansion: expansionOption(state),
    floorSize: state.floorSize,
    furniture: state.items.map(({ tile }) => ({ ...tile })),
    board: shopBoard(state),
  };
}
