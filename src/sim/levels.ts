import { EXPANSIONS, SHOP, SHOP_KINDS } from './catalog';
import type { ItemKind } from './items';
import { BOOK_IDS, BOOKS, type BookId } from './books';
import type { GameState } from './state';

/**
 * The restaurant's level comes from its total XP. What a level costs grows quickly at first, so the
 * first ones go by fast, and then evenly: with quests, a later level takes about as long as the one
 * before (see "Progression" in docs/design.md).
 */
export const LEVEL_XP = { early: 40, later: 360 } as const;

/** The XP it takes to go from `level` to the next. */
const levelCost = (level: number): number =>
  Math.min(LEVEL_XP.early * level ** 2, LEVEL_XP.later * level);

/** Brains granted on reaching each new level, and the extra ones at every `every`th level. */
const BRAINS = { perLevel: 3, extra: 3, every: 5 } as const;

/** Brains granted on reaching `level`. */
export const brainsFor = (level: number): number =>
  BRAINS.perLevel + (level % BRAINS.every === 0 ? BRAINS.extra : 0);

/**
 * The level at which each worker slot opens: the 1st (the starting worker) at level 1, the 2nd at
 * level 2, and so on. Its length is the most workers a restaurant can have.
 */
export const STAFF_SLOT_LEVELS = [1, 2, 3, 5] as const;

/** Total XP needed to reach `level` (level 1 needs none). */
export function xpForLevel(level: number): number {
  let xp = 0;
  for (let l = 1; l < level; l++) xp += levelCost(l);
  return xp;
}

/** The level reached with `xp` total XP. */
export function levelForXp(xp: number): number {
  let level = 1;
  for (let left = xp - levelCost(1); left >= 0; left -= levelCost(level)) level++;
  return level;
}

/** XP still missing for the level after the one the XP reaches (granted or not yet). */
export const xpToNextLevel = (state: GameState): number =>
  xpForLevel(levelForXp(state.xp) + 1) - state.xp;

export interface LevelProgress {
  /** XP earned since the level began. */
  earned: number;
  /** XP the level takes in all. */
  needed: number;
}

/** How far the restaurant is through its level. */
export function levelProgress({ xp, level }: Pick<GameState, 'xp' | 'level'>): LevelProgress {
  const start = xpForLevel(level);
  const needed = xpForLevel(level + 1) - start;
  // A new level is granted at the end of a tick, so the XP can be past this one for a moment.
  return { earned: Math.min(needed, Math.max(0, xp - start)), needed };
}

/** What reaching a level brings. */
export interface Unlocks {
  brains: number;
  /** Cookbooks that go on sale at this level. */
  books: BookId[];
  /** Items the shop starts selling at this level. */
  items: ItemKind[];
  /** Whether a bigger floor goes on sale at this level. */
  expansion: boolean;
  /** Whether one more worker can be hired from this level on. */
  staffSlot: boolean;
}

/** What reaching `level` brings. */
export function unlocksAt(level: number): Unlocks {
  return {
    brains: brainsFor(level),
    books: BOOK_IDS.filter((id) => BOOKS[id].level === level),
    items: SHOP_KINDS.filter((kind) => SHOP[kind].level === level),
    expansion: EXPANSIONS.some((e) => e.level === level),
    staffSlot: (STAFF_SLOT_LEVELS as readonly number[]).includes(level),
  };
}
