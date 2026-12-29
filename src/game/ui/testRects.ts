import type { Rect } from './shelf/pixels';

/** For layout tests: whether two boxes share any pixel. */
export const overlap = (a: Rect, b: Rect): boolean =>
  a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
