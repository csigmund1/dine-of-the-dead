import type Phaser from 'phaser';
import type { GameState } from '../sim/state';
import type { Worker } from '../sim/workers';
import { choosePose, newFidgetTimer, type FidgetTimer, type Pose } from './pose';
import { animationMs, findAnimation, phaserAnimKey, type SpriteIndex } from './spriteIndex';
import { setDepthIfChanged, syncSprites } from './spriteSync';
import type { View } from './view';
import type { Motion } from './motion';
import { WORKER_FACING, WORKER_VIEWS, type WorkerView } from './walkerView';

const SPRITE = 'worker';
const POSES: readonly Pose[] = ['idle', 'fidget', 'walk', 'walk-carry'];

/** A worker's sprite and when it next fidgets. */
interface Figure {
  sprite: Phaser.GameObjects.Sprite;
  timer: FidgetTimer;
  destroy(): void;
}

/**
 * Draws the workers with their packed sprite: walking while they walk (hands held in front while
 * carrying); standing, a still idle with a fidget every few seconds.
 */
export class WorkerFigures {
  private readonly figures = new Map<number, Figure>();
  /** Phaser animation key per pose and drawn view. */
  private readonly keys = {} as Record<Pose, Record<WorkerView, string>>;
  /** How long one fidget lasts, per drawn view. */
  private readonly fidgetMs = {} as Record<WorkerView, number>;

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
        const anim = findAnimation(entry, pose, direction);
        if (!anim) throw new Error(`The ${SPRITE} sprite has no ${pose}-${direction} animation`);
        this.keys[pose][direction] = phaserAnimKey(SPRITE, anim);
        if (pose === 'fidget') this.fidgetMs[direction] = animationMs(anim);
      }
    }
  }

  /** Call once per frame; `nowMs` is the scene clock (real time, not sim time). */
  update(state: GameState, nowMs: number): void {
    syncSprites(
      this.figures,
      state.workers,
      () => {
        const sprite = this.view.world(this.scene.add.sprite(0, 0, SPRITE));
        return { sprite, timer: newFidgetTimer(), destroy: () => sprite.destroy() };
      },
      (figure, worker) => this.place(state, figure, worker, nowMs),
    );
  }

  /** Sprite of a worker by id (for browser tests). */
  sprite(id: number): Phaser.GameObjects.Sprite | undefined {
    return this.figures.get(id)?.sprite;
  }

  private place(state: GameState, figure: Figure, worker: Worker, nowMs: number): void {
    const { view, flipX } = WORKER_FACING[worker.facing];
    const drawn = this.motion.drawn(state, worker);
    const walking = drawn.moving ? (worker.carrying ? 'walk-carry' : 'walk') : null;
    const pose = choosePose(figure.timer, walking, nowMs, this.fidgetMs[view], this.random);
    const key = this.keys[pose][view];
    const { sprite } = figure;
    if (sprite.anims.currentAnim?.key !== key) sprite.play(key);
    sprite.setFlipX(flipX).setPosition(drawn.foot.x, drawn.foot.y);
    setDepthIfChanged(sprite, drawn.depth);
  }
}
