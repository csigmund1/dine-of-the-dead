import { FixedStepClock, TICK_MS } from '../sim/clock';
import type { SimEvent } from '../sim/ledger';
import { catchUp } from '../sim/offline';
import { deserialize, serialize, type SaveStore } from '../sim/save';
import { createInitialState, runTicks, type GameState } from '../sim/state';

/**
 * Connects the pure sim to real time and storage. Contains no game rules and no Phaser.
 *
 * Time is read from the wall clock (`nowMs`, e.g. Date.now()), not from frame deltas: the browser
 * stops drawing frames in a background tab, and the time it was away is caught up with `catchUp`
 * on the next update rather than lost. A loaded game starts its clock at the save's timestamp, so
 * the time the page was closed is caught up the same way. The dev time scale applies to both.
 */
export class Session {
  readonly state: GameState;
  readonly clock: FixedStepClock;
  private readonly store: SaveStore;
  /** Wall-clock time of the last update (or of the save, so the first update catches up). */
  private lastMs: number;

  /** `seed` starts a new game's random sequence (ignored when a save is loaded). */
  constructor(store: SaveStore, nowMs: number, timeScale = 1, seed = nowMs) {
    this.store = store;
    this.clock = new FixedStepClock(timeScale);
    const save = deserialize(store.read());
    this.state = save?.state ?? createInitialState(seed);
    this.lastMs = Math.min(save?.savedAtMs ?? nowMs, nowMs);
  }

  /**
   * Called every frame with the wall-clock time. Returns the events of the ticks run (including,
   * after a long gap, an 'away' event with what happened meanwhile). `beforeLastTick` runs just
   * before the frame's last tick, if any tick runs: the drawing code remembers positions there to
   * draw movement smoothly between ticks.
   */
  update(nowMs: number, beforeLastTick?: () => void): SimEvent[] {
    const ticks = this.clock.advance(nowMs - this.lastMs);
    this.lastMs = Math.max(this.lastMs, nowMs);
    if (ticks === 0) return [];
    // Usually a few ticks; after a long gap catchUp keeps this from running every one of them.
    const events = catchUp(this.state, (ticks - 1) * TICK_MS);
    beforeLastTick?.();
    events.push(...runTicks(this.state, 1));
    return events;
  }

  save(nowMs: number): void {
    this.store.write(serialize(this.state, nowMs));
  }
}
