import { describe, expect, it } from 'vitest';
import { NODE_IDS, SKILL_NODES, skillNode } from '../../../sim/skillNodes';
import {
  nodeText,
  resetBlocked,
  resetQuestion,
  restingText,
  spokenNode,
  type BrainStatus,
} from './brainWords';

const status: BrainStatus = {
  level: 2,
  coins: 0,
  brains: 3,
  owned: [],
  stateOf: () => 'ok',
  reset: { result: 'nothingOwned', cost: 100 },
};
const small = skillNode('kitchen-1');

describe('what the brain screen says', () => {
  it('offers a node, or says why not', () => {
    expect(nodeText(small, 'ok', 3, false).buy).toBe('Spend 1 brain');
    expect(nodeText(skillNode('street-big'), 'notEnoughBrains', 1, false).note?.text).toBe(
      'Needs 5 brains, you have 1',
    );
    expect(nodeText(small, 'notJoined', 1, false).note?.text).toBe(
      'Costs 1 brain. Wake one next to it first',
    );
    expect(nodeText(small, 'owned', 1, false).note).toEqual({ text: 'Awake', good: true });
    expect(nodeText(small, 'owned', 1, true)).toEqual({ title: small.name, text: small.text });
  });

  it('says what to do when no node is picked', () => {
    expect(restingText({ ...status, level: 1, brains: 0 }).title).toBe('It is fast asleep');
    expect(restingText({ ...status, brains: 0 }).title).toBe('All your brains are spent');
    expect(restingText(status).text).toContain('round the stem');
    expect(restingText({ ...status, owned: ['kitchen-1'] }).text).toContain('gold ring');
    expect(restingText({ ...status, owned: NODE_IDS }).title).toBe('The whole brain is awake');
  });

  it('asks before a reset, and says why there is none', () => {
    expect(resetQuestion(['kitchen-1', 'kitchen-left', 'kitchen-big'])).toContain(
      'all 9 brains back',
    );
    expect(resetBlocked({ result: 'ok', cost: 100 })).toBeNull();
    expect(resetBlocked({ result: 'notEnoughCoins', cost: 100 })).toBe('Resetting needs 100 coins');
    expect(resetBlocked(status.reset)).toBe('Nothing to reset yet');
  });

  it('tells a screen reader everything about a node', () => {
    expect(spokenNode(small, 'notJoined')).toBe(
      'Faster cooking: Cook time −3%, not reached yet, costs 1 brain',
    );
    expect(new Set(SKILL_NODES.map((node) => spokenNode(node, 'owned'))).size).toBeGreaterThan(15);
  });
});
