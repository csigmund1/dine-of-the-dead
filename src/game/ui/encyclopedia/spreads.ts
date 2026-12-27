import type { Guest } from '../../guestBook';

/** The scrapbook's pages in order: the photos, two pages for each zombie, then stats and settings. */

/** What an opening of the book shows. A blank one is only seen while pages flip past. */
export type Spread =
  | { kind: 'photos'; n: number }
  | { kind: 'guest'; i: number }
  | { kind: 'stats' | 'settings' | 'blank' };

export type Tab = 'zombies' | 'stats' | 'settings';
export type Way = 1 | -1;

/** The fewest and the most pages that turn on the way to a zombie or back. */
const FLIPS = { min: 3, max: 6 };

const same = (a: Spread, b: Spread): boolean => JSON.stringify(a) === JSON.stringify(b);

export const tabOf = ({ kind }: Spread): Tab =>
  kind === 'stats' || kind === 'settings' ? kind : 'zombies';

/** The pages the arrows go through. */
const isLeafed = (spread: Spread | undefined): spread is Spread =>
  spread?.kind === 'photos' || spread?.kind === 'guest';

export class Spreads {
  readonly all: readonly Spread[];
  /** How many openings the photos take. */
  readonly photos: number;

  constructor(
    guests: number,
    readonly perSpread: number,
  ) {
    this.photos = Math.ceil(guests / perSpread);
    this.all = [
      ...Array.from({ length: this.photos }, (_, n) => ({ kind: 'photos', n }) as const),
      ...Array.from({ length: guests }, (_, i) => ({ kind: 'guest', i }) as const),
      { kind: 'stats' },
      { kind: 'settings' },
    ];
  }

  private at = (spread: Spread): number => this.all.findIndex((other) => same(other, spread));

  /** The next or previous opening, or null at either end. The arrows run on from the photos to No. 1. */
  beside(spread: Spread, by: Way): Spread | null {
    const next = this.all[this.at(spread) + by];
    return isLeafed(spread) && isLeafed(next) ? next : null;
  }

  /** The photos a zombie's is among. */
  photosWith = (i: number): Spread => ({ kind: 'photos', n: Math.floor(i / this.perSpread) });

  /** The nearest opening there is: the photos take fewer in a taller window. */
  nearest(spread: Spread): Spread {
    return spread.kind === 'photos'
      ? { kind: 'photos', n: Math.min(spread.n, this.photos - 1) }
      : spread;
  }

  way = (from: Spread, to: Spread): Way => (this.at(to) > this.at(from) ? 1 : -1);

  /** The openings seen on the way: `flip` turns several pages, more of them the further it is. */
  path(from: Spread, to: Spread, flip: boolean): Spread[] {
    const start = this.at(from);
    const way = this.way(from, to);
    const far = Math.abs(this.at(to) - start);
    const turns = flip ? Math.max(FLIPS.min, Math.min(FLIPS.max, far)) : 1;
    return Array.from({ length: turns + 1 }, (_, k): Spread => {
      if (k === turns) return to;
      const step = far >= turns ? Math.round((far * k) / turns) : k;
      return (step < far && this.all[start + way * step]) || { kind: 'blank' };
    });
  }
}

/** "5 of 13 met". */
export const metWords = (guests: readonly Guest[]): string =>
  `${guests.filter(({ times }) => times > 0).length} of ${guests.length} met`;

export const photosWords = (n: number, spreads: Spreads): string =>
  `Page ${n + 1} of ${spreads.photos}`;
