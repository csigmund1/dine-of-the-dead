import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { readPng } from '../../scripts/sprites/image';
import { PLACE_ANIMATION } from '../sim/workers';
import {
  CARRY_HANDS,
  choosePose,
  CUSTOMER_SPRITES,
  customerPose,
  customerSprite,
  FIDGET_GAP_MS,
  fidgetGap,
  newFidgetTimer,
  placeFrame,
  placeHands,
  PLACE_HANDS,
  SEATED_HEAD_TOP,
  seatedHeadTop,
  VIP_SPRITES,
  ZOMBIE_SPRITES,
  type FidgetTimer,
  type WalkPose,
  type ZombieSprite,
} from './pose';

const FIDGET_MS = 1000;
/** A fixed "random" value: 0 gives the shortest gap between fidgets. */
const always = (value: number) => () => value;
/**
 * One frame's pose with the shortest gap between fidgets: walking as `walk` says (null: standing),
 * carrying when walking with `walk-carry` or `holding`.
 */
const step = (timer: FidgetTimer, walk: WalkPose | null, t: number, holding = false) =>
  choosePose(timer, walk !== null, walk === 'walk-carry' || holding, t, FIDGET_MS, always(0));

describe('fidgetGap', () => {
  it('spans the gap range', () => {
    expect(fidgetGap(always(0))).toBe(FIDGET_GAP_MS.min);
    expect(fidgetGap(always(0.999999))).toBeCloseTo(FIDGET_GAP_MS.max, 0);
  });
});

describe('choosePose', () => {
  it('walks while walking, whatever the timer says', () => {
    const timer = newFidgetTimer();
    expect(step(timer, 'walk', 0)).toBe('walk');
    expect(step(timer, 'walk', 60_000)).toBe('walk');
  });

  it('walks with the carrying walk when told to, and stands idle as usual', () => {
    const timer = newFidgetTimer();
    expect(step(timer, 'walk-carry', 0)).toBe('walk-carry');
    expect(step(timer, null, 10)).toBe('idle');
  });

  it('stands still, fidgets once after the gap, then stands still again', () => {
    const timer = newFidgetTimer();
    const gap = FIDGET_GAP_MS.min;
    const pose = (t: number) => step(timer, null, t);
    expect(pose(0)).toBe('idle');
    expect(pose(gap - 1)).toBe('idle');
    expect(pose(gap)).toBe('fidget');
    expect(pose(gap + FIDGET_MS - 1)).toBe('fidget');
    expect(pose(gap + FIDGET_MS)).toBe('idle');
    // The next fidget comes a whole gap after this one ended.
    expect(pose(gap + FIDGET_MS + gap - 1)).toBe('idle');
    expect(pose(gap + FIDGET_MS + gap)).toBe('fidget');
  });

  it('restarts the wait when the figure stops walking', () => {
    const timer = newFidgetTimer();
    const gap = FIDGET_GAP_MS.min;
    step(timer, null, 0);
    step(timer, 'walk', gap - 10); // walks just before the fidget
    expect(step(timer, null, gap)).toBe('idle');
    expect(step(timer, null, 2 * gap)).toBe('fidget');
  });

  it('cuts a fidget short when the figure starts walking', () => {
    const timer = newFidgetTimer();
    const gap = FIDGET_GAP_MS.min;
    step(timer, null, 0);
    expect(step(timer, null, gap)).toBe('fidget');
    expect(step(timer, 'walk', gap + 10)).toBe('walk');
    expect(step(timer, null, gap + 20)).toBe('idle');
  });

  it('stands holding the load in front while carrying, and never fidgets then', () => {
    const timer = newFidgetTimer();
    expect(step(timer, null, 0, true)).toBe('stand-carry');
    expect(step(timer, null, 60_000, true)).toBe('stand-carry');
    expect(step(timer, 'walk-carry', 60_010)).toBe('walk-carry');
    // Put down: the wait for a fidget starts again.
    expect(step(timer, null, 60_020)).toBe('idle');
    expect(step(timer, null, 60_020 + FIDGET_GAP_MS.min)).toBe('fidget');
  });
});

describe('placeFrame', () => {
  const at = placeFrame;

  it('plays place forwards for a drop-off, one frame every 125 ms, holding the last', () => {
    expect([0, 124, 125, 374, 375, 750, 874, 900].map((ms) => at('dropoff', ms))).toEqual([
      0, 0, 1, 2, 3, 6, 6, 6,
    ]);
  });

  it('plays it backwards for a pick-up, ending on the holding frame', () => {
    expect([0, 125, 625, 750, 900].map((ms) => at('pickup', ms))).toEqual([6, 5, 1, 0, 0]);
  });

  it('starts on the first frame even when drawn just before the handling began', () => {
    expect(at('dropoff', -50)).toBe(0);
  });
});

describe('placeHands', () => {
  it('has a hand position for each frame of place that holds the load', () => {
    expect(PLACE_HANDS).toHaveLength(PLACE_ANIMATION.handsDownFrame + 1);
  });

  it('lowers the hands as the load goes down, then keeps them there', () => {
    expect(placeHands(0)).toEqual(CARRY_HANDS);
    const heights = [0, 1, 2, 3, 6].map((f) => placeHands(f).y);
    expect(heights).toEqual([-16, -12, -9, -9, -9]);
  });
});

describe('customerPose', () => {
  const pose = (...args: Parameters<typeof customerPose>) => customerPose(...args).pose;

  it('walks while moving, whatever the stage', () => {
    expect(pose('arriving', true)).toBe('walk');
    expect(pose('leaving', true)).toBe('walk');
    // Still gliding onto its chair on the tick it sat down.
    expect(pose('waiting', true)).toBe('walk');
    // Still gliding onto the door tile: the walk plays on.
    expect(customerPose('arriving', true, true)).toEqual({ pose: 'walk', held: false });
  });

  it('sits in its chair while waiting, then eats', () => {
    expect(pose('waiting', false)).toBe('sit');
    expect(pose('eating', false)).toBe('eat');
  });

  it('stands when held up on its way in or about to leave', () => {
    expect(customerPose('arriving', false)).toEqual({ pose: 'idle', held: false });
    expect(pose('leaving', false)).toBe('idle');
  });

  it('keeps the walk frame it stopped on while pausing at the door', () => {
    expect(customerPose('arriving', false, true)).toEqual({ pose: 'walk', held: true });
  });
});

describe('customerSprite', () => {
  const ids = Array.from({ length: 40 }, (_, i) => i + 1);
  const normal = (id: number) => customerSprite({ id, kind: 'normal' });

  it('keeps the same look for a customer', () => {
    for (const id of ids) expect(normal(id)).toBe(normal(id));
  });

  it('gives every look out, not simply in turn', () => {
    const looks = ids.map(normal);
    const n = CUSTOMER_SPRITES.length;
    for (const sprite of CUSTOMER_SPRITES) {
      expect(looks.filter((l) => l === sprite).length).toBeGreaterThan(ids.length / (2 * n));
    }
    expect(looks.every((look, i) => i < n || look === looks[i - n])).toBe(false);
  });

  it('draws a VIP by its kind, whatever its id', () => {
    for (const id of ids)
      expect(customerSprite({ id, kind: 'high-roller' })).toBe('zombie-high-roller');
  });

  it('never picks a VIP look for an ordinary zombie', () => {
    const looks = new Set<string>(ids.map(normal));
    for (const vip of Object.values(VIP_SPRITES)) expect(looks.has(vip)).toBe(false);
  });
});

describe('seated heads', () => {
  const anchors = JSON.parse(readFileSync('art/sprites.json', 'utf8')) as {
    sprites: Record<string, { anchor: { x: number; y: number } }>;
  };

  it.each(ZOMBIE_SPRITES.flatMap((look) => (['se', 'ne'] as const).map((view) => [look, view])))(
    '%s %s: SEATED_HEAD_TOP matches the top centre of the head in the art',
    (look, view) => {
      const img = readPng(`art/final/${look}/sit-${view}-0.png`);
      const opaque = (x: number, y: number) => img.data[(y * img.width + x) * 4 + 3]! > 0;
      const rows = Array.from({ length: img.height }, (_, y) =>
        Array.from({ length: img.width }, (_, x) => x).filter((x) => opaque(x, y)),
      );
      const top = rows.findIndex((xs) => xs.length > 0);
      const head = rows.slice(top, top + 10).flat();
      const anchor = anchors.sprites[look]!.anchor;
      expect(SEATED_HEAD_TOP[look as ZombieSprite][view as 'se' | 'ne']).toEqual({
        x: (Math.min(...head) + Math.max(...head) + 1) / 2 - anchor.x,
        y: top - anchor.y,
      });
    },
  );

  it('mirrors the head for the two flipped facings', () => {
    const look = 'zombie';
    const se = SEATED_HEAD_TOP[look].se;
    expect(seatedHeadTop(look, 'colPlus')).toEqual(se);
    expect(seatedHeadTop(look, 'rowPlus')).toEqual({ x: -se.x, y: se.y });
    expect(seatedHeadTop(look, 'colMinus')).toEqual({
      x: -SEATED_HEAD_TOP[look].ne.x,
      y: SEATED_HEAD_TOP[look].ne.y,
    });
  });
});
