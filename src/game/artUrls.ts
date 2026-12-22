/**
 * Pictures shown as HTML (the cookbook, /objects) rather than drawn on the game's canvas, each a
 * file of its own, copied into public/assets by `node scripts/objects/cli.ts build`.
 */

/** Each dish's in-game picture (the canvas draws the packed `dishes` sprite instead). */
export const DISH_IMAGES_URL = '/assets/dishes';

/** A dish's in-game picture; `id` is its recipe id. */
export const dishImageUrl = (id: string): string => `${DISH_IMAGES_URL}/${id}.png`;

/** Each cookbook's cover, from art/final/cookbooks. */
export const COVER_IMAGES_URL = '/assets/cookbooks';

/** A cookbook's cover; `id` is its book id. */
export const coverImageUrl = (id: string): string => `${COVER_IMAGES_URL}/${id}.png`;

/** The HUD's pictures: the shelf objects, the coin stack and the jar's layers. */
export const HUD_IMAGES_URL = '/assets/hud';
export const HUD_IMAGES = [
  'brain',
  'bell',
  'bag',
  'sign',
  'sign-on',
  'coins',
  'jar-shell',
  'jar-eye',
  'jar-bone',
] as const;
export type HudImage = (typeof HUD_IMAGES)[number];

export const hudImageUrl = (name: HudImage): string => `${HUD_IMAGES_URL}/${name}.png`;
