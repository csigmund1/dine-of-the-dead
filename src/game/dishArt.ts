import type { RecipeId } from '../sim/recipes';
import { TEX } from './placeholderArt';
import type { SpriteIndex } from './spriteIndex';
import type { Look } from './spriteSync';

/**
 * The packed sprite holding a picture of one serving per recipe, frame `<recipeId>-0`: the dish
 * standing on its plate.
 */
export const DISH_SPRITE = 'dishes';

/** The packed sprite of plates (art/final/plates): the clean one under every serving, and dirty. */
export const PLATE_SPRITE = 'plates';

/** An empty plate: under the top serving of a pile. */
export const CLEAN_PLATE: Look = { texture: PLATE_SPRITE, frame: 'clean-0' };

/** The plate a zombie leaves on its table when it has eaten, and that a worker takes to the sink. */
export const DIRTY_PLATE: Look = { texture: PLATE_SPRITE, frame: 'dirty-0' };

/** The recipes the dishes sprite has a picture for. */
export const drawnDishes = (index: SpriteIndex): ReadonlySet<string> =>
  new Set(index.sprites[DISH_SPRITE]?.animations.map((a) => a.base));

/**
 * How one serving of a recipe is drawn: its picture if `drawn` has one, otherwise the placeholder
 * bowl.
 */
export const servingLook = (recipe: RecipeId, drawn: ReadonlySet<string>): Look =>
  drawn.has(recipe) ? { texture: DISH_SPRITE, frame: `${recipe}-0` } : { texture: TEX.bowl };
