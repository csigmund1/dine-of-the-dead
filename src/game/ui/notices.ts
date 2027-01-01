import { dishInfo, type DishId } from '../../sim/dishes';
import { hasFans } from '../../sim/hats';
import type { SimEvent } from '../../sim/ledger';
import { RECIPES, type RecipeId } from '../../sim/recipes';
import { formatDuration } from '../format';
import { zombieName } from '../zombieEntries';
import { questTitle } from './quests/questWords';

/** What a short notice says about something that happened, or null if it is shown another way. */
export function noticeOf(event: SimEvent): string | null {
  switch (event.kind) {
    case 'met':
      return `New zombie: ${zombieName(event.look)}`;
    case 'learned':
      return `New recipe: ${RECIPES[event.recipeId].name}`;
    case 'hat':
      return hatWords(event.recipeId, event.hats);
    case 'questDone':
      return `Quest done: ${questTitle(event.quest)}`;
    case 'sousChefCut':
      return cutWords(event.dish, event.savedMs);
    case 'paid':
    case 'levelUp':
      return null;
  }
}

export const cutWords = (dish: DishId, savedMs: number): string =>
  `The Sous-Chef cut ${formatDuration(savedMs)} off ${dishInfo(dish).name}.`;

/** A dish earned a chef hat: which one, and what it brings. */
function hatWords(id: RecipeId, hats: number): string {
  const { name } = RECIPES[id];
  if (hats === 1) return `Chef hat for ${name}: bigger pots`;
  if (hats === 2)
    return `2nd chef hat for ${name}: ${hasFans(id) ? 'its fans come more often' : 'it sells for more'}`;
  return `Golden chef hat for ${name}: it fills the meter faster`;
}
