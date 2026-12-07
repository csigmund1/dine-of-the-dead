import { TICK_MS } from './clock';
import { ARRIVAL_GAP_MS, arrivalSpeedup, seats, SERVE_XP } from './customers';
import { isDone, stations, stockedCounters, takeServings } from './kitchen';
import { addCoins, gainXp, reachLevels, type SimEvent } from './ledger';
import { RECIPES } from './recipes';
import { runTicks, tick, type GameState } from './state';

/**
 * Catching up on time the game was not running: the page was closed, or the tab was in the
 * background. A short gap is simulated tick by tick. A long one is not (8 hours would be 288,000
 * ticks): the restaurant winds down tick by tick with the door closed, then a simple model covers
 * the rest. Cooking carries on and finished dishes wait on their stoves; the food already on the
 * counters is sold at a steady rate set by seats, workers and the level, at the base price (no
 * tips). Once the counters are empty the restaurant is closed. Nothing is lost.
 */

/** Gaps up to this long are simulated tick by tick, exactly as if the game had been open. */
export const EXACT_CATCH_UP_MS = 2 * 60_000;
/**
 * The first part of a longer gap, at most this long, is still simulated tick by tick but with the
 * door closed, so the zombies inside finish (or give up) and leave and the workers put down what
 * they carry. It ends early once everyone has.
 */
export const WIND_DOWN_MS = 2 * 60_000;
/** Offline, each seat feeds one zombie per this long (seated, served, eating, table cleared). */
export const OFFLINE_SEAT_MS = 30_000;
/** Offline, each worker serves one zombie (and clears its plate) per this long. */
export const OFFLINE_WORKER_MS = 15_000;

/** What happened while the player was away, for the summary shown on return. */
export interface AwaySummary {
  awayMs: number;
  /** Coins earned. */
  coins: number;
  /** Servings eaten. */
  servings: number;
  /** Dishes that finished cooking (they wait on their stations, or were taken to a counter). */
  dishes: number;
  xp: number;
  /** Whether the counters are empty now, so no one will come in until more food is cooked. */
  soldOut: boolean;
}

/**
 * Advances the game by `awayMs` of sim time (whole ticks; any remainder is dropped). Returns the
 * events the player should see: for a short gap those of every tick; for a long one the level-ups
 * and then an 'away' event with the summary.
 */
export function catchUp(state: GameState, awayMs: number): SimEvent[] {
  const ticks = Math.max(0, Math.floor(awayMs / TICK_MS));
  if (ticks * TICK_MS <= EXACT_CATCH_UP_MS) return runTicks(state, ticks);

  const endMs = state.simTimeMs + ticks * TICK_MS;
  const start = { coins: state.coins, xp: state.xp };
  const cookingAtStart = stillCooking(state);
  // Close the door until the player is back (later still if it was already closed for longer).
  state.nextArrivalMs = Math.max(state.nextArrivalMs, endMs);
  const windDown = windDownTicks(state);
  const restMs = endMs - state.simTimeMs;
  state.simTimeMs = endMs;
  cookAway(state, restMs);
  const servedAway = serveAway(state, restMs);
  reachLevels(state, windDown);

  const summary: AwaySummary = {
    awayMs: ticks * TICK_MS,
    coins: state.coins - start.coins,
    servings: windDown.filter((e) => e.kind === 'paid').length + servedAway,
    dishes: cookingAtStart - stillCooking(state), // no dish can be started while away
    xp: state.xp - start.xp,
    soldOut: stockedCounters(state).length === 0,
  };
  // Payments are shown over the zombie who paid, and those are gone: only level-ups are kept.
  return [...windDown.filter((e) => e.kind === 'levelUp'), { kind: 'away', summary }];
}

/** Runs ticks (at most WIND_DOWN_MS of them) until no zombie is inside and no worker carries anything. */
function windDownTicks(state: GameState): SimEvent[] {
  const events: SimEvent[] = [];
  const settled = (): boolean =>
    state.customers.length === 0 && state.workers.every((w) => !w.carrying);
  for (let ms = 0; ms < WIND_DOWN_MS && !settled(); ms += TICK_MS) events.push(...tick(state));
  return events;
}

/** How many stations have a dish that is not done yet. */
const stillCooking = (state: GameState): number =>
  stations(state).filter((s) => s.job && !isDone(s.job)).length;

/** Every dish on a station cooks for `ms` more, with or without a worker beside it. */
function cookAway(state: GameState, ms: number): void {
  for (const { job } of stations(state)) {
    if (!job || isDone(job)) continue;
    job.remainingMs = Math.max(0, job.remainingMs - ms);
    if (isDone(job)) gainXp(state, RECIPES[job.recipeId].xp);
  }
}

/** Sells food off the counters (first by id) for `ms` at the offline rate; returns the servings. */
function serveAway(state: GameState, ms: number): number {
  let left = Math.floor(offlineServingsPerMs(state) * ms);
  let served = 0;
  for (const counter of stockedCounters(state)) {
    const { recipeId } = counter.dish;
    const taken = takeServings(counter, left);
    addCoins(state, taken * RECIPES[recipeId].price);
    gainXp(state, taken * SERVE_XP);
    served += taken;
    left -= taken;
  }
  return served;
}

/**
 * How fast zombies are fed while the player is away: limited by the seats, the workers, and how
 * often zombies come at this level, whichever is slowest.
 */
export function offlineServingsPerMs(state: GameState): number {
  const meanArrivalGapMs = (ARRIVAL_GAP_MS.min + ARRIVAL_GAP_MS.max) / 2;
  return Math.min(
    seats(state).length / OFFLINE_SEAT_MS,
    state.workers.length / OFFLINE_WORKER_MS,
    arrivalSpeedup(state.level) / meanArrivalGapMs,
  );
}
