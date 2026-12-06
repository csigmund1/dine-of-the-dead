import { FixedStepClock } from '../sim/clock';
import type { SimEvent } from '../sim/ledger';
import { deserialize, serialize, type SaveStore } from '../sim/save';
import { createInitialState, runTicks, type GameState } from '../sim/state';

/** Connects the pure sim to real time and storage. Contains no game rules and no Phaser. */
export class Session {
  readonly state: GameState;
  readonly clock: FixedStepClock;
  private readonly store: SaveStore;

  /** `seed` starts a new game's random sequence (ignored when a save is loaded). */
  constructor(store: SaveStore, timeScale = 1, seed = Date.now()) {
    this.store = store;
    this.clock = new FixedStepClock(timeScale);
    this.state = deserialize(store.read())?.state ?? createInitialState(seed);
  }

  /** Called every frame with real elapsed milliseconds. Returns the events of the ticks run. */
  update(realDeltaMs: number): SimEvent[] {
    return runTicks(this.state, this.clock.advance(realDeltaMs));
  }

  save(nowMs: number): void {
    this.store.write(serialize(this.state, nowMs));
  }
}
