import { expect, test, type Page } from '@playwright/test';
import type { RestaurantScene } from '../../src/game/scenes/RestaurantScene';
import { clickTile, noArrivals, shotAround, startGame } from './helpers';

/** One drawn frame of the first worker while it handles a load. */
interface Sample {
  handling: 'pickup' | 'dropoff' | null;
  carrying: boolean;
  frame: string;
  pos: { col: number; row: number };
  /** The carried load's bottom on screen, while there is one. */
  loadY: number | null;
}

/** Samples the first worker every drawn frame until it has stopped handling loads for a while. */
function sampleHandling(page: Page): Promise<Sample[]> {
  return page.evaluate(
    () =>
      new Promise<Sample[]>((resolve) => {
        const game = window.__game!;
        const scene = game.scene.getScene('Restaurant') as RestaurantScene;
        const out: Sample[] = [];
        let idleFrames = 0;
        const sample = () => {
          const worker = window.__session!.state.workers[0]!;
          if (worker.handling) idleFrames = 0;
          else if (out.length) idleFrames++;
          if (worker.handling || out.length) {
            out.push({
              handling: worker.handling?.kind ?? null,
              carrying: worker.carrying !== null,
              frame: scene.workerLook(worker.id)!.frame,
              pos: { ...worker.pos },
              loadY: scene.carriedLook(worker.id)?.y ?? null,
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
    return `${worker.handling?.kind ?? 'none'}:${scene.workerLook(worker.id)!.frame}`;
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
  const errors = await startGame(page, '?dev');
  await noArrivals(page);
  // The counter is beside the stove: the worker takes the pot and puts it down on the same spot.
  await clickTile(page, { col: 1, row: 0 }); // the stove
  await page.getByRole('button', { name: /Brain Bites/ }).click();
  await page.evaluate(() => {
    const stove = window.__session!.state.items.find((i) => i.kind === 'stove')!;
    if ('job' in stove && stove.job) stove.job.remainingMs = 0; // cooked at once
  });

  // Screenshots part way through each: reaching for the pot, then lowering it.
  const shots = (async () => {
    for (const [moment, file] of [
      [/^pickup:place-(se|ne)-3$/, 'pickup'],
      [/^dropoff:place-(se|ne)-1$/, 'dropoff'],
    ] as const) {
      await expect
        .poll(() => handlingLook(page), { timeout: 15_000, intervals: [20] })
        .toMatch(moment);
      await shotAround(page, { col: 2, row: 0 }, `test-results/worker-place-${file}.png`);
    }
  })();
  const samples = await sampleHandling(page);
  await shots;

  // Pick-up: place backwards, all seven frames, ending on the holding frame; then put down
  // forwards, ending empty-handed.
  expect(placeFrames(samples, 'pickup')).toEqual([6, 5, 4, 3, 2, 1, 0]);
  expect(placeFrames(samples, 'dropoff')).toEqual([0, 1, 2, 3, 4, 5, 6]);
  // The worker never moves while handling.
  const handling = samples.filter((s) => s.handling);
  expect(new Set(handling.map((s) => JSON.stringify(s.pos))).size).toBe(1);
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
