import {
  NODE_COSTS,
  SKILL_NODES,
  skillNode,
  type NodeId,
  type SkillNode,
} from '../../../sim/skillNodes';
import type { BuyNodeResult, ResetResult } from '../../../sim/skillTree';
import { countOf } from '../../format';

/** What the brain screen says. */

/** How a node stands, as the sim's check gives it. */
export type NodeState = BuyNodeResult;

/** The skill tree as the screen shows it. */
export interface BrainStatus {
  level: number;
  coins: number;
  brains: number;
  owned: readonly NodeId[];
  /** Whether a node can be bought now, or why not. */
  stateOf: (id: NodeId) => NodeState;
  reset: { result: ResetResult; cost: number };
}

export const costOf = ({ size }: SkillNode): string => countOf(NODE_COSTS[size], 'brain');

/** Why the tree can't be reset, or null if it can. */
export function resetBlocked({ result, cost }: BrainStatus['reset']): string | null {
  switch (result) {
    case 'ok':
      return null;
    case 'nothingOwned':
      return 'Nothing to reset yet';
    case 'notEnoughCoins':
      return `Resetting needs ${cost} coins`;
  }
}

export interface LabelText {
  title: string;
  text: string;
  /** Under it: that it is owned, or why it can't be bought. */
  note?: { text: string; good: boolean };
  /** What the button that buys it says. */
  buy?: string;
}

/** A node's words; `onItsWay` while the lightning is. */
export function nodeText(
  node: SkillNode,
  state: NodeState,
  brains: number,
  onItsWay: boolean,
): LabelText {
  const { name: title, text } = node;
  const cost = costOf(node);
  if (onItsWay) return { title, text };
  switch (state) {
    case 'ok':
      return { title, text, buy: `Spend ${cost}` };
    case 'owned':
      return { title, text, note: { text: 'Awake', good: true } };
    case 'notJoined':
      return {
        title,
        text,
        note: { text: `Costs ${cost}. Wake one next to it first`, good: false },
      };
    case 'notEnoughBrains':
      return { title, text, note: { text: `Needs ${cost}, you have ${brains}`, good: false } };
  }
}

/** What the label says when no node is picked. */
export function restingText({ owned, brains, level }: BrainStatus): LabelText {
  if (owned.length === SKILL_NODES.length)
    return { title: 'The whole brain is awake', text: 'There is nothing left to learn. For now.' };
  if (brains > 0)
    return {
      title: 'Pick a part to wake up',
      text:
        owned.length > 0
          ? 'The ones with a gold ring are in reach.'
          : 'Start with one of the four round the stem.',
    };
  return level < 2
    ? { title: 'It is fast asleep', text: 'Reach level 2 for your first 3 brains.' }
    : { title: 'All your brains are spent', text: 'Every new level brings more.' };
}

export function resetQuestion(owned: readonly NodeId[]): string {
  const back = owned.reduce((sum, id) => sum + NODE_COSTS[skillNode(id).size], 0);
  return `Put every part back to sleep and get all ${countOf(back, 'brain')} back?`;
}

/** What a screen reader calls a node. */
export function spokenNode(node: SkillNode, state: NodeState): string {
  const cost = costOf(node);
  const how = {
    ok: `can be bought for ${cost}`,
    owned: 'owned',
    notEnoughBrains: `needs ${cost}`,
    notJoined: `not reached yet, costs ${cost}`,
  }[state];
  return `${node.name}: ${node.text}, ${how}`;
}
