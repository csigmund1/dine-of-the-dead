import { describe, expect, it } from 'vitest';
import { DOOR_TILE, tileDistance } from '../sim/grid';
import { OUTSIDE_DOOR, streetEnds } from '../sim/street';
import { FAR_SIDEWALK_COL, GATE_ROW, groundFrame, type Prop } from './backdrop';
import { acrossTheRoad, backdropProps } from './graveyard';

const ofSprite = (sprite: string, size = 6) =>
  backdropProps(size).filter((p) => p.sprite === sprite);
const streetProps = ofSprite('street-props');
const ofFrame = (frame: string) => streetProps.filter((p) => p.frame === frame);

describe('the street side of the graveyard', () => {
  it('fences the far sidewalk, leaving a gap for the gate opposite the door', () => {
    const fence = ofFrame('fence-0');
    expect(FAR_SIDEWALK_COL).toBe(OUTSIDE_DOOR.col - 3);
    expect(fence.every((p) => p.tile.col === FAR_SIDEWALK_COL)).toBe(true);
    const rows = fence.map((p) => p.tile.row);
    expect(rows).not.toContain(GATE_ROW - 1);
    expect(rows).not.toContain(GATE_ROW);
    expect(rows).not.toContain(GATE_ROW + 1);
    expect(rows.length).toBeGreaterThan(30);
    const [gate] = ofFrame('gate-0');
    expect(gate!.tile).toEqual({ col: FAR_SIDEWALK_COL, row: DOOR_TILE.row });
  });

  it('runs a dirt path from the gate into the graveyard', () => {
    for (const col of [FAR_SIDEWALK_COL - 1, FAR_SIDEWALK_COL - 6])
      expect(groundFrame({ col, row: GATE_ROW })).toBe('dirt-0');
    expect(groundFrame({ col: FAR_SIDEWALK_COL, row: GATE_ROW })).toBe('sidewalk-far-0');
  });

  it('puts the lamps on the far sidewalk, in front of the fence', () => {
    const lamps = ofFrame('lamp-0');
    expect(lamps).toHaveLength(3);
    for (const lamp of lamps) {
      expect(lamp.tile.col).toBe(FAR_SIDEWALK_COL);
      const fence = ofFrame('fence-0').find((p) => p.tile.row === lamp.tile.row)!;
      expect(lamp.depth).toBeGreaterThan(fence.depth);
    }
  });
});

describe('the graves', () => {
  const graves = ofSprite('headstones');

  it('fill the graveyard, clear of the fence, the path, the trees and each other', () => {
    expect(graves.length).toBeGreaterThan(40);
    const trees = ofSprite('trees');
    for (const [i, g] of graves.entries()) {
      expect(g.tile.col).toBeLessThanOrEqual(FAR_SIDEWALK_COL - 2);
      expect(g.tile.row).not.toBe(GATE_ROW);
      for (const t of trees) {
        const apart = Math.max(
          Math.abs(t.tile.col - g.tile.col),
          Math.abs(t.tile.row - g.tile.row),
        );
        expect(apart).toBeGreaterThan(1);
      }
      for (const other of graves.slice(i + 1)) {
        expect(tileDistance(other.tile, g.tile)).toBeGreaterThan(1);
      }
    }
  });

  it('use every headstone view and stand a little off their tile centres', () => {
    expect(new Set(graves.map((g) => g.frame)).size).toBe(12);
    expect(graves.some((g) => g.foot.x % 24 !== 0)).toBe(true);
  });

  it('stay where they are when the floor grows', () => {
    const key = (p: Prop) => `${p.frame}@${p.foot.x},${p.foot.y}`;
    const grown = new Set(backdropProps(10).map(key));
    expect(graves.filter((g) => g.tile.row < 20).every((g) => grown.has(key(g)))).toBe(true);
  });
});

describe('the trees', () => {
  it('stand round the diner but never on or next to the floor, which grows into their spots', () => {
    expect(ofSprite('trees')).toHaveLength(6);
    expect(ofSprite('trees', 10).length).toBeLessThan(6);
    for (const size of [6, 10]) {
      for (const { tile } of ofSprite('trees', size)) {
        expect(tile.col < -1 || tile.row < -1 || tile.col > size || tile.row > size).toBe(true);
      }
    }
  });
});

describe('what is drawn into the ground', () => {
  it('is everything but the trees by the diner', () => {
    const left = backdropProps(6).filter((p) => !acrossTheRoad(p));
    expect(left).toHaveLength(3);
    expect(left.every((p) => p.sprite === 'trees' && p.tile.col >= 0)).toBe(true);
  });

  it('is all behind where customers walk, so none of it can cover them', () => {
    for (const end of Object.values(streetEnds(6)))
      expect(end.col).toBeGreaterThan(FAR_SIDEWALK_COL);
  });
});
