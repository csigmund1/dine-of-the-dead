export const MIN_ZOOM = 1;
export const MAX_ZOOM = 6;

/** Largest whole-number zoom at which the content fills at most `fill` of the view. */
export function fitZoom(
  view: { width: number; height: number },
  content: { width: number; height: number },
  fill = 0.8,
): number {
  const fit = Math.min((view.width * fill) / content.width, (view.height * fill) / content.height);
  return clampZoom(Math.floor(fit));
}

/** Zoom is always a whole number so pixel art stays crisp. */
export function clampZoom(zoom: number): number {
  if (!Number.isFinite(zoom)) return MIN_ZOOM;
  return Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, Math.round(zoom)));
}
