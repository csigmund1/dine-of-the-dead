import { describe, expect, it } from 'vitest';
import { DOOR_TILE } from './grid';
import { createInitialState } from './state';
import {
  STREET_REACH,
  isSidewalk,
  OUTSIDE_DOOR,
  sidewalkPath,
  streetEnds,
  streetRoute,
} from './street';
import { placeAnyway } from './testUtils';

const ends = streetEnds(createInitialState().floorSize);

describe('the street outside the door', () => {
  it('runs past the back-left wall, the door opening onto it', () => {
    expect(OUTSIDE_DOOR).toEqual({ col: DOOR_TILE.col - 1, row: DOOR_TILE.row });
  });

  it('ends at the edge of the ground, its SW end moving out as the floor grows', () => {
    expect(streetEnds(6).ne).toEqual({ col: -1, row: -STREET_REACH });
    expect(streetEnds(6).sw).toEqual({ col: -1, row: 5 + STREET_REACH });
    expect(streetEnds(8).ne).toEqual(streetEnds(6).ne);
    expect(streetEnds(8).sw).toEqual({ col: -1, row: 7 + STREET_REACH });
  });

  it('knows its sidewalk tiles', () => {
    expect(isSidewalk(OUTSIDE_DOOR)).toBe(true);
    expect(isSidewalk(ends.ne) && isSidewalk(ends.sw)).toBe(true);
    expect(isSidewalk({ col: -1, row: 2.5 })).toBe(false);
    expect(isSidewalk(DOOR_TILE)).toBe(false);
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
    expect(sidewalkPath(ends.ne, OUTSIDE_DOOR)).toHaveLength(OUTSIDE_DOOR.row - ends.ne.row);
  });

  it('routes between the sidewalk and the floor only through the door', () => {
    const state = createInitialState();
    const seat = { col: 1, row: 5 }; // just inside, beside the door
    const inward = streetRoute(state, { col: -1, row: 3 }, seat)!;
    expect(inward.slice(0, 3)).toEqual([{ col: -1, row: 4 }, OUTSIDE_DOOR, DOOR_TILE]);
    expect(inward.at(-1)).toEqual(seat);
    const outward = streetRoute(state, seat, ends.sw)!;
    expect(outward.slice(0, 2)).toEqual([DOOR_TILE, OUTSIDE_DOOR]);
    expect(outward.at(-1)).toEqual(ends.sw);
    expect(streetRoute(state, ends.ne, OUTSIDE_DOOR)).toHaveLength(OUTSIDE_DOOR.row - ends.ne.row);
  });

  it('finds no way in when the door is blocked from inside', () => {
    const state = createInitialState();
    state.workers = [];
    placeAnyway(state, 'chair', { col: 0, row: 4 });
    placeAnyway(state, 'chair', { col: 1, row: 5 });
    expect(streetRoute(state, OUTSIDE_DOOR, { col: 3, row: 3 })).toBeNull();
    expect(streetRoute(state, { col: 3, row: 3 }, ends.ne)).toBeNull();
  });
});
