import { levelForXp, unlocksAt, type Unlocks } from './levels';
import type { AwaySummary } from './offline';
import type { GameState } from './state';

/**
 * Coins, XP and brains only change through here, so the rules that hang off them live in one
 * place. Things the player should see happen are reported as events: `tick` returns them, and
 * the game shows them (they are not part of the saved state).
 */

export type SimEvent =
  | { kind: 'paid'; customerId: number; amount: number }
  | { kind: 'levelUp'; level: number; unlocks: Unlocks }
  /** The game caught up on a long time away (see catchUp); the summary is shown on return. */
  | { kind: 'away'; summary: AwaySummary };

/** The player pays for something (a dish, a hire). Callers check there are enough coins. */
export function spend(state: GameState, amount: number): void {
  state.coins -= amount;
}

/** Adds XP. Any level it reaches is granted at the end of the tick (see reachLevels). */
export function gainXp(state: GameState, xp: number): void {
  state.xp += xp;
}

/**
 * Grants, in order, each level the XP now reaches beyond `state.level`: its brains and recipes
 * (worker slots follow the level by themselves; see hireCheck), reported as 'levelUp' events.
 */
export function reachLevels(state: GameState, events: SimEvent[]): void {
  const reached = levelForXp(state.xp);
  for (let level = state.level + 1; level <= reached; level++) {
    state.level = level;
    const unlocks = unlocksAt(level);
    state.brains += unlocks.brains;
    for (const id of unlocks.recipes) {
      if (!state.knownRecipes.includes(id)) state.knownRecipes.push(id);
    }
    events.push({ kind: 'levelUp', level, unlocks });
  }
}

/** A customer pays. */
export function earn(
  state: GameState,
  events: SimEvent[],
  amount: number,
  customerId: number,
): void {
  state.coins += amount;
  events.push({ kind: 'paid', customerId, amount });
}

/** Zombies served while the player was away pay without a tip, and no one sees it happen. */
export function earnAway(state: GameState, amount: number): void {
  state.coins += amount;
}

/** Dev mode only: free coins for testing. */
export function grantCoins(state: GameState, amount: number): void {
  state.coins += amount;
}
