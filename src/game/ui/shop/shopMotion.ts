import { towards } from '../easing';
import { ANYTHING_ELSE, HELLO, type GoodId, type Part } from './goods';

/** What the shop is doing: opening, what lies open on the counter, what is being said. No drawing. */

/** What lies open over the counter: a part of the catalogue, the plan or the staff board. */
export type Sheet = Part | 'floor' | 'worker';
export type WayIn = 'doors' | 'slide';

const DOORS_MS = 950;
const SLIDE_MS = 340;
const SHEET_MS = 320;
const LETTER_MS = 18;
/** After paying, the red stamp can be read before the shop gives the diner back. */
export const STAMP_MS = 900;
/** Back in the shop this soon after buying, the doors stay out of the way. */
const NO_DOORS_MS = 20_000;
const COINS_MS = 90;
const BLINK = { every: 4300, lasts: 130 };
const TALK_FRAME_MS = 110;

export type Face = 'still' | 'blink' | 'talk';

export class ShopMotion {
  isOpen = false;
  /** From 0, the diner, to 1, all of the shop. */
  shown = 0;
  way: WayIn = 'doors';
  sheet: Sheet | null = null;
  /** The sheet as it is drawn, still there while it slides away. */
  drawnSheet: Sheet | null = null;
  sheetAt = 0;
  /** What is being said, and how many letters of it so far. */
  words = '';
  spoken = 0;
  /** The coins as they are counted down. */
  coins = 0;
  /** What was just paid for, and for how long. */
  sold: { id: GoodId; ms: number } | null = null;
  /** Time spent in or out of the shop, for the blinking and the doors. */
  ms = 0;
  private boughtAt = -Infinity;

  /** Whether it can be used: all of it is there, and nothing was just paid for. */
  get ready(): boolean {
    return this.isOpen && this.shown >= 1 && !this.sold;
  }
  /** Whether the sheet that lies open can be used. */
  get sheetReady(): boolean {
    return this.ready && this.sheet !== null && this.sheetAt >= 1;
  }

  show(coins: number): void {
    this.isOpen = true;
    this.way = this.ms - this.boughtAt < NO_DOORS_MS ? 'slide' : 'doors';
    this.shown = 0;
    this.closeSheetAtOnce();
    this.sold = null;
    this.coins = coins;
    this.say(HELLO);
  }

  close(): void {
    if (this.shown < 1) this.shown = 0; // the doors were still opening: just give the diner back
    this.isOpen = false;
    this.way = 'slide';
  }

  /** A press while the doors open: straight in. */
  hurry(): void {
    if (this.isOpen) this.shown = 1;
  }

  open(sheet: Sheet): void {
    this.sheet = sheet;
    this.drawnSheet = sheet;
  }
  backToCounter(): void {
    this.sheet = null;
  }

  say(words: string): void {
    this.words = words;
    this.spoken = 0;
  }
  /** The same thing said about how it is now (coins came in): it doesn't start over. */
  reword(words: string): void {
    if (words === this.words) return;
    const wasDone = this.spoken >= this.words.length;
    this.words = words;
    this.spoken = wasDone ? words.length : Math.min(this.spoken, words.length);
  }

  sell(id: GoodId): void {
    this.sold = { id, ms: 0 };
    this.boughtAt = this.ms;
  }
  /** Whether the stamp has been up long enough to leave. */
  get isDoneSelling(): boolean {
    return this.sold !== null && this.sold.ms >= STAMP_MS;
  }

  get face(): Face {
    if (this.shown >= 1 && this.spoken < this.words.length)
      return Math.floor(this.ms / TALK_FRAME_MS) % 2 ? 'talk' : 'still';
    return this.ms % BLINK.every < BLINK.lasts ? 'blink' : 'still';
  }

  /** `still`: less motion was asked for, so everything is there at once. */
  step(ms: number, coins: number, still: boolean): void {
    this.ms += ms;
    const pace = still ? Infinity : ms;
    const all = this.way === 'doors' ? DOORS_MS : SLIDE_MS;
    this.shown = towards(this.shown, this.isOpen ? 1 : 0, pace / all);
    this.sheetAt = towards(this.sheetAt, this.sheet ? 1 : 0, pace / SHEET_MS);
    if (this.drawnSheet && !this.sheet && this.sheetAt === 0) {
      this.drawnSheet = null;
      this.say(ANYTHING_ELSE);
      if (still) this.spoken = this.words.length;
    }
    if (this.shown >= 1) this.spoken = Math.min(this.words.length, this.spoken + pace / LETTER_MS);
    const left = coins - this.coins;
    this.coins =
      still || Math.abs(left) < 1 ? coins : this.coins + left * Math.min(1, ms / COINS_MS);
    if (this.sold) this.sold.ms = still ? STAMP_MS : this.sold.ms + ms;
  }

  private closeSheetAtOnce(): void {
    this.sheet = null;
    this.drawnSheet = null;
    this.sheetAt = 0;
  }
}
