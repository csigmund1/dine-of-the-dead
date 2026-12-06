import { ITEM_KINDS, type PlacedItem } from './items';
import type { GameState } from './state';

/** Bump whenever GameState's shape changes. Older saves are discarded (no migrations before release). */
export const SAVE_VERSION = 2;

/** What is written to storage. savedAtMs is real wall-clock time, used later for offline catch-up. */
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
    (['simTimeMs', 'coins', 'xp', 'brains'] as const).every((key) =>
      isNonNegativeNumber(value[key]),
    ) &&
    isPositiveInteger(value.floorSize) &&
    isPositiveInteger(value.nextItemId) &&
    Array.isArray(value.items) &&
    value.items.every(isPlacedItem)
  );
}

function isPlacedItem(value: unknown): value is PlacedItem {
  if (!isRecord(value) || !isRecord(value.tile)) return false;
  return (
    isPositiveInteger(value.id) &&
    (ITEM_KINDS as readonly unknown[]).includes(value.kind) &&
    Number.isInteger(value.tile.col) &&
    Number.isInteger(value.tile.row)
  );
}

function isPositiveInteger(value: unknown): value is number {
  return Number.isInteger(value) && (value as number) >= 1;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function isNonNegativeNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0;
}
