import type { DishId } from './dishes';
import { levelForXp, unlocksAt, type Unlocks } from './levels';
import type { Look } from './looks';
import type { Quest } from './quests';
import type { RecipeId } from './recipes';
import type { GameState } from './state';
import { countPayment, countSpent } from './stats';

/**
 * Coins, XP and brains only change through here, so the rules that hang off them live in one
 * place. Things the player should see happen are reported as events: `tick` returns them, and
 * the game shows them (they are not part of the saved state).
 */

export type SimEvent =
  | { kind: 'paid'; customerId: number; amount: number }
  | { kind: 'levelUp'; level: number; unlocks: Unlocks }
  | { kind: 'learned'; recipeId: RecipeId }
  | { kind: 'hat'; recipeId: RecipeId; hats: number }
  | { kind: 'questDone'; quest: Quest }
  | { kind: 'met'; look: Look }
  | { kind: 'sousChefCut'; dish: DishId; savedMs: number };

/**
 * The player pays for something (a dish, a hire). Callers check there are enough coins. `on` is given
 * when the stats count it apart.
 */
export function spend(state: GameState, amount: number, on?: 'dish'): void {
  state.coins -= amount;
  countSpent(state, amount, on === 'dish');
}

/** Coins come back from something the player sells. */
export function refundCoins(state: GameState, amount: number): void {
  state.coins += amount;
}

/** Coins from a popped bubble: not a zombie's payment, so not in the stats. */
export function gainCoins(state: GameState, amount: number): void {
  state.coins += amount;
}

/** The player spends brains on the skill tree. Callers check there are enough. */
export function spendBrains(state: GameState, brains: number): void {
  state.brains -= brains;
}

/** Brains come back from a reset of the skill tree. */
export function refundBrains(state: GameState, brains: number): void {
  state.brains += brains;
}

/** Adds XP. Any level it reaches is granted at the end of the tick (see reachLevels). */
export function gainXp(state: GameState, xp: number): void {
  state.xp += xp;
}

/**
 * Grants, in order, each level the XP now reaches beyond `state.level`: its brains
 * (worker slots follow the level by themselves; see hireCheck), reported as 'levelUp' events.
 */
export function reachLevels(state: GameState, events: SimEvent[]): void {
  const reached = levelForXp(state.xp);
  for (let level = state.level + 1; level <= reached; level++) {
    state.level = level;
    const unlocks = unlocksAt(level);
    state.brains += unlocks.brains;
    events.push({ kind: 'levelUp', level, unlocks });
  }
}

/** Keeps sums of fractions such as 0.1 from falling just short of a whole coin. */
const ROUNDING_SLACK = 1e-6;

/** What a zombie pays: the price of its food, and a tip on top. */
export interface Bill {
  price: number;
  tip: number;
}

/**
 * A customer pays its bill, which may come to a fraction (tips do). Only whole coins change hands; what
 * is left over is kept for the next payment, so even the smallest bonus to tips pays out in time.
 */
export function earn(
  state: GameState,
  events: SimEvent[],
  { price, tip }: Bill,
  customerId: number,
): void {
  const owed = price + tip + state.coinFraction;
  const coins = Math.floor(owed + ROUNDING_SLACK);
  state.coinFraction = Math.max(0, owed - coins);
  state.coins += coins;
  countPayment(state, coins, tip);
  events.push({ kind: 'paid', customerId, amount: coins });
}

/** Dev mode only: free coins for testing. */
export function grantCoins(state: GameState, amount: number): void {
  state.coins += amount;
}
