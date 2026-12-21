import type Phaser from 'phaser';
import { CUSTOMER_SPEED, customerSpeed, isPausingAtTheDoor, type Customer } from '../sim/customers';
import type { GameState } from '../sim/state';
import type { Motion } from './motion';
import {
  CUSTOMER_POSES,
  customerPose,
  ZOMBIE_SPRITES,
  type CustomerPose,
  type ZombieSprite,
} from './pose';
import { animationKeys, spriteEntry, type SpriteIndex } from './spriteIndex';
import { setDepthIfChanged, syncSprites } from './spriteSync';
import type { View } from './view';
import { FIGURE_FACING, FIGURE_VIEWS, type FigureView } from './walkerView';

/**
 * Draws the zombies with their packed sprite: walking while they move, seated in their chair
 * waiting and then eating, standing otherwise; pausing at the door, on the walk frame it stopped
 * on. A seated one draws over its chair, as anyone on an item does (walkerDepth); the scene draws a
 * backrest nearer the viewer over it again.
 */
export class CustomerFigures {
  private readonly sprites = new Map<number, Phaser.GameObjects.Sprite>();
  /** Phaser animation key per sprite, pose and drawn view. */
  private readonly keys: Record<ZombieSprite, Record<CustomerPose, Record<FigureView, string>>>;

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly view: View,
    private readonly motion: Motion,
    /** The sprite each zombie is drawn with. */
    private readonly spriteOf: (customer: Customer) => ZombieSprite,
    index: SpriteIndex,
  ) {
    this.keys = Object.fromEntries(
      ZOMBIE_SPRITES.map((sprite) => [
        sprite,
        animationKeys(sprite, spriteEntry(index, sprite), CUSTOMER_POSES, FIGURE_VIEWS),
      ]),
    ) as typeof this.keys;
  }

  /** Call once per frame. */
  update(state: GameState): void {
    // The walk plays faster with the walking, so feet don't slide.
    const walkPace = customerSpeed(state) / CUSTOMER_SPEED;
    syncSprites(
      this.sprites,
      state.customers,
      (customer) => this.view.world(this.scene.add.sprite(0, 0, this.spriteOf(customer))),
      (sprite, customer) => {
        const { foot, depth, moving } = this.motion.drawn(customer);
        const { view, flipX } = FIGURE_FACING[customer.facing];
        const { pose, held } = customerPose(customer.stage, moving, isPausingAtTheDoor(customer));
        play(sprite, this.keys[this.spriteOf(customer)][pose][view], held);
        sprite.setFlipX(flipX).setPosition(foot.x, foot.y);
        sprite.anims.timeScale = moving ? walkPace : 1;
        setDepthIfChanged(sprite, depth);
      },
    );
  }

  /** Sprite of a customer by id (for browser tests). */
  sprite(id: number): Phaser.GameObjects.Sprite | undefined {
    return this.sprites.get(id);
  }
}

/**
 * Plays `key` on the sprite, carrying on from its current frame if it is already showing; `held`
 * stops it on the frame it is on (a new animation starts held on its first frame).
 */
function play(sprite: Phaser.GameObjects.Sprite, key: string, held: boolean): void {
  const { anims } = sprite;
  if (held && anims.currentAnim?.key === key) {
    anims.pause();
    return;
  }
  // A paused animation counts as not playing: resume it so play() carries on from its frame.
  if (anims.isPaused) anims.resume();
  sprite.play(key, true);
  if (held) anims.pause();
}
