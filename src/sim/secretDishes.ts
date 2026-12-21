import type { GameState } from './state';

/**
 * The Necronomicuisine: a seventh cookbook that is never sold and whose dishes can't be cooked.
 * They come only with the Wandering Chef (see vips.ts), who picks one of the dishes unlocked at
 * the current level. Discovered dishes stay in the book. Numbers are placeholders (docs/design.md).
 */
export const SECRET_BOOK_ID = 'necronomicuisine' as const;
export const SECRET_BOOK = {
  name: 'Necronomicuisine',
  theme: 'Secret dishes, brought by the Wandering Chef',
} as const;

export interface SecretDish {
  name: string;
  /** Restaurant level from which the Wandering Chef may bring it. */
  level: number;
  /** Price per serving, before tips. */
  price: number;
}

/** The ten secret dishes, in book order. */
export const SECRET_DISHES = {
  brainWellington: { name: 'Brain Wellington', level: 4, price: 15 },
  coqAuVein: { name: 'Coq au Vein', level: 6, price: 16 },
  foieGrave: { name: 'Foie Grave', level: 8, price: 17 },
  eyeballCaviar: { name: 'Eyeball Caviar', level: 10, price: 18 },
  duckAlOrgan: { name: "Duck à l'Organ", level: 12, price: 19 },
  heartTartare: { name: 'Heart Tartare', level: 14, price: 20 },
  marrowCremeBrulee: { name: 'Marrow Crème Brûlée', level: 16, price: 21 },
  blackLungRisotto: { name: 'Black Lung Risotto', level: 18, price: 22 },
  goldLeafSkullSouffle: { name: 'Gold-Leaf Skull Soufflé', level: 20, price: 23 },
  bouillabones: { name: 'Bouillabones', level: 22, price: 24 },
} as const satisfies Record<string, SecretDish>;

export type SecretDishId = keyof typeof SECRET_DISHES;
export const SECRET_DISH_IDS = Object.keys(SECRET_DISHES) as SecretDishId[];

/** The secret dishes the Wandering Chef may bring at `level`, in book order. */
export const secretDishesUnlockedAt = (level: number): SecretDishId[] =>
  SECRET_DISH_IDS.filter((id) => SECRET_DISHES[id].level <= level);

/** Marks a secret dish discovered. Returns false if it already was. */
export function discoverDish(state: GameState, id: SecretDishId): boolean {
  if (state.discoveredDishes.includes(id)) return false;
  state.discoveredDishes.push(id);
  return true;
}
