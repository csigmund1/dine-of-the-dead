/**
 * The skill tree's nodes: what each one does, what it costs and what it is joined to. The rules for
 * buying them are in skillTree.ts; the numbers are explained in docs/design.md ("Skill tree").
 */

/** The four lobes, clockwise round the brain. Every lobe has the same 13 nodes. */
export const LOBES = ['kitchen', 'service', 'dining', 'street'] as const;
export type Lobe = (typeof LOBES)[number];

export const LOBE_NAMES: Record<Lobe, string> = {
  kitchen: 'Kitchen',
  service: 'Service',
  dining: 'Dining Room',
  street: 'Street',
};

/**
 * A lobe's nodes: 1 and 2 lead from the stem to a fork; each arm runs through two small nodes, a
 * medium and two more small nodes, and both end at the big node.
 */
export const LOBE_SLOTS = [1, 2, 3, 4, 'left', 5, 6, 'right', 7, 8, 9, 10, 'big'] as const;
export type LobeSlot = (typeof LOBE_SLOTS)[number];

/** The two nodes from a lobe's right arm to the next lobe's left arm, in that order. */
export const BRIDGE_SLOTS = ['bridgeA', 'bridgeB'] as const;
export type BridgeSlot = (typeof BRIDGE_SLOTS)[number];

export type NodeId = `${Lobe}-${LobeSlot | BridgeSlot}`;

/** What bonuses add to. Amounts are in percent of the base number (maxTip: percentage points). */
export const STATS = {
  cookTime: { name: 'Faster cooking', effect: 'Cook time', sign: -1, unit: '%' },
  dishCost: { name: 'Cheaper dishes', effect: 'Dish cost', sign: -1, unit: '%' },
  servings: { name: 'Bigger pots', effect: 'Servings in a pot', sign: 1, unit: '%' },
  workerSpeed: { name: 'Brisk feet', effect: 'Worker walking speed', sign: 1, unit: '%' },
  handling: { name: 'Nimble hands', effect: 'Pick-up and put-down speed', sign: 1, unit: '%' },
  patience: { name: 'Patient zombies', effect: 'Zombie patience', sign: 1, unit: '%' },
  maxTip: { name: 'Better tips', effect: 'Biggest tip', sign: 1, unit: '% of the price' },
  eatSpeed: { name: 'Faster eating', effect: 'Zombie eating speed', sign: 1, unit: '%' },
  customerSpeed: { name: 'Brisker shamble', effect: 'Zombie walking speed', sign: 1, unit: '%' },
  arrivals: { name: 'More zombies', effect: 'Zombie arrivals', sign: 1, unit: '%' },
} as const;
export type Stat = keyof typeof STATS;

/** A node that changes a rule instead of a number. */
export type Power = 'stackedPlates' | 'simmer' | 'twoHands' | 'regulars' | 'dinnerBell';

/** What a node gives: `percent` more (or less, see STATS) of a stat, or a power. */
export type NodeEffect = { stat: Stat; percent: number } | { power: Power };

export type NodeSize = 'small' | 'medium' | 'big';

/** What a node of each size costs, in brains. */
export const NODE_COSTS: Record<NodeSize, number> = { small: 1, medium: 3, big: 5 };

export interface SkillNode {
  id: NodeId;
  lobe: Lobe;
  name: string;
  /** What it does, in a line. */
  text: string;
  size: NodeSize;
  effect: NodeEffect;
}

const statText = (stat: Stat, percent: number): string => {
  const { effect, sign, unit } = STATS[stat];
  return `${effect} ${sign < 0 ? '−' : '+'}${percent}${unit}`;
};

type NodeSpec = Omit<SkillNode, 'id' | 'lobe'>;

/** How much one small node gives of each stat that has small nodes. */
const SMALL_PERCENT = {
  cookTime: 3,
  dishCost: 3,
  workerSpeed: 5,
  // A pick-up or put-down takes 9 ticks, so anything under 15% would not save even one.
  handling: 15,
  patience: 5,
  maxTip: 3,
  customerSpeed: 5,
  arrivals: 3,
} as const;

const statNode = (size: NodeSize, name: string, stat: Stat, percent: number): NodeSpec => ({
  name,
  text: statText(stat, percent),
  size,
  effect: { stat, percent },
});

const small = (stat: keyof typeof SMALL_PERCENT): NodeSpec =>
  statNode('small', STATS[stat].name, stat, SMALL_PERCENT[stat]);

const medium = (name: string, stat: Stat, percent: number): NodeSpec =>
  statNode('medium', name, stat, percent);

const power = (name: string, size: NodeSize, id: Power, text: string): NodeSpec => ({
  name,
  text,
  size,
  effect: { power: id },
});

const LOBE_NODES: Record<Lobe, Record<LobeSlot | BridgeSlot, NodeSpec>> = {
  kitchen: {
    1: small('cookTime'),
    2: small('cookTime'),
    3: small('cookTime'),
    4: small('cookTime'),
    left: medium('Hot Stoves', 'cookTime', 10),
    5: small('dishCost'),
    6: small('dishCost'),
    right: medium('Big Pots', 'servings', 15),
    7: small('cookTime'),
    8: small('cookTime'),
    9: small('dishCost'),
    10: small('dishCost'),
    big: power(
      'Simmer',
      'big',
      'simmer',
      'Once a dish is half done it cooks by itself, and its cook is free for other jobs',
    ),
    bridgeA: small('cookTime'),
    bridgeB: small('workerSpeed'),
  },
  service: {
    1: small('workerSpeed'),
    2: small('workerSpeed'),
    3: small('handling'),
    4: small('handling'),
    left: medium('Quick Hands', 'handling', 30),
    5: small('workerSpeed'),
    6: small('workerSpeed'),
    right: power(
      'Stacked Plates',
      'medium',
      'stackedPlates',
      'A worker clears up to 3 dirty tables before going to the sink',
    ),
    7: small('workerSpeed'),
    8: small('workerSpeed'),
    9: small('workerSpeed'),
    10: small('workerSpeed'),
    big: power(
      'Two Hands',
      'big',
      'twoHands',
      'A waiter takes two servings at once when two waiting zombies ordered the same dish',
    ),
    bridgeA: small('workerSpeed'),
    bridgeB: small('patience'),
  },
  dining: {
    1: small('patience'),
    2: small('maxTip'),
    3: small('patience'),
    4: small('patience'),
    left: medium('Quick Bites', 'eatSpeed', 25),
    5: small('maxTip'),
    6: small('maxTip'),
    right: medium('Big Tippers', 'maxTip', 10),
    7: small('patience'),
    8: small('patience'),
    9: small('maxTip'),
    10: small('maxTip'),
    big: power(
      'Regulars',
      'big',
      'regulars',
      'The tip never falls below half of the biggest tip, however long a zombie waits',
    ),
    bridgeA: small('maxTip'),
    bridgeB: small('customerSpeed'),
  },
  street: {
    1: small('arrivals'),
    2: small('customerSpeed'),
    3: small('customerSpeed'),
    4: small('customerSpeed'),
    left: medium('Brisk Shamble', 'customerSpeed', 20),
    5: small('arrivals'),
    6: small('arrivals'),
    right: medium('Word of Mouth', 'arrivals', 10),
    7: small('customerSpeed'),
    8: small('customerSpeed'),
    9: small('arrivals'),
    10: small('arrivals'),
    big: power(
      'Dinner Bell',
      'big',
      'dinnerBell',
      'Ring the bell and zombies come 3 times as often for a minute (10 minutes between rings)',
    ),
    bridgeA: small('arrivals'),
    bridgeB: small('dishCost'),
  },
};

const SLOTS = [...LOBE_SLOTS, ...BRIDGE_SLOTS] as const;

/** Every node, lobe by lobe. */
export const SKILL_NODES: readonly SkillNode[] = LOBES.flatMap((lobe) =>
  SLOTS.map((slot) => ({ id: `${lobe}-${slot}` as const, lobe, ...LOBE_NODES[lobe][slot] })),
);

export const NODE_IDS: readonly NodeId[] = SKILL_NODES.map((n) => n.id);

const NODES_BY_ID = new Map(SKILL_NODES.map((n) => [n.id, n]));

export function skillNode(id: NodeId): SkillNode {
  const node = NODES_BY_ID.get(id);
  if (!node) throw new Error(`no skill node ${id}`);
  return node;
}

/** Where the tree starts. It is always owned and is not a node to buy. */
export const STEM = 'stem';
export type LinkEnd = NodeId | typeof STEM;

/** The lines within a lobe, between its slots. */
const LOBE_LINKS: readonly (readonly [LobeSlot, LobeSlot])[] = [
  [1, 2],
  [2, 3],
  [3, 4],
  [4, 'left'],
  ['left', 7],
  [7, 8],
  [8, 'big'],
  [2, 5],
  [5, 6],
  [6, 'right'],
  ['right', 9],
  [9, 10],
  [10, 'big'],
];

/** Every line of the web. */
export const NODE_LINKS: readonly (readonly [LinkEnd, LinkEnd])[] = LOBES.flatMap((lobe, i) => {
  const next = LOBES[(i + 1) % LOBES.length] ?? lobe;
  return [
    [STEM, `${lobe}-1`] as const,
    ...LOBE_LINKS.map(([a, b]) => [`${lobe}-${a}`, `${lobe}-${b}`] as const),
    [`${lobe}-6`, `${lobe}-bridgeA`] as const,
    [`${lobe}-bridgeA`, `${lobe}-bridgeB`] as const,
    [`${lobe}-bridgeB`, `${next}-4`] as const,
  ];
});

/** What a node is joined to. */
export const neighbours = (id: NodeId): LinkEnd[] =>
  NODE_LINKS.flatMap(([a, b]) => (a === id ? [b] : b === id ? [a] : []));
