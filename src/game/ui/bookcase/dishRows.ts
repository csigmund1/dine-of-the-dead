import { RUSH_MS } from '../../../sim/challenges';
import type {
  ChallengeProgress,
  CookbookEntry,
  CookNowResult,
  SecretEntry,
} from '../../../sim/cookbook';
import { RECIPES } from '../../../sim/recipes';
import { formatCoins, formatDuration } from '../../format';
import { zombieName } from '../../zombieEntries';
import { COIN } from '../shelf/font';

/** One dish on a page: what is written beside its picture, and its Cook tag. */
export interface DishRow {
  id: string;
  /** Null for a secret dish, which has no picture yet. */
  picture: string | null;
  known: boolean;
  name: string;
  /** Up to two lines of numbers; for a locked recipe, what will teach it. */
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
  const { name, price, xp } = RECIPES[entry.id];
  if (!entry.known) return challengeRow(entry);
  const time = formatDuration(entry.cookMs);
  const earns = entry.servings * price;
  const why = cookBlocked(entry.cook);
  const note = why ?? 'Stove';
  return {
    id: entry.id,
    picture: entry.id,
    known: true,
    name,
    numbers: [
      `${time}   ${entry.servings} servings`,
      `Earns ${COIN}${formatCoins(earns)}, ${xp} XP`,
    ],
    note,
    warns: why !== null,
    cook: { cost: entry.cost, entry },
    spoken: `${name}. ${time}, ${entry.servings} servings. Earns ${earns} coins and ${xp} XP. ${note}.`,
  };
}

export function secretRow({ id, name, price, level, discovered }: SecretEntry): DishRow {
  if (!discovered) return lockedRow(id, null, [], `Recipe at Lv ${level}`);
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
const lockedRow = (
  id: string,
  picture: string | null,
  numbers: string[],
  note: string,
): DishRow => ({
  id,
  picture,
  known: false,
  name: '???',
  numbers,
  note,
  warns: true,
  cook: null,
  spoken: `${['???', ...numbers, note].join('. ').replace('Lv', 'level')}.`,
});

/** A locked recipe with what will teach it, and how far that is. */
function challengeRow({ id, challenge }: CookbookEntry): DishRow {
  if (!challenge) return lockedRow(id, id, [], 'Not in your books');
  const { goal, now } = challenge;
  return lockedRow(id, id, [goalWords(challenge)], `${now} of ${goal.count}`);
}

/** What a challenge asks. A dish or a zombie the player hasn't found yet keeps its name. */
export function goalWords({ goal, isNamed }: Omit<ChallengeProgress, 'now'>): string {
  switch (goal.kind) {
    case 'serve':
      return `Serve ${goal.count} ${isNamed ? RECIPES[goal.dish].name : '???'}`;
    case 'feed':
      return `Feed ${isNamed ? zombieName(goal.look) : '???'} ${goal.count} times`;
    case 'rush':
      return `Serve ${goal.count} zombies in ${RUSH_MS / 60_000} min`;
    case 'frenzies':
      return `Set off ${goal.count} frenzies`;
    case 'frenzyLasts':
      return `Keep a frenzy going for ${goal.count}s`;
  }
}

/** Why a dish can't be cooked now, or null if it can. */
export function cookBlocked(result: CookNowResult): string | null {
  switch (result) {
    case 'ok':
      return null;
    case 'noFreeStove':
      return 'No free stove';
    case 'notEnoughCoins':
      return 'Not enough coins';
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
