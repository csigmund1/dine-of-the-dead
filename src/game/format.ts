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

/** "1 brain", "3 brains". */
export const countOf = (n: number, thing: string): string => `${n} ${thing}${n === 1 ? '' : 's'}`;
