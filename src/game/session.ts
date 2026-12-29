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
}

/** Connects the pure sim to real time and storage. Contains no game rules and no Phaser. */
export class Session {
  readonly state: GameState;
  readonly clock: FixedStepClock;
  private readonly store: SaveStore;
  /** Dev mode's changes to how the game runs (browser tests set them too). */
  readonly options: TickOptions;
  private isOver = false;

  constructor(
    store: SaveStore,
    { timeScale = 1, seed = Date.now(), frenzy = false, ...options }: SessionOptions = {},
  ) {
    this.store = store;
    this.options = options;
    this.clock = new FixedStepClock(timeScale);
    this.state = deserialize(store.read())?.state ?? createInitialState(seed);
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

  /** Nothing is saved while a thrown-away diner is still on screen. */
  save(nowMs: number): void {
    if (this.isOver) return;
    this.store.write(serialize(this.state, nowMs));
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
