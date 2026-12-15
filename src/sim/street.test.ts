import { describe, expect, it } from 'vitest';
import { DOOR_TILE } from './grid';
import { createInitialState } from './state';
import {
  isSidewalk,
  isStreetEnd,
  OUTSIDE_DOOR,
  SIDEWALK_REACH,
  sidewalkPath,
  STREET_ENDS,
  streetRoute,
} from './street';
import { placeAnyway } from './testUtils';

describe('the street outside the door', () => {
  it('runs past the back-left wall, the door opening onto it', () => {
    expect(OUTSIDE_DOOR).toEqual({ col: DOOR_TILE.col - 1, row: DOOR_TILE.row });
    expect(STREET_ENDS.ne).toEqual({ col: -1, row: DOOR_TILE.row - SIDEWALK_REACH });
    expect(STREET_ENDS.sw).toEqual({ col: -1, row: DOOR_TILE.row + SIDEWALK_REACH });
  });

  it('knows its sidewalk tiles and its two ends', () => {
    expect(isSidewalk(OUTSIDE_DOOR)).toBe(true);
    expect(isSidewalk(STREET_ENDS.ne) && isSidewalk(STREET_ENDS.sw)).toBe(true);
    expect(isSidewalk({ col: -1, row: STREET_ENDS.sw.row + 1 })).toBe(false);
    expect(isSidewalk({ col: -1, row: 2.5 })).toBe(false);
    expect(isSidewalk(DOOR_TILE)).toBe(false);
    expect(isStreetEnd(STREET_ENDS.ne)).toBe(true);
    expect(isStreetEnd(OUTSIDE_DOOR)).toBe(false);
  });

  it('walks along the sidewalk either way, leaving out the start', () => {
    expect(sidewalkPath({ col: -1, row: 3 }, { col: -1, row: 5 })).toEqual([
      { col: -1, row: 4 },
      { col: -1, row: 5 },
    ]);
    expect(sidewalkPath({ col: -1, row: 5 }, { col: -1, row: 3 })).toEqual([
      { col: -1, row: 4 },
      { col: -1, row: 3 },
    ]);
    expect(sidewalkPath(OUTSIDE_DOOR, OUTSIDE_DOOR)).toEqual([]);
    expect(sidewalkPath(STREET_ENDS.ne, OUTSIDE_DOOR)).toHaveLength(SIDEWALK_REACH);
  });

  it('routes between the sidewalk and the floor only through the door', () => {
    const state = createInitialState();
    const seat = { col: 1, row: 5 }; // just inside, beside the door
    const inward = streetRoute(state, { col: -1, row: 3 }, seat)!;
    expect(inward.slice(0, 3)).toEqual([{ col: -1, row: 4 }, OUTSIDE_DOOR, DOOR_TILE]);
    expect(inward.at(-1)).toEqual(seat);
    const outward = streetRoute(state, seat, STREET_ENDS.sw)!;
    expect(outward.slice(0, 2)).toEqual([DOOR_TILE, OUTSIDE_DOOR]);
    expect(outward.at(-1)).toEqual(STREET_ENDS.sw);
    expect(streetRoute(state, STREET_ENDS.ne, OUTSIDE_DOOR)).toHaveLength(SIDEWALK_REACH);
  });

  it('finds no way in when the door is blocked from inside', () => {
    const state = createInitialState();
    state.workers = [];
    placeAnyway(state, 'chair', { col: 0, row: 4 });
    placeAnyway(state, 'chair', { col: 1, row: 5 });
    expect(streetRoute(state, OUTSIDE_DOOR, { col: 3, row: 3 })).toBeNull();
    expect(streetRoute(state, { col: 3, row: 3 }, STREET_ENDS.ne)).toBeNull();
  });
});
