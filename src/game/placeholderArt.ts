import type Phaser from 'phaser';
import { TILE_H, TILE_W, type Point } from './iso';
import {
  diamondRows,
  doorPixels,
  mirrored,
  outlined,
  parsePixels,
  TURN_ARC,
  turnArrowPixels,
  type PixelGrid,
  type TurnSide,
} from './pixels';

/** Temporary generated textures, replaced by real art in a later step. */
export const TEX = {
  floorA: 'ph-floor-a',
  floorB: 'ph-floor-b',
  tileSelect: 'ph-tile-select',
  tileBlocked: 'ph-tile-blocked',
  /** Curved arrows round the foot of a selected item in edit mode: tap one to turn the item. */
  turnLeft: 'ph-turn-left',
  turnRight: 'ph-turn-right',
  /** A cooking pot: finished on a stove, or carried by a worker. */
  pot: 'ph-pot',
  /** Food: on a counter, carried to a zombie, or in front of one eating. */
  bowl: 'ph-bowl',
  /** A dirty plate left on a table. */
  dirtyPlate: 'ph-dirty-plate',
  /** Zombie customer facing down-right (+col). Mirrored for down-left. */
  zombieFront: 'ph-zombie-front',
  /** Zombie customer facing up-right (-row). Mirrored for up-left. */
  zombieBack: 'ph-zombie-back',
  /** Floor tile at the door. */
  doorMat: 'ph-door-mat',
  /** The doorway in the back-left wall, drawn above the door tile's back-left edge. */
  door: 'ph-door',
} as const;

const POT = ['..KKKKKK..', '.KKKKKKKK.', 'HMMMMMMMMH', '.MMMMMMMM.', '.MMMMMMMM.', '..MMMMMM..'];
const BOWL = ['..GGGGG..', '.GGGGGGG.', 'BBBBBBBBB', '.BBBBBBB.', '..BBBBB..'];
const DIRTY_PLATE = ['..BBBBB..', '.BBSBBSB.', 'BSBBBBBSB', '.BBBSBBB.', '..BBBBB..'];
const PROP_KEY: Record<string, number> = { K: 3, M: 4, H: 2, G: 5, B: 6, S: 7 };
const PROP_COLORS: Record<number, string> = {
  1: '#1a1420',
  2: '#3a3540',
  3: '#5a5560',
  4: '#9a96a0',
  5: '#8fd16a',
  6: '#d8d2c8',
  7: '#6a4a2a',
};

/** Placeholder zombie. R hair, S skin, D skin shadow, E eye, M mouth, T torn shirt, P trousers. */
const ZOMBIE_FRONT = [
  '..RRRR....',
  '.RRRRRR...',
  '.SSSSSSR..',
  '.SESSSES..',
  '.SSSSSSD..',
  '..SMMMSD..',
  '...SSSD...',
  '.TTTTTTT..',
  'TTTTTTTTT.',
  'SSTTTTTSS.',
  'SSTT.TTSS.',
  '..TTTTTT..',
  '..PPPPPP..',
  '..PP..PP..',
  '..PP..PP..',
  '.SSS..SSS.',
];
const ZOMBIE_BACK = [
  '...RRRR...',
  '..RRRRRR..',
  '..RRRRRRR.',
  '..RRRDRRR.',
  '..RRRRRRR.',
  '..DSSSSSD.',
  '...DSSSD..',
  '..TTTTTTT.',
  '.TTTTTTTTT',
  '.SSTTTTTSS',
  '.SSTTTTTSS',
  '...T.TTTT.',
  '...PPPPPP.',
  '...PP..PP.',
  '...PP..PP.',
  '..SSS..SSS',
];
const ZOMBIE_KEY: Record<string, number> = { R: 2, S: 3, D: 4, E: 5, M: 6, T: 7, P: 8 };
const ZOMBIE_COLORS: Record<number, string> = {
  1: '#1a1420',
  2: '#3b3226',
  3: '#8fb87a',
  4: '#5e7f52',
  5: '#e04848',
  6: '#4a1c24',
  7: '#6a5a7a',
  8: '#3a3550',
};

/** Door size in px: width along the wall and height of the opening. */
export const DOOR = { width: 18, height: 36 } as const;

/**
 * The figure and prop grids above were drawn for the old 32 px scale; each of their pixels is
 * drawn this many px wide to stand at roughly the 48 px scale until real art replaces them.
 */
const GRID_SCALE = 2;

/** The turn arrows are drawn at 1 world px per grid px: thinner than the placeholders' 2. */
const TURN_ARROW_SCALE = 1;

/** The turn arrows' arc round an item's foot point, in world px. */
export const TURN_ARC_WORLD = {
  rx: TURN_ARC.rx * TURN_ARROW_SCALE,
  ry: TURN_ARC.ry * TURN_ARROW_SCALE,
};

/** The right turn arrow, outlined; the left one is its mirror. */
const TURN_RIGHT = ((): { grid: PixelGrid; pivot: Point } => {
  const { grid, pivot } = turnArrowPixels();
  const drawn = outlined(grid, 2);
  const border = ((drawn[0]?.length ?? 0) - (grid[0]?.length ?? 0)) / 2;
  return { grid: drawn, pivot: { x: pivot.x + border, y: pivot.y + border } };
})();

/**
 * Where a turn arrow's texture is anchored (as a fraction of its size) so that its arc's centre
 * sits on the point it is drawn at: the right arrow as drawn, the left one mirrored.
 */
export function turnArrowOrigin(side: TurnSide): Point {
  const { grid, pivot } = TURN_RIGHT;
  const x = pivot.x / (grid[0]?.length ?? 1);
  return { x: side === 'right' ? x : 1 - x, y: pivot.y / grid.length };
}

export function createPlaceholderArt(scene: Phaser.Scene): void {
  makeDiamond(scene, TEX.floorA, '#3a2f45', '#2a2133');
  makeDiamond(scene, TEX.floorB, '#433650', '#2a2133');
  makeDiamond(scene, TEX.tileSelect, null, '#8fd16a');
  makeDiamond(scene, TEX.tileBlocked, null, '#d14a4a');
  makeDiamond(scene, TEX.doorMat, '#5a2e2a', '#3a1c1a');
  makePixels(scene, TEX.door, doorPixels(DOOR.width, DOOR.height), {
    1: '#6d5234',
    2: '#0c0810',
    3: '#2a3a22',
  });
  const arrowColors = { 1: '#8fd16a', 2: '#16210f' };
  makePixels(scene, TEX.turnRight, TURN_RIGHT.grid, arrowColors, TURN_ARROW_SCALE);
  makePixels(scene, TEX.turnLeft, mirrored(TURN_RIGHT.grid), arrowColors, TURN_ARROW_SCALE);
  const drawn: Array<[string, string[], Record<string, number>, Record<number, string>]> = [
    [TEX.pot, POT, PROP_KEY, PROP_COLORS],
    [TEX.bowl, BOWL, PROP_KEY, PROP_COLORS],
    [TEX.dirtyPlate, DIRTY_PLATE, PROP_KEY, PROP_COLORS],
    [TEX.zombieFront, ZOMBIE_FRONT, ZOMBIE_KEY, ZOMBIE_COLORS],
    [TEX.zombieBack, ZOMBIE_BACK, ZOMBIE_KEY, ZOMBIE_COLORS],
  ];
  for (const [key, rows, charKey, colors] of drawn) {
    makePixels(scene, key, outlined(parsePixels(rows, charKey), 1), colors, GRID_SCALE);
  }
}

function newCanvas(scene: Phaser.Scene, key: string, w: number, h: number) {
  const texture = scene.textures.createCanvas(key, w, h);
  if (!texture) throw new Error(`Could not create texture ${key}`);
  return texture;
}

function makeDiamond(scene: Phaser.Scene, key: string, fill: string | null, edge: string): void {
  if (scene.textures.exists(key)) return;
  const texture = newCanvas(scene, key, TILE_W, TILE_H);
  drawDiamond(texture.getContext(), 0, 0, fill, edge);
  texture.refresh();
}

/**
 * Draws a pixel-exact floor-tile diamond with its top-left corner at (left, top): optional fill
 * plus a 2-pixel edge on each row.
 */
export function drawDiamond(
  ctx: CanvasRenderingContext2D,
  left: number,
  top: number,
  fill: string | null,
  edge: string,
): void {
  diamondRows(TILE_W, TILE_H).forEach(([start, end], y) => {
    if (fill) {
      ctx.fillStyle = fill;
      ctx.fillRect(left + start, top + y, end - start, 1);
    }
    ctx.fillStyle = edge;
    ctx.fillRect(left + start, top + y, 2, 1);
    ctx.fillRect(left + end - 2, top + y, 2, 1);
  });
}

function makePixels(
  scene: Phaser.Scene,
  key: string,
  grid: PixelGrid,
  colors: Record<number, string>,
  scale = 1,
): void {
  if (scene.textures.exists(key)) return;
  const texture = newCanvas(scene, key, (grid[0]?.length ?? 1) * scale, grid.length * scale);
  const ctx = texture.getContext();
  grid.forEach((row, y) =>
    row.forEach((value, x) => {
      const color = colors[value];
      if (!color) return;
      ctx.fillStyle = color;
      ctx.fillRect(x * scale, y * scale, scale, scale);
    }),
  );
  texture.refresh();
}
