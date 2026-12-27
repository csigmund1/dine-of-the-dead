import { describe, expect, it } from 'vitest';
import { SHOP_KINDS } from '../../../sim/catalog';
import { FURNITURE_SETS } from '../../../sim/items';
import type { ShopBoard } from '../../../sim/shopBoard';
import {
  boardAdvice,
  boardHeading,
  boughtNotice,
  buyName,
  floorOnSale,
  goodOf,
  goodsOf,
  hasPrice,
  PART_KINDS,
  PARTS,
  partOf,
  pickName,
  pitch,
  priceText,
  staffNote,
} from './goods';
import { statusAt } from './testStatus';

describe('the catalogue', () => {
  it('has a page for every kind the shop sells, once, in the part it says', () => {
    const all = PARTS.flatMap((part) => PART_KINDS[part]);
    expect([...all].sort()).toEqual([...SHOP_KINDS].sort());
    for (const kind of SHOP_KINDS) expect(PART_KINDS[partOf(kind)]).toContain(kind);
  });

  it('sells one kind of thing on a page, each style by itself', () => {
    const status = statusAt(3, 100);
    const tables = goodsOf(status, 'table');
    expect(tables.map(({ piece }) => piece)).toEqual(
      FURNITURE_SETS.map((set) => ({ kind: 'table', set })),
    );
    expect(tables.map(({ title }) => title)).toEqual([
      'Grimy',
      'High-class',
      'Midnight',
      'Retro diner',
    ]);
    expect(tables.map(({ have }) => have)).toEqual([
      'You have 2',
      'You have 0',
      'You have 0',
      'You have 0',
    ]);
    for (const table of tables) expect(goodOf(status, table.id)).toEqual(table);
  });

  it('shows a price, or the level it is for sale from, and says why it cannot be bought', () => {
    const poor = statusAt(2, 30);
    const [stove, sink, chair] = [
      goodOf(poor, 'stove-midnight'),
      goodOf(poor, 'sink-highclass'),
      goodOf(poor, 'chair-grimy'),
    ];
    expect([stove, sink, chair].map(priceText)).toEqual(['¢150', 'Level 3', '¢20']);
    expect([stove, sink, chair].map(hasPrice)).toEqual([true, false, true]);
    expect(pickName(sink, 30)).toBe('High-class sink, 100 coins, for sale from level 3');
    expect(buyName(stove, 30)).toBe('Buy Midnight stove for 150 coins, you need 120 more coins');
    expect(buyName(chair, 30)).toBe('Buy Grimy chair for 20 coins');
    expect(pitch(stove, 30)).toBe('Cooks every dish. You are 120 short.');
    expect(pitch(sink, 30)).toBe('Where dirty plates go. For sale from level 3.');
    expect(pitch(chair, 30)).toBe('A seat beside a table.');
    expect(pitch({ ...chair, result: 'noRoom' }, 30)).toBe(
      'A seat beside a table. No room on your floor.',
    );
  });
});

describe('the bigger floor and the staff', () => {
  it('the floor is on sale from its level, whatever the coins, until it is full size', () => {
    expect(floorOnSale(statusAt(2, 9000))).toBe(false);
    expect(floorOnSale(statusAt(3, 0))).toBe(true);
    const full = { ...statusAt(9, 9000), expansion: null, floorSize: 10 };
    expect(floorOnSale(full)).toBe(false);
    expect(goodOf(full, 'floor')).toMatchObject({ result: 'full', have: 'Yours is 10×10' });
    expect(priceText(goodOf(full, 'floor'))).toBe('Full');
  });

  it('the staff board says what the next worker costs, needs, or that there is no more', () => {
    expect(staffNote(statusAt(1, 100))).toBe('Next at level 2');
    expect(staffNote(statusAt(2, 0))).toBe('Hire one ¢50');
    const status = statusAt(9, 9000);
    const full = { ...status, workers: 4, hire: { ...status.hire, result: 'staffFull' as const } };
    expect(staffNote(full)).toBe('Everyone is here');
    expect(pitch(goodOf(full, 'worker'), 9000)).toContain('4 is the most you can have');
  });

  it('says what was bought', () => {
    const status = statusAt(3, 0);
    expect(boughtNotice(status, 'chair-retro')).toBe(
      'Retro diner chair bought. Drag it into place.',
    );
    expect(boughtNotice(status, 'floor')).toBe('Your floor is now 6×6.');
    expect(boughtNotice(status, 'worker')).toBe('Your new worker is at the door.');
  });
});

describe('the board on the wall', () => {
  const board = (reason: ShopBoard['reason'], bareTables = 0): ShopBoard => ({
    kind: 'chair',
    reason,
    bareTables,
  });
  it('says New in, or gives a reason', () => {
    expect(boardHeading(board('new'))).toBe('New in');
    expect(boardAdvice(board('new'))).toBeUndefined();
    expect(boardHeading(board('fewSinks'))).toBe('Mort says');
    expect(boardAdvice(board('tablesWithoutChairs', 1))).toBe('One table has no chair.');
    expect(boardAdvice(board('tablesWithoutChairs', 3))).toBe('3 tables have no chair.');
  });
});
