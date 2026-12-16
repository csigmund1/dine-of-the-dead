import type Phaser from 'phaser';
import type { GameState } from '../sim/state';
import { handlingPerTick, WORKER_SPEED, workerSpeed, type Worker } from '../sim/workers';
import type { Point } from './iso';
import {
  CARRY_HANDS,
  choosePose,
  newFidgetTimer,
  placeFrame,
  placeHands,
  type FidgetTimer,
  type Pose,
} from './pose';
import {
  animationKeys,
  animationMs,
  requireAnimation,
  spriteEntry,
  type SpriteIndex,
} from './spriteIndex';
import { setDepthIfChanged, syncSprites } from './spriteSync';
import type { View } from './view';
import type { Motion } from './motion';
import { FIGURE_FACING, FIGURE_VIEWS, type FigureView } from './walkerView';

const SPRITE = 'worker';
const POSES: readonly Pose[] = ['idle', 'fidget', 'stand-carry', 'walk', 'walk-carry'];

/**
 * A worker's sprite, when it next fidgets, what it shows (an animation key or a frame name) and
 * where its hands are this frame, from its feet (mirrored with the figure).
 */
interface Figure {
  sprite: Phaser.GameObjects.Sprite;
  timer: FidgetTimer;
  shown: string;
  hands: Point;
  destroy(): void;
}

/** How fast this restaurant's workers are. */
interface Pace {
  /** See handlingPerTick in workers.ts. */
  handlingPerTick: number;
  /** Walking speed over the base speed: the walk plays this much faster, so feet don't slide. */
  walk: number;
}

/**
 * Draws the workers with their packed sprite: walking while they walk (hands held in front while
 * carrying); standing, a still idle with a fidget every few seconds, or holding a load in front;
 * at a pick-up or drop-off, the frame of `place` the sim's handling has reached.
 */
export class WorkerFigures {
  private readonly figures = new Map<number, Figure>();
  /** Phaser animation key per pose and drawn view. */
  private readonly keys: Record<Pose, Record<FigureView, string>>;
  /** How long one fidget lasts, per drawn view. */
  private readonly fidgetMs = {} as Record<FigureView, number>;
  /** The frames of `place`, per drawn view. */
  private readonly placeFrames = {} as Record<FigureView, readonly string[]>;

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly view: View,
    private readonly motion: Motion,
    index: SpriteIndex,
    private readonly random: () => number = Math.random,
  ) {
    const entry = spriteEntry(index, SPRITE);
    this.keys = animationKeys(SPRITE, entry, POSES, FIGURE_VIEWS);
    for (const view of FIGURE_VIEWS) {
      this.fidgetMs[view] = animationMs(requireAnimation(SPRITE, entry, 'fidget', view));
      this.placeFrames[view] = requireAnimation(SPRITE, entry, 'place', view).frames;
    }
  }

  /** Call once per frame; `nowMs` is the scene clock (real time, not sim time). */
  update(state: GameState, nowMs: number): void {
    const pace: Pace = {
      handlingPerTick: handlingPerTick(state),
      walk: workerSpeed(state) / WORKER_SPEED,
    };
    syncSprites(
      this.figures,
      state.workers,
      () => {
        const sprite = this.view.world(this.scene.add.sprite(0, 0, SPRITE));
        const timer = newFidgetTimer();
        return { sprite, timer, shown: '', hands: CARRY_HANDS, destroy: () => sprite.destroy() };
      },
      (figure, worker) => this.place(figure, worker, pace, nowMs),
    );
  }

  /**
   * Where a worker's hands hold a load as drawn this frame, from its feet in world px (call after
   * update). The carried load is drawn there.
   */
  hands(id: number): Point {
    return this.figures.get(id)?.hands ?? CARRY_HANDS;
  }

  /** Sprite of a worker by id (for browser tests). */
  sprite(id: number): Phaser.GameObjects.Sprite | undefined {
    return this.figures.get(id)?.sprite;
  }

  private place(figure: Figure, worker: Worker, pace: Pace, nowMs: number): void {
    const { view, flipX } = FIGURE_FACING[worker.facing];
    const drawn = this.motion.drawn(worker);
    const { sprite } = figure;
    let hands = CARRY_HANDS;
    if (worker.handling && !drawn.moving) {
      const ms = this.motion.handlingMs(worker.handling, pace.handlingPerTick);
      const frame = placeFrame(worker.handling.kind, ms);
      this.showFrame(figure, this.placeFrames[view][frame] ?? '');
      hands = placeHands(frame);
    } else {
      const carrying = worker.carrying !== null;
      const pose = choosePose(
        figure.timer,
        drawn.moving,
        carrying,
        nowMs,
        this.fidgetMs[view],
        this.random,
      );
      this.play(figure, this.keys[pose][view]);
      sprite.anims.timeScale = drawn.moving ? pace.walk : 1;
    }
    figure.hands = flipX ? { x: -hands.x, y: hands.y } : hands;
    sprite.setFlipX(flipX).setPosition(drawn.foot.x, drawn.foot.y);
    setDepthIfChanged(sprite, drawn.depth);
  }

  private play(figure: Figure, key: string): void {
    if (figure.shown === key) return;
    figure.sprite.play(key);
    figure.shown = key;
  }

  private showFrame(figure: Figure, frame: string): void {
    if (figure.shown === frame) return;
    figure.sprite.anims.stop();
    figure.sprite.setFrame(frame);
    figure.shown = frame;
  }
}
