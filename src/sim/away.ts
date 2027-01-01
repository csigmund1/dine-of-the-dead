import { countServings } from './challenges';
import { servedPerMinute, SERVE_XP } from './customers';
import { servingPrice } from './hats';
import {
  cook,
  isDone,
  simmers,
  stockCounter,
  stockedCounters,
  stoves,
  takeServings,
} from './kitchen';
import { earn, gainXp } from './ledger';
import { spareServings } from './orders';
import { countQuestServed } from './quests';
import { pickRandom } from './random';
import type { RecipeId } from './recipes';
import type { GameState } from './state';
import { countServed } from './stats';
import { findCounter } from './tasks';

/**
 * Catching up with the time the game was closed or its tab hidden (see "While you are away" in
 * docs/design.md). It is worked out a minute at a time rather than played: the cooks go on cooking,
 * finished pots go on the counters and the workers left over sell them at the base price, with no
 * tips, no specials, no VIPs and no frenzy. The zombies in the diner stay as they were, and so does
 * the food they ordered.
 */

/** Shorter gaps are not worth a word: the game just goes on. */
export const AWAY_FROM_MS = 60_000;

const STEP_MS = 60_000;
/** How many zombies a minute one worker with nothing else to do can serve, from measuring presets. */
export const SERVED_PER_WORKER = 5;

export interface AwayReport {
  awayMs: number;
  /** Dishes finished, in the order they were. */
  finished: RecipeId[];
  served: number;
  coins: number;
}

export const happenedAway = ({ finished, served }: AwayReport): boolean =>
  finished.length > 0 || served > 0;

export function catchUp(state: GameState, awayMs: number): AwayReport {
  const report: AwayReport = { awayMs, finished: [], served: 0, coins: 0 };
  state.servedAtMs = []; // no rush goes on over the time away
  /** Servings the workers could have sold but for a part of one. */
  let owed = 0;
  for (let left = awayMs; left > 0; left -= STEP_MS) {
    const ms = Math.min(STEP_MS, left);
    const cooks = cookOn(state, ms, report);
    clearStoves(state);
    if (!canSell(state)) {
      if (!stoves(state).some(({ job }) => job && !isDone(job))) break; // nothing more can happen
      owed = 0;
      continue;
    }
    const free = state.workers.length - cooks;
    const perMinute = Math.min(servedPerMinute(state), free * SERVED_PER_WORKER);
    owed += (perMinute * ms) / STEP_MS;
    for (; owed >= 1; owed--) if (!sellOne(state, report)) break;
  }
  return report;
}

/** Cooks for `ms`; returns how many workers stood at a stove. */
function cookOn(state: GameState, ms: number, report: AwayReport): number {
  const jobs = stoves(state).flatMap(({ job }) => (job && !isDone(job) ? [job] : []));
  // Those begun go first, as a worker stays with the dish it cooks.
  jobs.sort((a, b) => Number(b.remainingMs < b.totalMs) - Number(a.remainingMs < a.totalMs));
  let cooks = 0;
  for (const job of jobs) {
    if (!simmers(state, job)) {
      if (cooks >= state.workers.length) continue;
      cooks++;
    }
    cook(state, job, ms);
    if (isDone(job)) report.finished.push(job.recipeId);
  }
  return cooks;
}

/** Finished pots go on the counters that will take them. */
function clearStoves(state: GameState): void {
  for (const stove of stoves(state)) {
    const { job } = stove;
    if (!job || !isDone(job)) continue;
    const counter = findCounter(state, job.recipeId, null);
    if (!counter) continue;
    stockCounter(counter, { recipeId: job.recipeId, servings: job.servings });
    delete stove.job;
  }
}

const canSell = (state: GameState): boolean =>
  [...spareServings(state).values()].some((spare) => spare > 0);

/** One zombie buys a serving nobody ordered, of a dish picked at random. False if there is none. */
function sellOne(state: GameState, report: AwayReport): boolean {
  const spare = spareServings(state);
  const dish = pickRandom(
    state,
    [...spare].filter(([, n]) => n > 0).map(([id]) => id),
  );
  const counter = stockedCounters(state).find((c) => c.dish.recipeId === dish);
  if (!dish || !counter) return false;
  const before = state.coins;
  takeServings(counter);
  countServed(state, { order: dish, servings: 1 });
  countServings(state, dish, 1);
  countQuestServed(state, { order: dish, servings: 1 });
  gainXp(state, SERVE_XP);
  earn(state, [], { price: servingPrice(state, dish), tip: 0 }, 0);
  report.served++;
  report.coins += state.coins - before;
  return true;
}
