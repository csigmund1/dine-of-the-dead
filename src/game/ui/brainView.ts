import './hud.css'; // the general rules first, so the ones below win
import './brain.css';
import {
  LOBE_NAMES,
  LOBES,
  NODE_LINKS,
  SKILL_NODES,
  skillNode,
  type LinkEnd,
  type Lobe,
  type NodeId,
  type SkillNode,
} from '../../sim/skillNodes';
import {
  buyNodeCheck,
  nodeCost,
  ownsNode,
  resetCheck,
  resetCost,
  type BuyNodeResult,
} from '../../sim/skillTree';
import type { GameState } from '../../sim/state';
import { countOf } from '../format';
import type { Point } from '../iso';
import { ICON_SIZE, iconPath } from './brainIcons';
import {
  BRAIN_BOX,
  LATER_PLACE,
  lobeLabelPlace,
  lobeFolds,
  lobeOutline,
  NODE_PLACES,
  smoothPath,
} from './brainLayout';
import { button, el, svg } from './dom';

/** How big nodes are drawn, in the drawing's units: half the width of their square. */
const NODE_RADIUS = { small: 15, medium: 22, big: 30 } as const;
/** Half the width of the area round a small node that can be tapped. */
const TAP_RADIUS = 21;

export interface BrainActions {
  onBuy: (id: NodeId) => void;
  onReset: () => void;
}

/** Why a node can't be bought, or null if it can. */
export function buyBlocked(result: BuyNodeResult, cost: number, brains: number): string | null {
  switch (result) {
    case 'ok':
      return null;
    case 'owned':
      return 'Owned';
    case 'notJoined':
      return 'Buy a node next to it first';
    case 'notEnoughBrains':
      return `Needs ${countOf(cost, 'brain')}, you have ${brains}`;
  }
}

/**
 * The brain screen: the skill tree's web over a drawing of a brain, what the tapped node does with
 * a Buy button, and Reset. `refresh` keeps it up to date with the game.
 */
export class BrainView {
  readonly root = el('div', { className: 'brain' });
  private readonly nodes = new Map<NodeId, SVGGElement>();
  private readonly links: { line: SVGLineElement; ends: readonly LinkEnd[] }[] = [];
  private readonly brains = el('span', { className: 'brain-count' });
  private readonly reset = el('div', { className: 'brain-reset' });
  private readonly detail = el('div', { className: 'brain-detail', 'aria-live': 'polite' });
  private readonly map = el('div', { className: 'brain-map' });
  private selected: NodeId | null = null;
  /** Whether Reset was tapped and waits for a yes. */
  private confirming = false;
  /** What the screen last showed, to redraw it only when something changed. */
  private shown = '';

  constructor(
    private readonly state: GameState,
    private readonly actions: BrainActions,
  ) {
    const header = el('div', { className: 'brain-header' });
    header.append(this.brains, this.reset);
    this.map.append(this.drawing());
    panByMouse(this.map);
    this.root.append(header, this.map, this.detail);
    this.refresh();
  }

  /** Shows the middle of the brain where it is bigger than the screen. Call once it is on screen. */
  centre(): void {
    this.map.scrollLeft = (this.map.scrollWidth - this.map.clientWidth) / 2;
    this.map.scrollTop = (this.map.scrollHeight - this.map.clientHeight) / 2;
  }

  /** Call whenever the game may have changed; does nothing if what it shows has not. */
  refresh(): void {
    const { brains, level, ownedNodes } = this.state;
    const canReset = resetCheck(this.state).result; // changes with the coins, but not at every sale
    const now = [brains, level, ownedNodes.length, canReset, this.selected, this.confirming].join();
    if (now === this.shown) return;
    this.shown = now;
    this.brains.textContent = `${countOf(brains, 'brain')} to spend`;
    for (const [id, node] of this.nodes) {
      const { result } = buyNodeCheck(this.state, id);
      node.dataset.state = result;
      node.setAttribute('aria-pressed', String(id === this.selected));
    }
    for (const { line, ends } of this.links) {
      const owned = ends.filter((id) => ownsNode(this.state, id)).length;
      line.dataset.state = owned === ends.length ? 'owned' : owned > 0 ? 'open' : 'closed';
    }
    this.showDetail();
    this.showReset();
  }

  private select(id: NodeId): void {
    this.selected = id;
    this.refresh();
  }

  private showDetail(): void {
    if (!this.selected) {
      this.detail.replaceChildren(
        el('span', { textContent: 'Tap a node to see what it does. Each one opens the next.' }),
      );
      return;
    }
    const { id, name, text } = skillNode(this.selected);
    const cost = nodeCost(id);
    const { result } = buyNodeCheck(this.state, id);
    const words = el('div', { className: 'brain-words' });
    words.append(el('strong', { textContent: name }), el('span', { textContent: text }));
    const buy = button(`Buy · ${countOf(cost, 'brain')}`, () => {
      this.actions.onBuy(id);
      this.refresh();
    });
    const why = buyBlocked(result, cost, this.state.brains);
    buy.disabled = why !== null;
    const side = el('div', { className: 'brain-buy' });
    if (result !== 'owned') side.append(buy);
    if (why) side.append(el('span', { className: 'brain-why', textContent: why }));
    this.detail.replaceChildren(words, side);
  }

  private showReset(): void {
    const ask = (confirming: boolean) => () => {
      this.confirming = confirming;
      this.refresh();
    };
    const { result } = resetCheck(this.state);
    if (this.confirming && result === 'ok') {
      const yes = button('Yes, reset', () => {
        this.actions.onReset();
        ask(false)();
      });
      const question = `Give up every node and get all brains back for ${resetCost(this.state)} coins?`;
      this.reset.replaceChildren(
        el('span', { textContent: question }),
        yes,
        button('Keep', ask(false)),
      );
      return;
    }
    this.confirming = false;
    const start = button(`Reset · ${resetCost(this.state)} coins`, ask(true));
    start.disabled = result !== 'ok';
    if (result === 'nothingOwned') start.title = 'Nothing to reset yet';
    if (result === 'notEnoughCoins') start.title = 'Not enough coins';
    this.reset.replaceChildren(start);
  }

  private drawing(): SVGSVGElement {
    const { x, y, width, height } = BRAIN_BOX;
    const root = svg('svg', { viewBox: `${x} ${y} ${width} ${height}`, class: 'brain-drawing' });
    root.append(...LOBES.map(lobeShape));
    for (const [a, b] of NODE_LINKS) {
      const line = linkLine(placeOf(a), placeOf(b));
      this.links.push({ line, ends: [a, b] });
      root.append(line);
    }
    root.append(svg('circle', { class: 'brain-stem', r: 34 }), ...LOBES.map(lobeLabel));
    root.append(laterNode());
    for (const node of SKILL_NODES) {
      const shape = nodeShape(node, () => this.select(node.id));
      this.nodes.set(node.id, shape);
      root.append(shape);
    }
    return root;
  }
}

const placeOf = (end: LinkEnd): Point => NODE_PLACES.get(end) ?? { x: 0, y: 0 };

const linkLine = (from: Point, to: Point): SVGLineElement =>
  svg('line', { class: 'brain-link', x1: from.x, y1: from.y, x2: to.x, y2: to.y });

function lobeShape(lobe: Lobe): SVGGElement {
  const shape = svg('g', { class: `lobe-${lobe}` });
  shape.append(
    svg('path', { class: 'brain-lobe', d: smoothPath(lobeOutline(lobe), true) }),
    ...lobeFolds(lobe).map((fold) =>
      svg('path', { class: 'brain-fold', d: smoothPath(fold, false) }),
    ),
  );
  return shape;
}

function lobeLabel(lobe: Lobe): SVGTextElement {
  const { x, y } = lobeLabelPlace(lobe);
  const label = svg('text', { class: 'brain-label', x, y });
  label.textContent = LOBE_NAMES[lobe];
  return label;
}

/** A dashed "???" joined to the Dinner Bell: something is coming, but it can't be picked. */
function laterNode(): SVGGElement {
  const { x, y } = LATER_PLACE;
  const r = NODE_RADIUS.medium;
  const node = svg('g', { class: 'brain-later', 'aria-label': 'Coming later' });
  const mark = svg('text', { x, y });
  mark.textContent = '???';
  node.append(
    linkLine(placeOf('street-big'), LATER_PLACE),
    svg('rect', { class: 'brain-plate', x: x - r, y: y - r, width: 2 * r, height: 2 * r }),
    mark,
  );
  return node;
}

/** One node: its icon on a square (a diamond for a big one), and a wider area that takes taps. */
function nodeShape(
  { id, lobe, name, text, size, effect }: SkillNode,
  onPick: () => void,
): SVGGElement {
  const { x, y } = placeOf(id);
  const r = NODE_RADIUS[size];
  const tap = Math.max(r, TAP_RADIUS);
  const pixel = (r * 1.3) / ICON_SIZE;
  const node = svg('g', {
    class: `brain-node lobe-${lobe}`,
    transform: `translate(${x} ${y})`,
    role: 'button',
    tabindex: 0,
    'aria-label': `${name}: ${text}`,
    'data-node': id,
  });
  const centre = -(ICON_SIZE * pixel) / 2;
  node.append(
    svg('rect', { class: 'brain-tap', x: -tap, y: -tap, width: 2 * tap, height: 2 * tap }),
    svg('rect', {
      class: 'brain-plate',
      x: -r,
      y: -r,
      width: 2 * r,
      height: 2 * r,
      ...(size === 'big' ? { transform: 'rotate(45)' } : {}),
    }),
    svg('path', {
      class: 'brain-icon',
      d: iconPath(effect),
      transform: `translate(${centre} ${centre}) scale(${pixel})`,
    }),
  );
  node.addEventListener('click', onPick);
  node.addEventListener('keydown', (event) => {
    if (event.key !== 'Enter' && event.key !== ' ') return;
    event.preventDefault();
    onPick();
  });
  return node;
}

/** Dragging with the mouse scrolls `area`, as a finger does by itself. */
function panByMouse(area: HTMLElement): void {
  area.addEventListener('pointermove', (event) => {
    if (event.pointerType !== 'mouse' || (event.buttons & 1) === 0) return;
    area.scrollLeft -= event.movementX;
    area.scrollTop -= event.movementY;
  });
}
