/** How a new parcel asks to be looked at. Heights are HUD pixels. */

const HOP = { everyMs: 2600, onceMs: 210, height: 4 };
const DROP = { ms: 520, from: 70, bounce: 7 };

/** Two small hops, then a rest. */
export function hopHeight(ms: number): number {
  const t = ((ms % HOP.everyMs) + HOP.everyMs) % HOP.everyMs;
  if (t >= 2 * HOP.onceMs) return 0;
  return Math.round(HOP.height * Math.abs(Math.sin((t / HOP.onceMs) * Math.PI)));
}

/** Falling onto the shelf, with one bounce; `ms` since it came. */
export function dropHeight(ms: number): number {
  const t = ms / DROP.ms;
  if (t < 0 || t >= 1) return 0;
  if (t < 0.6) return Math.round(DROP.from * (1 - (t / 0.6) ** 2));
  return Math.round(DROP.bounce * Math.sin(((t - 0.6) / 0.4) * Math.PI));
}
