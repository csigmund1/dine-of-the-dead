import { describe, expect, it } from 'vitest';
import { FURNITURE_SETS } from '../../../sim/items';
import type { BoardReason } from '../../../sim/shopBoard';
import { textWidth, wrapText } from '../shelf/font';
import type { Rect } from '../shelf/pixels';
import {
  ANYTHING_ELSE,
  boardAdvice,
  goodOf,
  goodsOf,
  HELLO,
  PART_KINDS,
  PARTS,
  pitch,
  soldWords,
  type Good,
} from './goods';
import {
  cardsOf,
  pageNames,
  pagesOf,
  sheetRect,
  shopLayout,
  SIZES,
  slipHeight,
  tabHeight,
  TAG_HEIGHT,
  type ShopLayout,
} from './layout';
import { noteLines } from './speech';
import { statusAt } from './testStatus';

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

const within = (inner: Rect, { w, h }: { w: number; h: number }): boolean =>
  inner.x >= 0 && inner.y >= 0 && inner.x + inner.w <= w && inner.y + inner.h <= h;
const inside = (inner: Rect, outer: Rect): boolean =>
  within({ ...inner, x: inner.x - outer.x, y: inner.y - outer.y }, outer);
const overlap = (a: Rect, b: Rect): boolean =>
  a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

/** The paper of a tag, as Tags draws it. */
const tagRect = (text: string, { x, y }: { x: number; y: number }, bold = false): Rect => {
  const w = textWidth(text, bold) + 10;
  return { x: Math.round(x - w / 2), y, w, h: TAG_HEIGHT };
};
const tagsOf = (layout: ShopLayout): Record<string, Rect> => ({
  board: tagRect('Have a look', layout.board.tag),
  staff: tagRect('Staff', layout.staff.tag),
  blueprint: tagRect('Bigger floor', layout.blueprint.tag),
  catalogue: tagRect('Catalogue', layout.catalogue.tag, true),
  close: tagRect('Close', layout.close),
});
/** What is drawn over the tags on the wall and the counter's front, or beside them. */
function thingsOf({ register, counter, coins }: ShopLayout): Rect[] {
  const { w, h } = SIZES.register;
  const stack = { x: coins.x - 22, y: coins.shelf - 25, w: 44, h: 38 };
  if (register === null) return [stack];
  return [stack, { x: register - w / 2, y: counter.front - 5 - h, w, h }];
}

describe.each(WINDOWS)('the shop in a window of %i by %i', (width, height) => {
  const layout = shopLayout(width, height);
  const { screen, scale, upright, note } = layout;

  it('fills the window at a whole number of pixels to one', () => {
    expect(Number.isInteger(scale)).toBe(true);
    expect(scale).toBeGreaterThanOrEqual(2);
    expect(screen.w * scale).toBeGreaterThanOrEqual(width);
    expect(screen.h * scale).toBeGreaterThanOrEqual(height);
  });

  it('has everything on screen, and no tag under something else', () => {
    const tags = Object.entries(tagsOf(layout));
    for (const { rect } of [layout.board, layout.staff, layout.blueprint, layout.catalogue])
      expect(within(rect, screen)).toBe(true);
    expect(within(note, screen)).toBe(true);
    for (const [name, tag] of tags) {
      expect(within(tag, screen), name).toBe(true);
      for (const thing of [...thingsOf(layout), note])
        expect(overlap(tag, thing), name).toBe(false);
      for (const [other, rect] of tags)
        if (other !== name) expect(overlap(tag, rect), `${name} and ${other}`).toBe(false);
    }
    for (const thing of thingsOf(layout)) expect(overlap(thing, note)).toBe(false);
    expect(overlap(layout.board.rect, layout.staff.rect)).toBe(false);
  });

  it("has room for all of the merchant's greetings on his note", () => {
    const { w, most } = noteLines(layout);
    for (const words of [HELLO, ANYTHING_ELSE])
      expect(wrapText(words, w).length, words).toBeLessThanOrEqual(most);
  });

  /** Every way it can be said of a thing that it can or can't be bought, and why he suggests it. */
  const said = (good: Good): string[] => {
    const reasons: BoardReason[] = ['fewCounters', 'fewStoves', 'fewSinks', 'moreGuests'];
    const advice = [
      ...reasons.map((reason) => boardAdvice({ kind: 'chair', reason, bareTables: 0 })),
      boardAdvice({ kind: 'chair', reason: 'tablesWithoutChairs', bareTables: 12 }),
    ];
    const results: Good['result'][] = ['ok', 'needsLevel', 'notEnoughCoins', 'noRoom'];
    const lines = results.flatMap((result) =>
      [undefined, ...(good.id === 'floor' || good.id === 'worker' ? [] : advice)].map((text) =>
        pitch({ ...good, result }, 0, text),
      ),
    );
    return [...lines, ...[0, 1, 2].map(soldWords)];
  };

  it.each(PARTS)('the %s pages fit, words and all', (part) => {
    const status = statusAt(1, 0);
    const kinds = PART_KINDS[part];
    const goods = kinds.flatMap((kind) => goodsOf(status, kind));
    const count = FURNITURE_SETS.length;
    const sheet = sheetRect(layout, part);
    const { cells, room, half } = pagesOf(sheet, count, upright);
    const tabs = tabHeight(layout);
    expect(within({ ...sheet, y: sheet.y - tabs, h: sheet.h + tabs }, screen)).toBe(true);
    expect(tabs * scale).toBeGreaterThanOrEqual(38);
    for (const cell of [...cells, room]) expect(inside(cell, sheet)).toBe(true);
    for (const cell of cells) expect(Math.min(cell.w, cell.h) * scale).toBeGreaterThanOrEqual(38);
    // The names of the pages stand in a row above the pictures, on the left page.
    const names = pageNames(sheet, kinds).map(({ rect }) => rect);
    names.forEach((rect, i) => {
      expect(inside(rect, { ...sheet, w: half - 2 })).toBe(true);
      expect((rect.w + 4) * scale).toBeGreaterThanOrEqual(38);
      for (const other of [...cells, ...names.slice(i + 1)])
        expect(overlap(rect, other)).toBe(false);
    });
    // A style's name fits under its picture, and beside how many you have.
    for (const { title, have } of goods) {
      for (const cell of cells) expect(textWidth(title), title).toBeLessThanOrEqual(cell.w);
      if (!upright)
        expect(textWidth(title, true) + 6 + textWidth(have)).toBeLessThanOrEqual(room.w);
    }
    // The words start under the name (and what you have, upright) and end above the Buy tag.
    const left = upright ? room.x + room.w + 6 : room.x;
    const w = upright ? sheet.x + sheet.w - 6 - left : room.w;
    const top = upright ? room.y + 24 : room.y + room.h + 18;
    const most = Math.floor((sheet.y + sheet.h - 21 - top + 1) / 10);
    for (const words of goods.flatMap(said))
      expect(wrapText(words, w).length, words).toBeLessThanOrEqual(most);
  });

  it('a page keeps its two rows when there are more styles', () => {
    const sheet = sheetRect(layout, 'kitchen');
    const [four, six] = [4, 6].map((count) => pagesOf(sheet, count, upright).cells);
    expect(new Set(six!.map(({ y, h }) => `${y} ${h}`))).toEqual(
      new Set(four!.map(({ y, h }) => `${y} ${h}`)),
    );
    for (const cell of six!) expect(inside(cell, sheet)).toBe(true);
  });

  it('the plan and the staff board fit, words and all', () => {
    const status = statusAt(1, 0);
    for (const id of ['floor', 'worker'] as const) {
      const sheet = sheetRect(layout, id);
      expect(within(sheet, screen)).toBe(true);
      const w = upright ? sheet.w - 16 : sheet.w - 72 - 90;
      for (const words of said(goodOf(status, id)))
        expect(wrapText(words, w).length, words).toBeLessThanOrEqual(upright ? 3 : 2);
    }
    const sheet = sheetRect(layout, 'worker');
    const area = { ...sheet, h: sheet.h - slipHeight(upright) };
    const { w, h, places } = cardsOf(area, 4, upright);
    for (const { x, y } of places) expect(inside({ x: x - w / 2, y, w, h }, area)).toBe(true);
    places.forEach((a, i) =>
      places.slice(i + 1).forEach((b) => {
        const card = (at: { x: number; y: number }) => ({ x: at.x - w / 2, y: at.y, w, h });
        expect(overlap(card(a), card(b))).toBe(false);
      }),
    );
  });
});

it('a phone held upright has no lamp or register, and a short one no sign either', () => {
  expect(shopLayout(390, 844)).toMatchObject({ lamp: null, register: null, sign: true });
  expect(shopLayout(375, 667)).toMatchObject({ sign: false });
  expect(shopLayout(1280, 720).register).not.toBeNull();
});
