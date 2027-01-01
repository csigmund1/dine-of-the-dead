import type { DishId } from './dishes';
import { isSpecial, type Look } from './looks';

/**
 * Everyone's favorite dish. A special comes more often while its favorite is on a counter, orders it
 * and pays double for it; for the common zombies and the VIPs it is only said in the scrapbook. The
 * specials' favorites are spread over the cookbooks, most of them in the early ones.
 */
export const FAVORITES: Record<Look, DishId> = {
  zombie: 'brainBurger',
  'zombie-blonde': 'brainJellyToast',
  // The Graveyard Grill
  'zombie-farmer': 'wormHotdog',
  'zombie-cowboy': 'ghostPepperPoppers',
  'zombie-dentist': 'jawbreakerBurger',
  // Dead of Morning
  'zombie-dj': 'earOnToast',
  'zombie-acrobat': 'bonePretzel',
  // Sweet Rot Sweets
  'zombie-astronaut': 'slimeSundae',
  'zombie-cop': 'eyeballDonut',
  // The Butcher's Crypt
  'zombie-pirate': 'rottenFishSandwich',
  'zombie-basketball': 'ribcageRibs',
  // The Witch's Cauldron
  'zombie-hazmat': 'slimePickleJar',
  'zombie-clown': 'handPie',
  // The Gut Noodle House
  'zombie-buccaneer': 'tentacleTempura',
  'zombie-glutton': 'gutsSpaghettiBowl',
  'zombie-high-roller': 'liverLoaf',
  'zombie-sous-chef': 'bubblingCauldronStew',
  'zombie-wandering-chef': 'brainWellington',
};

/** A special comes this many times as often while its favorite is on offer. */
export const FAVORITE_DRAW = 3;
/** It pays this many times the price and the tip for it. */
export const FAVORITE_PAY = 2;

/** Whether a zombie is having the favorite that it pays double for. */
export const hasFavorite = ({ look, order }: { look: Look; order: DishId }): boolean =>
  isSpecial(look) && FAVORITES[look] === order;
