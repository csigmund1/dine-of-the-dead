import { QUEST_SIZES, type QuestSize } from '../../../sim/quests';
import { clamp } from '../easing';
import type { Notice } from './status';

/** What the quest board is doing: coming down, each sheet, and what Digby is saying. No drawing. */

const OPEN_MS = 320;
/** A paid sheet shows its stamp, then drops off the board; the next is slapped on. */
const STAMP_MS = 700;
const DROP_MS = 420;
const SLAP_MS = 260;
/** When all three go up, each follows the one before by this much. */
const ONE_BY_ONE_MS = 140;
const LETTER_MS = 22;
const BLINK = { every: 4200, lasts: 120 };
const TALK_FRAME_MS = 110;

export type Face = 'still' | 'blink' | 'talk';

export interface Line {
  text: string;
  /** The last line of a part of the story: with it, that part has been told. */
  endsTelling?: boolean;
}

interface Sheet {
  doing: 'still' | 'stamped' | 'dropping' | 'arriving';
  ms: number;
  /** The quest that was on it, which is off the board already in the rules. */
  old: Notice | null;
  /** That quest was paid for: its stamp stays on while the sheet falls. */
  isPaid: boolean;
}

const atRest = (): Sheet => ({ doing: 'still', ms: 0, old: null, isPaid: false });

export class QuestMotion {
  isOpen = false;
  /** From 0, the diner, to 1, the board in its place. */
  shown = 0;
  lines: Line[] = [];
  at = 0;
  /** How many letters of the line have been said. */
  spoken = 0;
  private ms = 0;
  private sheets: Record<QuestSize, Sheet> = {
    small: atRest(),
    medium: atRest(),
    large: atRest(),
  };

  get isReady(): boolean {
    return this.isOpen && this.shown >= 1;
  }
  get line(): Line | undefined {
    return this.lines[this.at];
  }
  get hasMore(): boolean {
    return this.at < this.lines.length - 1;
  }
  /** How many parts of the story are waiting to be told after this line. */
  get untold(): number {
    return this.lines.slice(this.at + 1).filter(({ endsTelling }) => endsTelling).length;
  }

  show(): void {
    this.isOpen = true;
    this.shown = 0;
    for (const size of QUEST_SIZES) this.sheets[size] = atRest();
  }

  close(): void {
    this.isOpen = false;
    this.shown = 0;
  }

  // --- The sheets ---

  /** The quest on a sheet is over: paid for, or swapped. */
  leave(size: QuestSize, old: Notice, isPaid: boolean): void {
    this.sheets[size] = { doing: isPaid ? 'stamped' : 'dropping', ms: 0, old, isPaid };
  }

  /** All three go up, one after another. */
  putUpAll(): void {
    QUEST_SIZES.forEach((size, i) => {
      this.sheets[size] = { ...atRest(), doing: 'arriving', ms: -i * ONE_BY_ONE_MS };
    });
  }

  isStill = (size: QuestSize): boolean => this.sheets[size].doing === 'still';
  isStamped = (size: QuestSize): boolean => this.sheets[size].isPaid;
  /** The quest a sheet still shows after it has left the board. */
  oldOn = (size: QuestSize): Notice | null => this.sheets[size].old;

  /** How far down a sheet is from its place (`off` takes it out of sight), or up when negative. */
  offset(size: QuestSize, off: { down: number; up: number }): number {
    const { doing, ms } = this.sheets[size];
    if (doing === 'dropping') return Math.round((ms / DROP_MS) ** 2 * off.down);
    if (doing === 'arriving') return -Math.round((1 - clamp(ms / SLAP_MS)) ** 2 * off.up);
    return 0;
  }

  // --- Digby ---

  say(lines: Line[]): void {
    this.lines = lines;
    this.at = 0;
    this.spoken = 0;
  }
  /** Something more to say after this. */
  add(lines: Line[]): void {
    this.lines = [...this.lines, ...lines];
  }
  /** Says the rest of the line at once, or goes to the next one. Returns whether it is another. */
  next(): boolean {
    const length = this.line?.text.length ?? 0;
    if (this.spoken < length) {
      this.spoken = length;
      return false;
    }
    if (!this.hasMore) return false;
    this.at++;
    this.spoken = 0;
    return true;
  }

  get face(): Face {
    if (this.spoken < (this.line?.text.length ?? 0))
      return Math.floor(this.ms / TALK_FRAME_MS) % 2 ? 'talk' : 'still';
    return this.ms % BLINK.every > BLINK.every - BLINK.lasts ? 'blink' : 'still';
  }

  /** `still`: less motion was asked for, so everything is there at once. */
  step(ms: number, still: boolean): void {
    if (!this.isOpen) return;
    const pace = still ? Infinity : ms;
    this.shown = Math.min(1, this.shown + pace / OPEN_MS);
    this.ms = still ? 0 : this.ms + ms;
    this.spoken = Math.min(this.line?.text.length ?? 0, this.spoken + pace / LETTER_MS);
    for (const size of QUEST_SIZES) this.sheets[size] = stepped(this.sheets[size], ms, still);
  }
}

function stepped(sheet: Sheet, by: number, still: boolean): Sheet {
  if (sheet.doing === 'still') return sheet;
  if (still) return atRest();
  const ms = sheet.ms + by;
  if (sheet.doing === 'stamped' && ms >= STAMP_MS) return { ...sheet, doing: 'dropping', ms: 0 };
  if (sheet.doing === 'dropping' && ms >= DROP_MS) return { ...atRest(), doing: 'arriving' };
  if (sheet.doing === 'arriving' && ms >= SLAP_MS) return atRest();
  return { ...sheet, ms };
}
