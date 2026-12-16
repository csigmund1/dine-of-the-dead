import { describe, expect, it } from 'vitest';
import { totalBrainsAt } from './levels';
import {
  neighbours,
  NODE_IDS,
  NODE_LINKS,
  SKILL_NODES,
  STEM,
  type LinkEnd,
  type NodeId,
} from './skillNodes';
import { buyNode, buyNodeCheck, nodeCost, resetCheck, resetCost, resetTree } from './skillTree';
import { createInitialState } from './state';
import { atLevel } from './testUtils';

/** A new game with this many brains to spend. */
function withBrains(brains: number) {
  const state = createInitialState();
  state.brains = brains;
  return state;
}

const TREE_COST = NODE_IDS.reduce((sum, id) => sum + nodeCost(id), 0);

describe('the web of nodes', () => {
  it('has 60 nodes, all different, costing 92 brains', () => {
    expect(new Set(NODE_IDS).size).toBe(60);
    expect(SKILL_NODES).toHaveLength(60);
    expect(TREE_COST).toBe(92);
  });

  it('every node can be reached from the stem', () => {
    const reached = new Set<LinkEnd>([STEM]);
    for (let before = 0; before !== reached.size;) {
      before = reached.size;
      for (const [a, b] of NODE_LINKS) {
        if (reached.has(a) || reached.has(b)) reached.add(a).add(b);
      }
    }
    expect(reached.size).toBe(NODE_IDS.length + 1);
  });

  it('bridges join the right arm of each lobe to the left arm of the next', () => {
    expect(neighbours('kitchen-bridgeA')).toEqual(['kitchen-6', 'kitchen-bridgeB']);
    expect(neighbours('kitchen-bridgeB')).toEqual(['kitchen-bridgeA', 'service-4']);
    expect(neighbours('street-bridgeB')).toEqual(['street-bridgeA', 'kitchen-4']);
  });

  it('the brains of level 5 reach a first big node, and those of level 27 the whole tree', () => {
    const state = withBrains(totalBrainsAt(5));
    const path = [1, 2, 3, 4, 'left', 7, 8, 'big'] as const;
    for (const slot of path) expect(buyNode(state, `kitchen-${slot}`)).toBe('ok');
    expect(totalBrainsAt(26)).toBeLessThan(TREE_COST);
    expect(totalBrainsAt(27)).toBeGreaterThanOrEqual(TREE_COST);
  });
});

describe('buying nodes', () => {
  it('a node joined to the stem can be bought, which spends its cost', () => {
    const state = withBrains(3);
    expect(buyNode(state, 'kitchen-1')).toBe('ok');
    expect(state.ownedNodes).toEqual(['kitchen-1']);
    expect(state.brains).toBe(2);
  });

  it.each<[string, NodeId, number, NodeId[]]>([
    ['owned', 'kitchen-1', 9, ['kitchen-1']],
    ['notJoined', 'kitchen-2', 9, []],
    ['notJoined', 'service-2', 9, ['kitchen-1']],
    ['notEnoughBrains', 'kitchen-1', 0, []],
    ['notEnoughBrains', 'kitchen-left', 2, ['kitchen-4']],
  ])('refuses (%s) %s with %i brains', (reason, id, brains, owned) => {
    const state = withBrains(brains);
    state.ownedNodes = [...owned];
    expect(buyNodeCheck(state, id)).toEqual({ result: reason });
    expect(buyNode(state, id)).toBe(reason);
    expect(state.ownedNodes).toEqual(owned);
    expect(state.brains).toBe(brains);
  });

  it('a lobe can be entered over a bridge and bought back towards the stem', () => {
    const state = withBrains(20);
    state.ownedNodes = ['kitchen-6'];
    for (const id of ['kitchen-bridgeA', 'kitchen-bridgeB', 'service-4', 'service-3'] as const) {
      expect(buyNode(state, id)).toBe('ok');
    }
  });
});

describe('resetting the tree', () => {
  it('costs coins by level and gives every brain back', () => {
    const state = atLevel(withBrains(20), 4);
    state.coins = 250;
    state.ownedNodes = ['kitchen-1', 'kitchen-left', 'kitchen-big'];
    expect(resetCost(state)).toBe(200);
    expect(resetTree(state)).toBe('ok');
    expect(state.ownedNodes).toEqual([]);
    expect(state.brains).toBe(20 + 1 + 3 + 5);
    expect(state.coins).toBe(50);
  });

  it('is refused with nothing owned or too few coins', () => {
    const state = withBrains(1);
    expect(resetTree(state)).toBe('nothingOwned');
    buyNode(state, 'street-1');
    state.coins = resetCost(state) - 1;
    expect(resetCheck(state)).toEqual({ result: 'notEnoughCoins' });
    expect(resetTree(state)).toBe('notEnoughCoins');
    expect(state.ownedNodes).toEqual(['street-1']);
  });
});
