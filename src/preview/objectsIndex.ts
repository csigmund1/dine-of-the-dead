import type { LibraryDish } from '../../scripts/objects/dishes.ts';
/** public/assets/objects/index.json, written by scripts/objects/cli.ts and read by /objects.html. */
export const OBJECTS_URL = '/assets/objects';

/** One frame of the `plates` sprite (the same fields as a dish); its picture is plates/<id>.png here. */
export type PlateEntry = LibraryDish;

export interface ObjectsIndex {
  /** As in art/final/dish-library/dishes.json; the serving as the game draws it (on its plate) is served/<id>.png here. */
  dishes: LibraryDish[];
  plates: PlateEntry[];
}
