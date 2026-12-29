import { describe, expect, it } from 'vitest';
import { parsePreferences } from './preferences';

describe('parsePreferences', () => {
  it('moves everything to begin with', () => {
    expect(parsePreferences(null)).toEqual({ reducedMotion: false });
  });

  it('reads what was kept', () => {
    expect(parsePreferences('{"reducedMotion":true}')).toEqual({ reducedMotion: true });
  });

  it.each(['garbage', 'null', '[]', '{"reducedMotion":"yes"}'])('makes do with %s', (kept) => {
    expect(parsePreferences(kept)).toEqual({ reducedMotion: false });
  });
});
