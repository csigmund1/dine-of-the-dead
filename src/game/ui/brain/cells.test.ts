import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { NODE_IDS, SKILL_NODES, skillNode, STEM } from '../../../sim/skillNodes';
import type { Fill } from '../shelf/pixels';
import type { NodeState } from './brainWords';
import { drawRinged, holePixels, nodeRadius } from './cells';
import { growCracks } from './cracks';
import { iconOf, iconPixels } from './icons';

const palette = new Set(
  readFileSync(join(import.meta.dirname, '../../../../art/palette.hex'), 'utf8')
    .split(/\s+/)
    .filter(Boolean)
    .map((hex) => `#${hex}`),
);
const colorOf = (n: number): string | null =>
  n
    ? `#${[n, n >> 8, n >> 16].map((c) => (c & 255).toString(16).padStart(2, '0')).join('')}`
    : null;
/** Colours of the hole and the ring's disc: dark enough to stand out from the flesh and the ring. */
const DARK = new Set(['#0e0b14', '#1d1b1f', '#2a1f33', '#47304f', '#5a2412', '#191c37', '#1f3324']);
const AROUND = [-1, 0, 1].flatMap((y) => [-1, 0, 1].map((x) => ({ x, y })));

/** What touches a node's icon that is neither the icon nor dark. */
function touching(id: (typeof NODE_IDS)[number], at: (x: number, y: number) => string | null) {
  const icon = iconPixels(skillNode(id));
  const own = new Set(icon.map(({ x, y }) => `${x},${y}`));
  return icon.flatMap(({ x, y }) =>
    AROUND.flatMap((by) => {
      const [i, j] = [x + by.x, y + by.y];
      const color = at(i, j);
      return own.has(`${i},${j}`) || (color && DARK.has(color)) ? [] : [`${id} ${i},${j} ${color}`];
    }),
  );
}

describe('icons', () => {
  it('every node has one, as wide in every row, small enough for its hole', () => {
    for (const node of SKILL_NODES) {
      const rows = iconOf(node);
      expect(new Set(rows.map((row) => row.length)).size, node.name).toBe(1);
      expect(rows.join('')).toMatch(/^[0-5.]+$/);
      const most = { small: 11, medium: 13, big: 17 }[node.size];
      expect(Math.max(rows.length, rows[0]!.length)).toBeLessThanOrEqual(most);
    }
  });
});

describe('a node that is awake', () => {
  const cracks = new Map(NODE_IDS.map((id) => [id, growCracks(id, () => true)]));

  it.each([0.95, 1.1, 1.35, 1.6, 1.8, 2.4, 3])(
    'has at least one dark pixel between its icon and the flesh, at zoom %d',
    (zoom) => {
      for (const id of NODE_IDS)
        for (const ring of [null, '#fde3a0'])
          for (const reach of [0.15, 1]) {
            const radius = nodeRadius(skillNode(id).size, zoom);
            const look = { radius, zoom, reach, ring, cracks: cracks.get(id)! };
            const { half, size, pixels } = holePixels(id, look);
            const at = (x: number, y: number) => colorOf(pixels[(half + y) * size + half + x] ?? 0);
            expect(touching(id, at)).toEqual([]);
          }
    },
  );

  it('uses only palette colours', () => {
    const look = {
      radius: 8,
      zoom: 1.3,
      reach: 1,
      ring: '#fde3a0',
      cracks: growCracks(STEM, () => true),
    };
    const colors = new Set([...holePixels(STEM, look).pixels].map(colorOf));
    for (const color of colors) if (color) expect(palette).toContain(color);
  });

  it('cracks the same way every time, and not past the fold', () => {
    expect(growCracks('dining-3', () => true)).toEqual(growCracks('dining-3', () => true));
    const inside = growCracks('dining-3', () => false).flatMap(({ dots }) => dots);
    expect(Math.max(...inside.map(({ d }) => d))).toBeLessThanOrEqual(5);
  });
});

describe('a node that is not awake', () => {
  it.each(['ok', 'notEnoughBrains', 'notJoined'] satisfies NodeState[])(
    'keeps its icon off its ring when it is %s',
    (state) => {
      for (const node of SKILL_NODES) {
        const grid = new Map<string, string>();
        const fill: Fill = (x, y, w, h, color) => {
          for (let j = y; j < y + h; j++)
            for (let i = x; i < x + w; i++) grid.set(`${i},${j}`, color);
        };
        const radius = nodeRadius(node.size, 1);
        drawRinged(fill, node, 0, 0, { state, struck: false, ring: null, radius, glint: null });
        expect(touching(node.id, (x, y) => grid.get(`${x},${y}`) ?? null)).toEqual([]);
        for (const color of grid.values()) expect(palette).toContain(color);
      }
    },
  );
});
