import type { DishId } from '../sim/dishes';
import { ZOMBIE_SPRITES, type ZombieSprite } from './pose';

/** What the scrapbook says about a zombie. Words only: a favorite changes nothing in play. */
export interface ZombieEntry {
  id: ZombieSprite;
  name: string;
  favorite: DishId;
  about: string;
}

const ENTRIES: Record<ZombieSprite, Omit<ZombieEntry, 'id'>> = {
  zombie: {
    name: 'Plain Morty',
    favorite: 'brainBurger',
    about: 'Came in for a burger once and never really left.',
  },
  'zombie-blonde': {
    name: 'Rottina',
    favorite: 'brainJellyToast',
    about: 'Still waiting for a date who is very, very late.',
  },
  'zombie-cop': {
    name: 'Officer Rigor',
    favorite: 'eyeballDonut',
    about: 'Has the right to remain silent, but groans anyway.',
  },
  'zombie-dentist': {
    name: 'Dr. Molar',
    favorite: 'toothyPie',
    about: 'Says sweets are bad for you, then counts your teeth.',
  },
  'zombie-pirate': {
    name: 'Captain Gangrene',
    favorite: 'rottenFishSandwich',
    about: 'Lost a hand, a leg and an eye, but never the parrot.',
  },
  'zombie-astronaut': {
    name: 'Major Doom',
    favorite: 'slimeSundae',
    about: 'Came back to Earth and found the food had improved.',
  },
  'zombie-acrobat': {
    name: 'Limber Lindy',
    favorite: 'spineSkewer',
    about: 'Can touch her toes, even the ones that fell off.',
  },
  'zombie-dj': {
    name: 'DJ Decompose',
    favorite: 'earOnToast',
    about: 'Drops the beat, and now and then a finger.',
  },
  'zombie-clown': {
    name: 'Giggles',
    favorite: 'handPie',
    about: 'Nobody laughs, but nobody dares take the ball away.',
  },
  'zombie-hazmat': {
    name: 'Toxic Todd',
    favorite: 'slimePickleJar',
    about: 'Wore the suit to keep the infection out, and zipped it in.',
  },
  'zombie-farmer': {
    name: 'Farmer Mulch',
    favorite: 'wormHotdog',
    about: 'Rose with the chickens, a week after his funeral.',
  },
  'zombie-cowboy': {
    name: 'Tex Mortis',
    favorite: 'creepyChiliBowl',
    about: 'Died with his boots on and has not taken them off since.',
  },
  'zombie-basketball': {
    name: 'Air Mortem',
    favorite: 'ribcageRibs',
    about: 'Fouled out for good, then came back for the rebound.',
  },
  'zombie-buccaneer': {
    name: 'Bonny Rotten',
    favorite: 'tentacleTempura',
    about: 'Buried her treasure, then climbed out from beside it.',
  },
  'zombie-glutton': {
    name: 'The Glutton',
    favorite: 'gutsSpaghettiBowl',
    about: 'Orders for twenty and has never once shared.',
  },
  'zombie-high-roller': {
    name: 'The High Roller',
    favorite: 'liverLoaf',
    about: 'Took it with him after all, and tips a hundred times over.',
  },
  'zombie-sous-chef': {
    name: 'The Sous-Chef',
    favorite: 'bubblingCauldronStew',
    about: "Can't sit down without speeding up your slowest pot.",
  },
  'zombie-wandering-chef': {
    name: 'The Wandering Chef',
    favorite: 'brainWellington',
    about: 'Travels with one covered pot and will not say what is in it.',
  },
};

/** Every zombie in the order of its number: the ordinary looks, then the VIPs. */
export const ZOMBIE_ENTRIES: readonly ZombieEntry[] = ZOMBIE_SPRITES.map((id) => ({
  id,
  ...ENTRIES[id],
}));

export const zombieName = (id: ZombieSprite): string => ENTRIES[id].name;
