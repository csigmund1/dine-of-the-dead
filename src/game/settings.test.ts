import { describe, expect, it } from 'vitest';
import { readSettings, searchForPreset } from './settings';

describe('readSettings', () => {
  it('defaults to normal speed, dev off', () => {
    expect(readSettings('')).toEqual({
      timeScale: 1,
      dev: false,
      cookMs: null,
      preset: null,
      look: null,
      vip: null,
      frenzy: false,
    });
  });

  it('reads speed and dev from the URL', () => {
    expect(readSettings('?speed=60&dev')).toEqual({
      timeScale: 60,
      dev: true,
      cookMs: 3000,
      preset: null,
      look: null,
      vip: null,
      frenzy: false,
    });
  });

  it.each(['?speed=0', '?speed=-3', '?speed=abc', '?speed='])('ignores invalid speed %s', (q) => {
    expect(readSettings(q).timeScale).toBe(1);
  });

  it('reads a preset in dev mode only, and ignores unknown ones', () => {
    expect(readSettings('?dev&preset=late').preset).toBe('late');
    expect(readSettings('?preset=late').preset).toBeNull();
    expect(readSettings('?dev&preset=nope').preset).toBeNull();
  });

  it('reads a zombie look in dev mode only, and ignores unknown ones', () => {
    expect(readSettings('?dev&look=zombie-glutton').look).toBe('zombie-glutton');
    expect(readSettings('?look=zombie-glutton').look).toBeNull();
    expect(readSettings('?dev&look=nope').look).toBeNull();
  });

  it('reads a kind of zombie in dev mode only, and ignores unknown ones', () => {
    expect(readSettings('?dev&vip=high-roller').vip).toBe('high-roller');
    expect(readSettings('?vip=high-roller').vip).toBeNull();
    expect(readSettings('?dev&vip=normal').vip).toBe('normal'); // no VIPs
    expect(readSettings('?dev&vip=nope').vip).toBeNull();
  });
});

it('reads the frenzy prototype in dev mode only', () => {
  expect(readSettings('?dev&frenzy').frenzy).toBe(true);
  expect(readSettings('?frenzy').frenzy).toBe(false);
});

describe('searchForPreset', () => {
  it('changes only the preset, and takes it away for the own game', () => {
    const search = searchForPreset('?dev&speed=2&preset=early', 'late');
    expect(readSettings(search)).toMatchObject({ dev: true, timeScale: 2, preset: 'late' });
    expect(readSettings(searchForPreset(search, null))).toMatchObject({
      dev: true,
      timeScale: 2,
      preset: null,
    });
  });
});
