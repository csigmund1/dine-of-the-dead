import type { Check } from './check';
import { refundBrains, spend, spendBrains } from './ledger';
import { neighbours, NODE_COSTS, skillNode, STEM, type LinkEnd, type NodeId } from './skillNodes';
import type { GameState } from './state';

/** Resetting the tree costs this many coins for each level of the restaurant. */
const RESET_COST_PER_LEVEL = 50;

/** Whether a node is owned; the stem always is. */
export const ownsNode = (state: GameState, id: LinkEnd): boolean =>
  id === STEM || state.ownedNodes.includes(id);

/** What a node costs, in brains. */
export const nodeCost = (id: NodeId): number => NODE_COSTS[skillNode(id).size];

export type BuyNodeResult = 'ok' | 'owned' | 'notJoined' | 'notEnoughBrains';

/** Whether a node can be bought now: its cost, or why not. It must be joined to an owned one. */
export function buyNodeCheck(state: GameState, id: NodeId): Check<BuyNodeResult, { cost: number }> {
  if (ownsNode(state, id)) return { result: 'owned' };
  if (!neighbours(id).some((n) => ownsNode(state, n))) return { result: 'notJoined' };
  const cost = nodeCost(id);
  return state.brains < cost ? { result: 'notEnoughBrains' } : { result: 'ok', cost };
}

/** Spends brains on a node, whose bonus counts from now on. */
export function buyNode(state: GameState, id: NodeId): BuyNodeResult {
  const check = buyNodeCheck(state, id);
  if (check.result !== 'ok') return check.result;
  spendBrains(state, check.cost);
  state.ownedNodes.push(id);
  return 'ok';
}

export type ResetResult = 'ok' | 'nothingOwned' | 'notEnoughCoins';

/** What resetting the tree costs now, in coins. */
export const resetCost = (state: GameState): number => RESET_COST_PER_LEVEL * state.level;

/** The brains spent on nodes, all of which come back with a reset. */
export const brainsIn = (nodes: readonly NodeId[]): number =>
  nodes.reduce((sum, id) => sum + nodeCost(id), 0);

/** Whether the tree can be reset now: its cost and the brains that come back, or why not. */
export function resetCheck(
  state: GameState,
): Check<ResetResult, { cost: number; brainsBack: number }> {
  if (state.ownedNodes.length === 0) return { result: 'nothingOwned' };
  const cost = resetCost(state);
  if (state.coins < cost) return { result: 'notEnoughCoins' };
  return { result: 'ok', cost, brainsBack: brainsIn(state.ownedNodes) };
}

/** Pays to give up every node and get back every brain spent on them. */
export function resetTree(state: GameState): ResetResult {
  const check = resetCheck(state);
  if (check.result !== 'ok') return check.result;
  spend(state, check.cost);
  refundBrains(state, check.brainsBack);
  state.ownedNodes = [];
  return 'ok';
}
