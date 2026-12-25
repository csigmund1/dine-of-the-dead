import { describe, expect, it } from 'vitest';
import { createImage, setPixel, type Image } from './image.ts';
import { resolveRecipe, type BuildContext, type Recipe } from './recipe.ts';
import { CHARACTER } from './testFrames.ts';

/** Frame "a" has a head at (4, 4); in "b" it is 1 px right and 2 px down. */
function frame(stem: string): Image {
  const img = createImage(12, 12);
  const [x, y] = stem === 'a' ? [4, 4] : [5, 6];
  setPixel(img, x, y, { r: 9, g: 9, b: 9, a: 255 });
  setPixel(img, x + 1, y, { r: 99, g: 9, b: 9, a: 255 });
  return img;
}

const context: BuildContext = {
  spec: CHARACTER,
  palette: ['000000'],
  framePath: (stem) => `/art/${stem}.png`,
  frame,
  out: '/out.aseprite',
};

type Animation = Recipe['animations'][string];
const recipe = (animation: Partial<Animation>): Recipe => ({
  sprite: 'worker',
  source: 'art/final/worker',
  animations: { 'walk-se': { frames: ['a', 'b'], fps: 8, layers: [], ...animation } },
});
const match = { from: 'a', mask: [[4, 4, 5, 4]] as Array<[number, number, number, number]> };

describe('resolveRecipe', () => {
  it('moves a still part as it moved in the originals, and leaves cels where they are', () => {
    const job = resolveRecipe(
      recipe({
        layers: [
          {
            name: 'body',
            cels: [{ from: 'a' }, [{ from: 'b', dx: 3 }]],
            match,
            cut: [[4, 4, 4, 4]],
          },
          { name: 'head', still: { from: 'a' }, match },
        ],
      }),
      context,
    );
    const { cels, ms } = job.animations[0]!;
    expect(cels['head']!.flat().map((p) => [p.dx, p.dy])).toEqual([
      [0, 0],
      [1, 2],
    ]);
    expect(cels['body']!.flat().map((p) => [p.png, p.dx, p.paint])).toEqual([
      ['/art/a.png', 0, [[4, 4, '']]],
      ['/art/b.png', 3, [[5, 6, '']]],
    ]);
    expect(ms).toBe(125);
    expect(job.layers).toEqual(['original (hidden)', 'body', 'head']);
  });

  it('nudges every layer of a frame but the hidden original', () => {
    const job = resolveRecipe(
      recipe({
        nudge: { '1': [-2, 0] },
        layers: [{ name: 'body', cels: [{ from: 'a' }, { from: 'b' }] }],
      }),
      context,
    );
    const { cels } = job.animations[0]!;
    expect(cels['body']!.flat().map((p) => p.dx)).toEqual([0, -2]);
    expect(cels['original (hidden)']!.flat().map((p) => p.dx)).toEqual([0, 0]);
  });

  it('splits off the colours of a mask', () => {
    const mask: Array<[number, number, number, number, ...string[]]> = [[1, 2, 3, 4, 'ff0000']];
    const job = resolveRecipe(
      recipe({ layers: [{ name: 'arm', still: { from: 'a', mask } }] }),
      context,
    );
    expect(job.animations[0]!.cels['arm']![0]![0]!.mask).toEqual([
      { x0: 1, y0: 2, x1: 3, y1: 4, only: ['ff0000'] },
    ]);
  });

  it('refuses a wrong number of cels, and a layer without any picture', () => {
    expect(() =>
      resolveRecipe(recipe({ layers: [{ name: 'x', cels: [{ from: 'a' }] }] }), context),
    ).toThrow('1 cels for 2');
    expect(() => resolveRecipe(recipe({ layers: [{ name: 'x' }] }), context)).toThrow(
      'needs either',
    );
  });
});
