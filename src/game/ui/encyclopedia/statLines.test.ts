import { describe, expect, it } from 'vitest';
import { RECIPE_IDS } from '../../../sim/recipes';
import { newStats } from '../../../sim/stats';
import { textWidth } from '../shelf/font';
import { pageRect, scrapbookLayout } from './layout';
import { WINDOWS } from '../testWindows';
import { INDENT, placeStats, statPages, statWords, type StatPage } from './statLines';

const NEW = { stats: newStats(), simTimeMs: 0 };
const BUSY = {
  stats: {
    coinsEarned: 148_215,
    tips: 13_904.7,
    biggestPayment: 1040,
    coinsSpent: 128_270,
    spentOnDishes: 61_870,
    zombiesServed: 12_316,
    platesServed: 12_981,
    dishesCooked: { brainBurger: 224, fingerFries: 118 },
    dishesServed: {},
  },
  simTimeMs: 100_860_000,
};

describe('statWords', () => {
  it('says every stat, whole coins only', () => {
    expect(statWords(statPages(BUSY))).toEqual([
      'Stats',
      'Money',
      'Coins earned: 148,215',
      'From tips: 13,904',
      'Biggest payment: 1,040',
      'Coins spent: 128,270',
      'On dishes: 61,870',
      'Diner',
      'Time played: 1d 4h',
      'Zombies served: 12,316',
      'Dishes cooked: 342',
      'Most cooked: Brain Burger (224)',
      'Plates served: 12,981',
    ]);
  });

  it('has words for a diner that has cooked nothing', () => {
    expect(statWords(statPages(NEW))).toContain('Most cooked: Nothing yet');
  });
});

/** Each page that is on the screen, and what is where on it. */
function placed(width: number, height: number, pages: readonly StatPage[]) {
  const layout = scrapbookLayout(width, height);
  const sides = layout.single ? (['right'] as const) : (['left', 'right'] as const);
  return sides.map((side) => {
    const page = pageRect(layout, side);
    return { page, places: placeStats(layout, pages, side, page) };
  });
}

describe.each(WINDOWS)('the lines in a window of %i by %i', (width, height) => {
  it('show every stat once', () => {
    const names = placed(width, height, statPages(BUSY)).flatMap(({ places }) =>
      places.lines.map(({ name }) => name),
    );
    expect(names).toHaveLength(10);
    expect(new Set(names).size).toBe(10);
  });

  it('are all on the page, one under the other', () => {
    for (const { page, places } of placed(width, height, statPages(BUSY))) {
      const ys = places.lines.flatMap(({ y, valueY }) => (valueY === y ? [y] : [y, valueY]));
      ys.slice(1).forEach((y, k) => expect(y - ys[k]!).toBeGreaterThanOrEqual(9));
      expect(ys.at(-1)! + 9).toBeLessThanOrEqual(page.y + page.h);
    }
  });

  it('have room for large numbers and for every dish', () => {
    for (const recipe of RECIPE_IDS) {
      const stats = {
        ...BUSY.stats,
        coinsEarned: 98_765_432,
        coinsSpent: 98_765_432,
        dishesCooked: { [recipe]: 9999 },
      };
      for (const { places } of placed(width, height, statPages({ ...BUSY, stats })))
        for (const { name, value, part, below, x } of places.lines) {
          const words = below
            ? INDENT + textWidth(value)
            : x - places.left + textWidth(name) + 5 + textWidth(value, !part);
          expect(words, `${name} ${value}`).toBeLessThanOrEqual(places.right - places.left);
        }
    }
  });
});
