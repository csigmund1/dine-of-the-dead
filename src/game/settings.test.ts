import { describe, expect, it } from 'vitest';
import { readSettings } from './settings';

describe('readSettings', () => {
  it('defaults to normal speed, dev off', () => {
    expect(readSettings('')).toEqual({ timeScale: 1, dev: false, cookMs: null });
  });

  it('reads speed and dev from the URL', () => {
    expect(readSettings('?speed=60&dev')).toEqual({ timeScale: 60, dev: true, cookMs: 3000 });
  });

  it.each(['?speed=0', '?speed=-3', '?speed=abc', '?speed='])('ignores invalid speed %s', (q) => {
    expect(readSettings(q).timeScale).toBe(1);
  });
});
