import { expect, test, type Page } from '@playwright/test';
import type { RestaurantScene } from '../../src/game/scenes/RestaurantScene';
import { cookAt, noArrivals, shotAround, startGame } from './helpers';

/** One drawn frame of the first worker while it handles a load. */
interface Sample {
  handling: 'pickup' | 'dropoff' | null;
  carrying: boolean;
  frame: string;
  pos: { col: number; row: number };
  /** The carried load's bottom on screen, while there is one. */
  loadY: number | null;
}

/** Samples the first worker every drawn frame until a while after it has put a load down. */
function sampleHandling(page: Page): Promise<Sample[]> {
  return page.evaluate(
    () =>
      new Promise<Sample[]>((resolve) => {
        const game = window.__game!;
        const scene = game.scene.getScene('Restaurant') as RestaurantScene;
        const out: Sample[] = [];
        let idleFrames = 0;
        let putDown = false;
        const sample = () => {
          const worker = window.__session!.state.workers[0]!;
          if (worker.handling?.kind === 'dropoff') putDown = true;
          if (worker.handling) idleFrames = 0;
          else if (putDown) idleFrames++;
          if (worker.handling || out.length) {
            out.push({
              handling: worker.handling?.kind ?? null,
              carrying: worker.carrying !== null,
              frame: scene.probe.workerLook(worker.id)!.frame,
              pos: { ...worker.pos },
              loadY: scene.probe.carriedLook(worker.id)?.y ?? null,
            });
          }
          if (idleFrames > 30) {
            game.events.off('postrender', sample);
            resolve(out);
          }
        };
        game.events.on('postrender', sample);
      }),
  );
}

/** "<handling kind>:<frame shown>" for the first worker, e.g. "pickup:place-se-3". */
function handlingLook(page: Page): Promise<string> {
  return page.evaluate(() => {
    const worker = window.__session!.state.workers[0]!;
    const scene = window.__game!.scene.getScene('Restaurant') as RestaurantScene;
    return `${worker.handling?.kind ?? 'none'}:${scene.probe.workerLook(worker.id)!.frame}`;
  });
}

/** The frame number in a frame name, e.g. 3 for "place-se-3". */
const frameNo = (frame: string): number => Number(frame.split('-').at(-1));

/** The `place` frame numbers shown while handling of this kind, in order, repeats dropped. */
const placeFrames = (samples: Sample[], kind: 'pickup' | 'dropoff'): number[] =>
  samples
    .filter((s) => s.handling === kind && s.frame.startsWith('place-'))
    .map((s) => frameNo(s.frame))
    .filter((f, i, all) => f !== all[i - 1]);

test('the worker stands to pick up and put down a pot, playing place out in full', async ({
  page,
}) => {
  // Half speed: sampling every rendered frame, a slow frame under load must not skip a place frame.
  const errors = await startGame(page, '?dev&speed=0.5');
  await noArrivals(page);
  // The worker takes the pot from in front of the stove, at (1,1), and puts it down from in front
  // of the counter, at (3,1).
  await cookAt(page, { col: 1, row: 0 }); // the stove
  await page.evaluate(() => {
    const stove = window.__session!.state.items.find((i) => i.kind === 'stove')!;
    if ('job' in stove && stove.job) stove.job.remainingMs = 0; // cooked at once
  });

  // Screenshots part way through each: reaching for the pot, then lowering it.
  const shots = (async () => {
    for (const [moment, file, tile] of [
      [/^pickup:place-ne-3$/, 'pickup', { col: 1, row: 1 }],
      [/^dropoff:place-ne-1$/, 'dropoff', { col: 3, row: 1 }],
    ] as const) {
      await expect
        .poll(() => handlingLook(page), { timeout: 15_000, intervals: [20] })
        .toMatch(moment);
      await shotAround(page, tile, `test-results/worker-place-${file}.png`);
    }
  })();
  const samples = await sampleHandling(page);
  await shots;

  // Pick-up: place backwards, all seven frames, ending on the holding frame; then put down
  // forwards, ending empty-handed.
  expect(placeFrames(samples, 'pickup')).toEqual([6, 5, 4, 3, 2, 1, 0]);
  expect(placeFrames(samples, 'dropoff')).toEqual([0, 1, 2, 3, 4, 5, 6]);
  // The worker stands in front of each, facing it (up-right, "ne"), and never moves while handling.
  for (const [kind, front] of [
    ['pickup', { col: 1, row: 1 }],
    ['dropoff', { col: 3, row: 1 }],
  ] as const) {
    const handling = samples.filter((s) => s.handling === kind);
    expect(handling.every((s) => s.pos.col === front.col && s.pos.row === front.row)).toBe(true);
    expect(handling.every((s) => /-ne-/.test(s.frame))).toBe(true);
  }
  // The pot is taken with the hands down, and lowered with them before it is let go.
  const firstHeld = samples.find((s) => s.carrying)!;
  expect(frameNo(firstHeld.frame)).toBeLessThanOrEqual(2);
  const lowering = samples
    .filter((s) => s.handling === 'dropoff' && s.loadY !== null)
    .map((s) => s.loadY!);
  expect(lowering.at(-1)!).toBeGreaterThan(lowering[0]!);
  expect(lowering.every((y, i) => i === 0 || y >= lowering[i - 1]!)).toBe(true);
  // Afterwards: standing empty-handed.
  expect(samples.at(-1)!.carrying).toBe(false);
  expect(samples.at(-1)!.frame).toMatch(/^(idle|fidget)-(se|ne)-\d$/);
  expect(errors).toEqual([]);
});
