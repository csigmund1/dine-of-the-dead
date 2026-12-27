import { LANDED, TURN_MS } from '../bookcase/pageBend';
import { clamp, towards } from '../easing';
import type { Spread, Spreads, Way } from './spreads';

/** What the scrapbook is doing: rising, swinging open, pages on their way over. No drawing. */

const MS = { rise: 260, sink: 200, open: 460, shut: 260 };
/** When several pages flip, each starts this long after the one before. */
const NEXT_PAGE_MS = 85;

/** Pages in the air. `path` is what the openings on the way show, both ends included. */
export interface Flight {
  path: readonly Spread[];
  way: Way;
  ms: number;
}

/** How far over page `k` of a flight is, from 0 to 1; it lies flat again from LANDED. */
export const turnedAt = ({ ms }: Pick<Flight, 'ms'>, k: number): number =>
  clamp((ms - k * NEXT_PAGE_MS) / TURN_MS);

export class ScrapbookMotion {
  isOpen = false;
  /** From 0, away, to 1, in front of the diner. */
  risen = 0;
  /** From 0, shut, to 1, lying open. */
  opened = 0;
  here: Spread = { kind: 'photos', n: 0 };
  flight: Flight | null = null;

  /** Whether any of it is on screen. */
  get isUp(): boolean {
    return this.isOpen || this.risen > 0;
  }
  /** Whether it lies open and can be used. */
  get ready(): boolean {
    return this.isOpen && this.risen >= 1 && this.opened >= 1;
  }

  /** Always from the first photos. */
  show(): void {
    this.isOpen = true;
    this.here = { kind: 'photos', n: 0 };
    this.flight = null;
  }

  /** Shows an opening without turning to it: the window changed. */
  moveTo(here: Spread): void {
    this.here = here;
    this.flight = null;
  }

  close(): void {
    this.isOpen = false;
    this.flight = null;
  }

  /** Turns to an opening; a turn still under way is over at once. `still` just shows it. */
  turnTo(to: Spread, spreads: Spreads, flip: boolean, still: boolean): void {
    if (!this.ready || JSON.stringify(to) === JSON.stringify(this.here)) return;
    const from = this.here;
    this.here = to;
    this.flight = still
      ? null
      : { path: spreads.path(from, to, flip), way: spreads.way(from, to), ms: 0 };
  }

  /** `still`: less motion was asked for, so every change is made at once. */
  step(ms: number, still: boolean): void {
    if (still) {
      this.risen = this.opened = this.isOpen ? 1 : 0;
      this.flight = null;
      return;
    }
    if (this.isOpen) {
      if (this.risen < 1) this.risen = towards(this.risen, 1, ms / MS.rise);
      else this.opened = towards(this.opened, 1, ms / MS.open);
    } else if (this.opened > 0) this.opened = towards(this.opened, 0, ms / MS.shut);
    else this.risen = towards(this.risen, 0, ms / MS.sink);
    const { flight } = this;
    if (!flight) return;
    flight.ms += ms;
    if (turnedAt(flight, flight.path.length - 2) >= LANDED) this.flight = null;
  }
}
