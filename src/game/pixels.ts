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

/**
 * Layout of an isometric block texture whose base diamond is `width` px wide and which rises
 * `height` px. originY places the image's origin at the centre of the base diamond (the foot point).
 */
export function blockLayout(width: number, height: number) {
  const diamondH = width / 2;
  const textureH = diamondH + height;
  return { textureW: width, textureH, originY: (height + diamondH / 2) / textureH };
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
  const cross = (a: Pt, b: Pt, c: Pt): number =>
    (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);
  const grid: PixelGrid = [];
  for (let y = 0; y < 9; y++) {
    const row: number[] = [];
    for (let x = 0; x < 13; x++) {
      const c = { x: x + 0.5, y: y + 0.5 };
      const d1 = cross(p1, p2, c);
      const d2 = cross(p2, tip, c);
      const d3 = cross(tip, p1, c);
      const inside = (d1 >= 0 && d2 >= 0 && d3 >= 0) || (d1 <= 0 && d2 <= 0 && d3 <= 0);
      row.push(inside ? 1 : 0);
    }
    grid.push(row);
  }
  return grid;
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
