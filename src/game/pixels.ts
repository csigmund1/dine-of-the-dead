/** Pure pixel-art geometry and grid helpers used to generate placeholder art. */

/** Columns [start, end) filled on each pixel row of a 2:1 isometric diamond. */
export function diamondRows(width: number, height: number): Array<[number, number]> {
  const rows: Array<[number, number]> = [];
  const half = height / 2;
  for (let y = 0; y < height; y++) {
    const step = y < half ? y : height - 1 - y;
    const halfSpan = (step + 1) * (width / height);
    rows.push([width / 2 - halfSpan, width / 2 + halfSpan]);
  }
  return rows;
}

/** A pixel grid: 0 = empty, other numbers index a colour. */
export type PixelGrid = number[][];

/**
 * A flat arrowhead lying on the floor and pointing along +col (screen down-right, 2:1 slope).
 * Its back edge runs along the row axis so it reads as lying in the isometric plane.
 */
export function arrowPixels(): PixelGrid {
  const p1 = { x: 8, y: 1 };
  const p2 = { x: 0, y: 5 };
  const tip = { x: 12, y: 7 };
  return gridOf(13, 9, (c) => inTriangle(p1, p2, tip, c));
}

/**
 * A turn arrow (↻), upright: a ring 2 px thick going clockwise from the right, round the bottom
 * and up to the top, where an arrowhead points on to the right. The gap at the top right shows
 * where it turns.
 */
export function turnArrowPixels(): PixelGrid {
  const centre = { x: 7.5, y: 8 };
  const outer = 6.5;
  const inner = 4.5;
  // Degrees, screen y down (so -90 is straight up): the ring leaves out the top-right gap.
  const gap = { from: -78, to: -12 };
  const headAt = (gap.from * Math.PI) / 180;
  const mid = (outer + inner) / 2;
  const head = { x: centre.x + mid * Math.cos(headAt), y: centre.y + mid * Math.sin(headAt) };
  const tip = { x: head.x + 4, y: head.y + 0.5 };
  const back1 = { x: head.x - 0.5, y: head.y - 3.5 };
  const back2 = { x: head.x - 0.5, y: head.y + 3.5 };
  return gridOf(16, 15, (c) => {
    const r = Math.hypot(c.x - centre.x, c.y - centre.y);
    const angle = (Math.atan2(c.y - centre.y, c.x - centre.x) * 180) / Math.PI;
    const onRing = r >= inner && r <= outer && !(angle > gap.from && angle < gap.to);
    return onRing || inTriangle(back1, back2, tip, c);
  });
}

/** A w×h grid with 1 wherever `filled` holds for the pixel's centre. */
function gridOf(w: number, h: number, filled: (centre: Pt) => boolean): PixelGrid {
  return Array.from({ length: h }, (_, y) =>
    Array.from({ length: w }, (_, x) => (filled({ x: x + 0.5, y: y + 0.5 }) ? 1 : 0)),
  );
}

function inTriangle(a: Pt, b: Pt, c: Pt, p: Pt): boolean {
  const cross = (u: Pt, v: Pt): number => (v.x - u.x) * (p.y - u.y) - (v.y - u.y) * (p.x - u.x);
  const d1 = cross(a, b);
  const d2 = cross(b, c);
  const d3 = cross(c, a);
  return (d1 >= 0 && d2 >= 0 && d3 >= 0) || (d1 <= 0 && d2 <= 0 && d3 <= 0);
}

/**
 * A doorway lying in the back-left wall plane, `width` px along the wall and `height` px tall:
 * each column sits half a pixel higher than the one to its left, following the floor edge.
 * 1 = wooden frame, 2 = dark opening, 3 = the glow along its floor.
 */
export function doorPixels(width: number, height: number): PixelGrid {
  const slope = width / 2;
  return Array.from({ length: height + slope }, (_, y) =>
    Array.from({ length: width }, (_, x) => {
      const bottom = height + slope - 1 - Math.floor(x / 2);
      const top = bottom - height + 1;
      if (y < top || y > bottom) return 0;
      if (x < 2 || x >= width - 2 || y < top + 2) return 1;
      return y > bottom - 3 ? 3 : 2;
    }),
  );
}

interface Pt {
  x: number;
  y: number;
}

/** Adds a 1-pixel border and marks empty pixels next to any filled pixel with `outline`. */
export function outlined(grid: PixelGrid, outline: number): PixelGrid {
  const h = grid.length + 2;
  const w = (grid[0]?.length ?? 0) + 2;
  const at = (x: number, y: number): number => grid[y - 1]?.[x - 1] ?? 0;
  const out: PixelGrid = [];
  for (let y = 0; y < h; y++) {
    const row: number[] = [];
    for (let x = 0; x < w; x++) {
      const own = at(x, y);
      const touches = [at(x + 1, y), at(x - 1, y), at(x, y + 1), at(x, y - 1)].some((v) => v);
      row.push(own || (touches ? outline : 0));
    }
    out.push(row);
  }
  return out;
}

/** Turns rows of characters into a pixel grid using a character → colour-index key. */
export function parsePixels(rows: string[], key: Record<string, number>): PixelGrid {
  return rows.map((row) => [...row].map((ch) => key[ch] ?? 0));
}
