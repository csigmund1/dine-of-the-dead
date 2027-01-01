import { TICK_MS } from './clock';
import { servedPerMinute, updateCustomers, type Customer } from './customers';
import { awardHats, type Hats } from './hats';
import { newFrenzy, updateFrenzy, type Frenzy } from './frenzy';
import { STARTING_FLOOR_SIZE } from './grid';
import type { GuestBook } from './guests';
import { placeItem, STARTING_LAYOUT, type PlacedItem } from './items';
import { reachLevels, type SimEvent } from './ledger';
import { updateJobs } from './jobs';
import { updateKitchen } from './kitchen';
import { STARTING_BOOKS, type BookId } from './books';
import { finishChallenges, openBook, type Challenges } from './challenges';
import { newQuestBoard, reportQuests, type QuestBoard } from './quests';
import type { RecipeId } from './recipes';
import type { SecretDishId } from './secretDishes';
import type { NodeId } from './skillNodes';
import { newStats, type LifetimeStats } from './stats';
import { createWorker, STARTING_WORKER_TILE, stepWorkers, type Worker } from './workers';
import type { CustomerKind } from './vips';

/** Everything that defines a game in progress. Must stay plain JSON-serializable data. */
export interface GameState {
  /** Total simulated time in ms since the game was created. */
  simTimeMs: number;
  coins: number;
  /** The part of a coin (0–1) left over from what zombies paid, added to the next payment. */
  coinFraction: number;
  xp: number;
  /** The level reached and granted so far (see reachLevels; it follows xp at the end of a tick). */
  level: number;
  /** Brains not spent yet. */
  brains: number;
  /** The skill tree nodes bought, in order. */
  ownedNodes: NodeId[];
  /** The floor is floorSize × floorSize tiles. */
  floorSize: number;
  items: PlacedItem[];
  nextItemId: number;
  workers: Worker[];
  /** The cookbooks bought (and the starting one). */
  ownedBooks: BookId[];
  /** Recipes learned from owned books, in the order learned. */
  knownRecipes: RecipeId[];
  /** Secret dishes the Wandering Chef has brought, in the order found (see secretDishes.ts). */
  discoveredDishes: SecretDishId[];
  customers: Customer[];
  nextCustomerId: number;
  /** Sim time from which the next customer may come in (if there is food and a free seat). */
  nextArrivalMs: number;
  /** Sim time at which the dinner bell was last rung, or null if it never was. */
  bellRungMs: number | null;
  stats: LifetimeStats;
  /** Who has been in, and how often (see guests.ts). */
  guests: GuestBook;
  /** Seeded random generator state (see random.ts). */
  rngState: number;
  /** How far the challenges for the owned books' other recipes are. */
  challenges: Challenges;
  /** The chef hats earned. */
  hats: Hats;
  /** When each zombie of the last few minutes was served (see RUSH_MS), oldest first. */
  servedAtMs: number[];
  /** The frenzy meter and its bubbles. */
  frenzy: Frenzy;
  quests: QuestBoard;
}

export const STARTING_COINS = 100;

/** `seed` starts the random sequence; the game passes a fresh one, tests a fixed one. */
export function createInitialState(seed = 1): GameState {
  const state = {
    simTimeMs: 0,
    coins: STARTING_COINS,
    coinFraction: 0,
    xp: 0,
    level: 1,
    brains: 0,
    ownedNodes: [],
    floorSize: STARTING_FLOOR_SIZE,
    items: [],
    nextItemId: 1,
    workers: [createWorker(1, STARTING_WORKER_TILE)],
    ownedBooks: [...STARTING_BOOKS],
    knownRecipes: [],
    challenges: {},
    hats: {},
    servedAtMs: [],
    discoveredDishes: [],
    customers: [],
    nextCustomerId: 1,
    nextArrivalMs: 0,
    bellRungMs: null,
    stats: newStats(),
    guests: {},
    frenzy: newFrenzy(),
    rngState: seed >>> 0,
  } as Omit<GameState, 'quests'> as GameState;
  for (const id of STARTING_BOOKS) openBook(state, id);
  for (const { kind, tile, facing } of STARTING_LAYOUT) {
    if (!placeItem(state, kind, tile, facing))
      throw new Error(`Starting layout blocked at ${kind}`);
  }
  state.quests = newQuestBoard(state, seed); // last: quests are drawn from what the diner can do
  return state;
}

/** Dev-mode changes to how the game runs: not part of the state, so never saved. */
export interface TickOptions {
  /** Every zombie that sets off is of this kind (see rollKind). */
  forcedKind?: CustomerKind | null;
}

/** Advances the game by one fixed tick. Returns what happened that the player should see. */
export function tick(state: GameState, { forcedKind }: TickOptions = {}): SimEvent[] {
  const events: SimEvent[] = [];
  state.simTimeMs += TICK_MS;
  stepWorkers(state);
  updateKitchen(state);
  updateJobs(state);
  updateCustomers(state, events, forcedKind);
  updateFrenzy(state, servedPerMinute(state));
  finishChallenges(state, events);
  awardHats(state, events);
  reportQuests(state, events);
  reachLevels(state, events);
  return events;
}

export function runTicks(state: GameState, count: number, options?: TickOptions): SimEvent[] {
  const events: SimEvent[] = [];
  for (let i = 0; i < count; i++) events.push(...tick(state, options));
  return events;
}
