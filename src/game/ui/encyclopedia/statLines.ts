import { RECIPES } from '../../../sim/recipes';
import type { GameState } from '../../../sim/state';
import { mostCooked, totalCooked } from '../../../sim/stats';
import { formatCoins, formatPlayTime } from '../../format';
import type { Side } from '../bookcase/leaves';
import { COIN } from '../shelf/font';
import type { Rect } from '../shelf/pixels';
import type { ScrapbookLayout } from './layout';

/** What the Stats pages say, and where each line goes. No drawing. */

export interface StatLine {
  name: string;
  value: string;
  /** It is a part of the line over it. */
  part?: boolean;
  /** Its value has a line of its own: the longest dish leaves no room beside a name. */
  below?: boolean;
}

export interface StatPage {
  title: string;
  /** With a dashed line between them. */
  groups: readonly (readonly StatLine[])[];
}

const coins = (n: number): string => `${COIN}${formatCoins(Math.floor(n))}`;

export function statPages({
  stats,
  simTimeMs,
}: Pick<GameState, 'stats' | 'simTimeMs'>): readonly StatPage[] {
  const most = mostCooked(stats);
  return [
    {
      title: 'Money',
      groups: [
        [
          { name: 'Coins earned', value: coins(stats.coinsEarned) },
          { name: 'From tips', value: coins(stats.tips), part: true },
          { name: 'Biggest payment', value: coins(stats.biggestPayment) },
        ],
        [
          { name: 'Coins spent', value: coins(stats.coinsSpent) },
          { name: 'On dishes', value: coins(stats.spentOnDishes), part: true },
        ],
      ],
    },
    {
      title: 'Diner',
      groups: [
        [
          { name: 'Time played', value: formatPlayTime(simTimeMs) },
          { name: 'Zombies served', value: formatCoins(stats.zombiesServed) },
        ],
        [
          { name: 'Dishes cooked', value: formatCoins(totalCooked(stats)) },
          {
            name: 'Most cooked',
            value: most
              ? `${RECIPES[most.recipeId].name} (${formatCoins(most.times)})`
              : 'Nothing yet',
            below: true,
          },
          { name: 'Plates served', value: formatCoins(stats.platesServed) },
        ],
      ],
    },
  ];
}

/** The same for a screen reader, which has no use for the picture of a coin. */
export const statWords = (pages: readonly StatPage[]): string[] => [
  'Stats',
  ...pages.flatMap(({ title, groups }) => [
    title,
    ...groups.flat().map(({ name, value }) => `${name}: ${value.replace(COIN, '')}`),
  ]),
];

/** From the edge of the page to the lines, and how much further in a part of a line starts. */
const SIDE = 9;
export const INDENT = 9;
/** The room for a page's heading; for the second one on the single page of an upright window. */
const HEAD = 27;
const SECOND_HEAD = 23;
const ABOVE_SECOND = 3;
const FOOT = 5;
/** The room for a dashed line between groups. */
const RULE = 9;
/** The most from one line to the next, and to a value under its name. */
const PITCH = 20;
const PITCH_BELOW = 13;

export interface PlacedLine extends StatLine {
  x: number;
  y: number;
  /** Where a value of its own line goes. */
  valueY: number;
}

export interface StatPlaces {
  left: number;
  right: number;
  headings: { title: string; y: number }[];
  rules: number[];
  lines: PlacedLine[];
}

const rowsOf = ({ groups }: StatPage): number =>
  groups.flat().reduce((rows, { below }) => rows + (below ? 2 : 1), 0);

/**
 * Where the lines on one side of the book go: the first of `pages` on the left and the second on the
 * right, or both on the one page of an upright window. Lines are equally far apart on both.
 */
export function placeStats(
  { single }: Pick<ScrapbookLayout, 'single'>,
  pages: readonly StatPage[],
  side: Side,
  page: Rect,
): StatPlaces {
  const shown = single ? pages : side === 'left' ? pages.slice(0, 1) : pages.slice(1);
  const rows = pages.map(rowsOf);
  const most = single ? rows.reduce((sum, n) => sum + n, 0) : Math.max(...rows);
  const rules = shown.reduce((sum, { groups }) => sum + groups.length - 1, 0);
  const heads = HEAD + (shown.length - 1) * (ABOVE_SECOND + SECOND_HEAD);
  const pitch = Math.min(PITCH, Math.floor((page.h - heads - FOOT - RULE * rules) / most));
  const below = Math.min(pitch, PITCH_BELOW);
  const left = page.x + SIDE;
  const places: StatPlaces = {
    left,
    right: page.x + page.w - SIDE,
    headings: [],
    rules: [],
    lines: [],
  };
  let y = page.y;
  shown.forEach(({ title, groups }, k) => {
    if (k > 0) y += ABOVE_SECOND;
    places.headings.push({ title, y });
    y += k > 0 ? SECOND_HEAD : HEAD;
    groups.forEach((group, g) => {
      if (g > 0) {
        places.rules.push(y + 1);
        y += RULE;
      }
      for (const line of group) {
        const at = y + ((pitch - 9) >> 1);
        const drop = line.below ? below : 0;
        places.lines.push({
          ...line,
          x: left + (line.part ? INDENT : 0),
          y: at,
          valueY: at + drop,
        });
        y += pitch + drop;
      }
    });
  });
  return places;
}
