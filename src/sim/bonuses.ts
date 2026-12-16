import { skillNode, STATS, type Power, type Stat } from './skillNodes';
import type { GameState } from './state';

/**
 * What the restaurant's numbers are raised or lowered by. Rules ask here rather than looking at the
 * skill tree, so other sources of bonuses can be added to the same sum.
 */

/**
 * How much the owned nodes change a number, as a share of its base: 0.1 is 10% more, -0.1 is 10%
 * less (for maxTip: a share of the dish's price). Bonuses to the same thing are added together.
 */
export function bonus(state: GameState, stat: Stat): number {
  let percent = 0;
  for (const id of state.ownedNodes) {
    const { effect } = skillNode(id);
    if ('stat' in effect && effect.stat === stat) percent += effect.percent;
  }
  return (STATS[stat].sign * percent) / 100;
}

/** `base` with the bonuses to `stat` applied. */
export const boosted = (state: GameState, stat: Stat, base: number): number =>
  base * (1 + bonus(state, stat));

/** Whether an owned node gives this power. */
export const hasPower = (state: GameState, power: Power): boolean =>
  state.ownedNodes.some((id) => {
    const { effect } = skillNode(id);
    return 'power' in effect && effect.power === power;
  });
