import { describe, expect, it } from 'vitest';
import { dishInfo } from '../../../sim/dishes';
import { ZOMBIE_ENTRIES } from '../../zombieEntries';
import { textWidth, wrapText } from '../shelf/font';
import type { Rect } from '../shelf/pixels';
import { caseLayout, coverRect } from '../bookcase/layout';
import { detailLines } from './details';
import {
  captionOf,
  NUMBER_ROOM,
  pageRect,
  photoPlaces,
  photosPerSpread,
  RETURN_ROOM,
  scrapbookLayout,
  startOf,
  TABS,
} from './layout';

const WINDOWS = [
  [1280, 720],
  [1440, 900],
  [1920, 1080],
  [2560, 1440],
  [1024, 768],
  [844, 390],
  [932, 430],
  [667, 375],
  [390, 844],
  [430, 932],
  [375, 667],
  [360, 640],
  [768, 1024],
  [1024, 1366],
] as const;

const overlap = (a: Rect, b: Rect): boolean =>
  a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
/** A photo's name and 3 pixels of air at either end. */
function nameBox(i: number, cell: Rect, page: Rect): Rect {
  const w = textWidth(captionOf(ZOMBIE_ENTRIES[i]!.name, cell));
  const x = startOf(w, cell.x + cell.w / 2, page);
  expect(x + w).toBeLessThanOrEqual(page.x + page.w - 6);
  return { x: x - 1, y: cell.y + cell.h - 11, w: w + 3, h: 10 };
}
const GUESTS = ZOMBIE_ENTRIES.length;

describe.each(WINDOWS)('in a window of %d by %d', (width, height) => {
  const layout = scrapbookLayout(width, height);
  const { screen, scale, page, spine, top, rim, tabs, arrows, close, single } = layout;
  const sides = single ? (['right'] as const) : (['left', 'right'] as const);

  it('is all on the screen, the arrows and tabs too', () => {
    expect(spine + page.w + rim).toBeLessThanOrEqual(screen.w);
    if (!single) expect(spine - page.w - rim).toBeGreaterThanOrEqual(0);
    expect(top + page.h + rim).toBeLessThanOrEqual(screen.h);
    expect(arrows.left - arrows.w / 2 - 1).toBeGreaterThanOrEqual(-1);
    expect(arrows.right + arrows.w / 2 + 1).toBeLessThanOrEqual(screen.w + 1);
    expect(arrows.y + 26).toBeLessThanOrEqual(screen.h);
    expect(close.y + 13).toBeLessThanOrEqual(screen.h);
    expect(Math.min(...tabs.map(({ y }) => y - 2))).toBeGreaterThanOrEqual(0);
    const last = tabs.at(-1)!;
    expect(last.x + last.w).toBeLessThanOrEqual(single ? screen.w : close.x - 22);
  });

  it('is as large as the open cookbook, and in the same place', () => {
    const book = caseLayout(width, height);
    const cover = coverRect(book.open);
    expect({ scale, screen }).toEqual({ scale: book.scale, screen: book.screen });
    expect(Math.min(...tabs.map(({ y }) => y - 2))).toBe(cover.y);
    expect(spine + page.w + rim).toBe(cover.x + cover.w);
    if (!single) expect(spine - page.w - rim).toBe(cover.x);
    // Upright, the arrows and Close are under the pages.
    expect(single ? arrows.y + 26 : top + page.h + rim).toBe(cover.y + cover.h);
  });

  it('has tabs at least 38 px each way, with their names on them', () => {
    for (const [k, tab] of tabs.entries()) {
      expect((tab.w + 2) * scale).toBeGreaterThanOrEqual(38);
      expect((tab.h + 5) * scale).toBeGreaterThanOrEqual(38);
      expect(textWidth(TABS[k]!.name, true)).toBeLessThanOrEqual(tab.w - 4);
    }
  });

  it('holds every photo once, on its page, clear of the others and big enough to press', () => {
    const per = photosPerSpread(layout);
    const seen: number[] = [];
    for (let n = 0; n < Math.ceil(GUESTS / per); n++)
      for (const side of sides) {
        const on = pageRect(layout, side);
        const places = photoPlaces(layout, GUESTS, n, side, on);
        for (const { i, cell, card } of places) {
          seen.push(i);
          expect(Math.min(cell.w, cell.h) * scale).toBeGreaterThanOrEqual(38);
          expect(cell.x).toBeGreaterThanOrEqual(on.x);
          expect(cell.x + cell.w).toBeLessThanOrEqual(on.x + on.w);
          expect(cell.y + cell.h).toBeLessThanOrEqual(on.y + on.h - 11); // the page number
          expect(card.h - NUMBER_ROOM - 5).toBeGreaterThanOrEqual(20); // enough for a head
          for (const other of places)
            if (other.i !== i) {
              expect(overlap(card, other.card)).toBe(false);
              expect(overlap(nameBox(i, cell, on), nameBox(other.i, other.cell, on))).toBe(false);
            }
        }
      }
    expect(seen).toEqual(ZOMBIE_ENTRIES.map((_, i) => i));
  });

  it("keeps a zombie's words on its page", () => {
    const on = pageRect(layout, 'right');
    for (const { name, about, favorite } of ZOMBIE_ENTRIES) {
      const title = startOf(textWidth(name, true), on.x + on.w / 2, on, RETURN_ROOM);
      expect(title + textWidth(name, true)).toBeLessThanOrEqual(on.x + on.w - 6);
      const lines = detailLines(layout, on, about, dishInfo(favorite).name);
      expect(lines.foot).toBeLessThanOrEqual(on.y + on.h - 3);
      for (const line of wrapText(about, lines.width))
        expect(textWidth(line)).toBeLessThanOrEqual(lines.width);
      for (const line of lines.dish)
        expect(textWidth(line, true)).toBeLessThanOrEqual(lines.dishWidth);
      expect(lines.dish.length).toBeLessThanOrEqual(3);
    }
  });
});

it('shortens the name under a photo only where it is too wide', () => {
  const cell = { x: 0, y: 0, w: 69, h: 60 };
  expect(captionOf('The Wandering Chef', cell)).toBe('Wandering Chef');
  expect(captionOf('The Sous-Chef', cell)).toBe('The Sous-Chef');
  expect(captionOf('The Wandering Chef', { ...cell, w: 85 })).toBe('The Wandering Chef');
});
