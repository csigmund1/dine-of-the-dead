import type Phaser from 'phaser';
import type { RecipeId } from '../sim/recipes';
import { servingLook } from './dishArt';
import type { Point } from './iso';
import { OVERLAY_DEPTH } from './itemEditor';
import { TEX, THOUGHT_BUBBLE_ART, THOUGHT_BUBBLE_ORIGIN } from './placeholderArt';
import { setDepthIfChanged, syncSprites, type Look } from './spriteSync';
import type { View } from './view';

/** A thought bubble to draw: whose, the dish it shows, where its tail ends (world px), its depth. */
export interface BubbleAt {
  id: number;
  recipeId: RecipeId;
  tip: Point;
  /** The zombie's own depth; the bubble is lifted above all furniture and walkers. */
  depth: number;
}

/**
 * Bubbles draw over all furniture and walkers (never behind a chair's backrest), nearer zombies'
 * over farther ones, and under the edit-mode overlays.
 */
const BUBBLE_DEPTH = OVERLAY_DEPTH / 2;

/**
 * Where the dish picture's frame is centred, from the tip of the bubble's tail (world px). Dishes
 * sit a little low in their frames (their middles 0.5–3 px below the frame's), so the frame goes 1 px
 * above the bubble's middle.
 */
const DISH_FROM_TIP = {
  x: THOUGHT_BUBBLE_ART.content.x - THOUGHT_BUBBLE_ART.tip.x,
  y: THOUGHT_BUBBLE_ART.content.y - THOUGHT_BUBBLE_ART.tip.y - 1,
};

/** One thought bubble, and the picture of the dish in it, per zombie waiting for food. */
export class OrderBubbles {
  private readonly bubbles = new Map<number, Phaser.GameObjects.Image>();
  private readonly dishes = new Map<number, Phaser.GameObjects.Image>();

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly view: View,
    /** The recipes with a serving picture; the rest show the placeholder bowl. */
    private readonly drawnDishes: ReadonlySet<string>,
  ) {}

  /** Draws exactly these bubbles (a zombie's order never changes, so its picture is set once). */
  update(shown: readonly BubbleAt[]): void {
    syncSprites(
      this.bubbles,
      shown,
      () =>
        this.image({ texture: TEX.thoughtBubble }).setOrigin(
          THOUGHT_BUBBLE_ORIGIN.x,
          THOUGHT_BUBBLE_ORIGIN.y,
        ),
      (sprite, { tip, depth }) => {
        sprite.setPosition(Math.round(tip.x), Math.round(tip.y));
        setDepthIfChanged(sprite, BUBBLE_DEPTH + depth);
      },
    );
    syncSprites(
      this.dishes,
      shown,
      // Centred: dish frames carry a bottom-centre anchor, which Phaser takes as the origin.
      ({ recipeId }) => this.image(servingLook(recipeId, this.drawnDishes)).setOrigin(0.5, 0.5),
      (sprite, { tip, depth }) => {
        sprite.setPosition(
          Math.round(tip.x) + DISH_FROM_TIP.x,
          Math.round(tip.y) + DISH_FROM_TIP.y,
        );
        setDepthIfChanged(sprite, BUBBLE_DEPTH + depth + 0.5);
      },
    );
  }

  /** A zombie's bubble and the dish in it, if it has one (for browser tests). */
  parts(
    customerId: number,
  ): { bubble: Phaser.GameObjects.Image; dish: Phaser.GameObjects.Image } | undefined {
    const bubble = this.bubbles.get(customerId);
    const dish = this.dishes.get(customerId);
    return bubble && dish && { bubble, dish };
  }

  private image({ texture, frame }: Look): Phaser.GameObjects.Image {
    return this.view.world(this.scene.add.image(0, 0, texture, frame));
  }
}
