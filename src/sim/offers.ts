import type { Check } from './check';
import type { Customer } from './customers';
import type { DishId } from './dishes';
import { cook, isDone, stoves, type CookJob } from './kitchen';
import type { SimEvent } from './ledger';
import { foodOnTheWay, spareServings } from './orders';
import { randomWhole } from './random';
import type { GameState } from './state';
import { GLUTTON_SERVINGS } from './vips';

/**
 * The VIPs the player can direct. A Sous-Chef helps with a dish of the player's choice while it is
 * seated; left alone it helps by itself as it goes. A Glutton can be told once what to eat, until
 * its food is on the way; how much it eats stays its own choice.
 */

/** How much cooking time a Sous-Chef takes off a dish. */
export const SOUS_CHEF_CUT_MS = 2 * 60 * 60_000;
/** The servings it can add to a pot instead, as a share of the pot, when only one dish is cooking. */
export const SOUS_CHEF_EXTRA = 0.25;

export type Choice =
  /** The Sous-Chef cuts `savesMs` off a dish. */
  | { kind: 'cut'; stoveId: number; dish: DishId; savesMs: number }
  /** The Sous-Chef adds servings to a pot. */
  | { kind: 'extra'; stoveId: number; dish: DishId; servings: number }
  /** The Glutton eats this. */
  | { kind: 'eat'; dish: DishId };

export interface Offer {
  customer: Customer;
  choices: Choice[];
}

/** The dishes cooking, the one with the most time left first. */
const cooking = (state: GameState): { stoveId: number; job: CookJob }[] =>
  stoves(state)
    .flatMap(({ id, job }) => (job && !isDone(job) ? [{ stoveId: id, job }] : []))
    .sort((a, b) => b.job.remainingMs - a.job.remainingMs);

function sousChefChoices(state: GameState): Choice[] {
  const jobs = cooking(state);
  const cuts = jobs.map(({ stoveId, job }): Choice => ({
    kind: 'cut',
    stoveId,
    dish: job.recipeId,
    savesMs: Math.min(SOUS_CHEF_CUT_MS, job.remainingMs),
  }));
  const [only] = jobs;
  if (!only || jobs.length > 1) return cuts;
  const servings = Math.ceil(only.job.servings * SOUS_CHEF_EXTRA);
  return [...cuts, { kind: 'extra', stoveId: only.stoveId, dish: only.job.recipeId, servings }];
}

/** What the Glutton could have: dishes with enough servings, its own order counted as spare. */
function gluttonDishes(state: GameState, glutton: Customer): Map<DishId, number> {
  const spare = spareServings(state);
  spare.set(glutton.order, (spare.get(glutton.order) ?? 0) + glutton.servings);
  return new Map([...spare].filter(([, servings]) => servings >= GLUTTON_SERVINGS.min));
}

function choicesOf(state: GameState, customer: Customer): Choice[] {
  if (!customer.offers) return [];
  if (customer.kind === 'sous-chef')
    return customer.stage === 'waiting' || customer.stage === 'eating'
      ? sousChefChoices(state)
      : [];
  const isComing = customer.stage === 'arriving' || customer.stage === 'waiting';
  if (customer.kind !== 'glutton' || !isComing || foodOnTheWay(state, customer)) return [];
  const dishes = [...gluttonDishes(state, customer).keys()];
  return dishes.length > 1 ? dishes.map((dish) => ({ kind: 'eat', dish })) : [];
}

/** The VIPs waiting to be told something, with what they can be told. */
export const offersNow = (state: GameState): Offer[] =>
  state.customers.flatMap((customer) => {
    const choices = choicesOf(state, customer);
    return choices.length > 0 ? [{ customer, choices }] : [];
  });

export type ChooseResult = 'ok' | 'gone';

const sameChoice = (a: Choice, b: Choice): boolean =>
  a.kind === 'eat' || b.kind === 'eat'
    ? a.kind === b.kind && a.dish === b.dish
    : a.kind === b.kind && a.stoveId === b.stoveId && a.dish === b.dish;

/** Whether a VIP can still be told this, or it is too late. */
export function chooseCheck(
  state: GameState,
  customerId: number,
  choice: Choice,
): Check<ChooseResult, { customer: Customer; choice: Choice }> {
  const customer = state.customers.find(({ id }) => id === customerId);
  // Time has passed since the player was shown the choice: what it gives is worked out again.
  const now = customer && choicesOf(state, customer).find((c) => sameChoice(c, choice));
  return customer && now ? { result: 'ok', customer, choice: now } : { result: 'gone' };
}

/** The player tells a VIP what to do. */
export function choose(state: GameState, customerId: number, wanted: Choice): ChooseResult {
  const check = chooseCheck(state, customerId, wanted);
  if (check.result !== 'ok') return check.result;
  const { customer, choice } = check;
  customer.offers = false;
  if (choice.kind !== 'eat') help(state, choice);
  else if (choice.dish !== customer.order) {
    const spare = gluttonDishes(state, customer).get(choice.dish) ?? 0;
    customer.order = choice.dish;
    customer.servings = Math.min(
      randomWhole(state, GLUTTON_SERVINGS.min, GLUTTON_SERVINGS.max),
      spare,
    );
  }
  return 'ok';
}

/** The Sous-Chef does one of its choices. */
function help(state: GameState, choice: Exclude<Choice, { kind: 'eat' }>): void {
  const job = stoves(state).find(({ id }) => id === choice.stoveId)?.job;
  if (!job) return;
  if (choice.kind === 'cut') cook(state, job, choice.savesMs);
  else job.servings += choice.servings;
}

/** A VIP leaves: a Sous-Chef nobody told anything takes time off the dish with the most left. */
export function helpUnasked(state: GameState, events: SimEvent[], customer: Customer): void {
  if (customer.kind !== 'sous-chef' || !customer.offers) return;
  customer.offers = false;
  const [longest] = sousChefChoices(state);
  if (longest?.kind !== 'cut') return;
  help(state, longest);
  events.push({ kind: 'sousChefCut', dish: longest.dish, savedMs: longest.savesMs });
}
