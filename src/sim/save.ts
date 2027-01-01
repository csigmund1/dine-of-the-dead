import { DIRECTION_NAMES } from './grid';
import { canFace, FURNITURE_SETS, ITEM_KINDS, type PlacedItem } from './items';
import { CHALLENGES } from './challenges';
import { BOOK_IDS } from './books';
import { BUBBLE_KINDS, type Frenzy } from './frenzy';
import type { GuestBook } from './guests';
import { LOOKS } from './looks';
import { DISH_IDS } from './dishes';
import { CHAPTERS, QUEST_KINDS, QUEST_SIZES, type QuestBoard } from './quests';
import { RECIPE_IDS } from './recipes';
import { SECRET_DISH_IDS } from './secretDishes';
import { NODE_IDS } from './skillNodes';
import type { GameState } from './state';
import { newStats, type LifetimeStats } from './stats';
import { HANDLING_KINDS, type Worker } from './workers';
import { CUSTOMER_STAGES, type Customer } from './customers';
import { CUSTOMER_KINDS } from './vips';

/** Bump whenever GameState's shape changes. Older saves are discarded (no migrations before release). */
export const SAVE_VERSION = 33;

/** What is written to storage. savedAtMs is real wall-clock time, so that the diner can catch up with the time since (away.ts). */
export interface SaveData {
  version: number;
  savedAtMs: number;
  state: GameState;
}

/** Where saves live. The browser uses localStorage; iOS can swap in another store later. */
export interface SaveStore {
  read(): string | null;
  write(data: string): void;
}

export function serialize(state: GameState, savedAtMs: number): string {
  const data: SaveData = { version: SAVE_VERSION, savedAtMs, state };
  return JSON.stringify(data);
}

/** Returns null for missing, corrupt or incompatible saves, so the caller starts a new game. */
export function deserialize(raw: string | null): SaveData | null {
  if (raw === null) return null;
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return null;
  }
  return isSaveData(data) ? data : null;
}

function isSaveData(value: unknown): value is SaveData {
  if (!isRecord(value)) return false;
  return (
    value.version === SAVE_VERSION &&
    isNonNegativeNumber(value.savedAtMs) &&
    isGameState(value.state)
  );
}

function isGameState(value: unknown): value is GameState {
  if (!isRecord(value)) return false;
  return (
    (['simTimeMs', 'coins', 'coinFraction', 'xp', 'brains', 'nextArrivalMs'] as const).every(
      (key) => isNonNegativeNumber(value[key]),
    ) &&
    isPositiveInteger(value.level) &&
    isPositiveInteger(value.floorSize) &&
    isPositiveInteger(value.nextItemId) &&
    Array.isArray(value.items) &&
    value.items.every(isPlacedItem) &&
    Array.isArray(value.workers) &&
    value.workers.every(isWorker) &&
    Array.isArray(value.ownedNodes) &&
    value.ownedNodes.every((n) => isOneOf(NODE_IDS, n)) &&
    Array.isArray(value.ownedBooks) &&
    value.ownedBooks.every((b) => isOneOf(BOOK_IDS, b)) &&
    Array.isArray(value.knownRecipes) &&
    value.knownRecipes.every((r) => isOneOf(RECIPE_IDS, r)) &&
    Array.isArray(value.discoveredDishes) &&
    value.discoveredDishes.every((d) => isOneOf(SECRET_DISH_IDS, d)) &&
    Array.isArray(value.customers) &&
    value.customers.every(isCustomer) &&
    isPositiveInteger(value.nextCustomerId) &&
    (value.bellRungMs === null || isNonNegativeNumber(value.bellRungMs)) &&
    isStats(value.stats) &&
    isGuestBook(value.guests) &&
    isFrenzy(value.frenzy) &&
    isTally(value.hats, RECIPE_IDS) &&
    isRecord(value.challenges) &&
    Object.entries(value.challenges).every(
      ([id, now]) => isOneOf(Object.keys(CHALLENGES), id) && isNonNegativeNumber(now),
    ) &&
    Array.isArray(value.servedAtMs) &&
    value.servedAtMs.every(isNonNegativeNumber) &&
    isQuestBoard(value.quests) &&
    isUint32(value.rngState)
  );
}

function isQuestBoard(value: unknown): value is QuestBoard {
  if (!isRecord(value)) return false;
  const { onBoard, chaptersDone, toTell } = value;
  return (
    isRecord(onBoard) &&
    QUEST_SIZES.every((size) => isQuest(onBoard[size])) &&
    isPositiveInteger(value.nextId) &&
    isNonNegativeNumber(chaptersDone) &&
    chaptersDone <= CHAPTERS.length &&
    Array.isArray(toTell) &&
    toTell.every(
      (telling) =>
        isRecord(telling) &&
        isChapter(telling.chapter) &&
        isOneOf(['before', 'after'], telling.part),
    ) &&
    isUint32(value.rngState)
  );
}

const isChapter = (value: unknown): boolean => isPositiveInteger(value) && value <= CHAPTERS.length;

function isQuest(value: unknown): boolean {
  return (
    isRecord(value) &&
    isPositiveInteger(value.id) &&
    isRecord(value.goal) &&
    isOneOf(QUEST_KINDS, value.goal.kind) &&
    (value.goal.kind !== 'dish' || isOneOf(RECIPE_IDS, value.goal.dish)) &&
    isPositiveInteger(value.need) &&
    isNonNegativeNumber(value.have) &&
    (value.chapter === null || isChapter(value.chapter)) &&
    typeof value.isReported === 'boolean'
  );
}

function isFrenzy(value: unknown): value is Frenzy {
  return (
    isRecord(value) &&
    (['meter', 'full', 'lastedMs', 'pops', 'combo'] as const).every((key) =>
      isNonNegativeNumber(value[key]),
    ) &&
    typeof value.isOn === 'boolean' &&
    isPositiveInteger(value.nextBubbleId) &&
    Array.isArray(value.bubbles) &&
    value.bubbles.every(
      (bubble) =>
        isRecord(bubble) &&
        isPositiveInteger(bubble.id) &&
        isPositiveInteger(bubble.customerId) &&
        isOneOf(BUBBLE_KINDS, bubble.kind) &&
        isNonNegativeNumber(bubble.ageMs),
    )
  );
}

function isGuestBook(value: unknown): value is GuestBook {
  return (
    isRecord(value) &&
    Object.entries(value).every(
      ([look, guest]) =>
        isOneOf(LOOKS, look) &&
        isRecord(guest) &&
        isPositiveInteger(guest.visits) &&
        isNonNegativeNumber(guest.fed) &&
        typeof guest.isNew === 'boolean',
    )
  );
}

/** Counts by id, where only what was counted has one. */
function isTally(value: unknown, ids: readonly string[]): boolean {
  return (
    isRecord(value) &&
    Object.entries(value).every(([id, count]) => isOneOf(ids, id) && isPositiveInteger(count))
  );
}

function isStats(value: unknown): value is LifetimeStats {
  if (!isRecord(value)) return false;
  return (
    Object.entries(newStats()).every(
      ([key, start]) => typeof start !== 'number' || isNonNegativeNumber(value[key]),
    ) &&
    isTally(value.dishesCooked, RECIPE_IDS) &&
    isTally(value.dishesServed, DISH_IDS)
  );
}

/** Position, path and facing: the parts every walker shares. */
function isWalker(value: Record<string, unknown>): boolean {
  return (
    isPositiveInteger(value.id) &&
    isRecord(value.pos) &&
    Number.isFinite(value.pos.col) &&
    Number.isFinite(value.pos.row) &&
    Array.isArray(value.path) &&
    value.path.every(isTile) &&
    isOneOf(DIRECTION_NAMES, value.facing)
  );
}

function isWorker(value: unknown): value is Worker {
  if (!isRecord(value)) return false;
  return (
    isWalker(value) &&
    (value.task === null || isTask(value.task)) &&
    (value.carrying === null || isCargo(value.carrying)) &&
    (value.handling === null || isHandling(value.handling))
  );
}

function isHandling(value: unknown): boolean {
  return (
    isRecord(value) && isOneOf(HANDLING_KINDS, value.kind) && isNonNegativeNumber(value.elapsedMs)
  );
}

function isCustomer(value: unknown): value is Customer {
  if (!isRecord(value)) return false;
  return (
    isWalker(value) &&
    isOneOf(CUSTOMER_KINDS, value.kind) &&
    isOneOf(LOOKS, value.look) &&
    isOneOf(CUSTOMER_STAGES, value.stage) &&
    isIdOrNull(value.chairId) &&
    isOneOf(DISH_IDS, value.order) &&
    isPositiveInteger(value.servings) &&
    isNonNegativeNumber(value.waitedMs) &&
    isNonNegativeNumber(value.eatingMs) &&
    isNonNegativeNumber(value.doorMs) &&
    (value.pot === null || isPot(value.pot)) &&
    isNonNegativeNumber(value.potWaitMs) &&
    typeof value.offers === 'boolean'
  );
}

function isPot(value: unknown): boolean {
  return (
    isRecord(value) && isOneOf(SECRET_DISH_IDS, value.dish) && isPositiveInteger(value.servings)
  );
}

function isCargo(value: unknown): boolean {
  if (!isRecord(value)) return false;
  switch (value.kind) {
    case 'pot':
      return isDish(value.dish);
    case 'serving':
      return isOneOf(DISH_IDS, value.recipeId) && isPositiveInteger(value.count);
    case 'plates':
      return isPositiveInteger(value.count);
    default:
      return false;
  }
}

function isTask(value: unknown): boolean {
  if (!isRecord(value)) return false;
  switch (value.kind) {
    case 'cook':
      return isPositiveInteger(value.stoveId);
    case 'deliver':
      return isPositiveInteger(value.stoveId) && isIdOrNull(value.counterId);
    case 'serve':
      return isPositiveInteger(value.customerId) && isIdOrNull(value.nextCustomerId);
    case 'clear':
      return (
        isPositiveInteger(value.tableId) &&
        isIdOrNull(value.sinkId) &&
        isNonNegativeNumber(value.tablesLeft)
      );
    default:
      return false;
  }
}

function isDish(value: unknown): boolean {
  return isRecord(value) && isOneOf(DISH_IDS, value.recipeId) && isPositiveInteger(value.servings);
}

function isCookJob(value: unknown): boolean {
  return (
    isRecord(value) &&
    isDish(value) &&
    isNonNegativeNumber(value.remainingMs) &&
    isNonNegativeNumber(value.totalMs) &&
    value.totalMs > 0
  );
}

function isTile(value: unknown): boolean {
  return isRecord(value) && Number.isInteger(value.col) && Number.isInteger(value.row);
}

function isPlacedItem(value: unknown): value is PlacedItem {
  if (
    !isRecord(value) ||
    !isPositiveInteger(value.id) ||
    !isTile(value.tile) ||
    !isOneOf(FURNITURE_SETS, value.set) ||
    !(isOneOf(ITEM_KINDS, value.kind) && canFace(value.kind, value.facing))
  ) {
    return false;
  }
  switch (value.kind) {
    case 'stove':
      return value.job === undefined || isCookJob(value.job);
    case 'counter':
      return value.dish === undefined || isDish(value.dish);
    case 'table':
      return Number.isInteger(value.dirtyPlates) && (value.dirtyPlates as number) >= 0;
    case 'chair':
    case 'sink':
      return true;
    default:
      return false;
  }
}

function isOneOf<T>(list: readonly T[], value: unknown): value is T {
  return (list as readonly unknown[]).includes(value);
}

function isPositiveInteger(value: unknown): value is number {
  return Number.isInteger(value) && (value as number) >= 1;
}

const isIdOrNull = (value: unknown): boolean => value === null || isPositiveInteger(value);

function isUint32(value: unknown): value is number {
  return Number.isInteger(value) && (value as number) >= 0 && (value as number) <= 0xffffffff;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function isNonNegativeNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0;
}
