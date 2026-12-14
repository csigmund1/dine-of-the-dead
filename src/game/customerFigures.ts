import type Phaser from 'phaser';
import type { GameState } from '../sim/state';
import type { Motion } from './motion';
import {
  CUSTOMER_SPRITES,
  CUSTOMER_POSES,
  customerSprite,
  customerPose,
  isSeated,
  type CustomerSprite,
  type CustomerPose,
} from './pose';
import { animationKeys, spriteEntry, type SpriteIndex } from './spriteIndex';
import { setDepthIfChanged, syncSprites } from './spriteSync';
import type { View } from './view';
import { FIGURE_FACING, FIGURE_VIEWS, type FigureView } from './walkerView';

/**
 * How far behind its chair a zombie seated with its back to the viewer draws: the chair's back is
 * nearer the viewer than the zombie, so it covers the zombie's lower back. (Facing the viewer, the
 * zombie draws in front of its chair, as anyone on an item does: see walkerDepth.)
 */
const BEHIND_CHAIR = 0.5;

/**
 * Draws the zombies with their packed sprite: walking while they move, seated in their chair
 * waiting and then eating, standing otherwise.
 */
export class CustomerFigures {
  private readonly sprites = new Map<number, Phaser.GameObjects.Sprite>();
  /** Phaser animation key per sprite, pose and drawn view. */
  private readonly keys: Record<CustomerSprite, Record<CustomerPose, Record<FigureView, string>>>;

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly view: View,
    private readonly motion: Motion,
    index: SpriteIndex,
  ) {
    this.keys = Object.fromEntries(
      CUSTOMER_SPRITES.map((sprite) => [
        sprite,
        animationKeys(sprite, spriteEntry(index, sprite), CUSTOMER_POSES, FIGURE_VIEWS),
      ]),
    ) as typeof this.keys;
  }

  /** Call once per frame. */
  update(state: GameState): void {
    syncSprites(
      this.sprites,
      state.customers,
      (customer) => this.view.world(this.scene.add.sprite(0, 0, customerSprite(customer.id))),
      (sprite, customer) => {
        const { foot, depth, moving } = this.motion.drawn(customer);
        const { view, flipX } = FIGURE_FACING[customer.facing];
        const pose = customerPose(customer.stage, moving);
        sprite
          .play(this.keys[customerSprite(customer.id)][pose][view], true)
          .setFlipX(flipX)
          .setPosition(foot.x, foot.y);
        setDepthIfChanged(sprite, isSeated(pose) && view === 'ne' ? depth - BEHIND_CHAIR : depth);
      },
    );
  }

  /** Sprite of a customer by id (for browser tests). */
  sprite(id: number): Phaser.GameObjects.Sprite | undefined {
    return this.sprites.get(id);
  }
}
