import type Phaser from 'phaser';
import type { ItemKind } from '../sim/items';
import { TILE_H, TILE_W } from './iso';

/** Temporary generated textures, replaced by real art in a later step. */
export const TEX = {
  floorA: 'ph-floor-a',
  floorB: 'ph-floor-b',
  tileSelect: 'ph-tile-select',
  tileBlocked: 'ph-tile-blocked',
  /** Points along +col (down-right). Flip for the other directions. */
  arrow: 'ph-arrow',
  /** Worker facing down-right (+col). Mirrored for down-left. */
  workerFront: 'ph-worker-front',
  /** Worker facing up-right (-row). Mirrored for up-left. */
  workerBack: 'ph-worker-back',
} as const;

/** Placeholder chef. H hat, S skin, E eye, R hair, W whites, A apron, P trousers, O shoes. */
const WORKER_FRONT = [
  '..HHHHH...',
  '.HHHHHHH..',
  '.HHHHHHH..',
  '..SSSSS...',
  '.SSSSESE..',
  '.SSSSSSS..',
  '..SSSSS...',
  '.WWWWWWW..',
  'WWWWWWWWW.',
  'SWAAAAAWS.',
  'SWAAAAAWS.',
  '.WAAAAAW..',
  '.WAAAAAW..',
  '.PPP.PPP..',
  '.PPP.PPP..',
  '.OOO.OOOO.',
];
const WORKER_BACK = [
  '...HHHHH..',
  '..HHHHHHH.',
  '..HHHHHHH.',
  '...RRRRR..',
  '..RRRRRRR.',
  '..RRRRRRR.',
  '...RRRRR..',
  '..WWWWWWW.',
  '.WWWWWWWWW',
  '.SWWWWWWWS',
  '.SWWWWWWWS',
  '..WWWWWWW.',
  '..WWWWWWW.',
  '..PPP.PPP.',
  '..PPP.PPP.',
  '.OOOO.OOO.',
];
const WORKER_KEY: Record<string, number> = { H: 3, S: 4, E: 2, R: 5, W: 6, A: 7, P: 8, O: 2 };
const WORKER_COLORS: Record<number, string> = {
  1: '#1a1420',
  2: '#241a2a',
  3: '#f2eee6',
  4: '#e0b48a',
  5: '#5a3a26',
  6: '#d8d2c8',
  7: '#7a9a5a',
  8: '#3a3550',
};

export const itemTexture = (kind: ItemKind): string => `ph-item-${kind}`;

/** Placeholder block shape for each item: base diamond width (px), height (px) and colours. */
const ITEM_BLOCKS: Record<ItemKind, { width: number; height: number; colors: BlockColors }> = {
  stove: { width: 28, height: 14, colors: { top: '#c4553a', left: '#7a2f22', right: '#5a2018' } },
  counter: { width: 28, height: 10, colors: { top: '#b08a5a', left: '#6d5234', right: '#4f3a24' } },
  table: { width: 24, height: 8, colors: { top: '#6b4a7a', left: '#45304f', right: '#33233b' } },
  chair: { width: 12, height: 6, colors: { top: '#8a6a3f', left: '#5a4428', right: '#43321d' } },
};

interface BlockColors {
  top: string;
  left: string;
  right: string;
}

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

export function itemOriginY(kind: ItemKind): number {
  const { width, height } = ITEM_BLOCKS[kind];
  return blockLayout(width, height).originY;
}

export function createPlaceholderArt(scene: Phaser.Scene): void {
  makeDiamond(scene, TEX.floorA, '#3a2f45', '#2a2133');
  makeDiamond(scene, TEX.floorB, '#433650', '#2a2133');
  makeDiamond(scene, TEX.tileSelect, null, '#8fd16a');
  makeDiamond(scene, TEX.tileBlocked, null, '#d14a4a');
  makePixels(scene, TEX.arrow, outlined(arrowPixels(), 2), { 1: '#8fd16a', 2: '#16210f' });
  makePixels(
    scene,
    TEX.workerFront,
    outlined(parsePixels(WORKER_FRONT, WORKER_KEY), 1),
    WORKER_COLORS,
  );
  makePixels(
    scene,
    TEX.workerBack,
    outlined(parsePixels(WORKER_BACK, WORKER_KEY), 1),
    WORKER_COLORS,
  );
  for (const [kind, block] of Object.entries(ITEM_BLOCKS)) {
    makeBlock(scene, itemTexture(kind as ItemKind), block.width, block.height, block.colors);
  }
}

function newCanvas(scene: Phaser.Scene, key: string, w: number, h: number) {
  const texture = scene.textures.createCanvas(key, w, h);
  if (!texture) throw new Error(`Could not create texture ${key}`);
  return texture;
}

/** Draws a pixel-exact floor diamond: optional fill plus a 2-pixel edge on each row. */
function makeDiamond(scene: Phaser.Scene, key: string, fill: string | null, edge: string): void {
  if (scene.textures.exists(key)) return;
  const texture = newCanvas(scene, key, TILE_W, TILE_H);
  const ctx = texture.getContext();
  diamondRows(TILE_W, TILE_H).forEach(([start, end], y) => {
    if (fill) {
      ctx.fillStyle = fill;
      ctx.fillRect(start, y, end - start, 1);
    }
    ctx.fillStyle = edge;
    ctx.fillRect(start, y, 2, 1);
    ctx.fillRect(end - 2, y, 2, 1);
  });
  texture.refresh();
}

/** Draws a pixel-exact isometric block: lit top face, shaded left and right faces. */
function makeBlock(
  scene: Phaser.Scene,
  key: string,
  width: number,
  height: number,
  colors: BlockColors,
): void {
  if (scene.textures.exists(key)) return;
  const { textureW, textureH } = blockLayout(width, height);
  const texture = newCanvas(scene, key, textureW, textureH);
  const ctx = texture.getContext();
  const rows = diamondRows(width, width / 2);
  const mid = width / 2;
  const sides = (y: number, start: number, end: number): void => {
    ctx.fillStyle = colors.left;
    ctx.fillRect(start, y, Math.max(0, mid - start), 1);
    ctx.fillStyle = colors.right;
    ctx.fillRect(mid, y, Math.max(0, end - mid), 1);
  };
  // Base diamond (shifted down by the block height), then the side walls, then the top face.
  rows.forEach(([start, end], y) => sides(y + height, start, end));
  for (let y = width / 4; y < width / 4 + height; y++) sides(y, 0, width);
  ctx.fillStyle = colors.top;
  rows.forEach(([start, end], y) => ctx.fillRect(start, y, end - start, 1));
  texture.refresh();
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

function makePixels(
  scene: Phaser.Scene,
  key: string,
  grid: PixelGrid,
  colors: Record<number, string>,
): void {
  if (scene.textures.exists(key)) return;
  const texture = newCanvas(scene, key, grid[0]?.length ?? 1, grid.length);
  const ctx = texture.getContext();
  grid.forEach((row, y) =>
    row.forEach((value, x) => {
      const color = colors[value];
      if (!color) return;
      ctx.fillStyle = color;
      ctx.fillRect(x, y, 1, 1);
    }),
  );
  texture.refresh();
}
