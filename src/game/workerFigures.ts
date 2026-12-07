import type Phaser from 'phaser';
import type { GameState } from '../sim/state';
import type { Worker } from '../sim/workers';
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
  animationMs,
  findAnimation,
  phaserAnimKey,
  type SpriteAnimation,
  type SpriteEntry,
  type SpriteIndex,
} from './spriteIndex';
import { setDepthIfChanged, syncSprites } from './spriteSync';
import type { View } from './view';
import type { Motion } from './motion';
import { WORKER_FACING, WORKER_VIEWS, type WorkerView } from './walkerView';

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

/**
 * Draws the workers with their packed sprite: walking while they walk (hands held in front while
 * carrying); standing, a still idle with a fidget every few seconds, or holding a load in front;
 * at a pick-up or drop-off, the frame of `place` the sim's handling has reached.
 */
export class WorkerFigures {
  private readonly figures = new Map<number, Figure>();
  /** Phaser animation key per pose and drawn view. */
  private readonly keys = {} as Record<Pose, Record<WorkerView, string>>;
  /** How long one fidget lasts, per drawn view. */
  private readonly fidgetMs = {} as Record<WorkerView, number>;
  /** The frames of `place`, per drawn view. */
  private readonly placeFrames = {} as Record<WorkerView, readonly string[]>;

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly view: View,
    private readonly motion: Motion,
    index: SpriteIndex,
    private readonly random: () => number = Math.random,
  ) {
    const entry = index.sprites[SPRITE];
    if (!entry) throw new Error(`No "${SPRITE}" sprite in the sprite index`);
    for (const pose of POSES) {
      this.keys[pose] = {} as Record<WorkerView, string>;
      for (const direction of WORKER_VIEWS) {
        const anim = animation(entry, pose, direction);
        this.keys[pose][direction] = phaserAnimKey(SPRITE, anim);
        if (pose === 'fidget') this.fidgetMs[direction] = animationMs(anim);
      }
    }
    for (const d of WORKER_VIEWS) this.placeFrames[d] = animation(entry, 'place', d).frames;
  }

  /** Call once per frame; `nowMs` is the scene clock (real time, not sim time). */
  update(state: GameState, nowMs: number): void {
    syncSprites(
      this.figures,
      state.workers,
      () => {
        const sprite = this.view.world(this.scene.add.sprite(0, 0, SPRITE));
        const timer = newFidgetTimer();
        return { sprite, timer, shown: '', hands: CARRY_HANDS, destroy: () => sprite.destroy() };
      },
      (figure, worker) => this.place(state, figure, worker, nowMs),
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

  private place(state: GameState, figure: Figure, worker: Worker, nowMs: number): void {
    const { view, flipX } = WORKER_FACING[worker.facing];
    const drawn = this.motion.drawn(state, worker);
    const { sprite } = figure;
    let hands = CARRY_HANDS;
    if (worker.handling && !drawn.moving) {
      const frame = placeFrame(worker.handling.kind, this.motion.handlingMs(worker.handling));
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

function animation(entry: SpriteEntry, base: string, direction: WorkerView): SpriteAnimation {
  const anim = findAnimation(entry, base, direction);
  if (!anim) throw new Error(`The ${SPRITE} sprite has no ${base}-${direction} animation`);
  return anim;
}
