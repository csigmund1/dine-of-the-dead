import type Phaser from 'phaser';
import { TILE_H, TILE_W, type Point } from './iso';
import {
  diamondRows,
  mirrored,
  outlined,
  parsePixels,
  soundWavePixels,
  originOf,
  thoughtBubblePixels,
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
  /** Floor tile at the door. */
  doorMat: 'ph-door-mat',
  /** Over a seated zombie waiting for food: holds a picture of the dish it wants. */
  thoughtBubble: 'ph-thought-bubble',
  /** A gold coin of the High Roller's burst. */
  coin: 'ph-coin',
  /** The DJ's sound waves, from the first picture of a pulse to the last. */
  soundWaves: ['ph-sound-wave-0', 'ph-sound-wave-1', 'ph-sound-wave-2'],
} as const;

/** The thought bubble's grid, with where its picture is centred and where its tail ends. */
export const THOUGHT_BUBBLE_ART = thoughtBubblePixels();
/** The bubble texture's origin: the end of its tail. */
export const THOUGHT_BUBBLE_ORIGIN = originOf(THOUGHT_BUBBLE_ART.grid, THOUGHT_BUBBLE_ART.tip);
/** Palette colours (art/palette.hex): a dark outline round an off-white bubble. */
const BUBBLE_COLORS = { 1: '#2a1f33', 2: '#f3f6ef' };

const COIN = ['..DDD..', '.DHHGD.', 'DHGGGGD', 'DHGGGGD', 'DGGGGGD', '.DGGGD.', '..DDD..'];
const COIN_KEY: Record<string, number> = { D: 1, G: 2, H: 3 };
/** Palette colours: a brown rim, gold, and a pale shine. */
const COIN_COLORS = { 1: '#945124', 2: '#f0cf4e', 3: '#fde3a0' };

/** The radii (world px) of the arcs in each picture of the DJ's sound waves, and their off-white. */
const SOUND_WAVES = [
  [TEX.soundWaves[0], [8]],
  [TEX.soundWaves[1], [8, 12]],
  [TEX.soundWaves[2], [12, 16]],
] as const;
const SOUND_WAVE_COLORS = { 1: '#f3f6ef' };

const POT = ['..KKKKKK..', '.KKKKKKKK.', 'HMMMMMMMMH', '.MMMMMMMM.', '.MMMMMMMM.', '..MMMMMM..'];
const BOWL = ['..GGGGG..', '.GGGGGGG.', 'BBBBBBBBB', '.BBBBBBB.', '..BBBBB..'];
const PROP_KEY: Record<string, number> = { K: 3, M: 4, H: 2, G: 5, B: 6 };
const PROP_COLORS: Record<number, string> = {
  1: '#1a1420',
  2: '#3a3540',
  3: '#5a5560',
  4: '#9a96a0',
  5: '#8fd16a',
  6: '#d8d2c8',
};

/**
 * The prop grids above were drawn for the old 32 px scale; each of their pixels is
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
  const { x, y } = originOf(TURN_RIGHT.grid, TURN_RIGHT.pivot);
  return { x: side === 'right' ? x : 1 - x, y };
}

export function createPlaceholderArt(scene: Phaser.Scene): void {
  makeDiamond(scene, TEX.floorA, '#3a2f45', '#2a2133');
  makeDiamond(scene, TEX.floorB, '#433650', '#2a2133');
  makeDiamond(scene, TEX.tileSelect, null, '#8fd16a');
  makeDiamond(scene, TEX.tileBlocked, null, '#d14a4a');
  makeDiamond(scene, TEX.doorMat, '#5a2e2a', '#3a1c1a');
  const arrowColors = { 1: '#8fd16a', 2: '#16210f' };
  makePixels(scene, TEX.turnRight, TURN_RIGHT.grid, arrowColors, TURN_ARROW_SCALE);
  makePixels(scene, TEX.turnLeft, mirrored(TURN_RIGHT.grid), arrowColors, TURN_ARROW_SCALE);
  makePixels(scene, TEX.thoughtBubble, THOUGHT_BUBBLE_ART.grid, BUBBLE_COLORS);
  makePixels(scene, TEX.coin, parsePixels(COIN, COIN_KEY), COIN_COLORS);
  for (const [key, radii] of SOUND_WAVES)
    makePixels(scene, key, soundWavePixels(radii), SOUND_WAVE_COLORS);
  const drawn: Array<[string, string[], Record<string, number>, Record<number, string>]> = [
    [TEX.pot, POT, PROP_KEY, PROP_COLORS],
    [TEX.bowl, BOWL, PROP_KEY, PROP_COLORS],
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
