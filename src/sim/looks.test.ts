import { describe, expect, it } from 'vitest';
import { lookOf, ORDINARY_LOOKS, VIP_LOOKS } from './looks';

describe('lookOf', () => {
  const ids = Array.from({ length: 40 }, (_, i) => i + 1);
  const normal = (id: number) => lookOf({ id, kind: 'normal' });

  it('keeps the same look for a customer', () => {
    for (const id of ids) expect(normal(id)).toBe(normal(id));
  });

  it('gives every look out, not simply in turn', () => {
    const looks = ids.map(normal);
    const n = ORDINARY_LOOKS.length;
    for (const sprite of ORDINARY_LOOKS) {
      expect(looks.filter((l) => l === sprite).length).toBeGreaterThan(ids.length / (2 * n));
    }
    expect(looks.every((look, i) => i < n || look === looks[i - n])).toBe(false);
  });

  it('draws a VIP by its kind, whatever its id', () => {
    for (const id of ids) expect(lookOf({ id, kind: 'high-roller' })).toBe('zombie-high-roller');
  });

  it('never picks a VIP look for an ordinary zombie', () => {
    const looks = new Set<string>(ids.map(normal));
    for (const vip of Object.values(VIP_LOOKS)) expect(looks.has(vip)).toBe(false);
  });
});
