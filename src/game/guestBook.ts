import { dishInfo, isSecretDish, knowsDish, type DishId } from '../sim/dishes';
import type { GameState } from '../sim/state';
import { ZOMBIE_ENTRIES, type ZombieEntry } from './zombieEntries';

/** A zombie as the scrapbook shows it. One that has not been in keeps its words to itself there. */
export interface Guest extends Pick<ZombieEntry, 'id' | 'name' | 'about'> {
  /** How often it has come in; 0 is not met yet. */
  times: number;
  /** Met, and its pages not looked at yet. */
  isNew: boolean;
  /** Its favorite. `pictured` is false for a secret dish, which has no picture. */
  dish: { id: DishId; name: string; known: boolean; pictured: boolean };
}

/** Every zombie, in the order of its number. The sim counts who has been in (sim/guests.ts). */
export const guestsOf = (
  state: Pick<GameState, 'guests' | 'knownRecipes' | 'discoveredDishes'>,
): Guest[] =>
  ZOMBIE_ENTRIES.map(({ id, name, about, favorite }) => ({
    id,
    name,
    about,
    times: state.guests[id]?.visits ?? 0,
    isNew: state.guests[id]?.isNew ?? false,
    dish: {
      id: favorite,
      name: dishInfo(favorite).name,
      known: knowsDish(state, favorite),
      pictured: !isSecretDish(favorite),
    },
  }));
