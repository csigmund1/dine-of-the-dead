import { expect, it } from 'vitest';
import { reviewPage, type Clip, type ReviewText } from './review.ts';

const clip: Clip = {
  fps: 8,
  anchor: { x: 1, y: 1 },
  width: 2,
  height: 2,
  path: 'p',
  frames: ['f'],
};
const review: ReviewText = {
  title: '</script>$&',
  intro: [],
  notes: [],
  sprites: [
    {
      name: 'Worker',
      before: 'worker',
      after: 'worker-refined-drafts',
      source: 's',
      animations: ['walk-se'],
      tilesPerSecond: 2,
      findings: [],
      numbers: [],
      limits: [],
    },
  ],
};

it('fills in both clips, and text cannot break out of the script', () => {
  const page = reviewPage('const review = /*REVIEW*/ null;', review, (sprite) => ({
    ...clip,
    path: sprite,
  }));
  expect(page).not.toContain('</script>');
  const data = JSON.parse(page.slice('const review = '.length, -1)) as {
    title: string;
    sprites: Array<{ clips: Array<{ before: Clip; after: Clip }> }>;
  };
  expect(data.title).toBe(review.title);
  expect(data.sprites[0]!.clips[0]!.before.path).toBe('worker');
  expect(data.sprites[0]!.clips[0]!.after.path).toBe('worker-refined-drafts');
});
