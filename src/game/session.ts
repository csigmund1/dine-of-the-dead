import { FixedStepClock, TICK_MS } from '../sim/clock';
import type { SimEvent } from '../sim/ledger';
import { catchUp } from '../sim/offline';
import { deserialize, serialize, type SaveStore } from '../sim/save';
import { createInitialState, runTicks, type GameState } from '../sim/state';

/**
 * Connects the pure sim to real time and storage. Contains no game rules and no Phaser.
 *
 * Time is read from the wall clock (`nowMs`, e.g. Date.now()), not from frame deltas: the browser
 * stops drawing frames in a background tab, and the time it was away (or the page was closed,
 * from the save's timestamp) is caught up with `catchUp` rather than lost. The dev time scale
 * applies to that time too.
 */
export class Session {
  readonly state: GameState;
  readonly clock: FixedStepClock;
  private readonly store: SaveStore;
  /** Wall-clock time of the last update. */
  private lastMs: number;
  /** Events from catching up on load, handed out by the first update. */
  private pending: SimEvent[] = [];

  /** `seed` starts a new game's random sequence (ignored when a save is loaded). */
  constructor(store: SaveStore, nowMs: number, timeScale = 1, seed = nowMs) {
    this.store = store;
    this.clock = new FixedStepClock(timeScale);
    this.lastMs = nowMs;
    const save = deserialize(store.read());
    this.state = save?.state ?? createInitialState(seed);
    if (save) this.pending = catchUp(this.state, (nowMs - save.savedAtMs) * timeScale);
  }

  /**
   * Called every frame with the wall-clock time. Returns the events of the ticks run (including,
   * after a long gap, an 'away' event with what happened meanwhile). `beforeLastTick` runs just
   * before the frame's last tick, if any tick runs: the drawing code remembers positions there to
   * draw movement smoothly between ticks.
   */
  update(nowMs: number, beforeLastTick?: () => void): SimEvent[] {
    const ticks = this.clock.advance(nowMs - this.lastMs);
    this.lastMs = nowMs;
    const events = this.pending;
    this.pending = [];
    if (ticks === 0) return events;
    // Usually a few ticks; after a long gap catchUp keeps this from running every one of them.
    events.push(...catchUp(this.state, (ticks - 1) * TICK_MS));
    beforeLastTick?.();
    events.push(...runTicks(this.state, 1));
    return events;
  }

  save(nowMs: number): void {
    this.store.write(serialize(this.state, nowMs));
  }
}
