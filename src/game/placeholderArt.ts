import type Phaser from 'phaser';
import type { ItemKind } from '../sim/items';
import { TILE_H, TILE_W } from './iso';

/** Temporary generated textures, replaced by real art in a later step. */
export const TEX = {
  floorA: 'ph-floor-a',
  floorB: 'ph-floor-b',
  tileSelect: 'ph-tile-select',
} as const;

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
