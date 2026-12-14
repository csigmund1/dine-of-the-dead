/**
 * The dish library: every dish picture the user made in PixelLab, kept as delivered in
 * art/final/dish-library and shown on the /objects page. Each dish's id is a recipe id, and each
 * gets an in-game frame, `<id>-0`, in the `dishes` sprite.
 */
import {
  blit,
  createImage,
  crop,
  opaqueBounds,
  stamp,
  type Image,
  type Rgb,
} from '../sprites/image.ts';
import { snapToPalette } from '../sprites/palette.ts';

/** One dish of the library, as listed in art/final/dish-library/dishes.json. */
export interface LibraryDish {
  /** camelCase name, also the picture's file name without .png. */
  id: string;
  name: string;
  /** What the dish is, from the PixelLab prompt. */
  description: string;
}

/** The `dishes` sprite's frame size (art/sprites.json). */
export const DISH_FRAME = 20;

/**
 * How far (px) a served dish's lowest pixels stand above its plate's bottom edge: the dish sits on
 * the near half of the plate (art/final/plates/clean-0.png, 12 px tall).
 */
export const DISH_ON_PLATE = 3;

/**
 * Reads a PixelLab prompt such as "Brain burger — a cheeseburger with …" (a stray list number like
 * "16. " is dropped) into a library entry.
 */
export function parseDishPrompt(prompt: string): LibraryDish {
  const [rawName = '', ...rest] = prompt.split(' — ');
  const name = rawName.replace(/^\d+\.\s*/, '').trim();
  const words = name.split(/[^A-Za-z0-9]+/).filter(Boolean);
  const id = words
    .map((w, i) =>
      i === 0 ? w.toLowerCase() : w.charAt(0).toUpperCase() + w.slice(1).toLowerCase(),
    )
    .join('');
  if (!id) throw new Error(`No dish name in prompt: ${prompt}`);
  return { id, name, description: rest.join(' — ').trim() };
}

/**
 * A dish picture on its own (the cookbook's picture): snapped onto the palette, centred in a DISH_FRAME square,
 * its lowest pixels on the last row (the sprite's anchor is its bottom edge).
 */
export function gameFrame(picture: Image, palette: Rgb[]): Image {
  const { image } = snapToPalette(picture, palette);
  const box = opaqueBounds(image);
  const out = createImage(DISH_FRAME, DISH_FRAME);
  if (!box) return out;
  const dish = crop(image, box);
  if (dish.width > DISH_FRAME || dish.height > DISH_FRAME)
    throw new Error(`Dish is ${dish.width}×${dish.height}, more than ${DISH_FRAME}×${DISH_FRAME}`);
  blit(dish, out, Math.floor((DISH_FRAME - dish.width) / 2), DISH_FRAME - dish.height);
  return out;
}

/**
 * A serving as the game draws it: `dish` (a gameFrame, already centred on the last row) raised
 * DISH_ON_PLATE px onto `plate`, the plate centred with its bottom on the last row (the sprite's
 * anchor).
 */
export function servedFrame(dish: Image, plate: Image): Image {
  const out = createImage(DISH_FRAME, DISH_FRAME);
  stamp(plate, out, Math.floor((DISH_FRAME - plate.width) / 2), DISH_FRAME - plate.height);
  const top = opaqueBounds(dish)?.y0 ?? DISH_FRAME;
  if (top < DISH_ON_PLATE)
    throw new Error(`Dish is ${DISH_FRAME - top} px tall: it won't fit on its plate`);
  stamp(dish, out, 0, -DISH_ON_PLATE); // stamp skips transparent pixels, so none land above row 0
  return out;
}
