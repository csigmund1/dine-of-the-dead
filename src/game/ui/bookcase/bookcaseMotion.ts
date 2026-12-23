import type { ShelfBook } from '../../../sim/cookbook';
import { towards } from '../motion';
import type { Turn } from './openBook';
import { TURN_MS } from './pageBend';
import { UNWRAP_MS } from './parcelArt';

type Id = ShelfBook['id'];

/** How long each movement takes, in ms. */
const MS = {
  grow: 340,
  shrink: 240,
  takeOut: 420,
  putBack: 240,
  /** Putting it back when the bookcase closes. */
  hurryBack: 170,
  open: 460,
  hurryShut: 260,
  /** Before the first book comes out by itself. */
  pause: 160,
};
/** How far back in a book must be before the next one comes out. */
const OUT_OF_THE_WAY = 0.45;

/**
 * What the bookcase is doing: growing out of the HUD's shelf, a book on its way out or back, open,
 * or having a page turned. Times are real milliseconds; everything between is a fraction from 0 to
 * 1. With `still` (reduced motion) each change is made at once.
 */
export class BookcaseMotion {
  phase: 'closed' | 'case' | 'book' = 'closed';
  /** The bookcase: 0 is away, 1 is full size. */
  grown = 0;
  /** The chosen book: 0 is shut on its stand, 1 is open in front. */
  opened = 0;
  /** The book on the stand, or on its way there. */
  selected: Id | null = null;
  spread = 0;
  turn: Turn | null = null;
  /** The paper coming off a book just bought. */
  unwrapping: { id: Id; t: number } | null = null;
  /** How long the chosen book has been on the stand. */
  onStandMs = 0;
  private readonly out = new Map<Id, number>();
  /** The book used last comes out by itself the next time. */
  private last: Id | null = null;
  private waitedMs = 0;

  /** How far out of the row a book is: 0 is in its place, 1 is on the stand. */
  outOf(id: Id): number {
    return this.out.get(id) ?? 0;
  }

  /** Whether the bookcase is up and the player can choose. */
  get choosing(): boolean {
    return this.phase === 'case' && this.grown >= 1 && this.opened <= 0;
  }

  /** Whether the chosen book is on the stand, out of its paper. */
  get ready(): boolean {
    return this.choosing && !this.unwrapping && this.selected !== null && this.isOut(this.selected);
  }

  private isOut = (id: Id): boolean => this.outOf(id) >= 1;

  show(): void {
    if (this.phase !== 'closed') return;
    this.phase = 'case';
    this.waitedMs = 0;
  }

  close(): void {
    this.phase = 'closed';
    this.turn = null;
    this.unwrapping = null;
  }

  pick(id: Id): void {
    if (this.unwrapping) return;
    if (id !== this.selected) this.onStandMs = 0;
    this.selected = this.last = id;
  }

  openBook(): void {
    if (!this.ready) return;
    this.phase = 'book';
    this.spread = 0;
  }

  back(): void {
    if (this.phase === 'book') this.phase = 'case';
    this.turn = null;
  }

  /** Turns to the next page (1) or the last one (-1) of a book with `spreads` of them. */
  turnPage(by: 1 | -1, spreads: number, still: boolean): void {
    if (this.phase !== 'book' || this.opened < 1) return;
    if (this.turn) this.spread = this.turn.to; // pressed again: that one is over
    this.turn = null;
    const to = this.spread + by;
    if (to < 0 || to >= spreads) return;
    if (still) this.spread = to;
    else this.turn = { from: this.spread, to, t: 0 };
  }

  unwrap(id: Id): void {
    this.unwrapping = { id, t: 0 };
  }

  /** Moves everything on by `ms`; `books` are those in the bookcase, in order. */
  step(ms: number, books: readonly Id[], still: boolean): void {
    const go = (value: number, to: number, takes: number) =>
      towards(value, to, still ? Infinity : ms / takes);
    if (this.unwrapping) {
      this.unwrapping.t = go(this.unwrapping.t, 1, UNWRAP_MS);
      if (this.unwrapping.t >= 1) this.unwrapping = null;
    }
    if (this.turn) {
      this.turn.t = go(this.turn.t, 1, TURN_MS);
      if (this.turn.t >= 1) {
        this.spread = this.turn.to;
        this.turn = null;
      }
    }
    const chosen = this.selected;
    const wantOpen = this.phase === 'book' && chosen !== null && this.isOut(chosen);
    if (wantOpen) this.opened = go(this.opened, 1, MS.open);
    else if (this.phase !== 'book')
      this.opened = go(this.opened, 0, this.phase === 'closed' ? MS.hurryShut : MS.open);

    if (this.phase === 'closed') {
      if (this.opened > 0) return;
      for (const [id, out] of this.out) this.out.set(id, go(out, 0, MS.hurryBack));
      if ([...this.out.values()].some((out) => out > 0)) return;
      this.grown = go(this.grown, 0, MS.shrink);
      if (this.grown <= 0) this.selected = null;
      return;
    }
    this.grown = go(this.grown, 1, MS.grow);
    if (this.grown < 1) return;
    if (chosen === null) {
      this.waitedMs += ms;
      const first = this.last !== null && books.includes(this.last) ? this.last : books[0];
      if (first && (still || this.waitedMs > MS.pause)) this.pick(first);
      return;
    }
    const inTheWay = books.some((id) => id !== chosen && this.outOf(id) > OUT_OF_THE_WAY);
    for (const id of books) {
      if (id !== chosen) this.out.set(id, go(this.outOf(id), 0, MS.putBack));
      else if (!inTheWay || still) this.out.set(id, go(this.outOf(id), 1, MS.takeOut));
    }
    if (this.isOut(chosen)) this.onStandMs += ms;
  }
}
