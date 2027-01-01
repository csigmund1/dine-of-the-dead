/**
 * Pictures shown as HTML (the cookbook, /objects) rather than drawn on the game's canvas, each a
 * file of its own, copied into public/assets by `node scripts/objects/cli.ts` (build, hud, bookcase, brain, shop, encyclopedia, quests).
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
  'top-hat',
  'jar-shell',
  'jar-eye',
  'jar-bone',
] as const;
export type HudImage = (typeof HUD_IMAGES)[number];

export const hudImageUrl = (name: HudImage): string => `${HUD_IMAGES_URL}/${name}.png`;

/** The cookbook screen's pictures: the bookcase, the stand, the pages and the parcel. */
export const BOOKCASE_IMAGES_URL = '/assets/bookcase';
export const PAGE_NUMBERS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12] as const;
export type PageNumber = (typeof PAGE_NUMBERS)[number];
export const BOOKCASE_IMAGES = [
  'case',
  'stand',
  'parcel',
  'parcel-knock',
  'parcel-unwrap',
  'page-end',
  ...PAGE_NUMBERS.map((n) => `page-${n}` as const),
] as const;
export type BookcaseImage = (typeof BOOKCASE_IMAGES)[number];

export const bookcaseImageUrl = (name: BookcaseImage): string =>
  `${BOOKCASE_IMAGES_URL}/${name}.png`;

/** The shop's pictures: the merchant, what is on his counter and wall, and the doors. */
export const SHOP_IMAGES_URL = '/assets/shop';
export const SHOP_IMAGES = [
  'merchant',
  'merchant-blink',
  'merchant-talk',
  'catalogue',
  'register',
  'blueprint',
  'poster',
  'staff-board',
  'felt',
  'door',
  'door-panel',
  'door-narrow',
  'door-narrow-panel',
  'door-sign',
] as const;
export type ShopImage = (typeof SHOP_IMAGES)[number];

export const shopImageUrl = (name: ShopImage): string => `${SHOP_IMAGES_URL}/${name}.png`;

/** The zombie scrapbook's pictures: its cover, the photo mounts and the pages. */
export const ENCYCLOPEDIA_IMAGES_URL = '/assets/encyclopedia';
export const ENCYCLOPEDIA_IMAGES = [
  'cover',
  'mount-large',
  'mount-small',
  'page-1',
  'page-2',
  'page-3',
  'page-4',
] as const;
export type EncyclopediaImage = (typeof ENCYCLOPEDIA_IMAGES)[number];

export const encyclopediaImageUrl = (name: EncyclopediaImage): string =>
  `${ENCYCLOPEDIA_IMAGES_URL}/${name}.png`;

/** The quest board's pictures: the grave keeper who puts up the notices. */
export const QUEST_IMAGES_URL = '/assets/quests';
export const QUEST_IMAGES = ['digby', 'digby-blink', 'digby-talk'] as const;
export type QuestImage = (typeof QUEST_IMAGES)[number];

export const questImageUrl = (name: QuestImage): string => `${QUEST_IMAGES_URL}/${name}.png`;

/** The brain screen's folds: not a picture but the smooth fields it is coloured from (ui/brain/flesh.ts). */
export const BRAIN_FOLDS_URL = '/assets/brain/folds.png';
