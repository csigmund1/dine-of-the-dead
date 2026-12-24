import { describe, expect, it } from 'vitest';
import { LOBES } from '../../../sim/skillNodes';
import {
  brainLayout,
  broughtIntoView,
  closer,
  further,
  held,
  lobeView,
  onScreen,
  showsCells,
  wholeView,
  zoomed,
} from './camera';
import { BRAIN_HALF, lobeNodes, placeOf } from './places';

const WINDOWS = [
  [1280, 720],
  [844, 390],
  [390, 844],
  [360, 640],
  [1024, 768],
  [768, 1024],
  [1920, 1080],
  [2560, 1440],
] as const;

describe.each(WINDOWS)('the brain in a window of %i by %i', (w, h) => {
  const layout = brainLayout(w, h);

  it('starts with all of it in sight, and only lights on it', () => {
    const view = wholeView(layout);
    const { screen } = layout;
    const corner = onScreen(layout, view, { x: -BRAIN_HALF.w, y: -BRAIN_HALF.h });
    const other = onScreen(layout, view, { x: BRAIN_HALF.w, y: BRAIN_HALF.h });
    expect(corner.x).toBeGreaterThan(0);
    expect(corner.y).toBeGreaterThan(0);
    expect(other.x).toBeLessThan(screen.w);
    expect(other.y).toBeLessThan(screen.h);
    expect(showsCells(layout, view)).toBe(false);
  });

  it('shows every node of a lobe clear of the label, each 38 px to press', () => {
    for (const lobe of LOBES) {
      const view = lobeView(layout, lobe);
      expect(showsCells(layout, view)).toBe(true);
      expect(view.zoom * 19 * layout.scale).toBeGreaterThanOrEqual(38);
      for (const id of lobeNodes(lobe)) {
        const { x, y } = onScreen(layout, view, placeOf(id));
        expect(x, id).toBeGreaterThan(5);
        expect(x, id).toBeLessThan(layout.screen.w - 5);
        expect(y, id).toBeGreaterThan(5);
        expect(y, id).toBeLessThan(layout.label.y - 5);
      }
    }
  });

  it('zooms in and out in steps, and ends on the whole brain', () => {
    const near = closer(layout, wholeView(layout));
    expect(showsCells(layout, near)).toBe(true);
    let view = closer(layout, closer(layout, near));
    for (let i = 0; i < 8; i++) view = further(layout, view);
    expect(view).toEqual(wholeView(layout));
  });
});

describe('moving the brain about', () => {
  const layout = brainLayout(1280, 720);
  const start = lobeView(layout, 'service');

  it('keeps what is under the pointer there', () => {
    const under = { x: 230, y: 90 };
    const place = (c: typeof start) => ({
      x: c.x + (under.x - layout.middle.x) / c.zoom,
      y: c.y + (under.y - layout.middle.y) / c.zoom,
    });
    const after = zoomed(layout, start, start.zoom * 1.6, under);
    expect(place(after).x).toBeCloseTo(place(start).x);
    expect(place(after).y).toBeCloseTo(place(start).y);
  });

  it('stops at the edge', () => {
    const far = held(layout, { x: 9999, y: -9999, zoom: 2 });
    expect(far.x).toBeLessThan(BRAIN_HALF.w);
    expect(far.y).toBeGreaterThan(-BRAIN_HALF.h);
  });

  it('moves only as far as it must to show a node', () => {
    expect(broughtIntoView(layout, start, 'service-1')).toEqual(start);
    const moved = broughtIntoView(layout, start, 'street-big');
    const { x, y } = onScreen(layout, moved, placeOf('street-big'));
    expect(x).toBeGreaterThanOrEqual(23);
    expect(y).toBeLessThanOrEqual(layout.label.y - 13);
  });
});
