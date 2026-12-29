import type { DishId } from '../sim/dishes';
import { FAVORITES } from '../sim/favorites';
import { ZOMBIE_SPRITES, type ZombieSprite } from './pose';

/** What the scrapbook says about a zombie. The rules know its favorite (sim/favorites.ts). */
export interface ZombieEntry {
  id: ZombieSprite;
  name: string;
  favorite: DishId;
  about: string;
}

const ENTRIES: Record<ZombieSprite, Omit<ZombieEntry, 'id' | 'favorite'>> = {
  zombie: {
    name: 'Plain Morty',
    about: 'Came in for a burger once and never really left.',
  },
  'zombie-blonde': {
    name: 'Rottina',
    about: 'Still waiting for a date who is very, very late.',
  },
  'zombie-cop': {
    name: 'Officer Rigor',
    about: 'Has the right to remain silent, but groans anyway.',
  },
  'zombie-dentist': {
    name: 'Dr. Molar',
    about: 'Says sweets are bad for you, then counts your teeth.',
  },
  'zombie-pirate': {
    name: 'Captain Gangrene',
    about: 'Lost a hand, a leg and an eye, but never the parrot.',
  },
  'zombie-astronaut': {
    name: 'Major Doom',
    about: 'Came back to Earth and found the food had improved.',
  },
  'zombie-acrobat': {
    name: 'Limber Lindy',
    about: 'Can touch her toes, even the ones that fell off.',
  },
  'zombie-dj': {
    name: 'DJ Decompose',
    about: 'Drops the beat, and now and then a finger.',
  },
  'zombie-clown': {
    name: 'Giggles',
    about: 'Nobody laughs, but nobody dares take the ball away.',
  },
  'zombie-hazmat': {
    name: 'Toxic Todd',
    about: 'Wore the suit to keep the infection out, and zipped it in.',
  },
  'zombie-farmer': {
    name: 'Farmer Mulch',
    about: 'Rose with the chickens, a week after his funeral.',
  },
  'zombie-cowboy': {
    name: 'Tex Mortis',
    about: 'Died with his boots on and has not taken them off since.',
  },
  'zombie-basketball': {
    name: 'Air Mortem',
    about: 'Fouled out for good, then came back for the rebound.',
  },
  'zombie-buccaneer': {
    name: 'Bonny Rotten',
    about: 'Buried her treasure, then climbed out from beside it.',
  },
  'zombie-glutton': {
    name: 'The Glutton',
    about: 'Orders for twenty and has never once shared.',
  },
  'zombie-high-roller': {
    name: 'The High Roller',
    about: 'Took it with him after all, and tips a hundred times over.',
  },
  'zombie-sous-chef': {
    name: 'The Sous-Chef',
    about: "Can't sit down without speeding up your slowest pot.",
  },
  'zombie-wandering-chef': {
    name: 'The Wandering Chef',
    about: 'Travels with one covered pot and will not say what is in it.',
  },
};

/** Every zombie in the order of its number: the ordinary looks, then the VIPs. */
export const ZOMBIE_ENTRIES: readonly ZombieEntry[] = ZOMBIE_SPRITES.map((id) => ({
  id,
  favorite: FAVORITES[id],
  ...ENTRIES[id],
}));

export const zombieName = (id: ZombieSprite): string => ENTRIES[id].name;
