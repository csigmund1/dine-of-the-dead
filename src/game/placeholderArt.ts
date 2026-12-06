import type Phaser from 'phaser';
import { TILE_H, TILE_W } from './iso';

/** Temporary generated textures, replaced by real art in a later step. */
export const TEX = {
  floorA: 'ph-floor-a',
  floorB: 'ph-floor-b',
  tileSelect: 'ph-tile-select',
} as const;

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

export function createPlaceholderArt(scene: Phaser.Scene): void {
  makeDiamond(scene, TEX.floorA, '#3a2f45', '#2a2133');
  makeDiamond(scene, TEX.floorB, '#433650', '#2a2133');
  makeDiamond(scene, TEX.tileSelect, null, '#8fd16a');
}

/** Draws a pixel-exact diamond: optional fill plus a 1-pixel edge on each row. */
function makeDiamond(scene: Phaser.Scene, key: string, fill: string | null, edge: string): void {
  if (scene.textures.exists(key)) return;
  const texture = scene.textures.createCanvas(key, TILE_W, TILE_H);
  if (!texture) throw new Error(`Could not create texture ${key}`);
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
