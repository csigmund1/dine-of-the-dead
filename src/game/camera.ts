import type { Point } from './iso';

export const MIN_ZOOM = 1;
export const MAX_ZOOM = 6;

interface Size {
  width: number;
  height: number;
}

/** Largest whole-number zoom at which the content fills at most `fill` of the view. */
export function fitZoom(view: Size, content: Size, fill = 0.8): number {
  const fit = Math.min((view.width * fill) / content.width, (view.height * fill) / content.height);
  return clampZoom(Math.floor(fit));
}

/** Zoom is always a whole number so pixel art stays crisp. `min` is the widest view allowed. */
export function clampZoom(zoom: number, min = MIN_ZOOM): number {
  if (!Number.isFinite(zoom)) return min;
  return Math.min(MAX_ZOOM, Math.max(min, Math.round(zoom)));
}

/** The widest zoom at which a view fits on the ground, a diamond filling its box (`ground`). */
export function widestZoom(view: Size, ground: Size): number {
  return clampZoom(Math.ceil(view.width / ground.width + view.height / ground.height));
}

/**
 * The nearest centre to `centre` that keeps the view on the ground: inside a smaller diamond of
 * the ground's shape. A drag into the ground's edge slides along it.
 */
export function clampCentre(centre: Point, view: Size, zoom: number, ground: Point & Size): Point {
  const aspect = ground.width / ground.height;
  /** Half the smaller diamond's width; 0 (hold the middle) if the view is too wide to fit. */
  const room = Math.max(0, ground.width / 2 - (view.width + view.height * aspect) / 2 / zoom);
  const middle = { x: ground.x + ground.width / 2, y: ground.y + ground.height / 2 };
  // Scaled so the diamond's sides run at 45°: the nearest point on a side is as far in x as in y.
  const dx = centre.x - middle.x;
  const dy = (centre.y - middle.y) * aspect;
  const over = Math.abs(dx) + Math.abs(dy) - room;
  if (over <= 0) return centre;
  const inX = Math.min(room, Math.max(0, Math.abs(dx) - over / 2));
  return {
    x: middle.x + Math.sign(dx) * inX,
    y: middle.y + (Math.sign(dy) * (room - inX)) / aspect,
  };
}
