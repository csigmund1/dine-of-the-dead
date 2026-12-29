import { AWAY_FROM_MS, catchUp, happenedAway, type AwayReport } from '../sim/away';
import { FixedStepClock } from '../sim/clock';
import { newFrenzy } from '../sim/frenzy';
import type { SimEvent } from '../sim/ledger';
import { deserialize, serialize, type SaveStore } from '../sim/save';
import { createInitialState, runTicks, type GameState, type TickOptions } from '../sim/state';

export interface SessionOptions extends TickOptions {
  /** Clock speed multiplier. */
  timeScale?: number;
  /** Starts a new game's random sequence (ignored when a save is loaded). */
  seed?: number;
  /** Runs the prototype of the frenzy (see sim/frenzy.ts). */
  frenzy?: boolean;
  /** Real time now: the diner catches up with the time since it was saved. */
  nowMs?: number;
}

/** Connects the pure sim to real time and storage. Contains no game rules and no Phaser. */
export class Session {
  readonly state: GameState;
  readonly clock: FixedStepClock;
  private readonly store: SaveStore;
  /** Dev mode's changes to how the game runs (browser tests set them too). */
  readonly options: TickOptions;
  private isOver = false;
  /** The real time the diner has been played up to, once it follows the real clock. */
  private asOfMs: number | undefined;
  /** What happened while the player was away, until it is shown. */
  private report: AwayReport | null = null;

  constructor(
    store: SaveStore,
    { timeScale = 1, seed = Date.now(), frenzy = false, nowMs, ...options }: SessionOptions = {},
  ) {
    this.store = store;
    this.options = options;
    this.clock = new FixedStepClock(timeScale);
    const saved = deserialize(store.read());
    this.state = saved?.state ?? createInitialState(seed);
    if (nowMs !== undefined) {
      this.asOfMs = saved?.savedAtMs;
      this.catchUpTo(nowMs);
    }
    if (frenzy) this.state.frenzy = newFrenzy();
  }

  /**
   * Called every frame with real elapsed milliseconds. Returns the events of the ticks run.
   * `beforeLastTick` runs just before the frame's last tick, if any tick runs: the drawing code
   * remembers positions there to draw movement smoothly between ticks.
   */
  update(realDeltaMs: number, beforeLastTick?: () => void): SimEvent[] {
    const ticks = this.clock.advance(realDeltaMs);
    if (ticks === 0) return [];
    const events = runTicks(this.state, ticks - 1, this.options);
    beforeLastTick?.();
    events.push(...runTicks(this.state, 1, this.options));
    return events;
  }

  /**
   * Called with the real time as the game opens and before every frame. After a longer gap (the game
   * was closed, its tab hidden or the computer asleep) the diner catches up with it.
   */
  catchUpTo(nowMs: number): void {
    const awayMs = nowMs - (this.asOfMs ?? nowMs);
    this.asOfMs = nowMs;
    if (awayMs < AWAY_FROM_MS) return;
    const report = catchUp(this.state, awayMs);
    if (happenedAway(report)) this.report = report;
  }

  /** What to tell the player about the time away, once. */
  takeReport(): AwayReport | null {
    const { report } = this;
    this.report = null;
    return report;
  }

  /**
   * Nothing is saved while a thrown-away diner is still on screen. A tab closed after hours hidden is
   * saved as of its last frame, so those hours are caught up with next time.
   */
  save(nowMs: number): void {
    if (this.isOver) return;
    this.store.write(serialize(this.state, this.asOfMs ?? nowMs));
  }

  /**
   * Throws the diner away: a new one is in the store, and opens when the page is loaded again. (A
   * preset keeps nothing, so there the player's own diner is left alone and the preset starts afresh.)
   */
  startOver(nowMs: number): void {
    this.store.write(serialize(createInitialState(nowMs), nowMs));
    this.isOver = true;
  }
}
