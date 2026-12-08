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
 * The turn arrows' arc: a 2:1 ellipse round the tile's foot point, just outside the tile (radii in
 * grid px, drawn 1 world px each), swept from `startDeg` (screen y down, 90 straight below the
 * foot point) round to the side corner (0).
 */
export const TURN_ARC = { rx: 28, ry: 14, startDeg: 65 } as const;

/** Which turn arrow: left of the item's foot or right of it. */
export type TurnSide = 'left' | 'right';

/**
 * The point at `deg` degrees (screen y down: 0 is straight right, 90 straight down) on an ellipse
 * with these radii, relative to its centre.
 */
export function arcPoint(deg: number, radii: { rx: number; ry: number }): Pt {
  const a = (deg * Math.PI) / 180;
  return { x: radii.rx * Math.cos(a), y: radii.ry * Math.sin(a) };
}

/**
 * The right-hand turn arrow, upright: an arc 1 px thick along the 2:1 ellipse TURN_ARC, from
 * below the tile's right edge round to its right corner, where an arrowhead points straight up. `pivot` is the
 * ellipse's centre in grid px (pixel-edge coordinates), to be put on the tile's foot point. The
 * left arrow is its mirror (`mirrored`).
 */
export function turnArrowPixels(): { grid: PixelGrid; pivot: Pt } {
  const pivot = { x: 0, y: 3 };
  const halfWidth = 0.5;
  const at = (deg: number): Pt => {
    const p = arcPoint(deg, TURN_ARC);
    return { x: pivot.x + p.x, y: pivot.y + p.y };
  };
  const samples = Array.from({ length: 80 }, (_, i) => at((TURN_ARC.startDeg * i) / 79));
  // The arc ends at the right end, heading straight up; the head sits on it: three rows,
  // 6, 4 and 2 px wide, pointing up.
  const end = at(0);
  const inHead = (c: Pt): boolean => {
    const rowsUp = Math.ceil(end.y - c.y);
    return rowsUp >= 1 && rowsUp <= 3 && Math.abs(c.x - end.x) < 4 - rowsUp;
  };
  const start = at(TURN_ARC.startDeg);
  const grid = gridOf(Math.ceil(end.x) + 3, Math.ceil(start.y), (c) => {
    const onArc = samples.some((s) => Math.hypot(c.x - s.x, c.y - s.y) <= halfWidth);
    return onArc || inHead(c);
  });
  return { grid, pivot };
}

/** A grid flipped left to right. */
export function mirrored(grid: PixelGrid): PixelGrid {
  return grid.map((row) => [...row].reverse());
}

/** A w×h grid with 1 wherever `filled` holds for the pixel's centre. */
function gridOf(w: number, h: number, filled: (centre: Pt) => boolean): PixelGrid {
  return Array.from({ length: h }, (_, y) =>
    Array.from({ length: w }, (_, x) => (filled({ x: x + 0.5, y: y + 0.5 }) ? 1 : 0)),
  );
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
