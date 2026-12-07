import type { GameState } from './state';

/**
 * Coins and XP only change through here, so later rules (levels from XP, step 9) hook in once.
 * Things the player should see happen are reported as events: `tick` returns them, and the
 * game shows them (they are not part of the saved state).
 */

export type SimEvent = { kind: 'paid'; customerId: number; amount: number };

/** The player pays for something (a dish, a hire). Callers check there are enough coins. */
export function spend(state: GameState, amount: number): void {
  state.coins -= amount;
}

export function gainXp(state: GameState, xp: number): void {
  state.xp += xp;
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
