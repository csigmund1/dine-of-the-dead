import { SHOP } from '../../../sim/catalog';
import type { CookbookEntry, CookNowResult, SecretEntry } from '../../../sim/cookbook';
import type { StationKind } from '../../../sim/items';
import { RECIPES } from '../../../sim/recipes';
import { formatCoins, formatDuration } from '../../format';
import { COIN } from '../shelf/font';

/** One dish on a page: what is written beside its picture, and its Cook tag. */
export interface DishRow {
  id: string;
  /** Null for a secret dish, which has no picture yet. */
  picture: string | null;
  known: boolean;
  name: string;
  /** Up to two lines of numbers. */
  numbers: string[];
  /** Where it is cooked, or why it can't be now. */
  note: string;
  /** The note is a reason it can't be cooked. */
  warns: boolean;
  cook: { cost: number; entry: CookbookEntry } | null;
  /** The whole row for a screen reader. */
  spoken: string;
}

export function recipeRow(entry: CookbookEntry): DishRow {
  const { name, equipment, price, xp, level } = RECIPES[entry.id];
  if (!entry.known) return lockedRow(entry.id, entry.id, level);
  const time = formatDuration(entry.cookMs);
  const earns = entry.servings * price;
  const why = cookBlocked(entry.cook, equipment);
  const station = SHOP[equipment].name;
  return {
    id: entry.id,
    picture: entry.id,
    known: true,
    name,
    numbers: [
      `${time}   ${entry.servings} servings`,
      `Earns ${COIN}${formatCoins(earns)}, ${xp} XP`,
    ],
    note: why ?? station,
    warns: why !== null,
    cook: { cost: entry.cost, entry },
    spoken: `${name}. ${time}, ${entry.servings} servings. Earns ${earns} coins and ${xp} XP. ${why ?? station}.`,
  };
}

export function secretRow({ id, name, price, level, discovered }: SecretEntry): DishRow {
  if (!discovered) return lockedRow(id, null, level);
  return {
    id,
    picture: null,
    known: true,
    name,
    numbers: [`${COIN}${price} a serving`],
    note: 'From the Wandering Chef',
    warns: false,
    cook: null,
    spoken: `${name}. ${price} coins a serving. Brought by the Wandering Chef.`,
  };
}

/** A dish not learned yet keeps its name to itself. */
const lockedRow = (id: string, picture: string | null, level: number): DishRow => ({
  id,
  picture,
  known: false,
  name: '???',
  numbers: [],
  note: `Recipe at Lv ${level}`,
  warns: true,
  cook: null,
  spoken: `???. Recipe at level ${level}.`,
});

/** Why a dish can't be cooked now, or null if it can. */
export function cookBlocked(result: CookNowResult, equipment: StationKind): string | null {
  const station = SHOP[equipment].name.toLowerCase();
  switch (result) {
    case 'ok':
      return null;
    case 'noFreeStation':
      return `No free ${station}`;
    case 'notEnoughCoins':
      return 'Not enough coins';
    case 'wrongEquipment':
      return `Cooked in the ${station}`;
    case 'busy':
      return 'Already cooking';
    default:
      return 'Can’t cook this now';
  }
}

/** Dishes on one page, and on the two of a spread; an upright phone shows a spread as one page. */
export const PER_PAGE = 2;
export const PER_SPREAD = 2 * PER_PAGE;
export const spreadCount = (dishes: number): number => Math.max(1, Math.ceil(dishes / PER_SPREAD));
