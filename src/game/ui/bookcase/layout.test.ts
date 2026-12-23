import { describe, expect, it } from 'vitest';
import { BOOK_HEIGHT, caseLayout, caseSize, CROWN, footOnShelf, footOnStand } from './layout';

/** All seven books, as thick as they are. */
const ALL = [28, 22, 20, 34, 27, 23, 37];
const SCREENS = {
  desktop: [1280, 720],
  large: [1920, 1080],
  laptop: [1440, 789],
  small: [1024, 600],
  sideways: [844, 390],
  'small sideways': [667, 375],
  upright: [390, 844],
  'small upright': [375, 667],
  tablet: [820, 1180],
} as const;

describe.each(Object.entries(SCREENS))('the bookcase on a %s screen', (_, [w, h]) => {
  const layout = caseLayout(w, h, ALL);

  it('is on the screen, books and all', () => {
    expect(layout.x).toBeGreaterThanOrEqual(5);
    expect(layout.x + layout.w).toBeLessThanOrEqual(layout.screen.w - 5);
    expect(layout.y).toBeGreaterThanOrEqual(0);
    expect(layout.y + layout.h).toBeLessThanOrEqual(layout.screen.h + 1);
    for (const book of layout.books) {
      expect(footOnShelf(book.shelf) - BOOK_HEIGHT).toBeGreaterThanOrEqual(layout.y + CROWN);
      expect(book.x).toBeGreaterThan(layout.x + layout.post);
      expect(book.x + book.w).toBeLessThan(layout.x + layout.w - layout.post);
    }
    const lowest = layout.shelves.at(-1)!;
    expect(footOnStand(lowest) - BOOK_HEIGHT).toBeGreaterThanOrEqual(layout.y + CROWN);
  });

  it('keeps most of every spine clear of the book on the stand', () => {
    const lowest = layout.shelves.at(-1)!;
    for (const book of layout.books)
      if (book.shelf === lowest)
        expect(Math.min(book.x + book.w, layout.standX - 49) - book.x).toBeGreaterThanOrEqual(20);
  });

  it('never moves or resizes with the number of books', () => {
    const { x, y, w: width, h: height, standX } = caseLayout(w, h, ALL.slice(0, 1));
    expect({ x, y, w: width, h: height, standX }).toEqual({
      x: layout.x,
      y: layout.y,
      w: layout.w,
      h: layout.h,
      standX: layout.standX,
    });
  });

  it('opens a book that fits, with room for its recipes', () => {
    const { open, screen, wide } = layout;
    expect(open.y).toBeGreaterThanOrEqual(6);
    expect(open.y + open.h).toBeLessThanOrEqual(screen.h - 6);
    expect(open.x + open.w).toBeLessThanOrEqual(screen.w - 4);
    expect(open.w / 2).toBeGreaterThanOrEqual(160);
    expect((open.h - 34) / (wide ? 2 : 4)).toBeGreaterThanOrEqual(56);
  });
});

describe('the bookcase', () => {
  it('is the size approved on each screen', () => {
    expect(caseSize(1280, 720)).toEqual({ width: 1068, height: 618 });
    expect(caseSize(844, 390)).toEqual({ width: 712, height: 390 });
    expect(caseSize(390, 844)).toEqual({ width: 386, height: 732 });
  });

  it('has one shelf when wide, and two when upright', () => {
    expect(caseLayout(1280, 720, ALL).shelves).toHaveLength(1);
    const upright = caseLayout(390, 844, ALL);
    expect(upright.books.map((b) => upright.shelves.indexOf(b.shelf))).toEqual([
      0, 0, 0, 0, 0, 1, 1,
    ]);
  });
});
