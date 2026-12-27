import { describe, expect, it } from 'vitest';
import { checkSprite, type Problem } from './check.ts';
import { createImage, fillRect, setPixel } from './image.ts';
import type { SpriteSpec } from './manifest.ts';
import { CHARACTER, figure, frameSet, PALETTE } from './testFrames.ts';

const GOOD = { idle: 1, walk: 4 };

function errors(problems: Problem[]): string[] {
  return problems.filter((p) => p.level === 'error').map((p) => `${p.frame ?? '*'}: ${p.message}`);
}

describe('checkSprite', () => {
  it('passes a character that follows every rule', () => {
    expect(checkSprite(CHARACTER, frameSet(GOOD), PALETTE)).toEqual([]);
  });

  it('fails a sprite with no frames', () => {
    expect(errors(checkSprite(CHARACTER, new Map(), PALETTE))).toEqual(['*: no frames']);
  });

  it('accepts an empty draft sprite', () => {
    expect(checkSprite({ ...CHARACTER, draft: true }, new Map(), PALETTE)).toEqual([]);
  });

  it('fails a frame of the wrong size', () => {
    const frames = frameSet(GOOD);
    frames.set('walk-se-1', createImage(32, 48));
    expect(errors(checkSprite(CHARACTER, frames, PALETTE))).toEqual([
      'walk-se-1: is 32×48, should be 32×32',
    ]);
  });

  it('fails colours outside the palette and half-transparent pixels', () => {
    const frames = frameSet(GOOD);
    const img = figure();
    setPixel(img, 16, 20, { r: 1, g: 2, b: 3, a: 255 });
    setPixel(img, 17, 20, { ...PALETTE[0]!, a: 100 });
    frames.set('walk-ne-2', img);
    expect(errors(checkSprite(CHARACTER, frames, PALETTE))).toEqual([
      'walk-ne-2: 1 half-transparent pixels (alpha must be 0 or 255)',
      'walk-ne-2: 1 colours not in the palette (#010203)',
    ]);
  });

  it('holds idle to 1 frame, and lets other animations, walks too, keep their full length', () => {
    const frames = frameSet({ idle: 2, walk: 13, cook: 1 });
    expect(errors(checkSprite(CHARACTER, frames, PALETTE))).toEqual([
      '*: idle-ne: 2 frames, idle needs 1–1',
      '*: idle-se: 2 frames, idle needs 1–1',
    ]);
  });

  it('fails a gap in the frame numbering', () => {
    const frames = frameSet(GOOD);
    frames.set('walk-se-4', frames.get('walk-se-3')!);
    frames.delete('walk-se-3');
    expect(errors(checkSprite(CHARACTER, frames, PALETTE))).toEqual([
      '*: walk-se: frames should be numbered 0–3, got 0, 1, 2, 4',
    ]);
  });

  it('needs every animation in every drawn direction, with matching frame counts', () => {
    const frames = frameSet(GOOD);
    frames.delete('idle-ne-0');
    frames.set('walk-ne-4', figure());
    expect(errors(checkSprite(CHARACTER, frames, PALETTE))).toEqual([
      '*: idle: missing direction ne',
      '*: walk: directions have different frame counts (ne 5, se 4)',
    ]);
  });

  it('only warns about missing directions in a draft sprite', () => {
    const frames = frameSet(GOOD);
    frames.delete('idle-ne-0');
    const problems = checkSprite({ ...CHARACTER, draft: true }, frames, PALETTE);
    expect(errors(problems)).toEqual([]);
    expect(problems.map((p) => p.message)).toContain('idle: missing direction ne');
  });

  it('accepts optional directions where drawn, without needing them everywhere', () => {
    const furniture: SpriteSpec = {
      kind: 'object',
      frame: { w: 32, h: 32 },
      anchor: { x: 16, y: 24 },
      directions: ['se', 'sw'],
      optionalDirections: ['ne', 'nw'],
    };
    const frames = new Map(
      ['stove-se-0', 'stove-sw-0', 'chair-se-0', 'chair-sw-0', 'chair-ne-0', 'chair-nw-0'].map(
        (stem) => [stem, figure(30, 10, 12)],
      ),
    );
    expect(checkSprite(furniture, frames, PALETTE)).toEqual([]);
    frames.delete('chair-sw-0');
    expect(errors(checkSprite(furniture, frames, PALETTE))).toEqual([
      '*: chair: missing direction sw',
    ]);
  });

  it('fails a file whose name does not fit, such as a missing direction', () => {
    const frames = frameSet(GOOD);
    frames.set('idle-0', figure());
    expect(errors(checkSprite(CHARACTER, frames, PALETTE))).toEqual([
      'idle-0: name should be <animation>-<direction>-<n> (directions: se, ne)',
    ]);
  });

  it('keeps feet on the anchor line, allowing a 1 px lift', () => {
    const frames = frameSet(GOOD);
    frames.set('walk-se-1', figure(15, 26, 29));
    frames.set('walk-se-2', figure(15, 26, 31));
    frames.set('walk-se-3', figure(15, 26, 28));
    expect(errors(checkSprite(CHARACTER, frames, PALETTE))).toEqual([
      'walk-se-2: feet end at y=31, anchor is y=30',
      'walk-se-3: feet end at y=28, anchor is y=30',
    ]);
  });

  it('keeps the feet centred on the anchor', () => {
    const frames = frameSet(GOOD);
    const img = createImage(32, 32);
    fillRect(img, 0, 4, 15, 26, { ...PALETTE[1]!, a: 255 });
    frames.set('idle-se-0', img);
    expect(errors(checkSprite(CHARACTER, frames, PALETTE))).toEqual([
      'idle-se-0: feet are centred at x=7.5, anchor is x=16',
    ]);
  });

  it('lets a sprite set its own feet allowance (a stride may swing them further)', () => {
    const frames = frameSet(GOOD);
    const img = createImage(32, 32);
    fillRect(img, 0, 4, 15, 26, { ...PALETTE[1]!, a: 255 });
    frames.set('idle-se-0', img);
    expect(errors(checkSprite({ ...CHARACTER, anchorSlackX: 9 }, frames, PALETTE))).toEqual([]);
  });

  it('leaves a moving prop out of the feet: a ball may bounce beside and below them', () => {
    const frames = frameSet(GOOD);
    const img = figure();
    fillRect(img, 26, 28, 4, 4, { ...PALETTE[2]!, a: 255 });
    frames.set('walk-se-1', img);
    expect(errors(checkSprite(CHARACTER, frames, PALETTE))).not.toEqual([]);
    const ball = { ...CHARACTER, propColors: ['e07228'] };
    expect(checkSprite(ball, frames, PALETTE)).toEqual([]);
    // a fleck of the ball's colour on the figure is not the ball
    setPixel(img, 16, 12, { ...PALETTE[2]!, a: 255 });
    expect(checkSprite(ball, frames, PALETTE)).toEqual([]);
  });

  it('leaves the feet of a seated animation alone: the game seats it on a chair', () => {
    const frames = frameSet({ ...GOOD, sit: 1 }, ['se', 'ne'], () => figure(15, 20, 32));
    for (const [stem, img] of frameSet(GOOD)) frames.set(stem, img);
    expect(errors(checkSprite({ ...CHARACTER, seated: ['sit'] }, frames, PALETTE))).toEqual([]);
    expect(errors(checkSprite(CHARACTER, frames, PALETTE))).toEqual([
      'sit-ne-0: feet end at y=32, anchor is y=30',
      'sit-se-0: feet end at y=32, anchor is y=30',
    ]);
  });

  it('centres on the feet, so an arm or plate held out to one side is fine', () => {
    const frames = frameSet(GOOD);
    const img = figure();
    fillRect(img, 23, 14, 8, 3, { ...PALETTE[2]!, a: 255 });
    frames.set('walk-se-1', img);
    expect(errors(checkSprite(CHARACTER, frames, PALETTE))).toEqual([]);
  });

  it('fails an empty character frame', () => {
    const frames = frameSet(GOOD);
    frames.set('idle-se-0', createImage(32, 32));
    expect(errors(checkSprite(CHARACTER, frames, PALETTE))).toEqual(['idle-se-0: is empty']);
  });

  it('only warns about a figure outside the usual size', () => {
    const frames = frameSet({ idle: 1 }, ['se', 'ne'], () => figure(20, 20));
    const problems = checkSprite(CHARACTER, frames, PALETTE);
    expect(errors(problems)).toEqual([]);
    expect(problems[0]).toEqual({
      level: 'warning',
      frame: 'idle-ne-0',
      message: 'figure is 20×20, about 14–16 × 24–28 expected',
    });
  });

  it('does not check the figure size without a range in the manifest', () => {
    const noRange: SpriteSpec = { ...CHARACTER };
    delete noRange.figure;
    const frames = frameSet({ idle: 1 }, ['se', 'ne'], () => figure(20, 20));
    expect(checkSprite(noRange, frames, PALETTE)).toEqual([]);
  });

  it('checks only size and palette for an object, which needs no directions', () => {
    const stove: SpriteSpec = { kind: 'object', frame: { w: 32, h: 32 }, anchor: { x: 16, y: 24 } };
    const frames = new Map([['idle-0', figure(30, 10, 12)]]);
    expect(checkSprite(stove, frames, PALETTE)).toEqual([]);
  });
});
