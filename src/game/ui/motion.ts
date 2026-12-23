/** How things on the HUD move, as fractions of the way from 0 to 1. */
export const clamp = (t: number, from = 0, to = 1): number => Math.min(to, Math.max(from, t));
export const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;
export const easeOut = (t: number): number => 1 - (1 - t) ** 3;
export const easeInOut = (t: number): number => (t < 0.5 ? 2 * t * t : 1 - 2 * (1 - t) ** 2);
/** `value` a step nearer `to`; `step` is Infinity for at once. */
export const towards = (value: number, to: number, step: number): number =>
  value < to ? Math.min(to, value + step) : Math.max(to, value - step);
