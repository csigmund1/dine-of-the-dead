import { describe, expect, it } from 'vitest';
import { NODE_IDS, NODE_LINKS, SKILL_NODES, STEM } from '../../sim/skillNodes';
import { ICON_SIZE, iconPath } from './brainIcons';
import { BRAIN_BOX, NODE_PLACES, smoothPath } from './brainLayout';
import { buyBlocked } from './brainView';

describe('where the nodes are drawn', () => {
  it('gives every node a place inside the drawing', () => {
    for (const id of [STEM, ...NODE_IDS] as const) {
      const { x, y } = NODE_PLACES.get(id)!;
      expect(x).toBeGreaterThan(BRAIN_BOX.x + 30);
      expect(x).toBeLessThan(BRAIN_BOX.x + BRAIN_BOX.width - 30);
      expect(y).toBeGreaterThan(BRAIN_BOX.y + 30);
      expect(y).toBeLessThan(BRAIN_BOX.y + BRAIN_BOX.height - 30);
    }
  });

  it('keeps nodes far enough apart to tap', () => {
    const places = [...NODE_PLACES.values()];
    places.forEach((a, i) => {
      for (const b of places.slice(i + 1)) {
        expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeGreaterThanOrEqual(42);
      }
    });
  });

  it('joins only nodes that are near each other', () => {
    for (const [a, b] of NODE_LINKS) {
      const [p, q] = [NODE_PLACES.get(a)!, NODE_PLACES.get(b)!];
      expect(Math.hypot(p.x - q.x, p.y - q.y)).toBeLessThan(140);
    }
  });

  it('draws lines and outlines through their points', () => {
    const corner = [
      { x: 0, y: 0 },
      { x: 10, y: 0 },
      { x: 10, y: 10 },
    ];
    expect(smoothPath(corner, false)).toMatch(/^M 0\.0 0\.0 C .* 10\.0 0\.0 C .* 10\.0 10\.0$/);
    expect(smoothPath(corner, true)).toMatch(
      /^M 0\.0 0\.0 C .* 10\.0 0\.0 C .* 10\.0 10\.0 C .* 0\.0 0\.0 Z$/,
    );
  });
});

describe('icons', () => {
  it('every node has one, within its 9 × 9 pixels', () => {
    for (const { effect } of SKILL_NODES) {
      const pixels = [...iconPath(effect).matchAll(/M(\d+) (\d+)/g)];
      expect(pixels.length).toBeGreaterThan(10);
      for (const [, x, y] of pixels) {
        expect(Number(x)).toBeLessThan(ICON_SIZE);
        expect(Number(y)).toBeLessThan(ICON_SIZE);
      }
    }
  });
});

describe('why a node can’t be bought', () => {
  it('says what is missing', () => {
    expect(buyBlocked('ok', 1, 1)).toBeNull();
    expect(buyBlocked('notEnoughBrains', 3, 1)).toBe('Needs 3 brains, you have 1');
    expect(buyBlocked('notJoined', 1, 1)).toBe('Buy a node next to it first');
  });
});
