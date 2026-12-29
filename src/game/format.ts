const MINUTE = 60_000;

/** Short duration for menus: "45s", "10m", "1m 30s", "4h", "1h 15m", "2d". */
export function formatDuration(ms: number): string {
  const s = Math.round(ms / 1000);
  const parts: Array<[number, string]> = [
    [Math.floor(s / 86_400), 'd'],
    [Math.floor((s % 86_400) / 3600), 'h'],
    [Math.floor((s % 3600) / 60), 'm'],
    [s % 60, 's'],
  ];
  const nonZero = parts.filter(([n]) => n > 0);
  if (nonZero.length === 0) return '0s';
  return nonZero
    .slice(0, 2)
    .map(([n, unit]) => `${n}${unit}`)
    .join(' ');
}

/** Time played: whole minutes once there is one, so that it doesn't tick. */
export const formatPlayTime = (ms: number): string =>
  formatDuration(ms < MINUTE ? ms : ms - (ms % MINUTE));

/** "1 brain", "3 brains". */
export const countOf = (n: number, thing: string): string => `${n} ${thing}${n === 1 ? '' : 's'}`;

/** Time left as a clock: "0:45", "9:03". Never shows 0:00 while any is left. */
export function formatClock(ms: number): string {
  const s = Math.ceil(ms / 1000);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

/** Every digit of a coin total: "1,275,000". */
export const formatCoins = (coins: number): string => coins.toLocaleString('en-US');

/** A coin total short enough for the shelf: all of it below a million, then "1.27M". Rounded down. */
export function shortCoins(coins: number): string {
  const [unit, letter] = coins >= 1e9 ? [1e9, 'B'] : [1e6, 'M'];
  if (coins < unit) return formatCoins(coins);
  const n = coins / unit;
  const decimals = n >= 100 ? 0 : n >= 10 ? 1 : 2;
  const step = 10 ** decimals;
  return `${(Math.floor(n * step) / step).toFixed(decimals)}${letter}`;
}
