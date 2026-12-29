import { describe, expect, it } from 'vitest';
import { overlap } from '../testRects';
import type { Rect } from '../shelf/pixels';
import { Tags } from '../tags';
import type { Kit } from './bookArt';
import { pageRect, scrapbookLayout } from './layout';
import { drawSettings, settingsWords } from './settingsPage';
import { WINDOWS } from '../testWindows';

/** Every page that is on the screen: what is inked on it, and what can be pressed. */
function drawn(width: number, height: number, asking: boolean) {
  const layout = scrapbookLayout(width, height);
  const sides = layout.single ? (['right'] as const) : (['left', 'right'] as const);
  return sides.map((side) => {
    const page = pageRect(layout, side);
    const inked: Rect[] = [];
    const fill = (x: number, y: number, w: number, h: number) => inked.push({ x, y, w, h });
    const touched = { hovered: null, pressed: null, focused: null };
    const tags = new Tags(fill, touched);
    const touch = { tags, touched, onMotion() {}, onAsk() {}, onReset() {} };
    drawSettings(fill, { layout } as Kit, { reducedMotion: true, asking }, side, page, touch);
    return { page, inked, hits: tags.hits };
  });
}

describe.each(WINDOWS)('Settings in a window of %i by %i', (width, height) => {
  it.each([false, true])('stays on the page (asking: %s)', (asking) => {
    for (const { page, inked } of drawn(width, height, asking))
      for (const { x, y, w, h } of inked) {
        expect(x).toBeGreaterThanOrEqual(page.x + 4);
        expect(x + w).toBeLessThanOrEqual(page.x + page.w - 4);
        expect(y + h).toBeLessThanOrEqual(page.y + page.h - 4);
      }
  });

  it.each([false, true])('has buttons that do not overlap (asking: %s)', (asking) => {
    for (const { hits } of drawn(width, height, asking))
      hits.forEach((a, i) => {
        for (const b of hits.slice(i + 1)) expect(overlap(a, b)).toBe(false);
      });
  });
});

describe('settingsWords', () => {
  it('says what is chosen, and asks before a reset', () => {
    expect(settingsWords({ reducedMotion: true, asking: false })).toContain('Reduced motion is on');
    expect(settingsWords({ reducedMotion: true, asking: true }).join()).toMatch(/^Throw this/);
  });
});
