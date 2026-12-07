import type { AwaySummary } from '../sim/offline';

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

/** What the return summary says, line by line. */
export function awayLines({ awayMs, coins, servings, dishes, xp, soldOut }: AwaySummary): string[] {
  const minutes = Math.max(1, Math.round(awayMs / 60_000)); // "8h", not "8h 1s"
  const lines = [`You were away ${formatDuration(minutes * 60_000)}.`];
  if (servings > 0) {
    lines.push(`Zombies ate ${plural(servings, 'serving')} and paid ${plural(coins, 'coin')}.`);
  }
  if (dishes > 0) lines.push(`${plural(dishes, 'dish', 'dishes')} finished cooking.`);
  if (xp > 0) lines.push(`+${xp} XP`);
  if (soldOut) lines.push('The counters are empty: cook something to open again.');
  return lines;
}

const plural = (n: number, one: string, many = `${one}s`): string => `${n} ${n === 1 ? one : many}`;
