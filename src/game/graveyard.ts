import { tileDistance, type Tile } from '../sim/grid';
import {
  FAR_SIDEWALK_COL,
  GATE_ROW,
  GROUND_MARGIN,
  groundRange,
  onBackEdge,
  standing,
  type Prop,
} from './backdrop';
import { depthAt, tileToWorld } from './iso';

/**
 * What stands round the street (docs/art-style.md, "Backdrop"): the graveyard fence and its gate
 * on the far sidewalk's back edge, street lamps, lone dead trees and the graves. Pure: the same
 * floor size always gives the same props. The rules came from the mock-up the user approved
 * (2026-12-14); this is now their only live copy.
 */

/** Packed sprites, each frame's anchor at the prop's foot. */
export const STREET_PROPS_SPRITE = 'street-props';
export const TREES_SPRITE = 'trees';
export const HEADSTONES_SPRITE = 'headstones';

/** The lamps along the far sidewalk (none on the near one: zombies walk there). */
const LAMP_ROWS = [-6, 1, 9];

/** Lone dead trees: where, and which of the three (every other one mirrored). */
const TREES: ReadonlyArray<{ tile: Tile; frame: string }> = [
  { tile: { col: -7, row: 1 }, frame: 'a-0' },
  { tile: { col: -10, row: 8 }, frame: 'b-mirror-0' },
  { tile: { col: -8, row: -4 }, frame: 'c-0' },
  { tile: { col: 8, row: 2 }, frame: 'a-mirror-0' },
  { tile: { col: 3, row: 10 }, frame: 'b-0' },
  { tile: { col: 10, row: 7 }, frame: 'c-mirror-0' },
];

/** The headstones' views: three stones, each from four sides. */
const STONE_FRAMES = ['a', 'b', 'c'].flatMap((stone) =>
  ['sw', 'se', 'ne', 'nw'].map((view) => `${stone}-${view}-0`),
);

/** The first column of graves, one clear of the fence. */
const FIRST_GRAVE_COL = FAR_SIDEWALK_COL - 2;

/** The fence along the far sidewalk's back edge, a gap left for the gate, which faces the door. */
function fence(floorSize: number): Prop[] {
  const onEdge = (frame: string, row: number) =>
    onBackEdge(STREET_PROPS_SPRITE, frame, { col: FAR_SIDEWALK_COL, row });
  return [
    ...groundRange(floorSize)
      .filter((row) => Math.abs(row - GATE_ROW) > 1)
      .map((row) => onEdge('fence-0', row)),
    onEdge('gate-0', GATE_ROW),
  ];
}

/** Trees, leaving out any on or next to the floor (it grows into their spots). */
function trees(floorSize: number): Prop[] {
  const clearOfFloor = ({ col, row }: Tile) =>
    col < -1 || row < -1 || col > floorSize || row > floorSize;
  return TREES.filter(({ tile }) => clearOfFloor(tile)).map(({ tile, frame }) =>
    standing(TREES_SPRITE, frame, tile),
  );
}

/**
 * Graves round a loose grid: a spot every 3rd column from FIRST_GRAVE_COL and every 3rd tile, each
 * column shifted one tile from the last, the rows only just showing. A grave sometimes moves one
 * tile off its row (1 in 2) or along it (1 in 2), and up to 8 px sideways and 3 px up or down.
 * About one spot in six is left empty, and none lands on the path, next to a tree, or on or beside
 * another grave.
 */
function graves(floorSize: number): Prop[] {
  const out: Prop[] = [];
  const rows = groundRange(floorSize);
  const nextToTree = (t: Tile) =>
    TREES.some(({ tile: s }) => Math.abs(s.col - t.col) <= 1 && Math.abs(s.row - t.row) <= 1);
  const touching = (t: Tile) => out.some((g) => tileDistance(g.tile, t) <= 1);
  /** 0 for odd bits, else -1 or +1. */
  const nudge = (bits: number) => (bits % 2 === 0 ? ((bits >>> 4) % 2) * 2 - 1 : 0);
  for (let col = FIRST_GRAVE_COL, k = 0; col >= -GROUND_MARGIN; col -= 3, k++) {
    for (const row of rows.filter((r) => (r - k) % 3 === 0)) {
      // The mock-up's hash: another one would move every grave from where the user approved it.
      const h = ((col * 92821) ^ (row * 68917)) >>> 0;
      if (h % 6 === 0) continue;
      const tile = {
        col: Math.min(FIRST_GRAVE_COL, col + nudge(h >>> 6)),
        row: row + nudge(h >>> 12),
      };
      if (tile.row === GATE_ROW || nextToTree(tile) || touching(tile)) continue;
      const centre = tileToWorld(tile);
      const foot = { x: centre.x + (h % 17) - 8, y: centre.y + ((h >>> 3) % 7) - 3 };
      const frame = STONE_FRAMES[(h >>> 4) % STONE_FRAMES.length] ?? 'a-sw-0';
      out.push({ sprite: HEADSTONES_SPRITE, frame, tile, foot, depth: depthAt(foot) });
    }
  }
  return out;
}

/** Every prop round a floor of this size. */
export function backdropProps(floorSize: number): Prop[] {
  const lamps = LAMP_ROWS.map((row) =>
    standing(STREET_PROPS_SPRITE, 'lamp-0', { col: FAR_SIDEWALK_COL, row }),
  );
  return [...fence(floorSize), ...lamps, ...trees(floorSize), ...graves(floorSize)];
}

/**
 * Whether a prop is across the road from the diner: nothing that moves or that the player places
 * can stand in front of it except zombies on the near sidewalk, which are nearer anyway, so it can
 * be drawn into the ground.
 */
export const acrossTheRoad = (prop: Prop): boolean => prop.tile.col <= FAR_SIDEWALK_COL;
