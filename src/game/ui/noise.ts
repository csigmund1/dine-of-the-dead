/** A small steady random number, from 0 to 1: the same for the same place every time. */
export function noise(a: number, b = 0): number {
  const n = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
  return n - Math.floor(n);
}
