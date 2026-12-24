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

/** Where `point` (grid px) sits in a grid, as a fraction of its size: a texture's origin. */
export const originOf = (grid: PixelGrid, point: Pt): Pt => ({
  x: point.x / (grid[0]?.length ?? 1),
  y: point.y / grid.length,
});

/** A thought bubble's body (a rounded box) and the two dots trailing from it, in grid px. */
export const THOUGHT_BUBBLE = {
  body: { w: 28, h: 24, corner: 5 },
  /** The dots, big then small, as centre and radius; the small one is lowest. */
  dots: [
    { x: 6.5, y: 29.5, r: 2.6 },
    { x: 2.5, y: 36.5, r: 1.2 },
  ],
} as const;

/**
 * A thought bubble: a rounded box with two dots trailing down and to the left from its bottom-left
 * corner, filled with 2 and outlined with 1. `content` is the box's centre and `tip` the bottom
 * centre of the lowest dot (pixel-edge coordinates, after the outline), to be put just above the
 * thinker's head.
 */
export function thoughtBubblePixels(): { grid: PixelGrid; content: Pt; tip: Pt } {
  const { body, dots } = THOUGHT_BUBBLE;
  const left = 2; // the body starts right of the lowest dot's left edge
  const inBody = (c: Pt): boolean => {
    const x = c.x - left;
    if (x < 0 || x > body.w || c.y > body.h) return false;
    // Round each corner: inside the box less the parts beyond a circle of radius `corner`.
    const dx = Math.max(body.corner - x, x - (body.w - body.corner), 0);
    const dy = Math.max(body.corner - c.y, c.y - (body.h - body.corner), 0);
    return Math.hypot(dx, dy) <= body.corner;
  };
  const inDot = (c: Pt): boolean => dots.some((d) => Math.hypot(c.x - d.x, c.y - d.y) < d.r);
  const [, lowest] = dots;
  const fill = gridOf(left + body.w, Math.ceil(lowest.y + lowest.r), (c) => inBody(c) || inDot(c));
  const grid = outlined(
    fill.map((row) => row.map((v) => (v ? 2 : 0))),
    1,
  );
  // outlined adds a 1 px border on every side.
  return {
    grid,
    content: { x: left + body.w / 2 + 1, y: body.h / 2 + 1 },
    tip: { x: lowest.x + 1, y: grid.length },
  };
}

/** Sound waves: the largest arc's radius, the way they go (down-right along the floor), half their spread. */
const SOUND_WAVE = { maxRadius: 18, towardDeg: 27, spreadDeg: 48 } as const;

/** Arcs of the given radii round the middle of a square, all the same size whatever the radii. */
export function soundWavePixels(radii: readonly number[]): PixelGrid {
  const { maxRadius, towardDeg, spreadDeg } = SOUND_WAVE;
  return gridOf(2 * maxRadius, 2 * maxRadius, (c) => {
    const x = c.x - maxRadius;
    const y = c.y - maxRadius;
    const offDeg = Math.abs((Math.atan2(y, x) * 180) / Math.PI - towardDeg);
    return offDeg <= spreadDeg && radii.some((r) => Math.abs(Math.hypot(x, y) - r) <= 0.5);
  });
}
