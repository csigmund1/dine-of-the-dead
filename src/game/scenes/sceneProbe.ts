import type { BackdropView } from '../backdropView';
import type { Point } from '../iso';
import type { CustomerFigures } from '../customerFigures';
import type { GameState } from '../../sim/state';
import type { FrenzyBubbles } from '../frenzyBubbles';
import type { ItemEditor } from '../itemEditor';
import type { TurnSide } from '../pixels';
import { lookOf } from '../spriteSync';
import type { SoundWaves } from '../soundWaves';
import type { StatusOverlay } from '../statusOverlay';
import type { View } from '../view';
import type { WorkerFigures } from '../workerFigures';
import type Phaser from 'phaser';

/** The parts of the restaurant scene a browser test reads. */
export interface ProbeParts {
  view: View;
  editor: ItemEditor;
  backdrop: BackdropView;
  itemSprites: ReadonlyMap<number, Phaser.GameObjects.Image>;
  chairBacks: ReadonlyMap<number, Phaser.GameObjects.Image>;
  workers: WorkerFigures;
  customers: CustomerFigures;
  soundWaves: SoundWaves;
  overlay: StatusOverlay;
  bubbles: FrenzyBubbles;
}

/**
 * Read-only views of what the restaurant is drawing, for the browser tests (reached as
 * `scene.probe`). Nothing here changes the game or the scene.
 */
export class SceneProbe {
  constructor(private readonly parts: ProbeParts) {}

  tileToScreen(tile: Parameters<View['tileToScreen']>[0]): Point {
    return this.parts.view.tileToScreen(tile);
  }

  /** Screen position of a point on a turn arrow, or null if it is hidden. */
  turnArrowToScreen(side: TurnSide): Point | null {
    const p = this.parts.editor.turnArrowWorldPos(side);
    return p && this.parts.view.worldToScreen(p);
  }

  /** Where the prototype's bubbles are on the screen. */
  bubblesOnScreen(state: GameState) {
    return (state.frenzy?.bubbles ?? []).map((bubble) => ({
      ...bubble,
      at: this.parts.bubbles.screenPos(state, bubble),
    }));
  }

  /** The walls, then the trees by the diner: sprite, frame and depth. */
  backdropLooks() {
    return this.parts.backdrop.standingLooks();
  }

  itemDepth(id: number): number | undefined {
    return this.parts.itemSprites.get(id)?.depth;
  }

  /** The backrest drawn over whoever sits on a chair: its frame and depth, if it has one. */
  chairBackLook(id: number) {
    const sprite = this.parts.chairBacks.get(id);
    return sprite && { ...lookOf(sprite), depth: sprite.depth };
  }

  /** What an item's sprite shows: its texture and frame. */
  itemLook(id: number) {
    const sprite = this.parts.itemSprites.get(id);
    return sprite && lookOf(sprite);
  }

  /** What a worker's sprite shows: its animation, mirroring, depth and screen bounds. */
  workerLook(id: number) {
    return this.figureLook(this.parts.workers.sprite(id));
  }

  /** What a customer's sprite shows, as workerLook. */
  customerLook(id: number) {
    return this.figureLook(this.parts.customers.sprite(id));
  }

  /** The texture a customer's sprite is drawn with. */
  customerSprite(id: number): string | undefined {
    return this.parts.customers.sprite(id)?.texture.key;
  }

  /** A DJ's sound waves: the picture, whether it shows, its mirroring, and whether it is over him; else undefined. */
  soundWaves(customerId: number) {
    const image = this.parts.soundWaves.image(customerId);
    const figure = this.parts.customers.sprite(customerId);
    if (!image || !figure) return undefined;
    const { visible, flipX, flipY, depth } = image;
    return { ...lookOf(image), visible, flipX, flipY, overFigure: depth > figure.depth };
  }

  private figureLook(sprite: Phaser.GameObjects.Sprite | undefined) {
    if (!sprite) return undefined;
    const bounds = sprite.getBounds();
    const top = this.parts.view.worldToScreen({ x: bounds.centerX, y: bounds.top });
    const bottom = this.parts.view.worldToScreen({ x: bounds.centerX, y: bounds.bottom });
    return {
      anim: sprite.anims.currentAnim?.key ?? null,
      /** The frame shown: an animation's, or one of `place` while handling a load. */
      frame: sprite.frame.name,
      flipX: sprite.flipX,
      depth: sprite.depth,
      top,
      bottom,
    };
  }

  /** How many coins of a High Roller's burst are in the air. */
  coinsFlying(): number {
    return this.parts.overlay.payments.coinsFlying;
  }

  /** What is drawn on top of an item (a serving, a pot, plates): its texture and frame. */
  propLook(itemId: number) {
    const sprite = this.parts.overlay.prop(itemId);
    return sprite ? lookOf(sprite) : null;
  }

  /** How many pictures what is on an item is drawn with, and the ×N over it. */
  propPile(itemId: number) {
    let parts = 0;
    while (this.parts.overlay.prop(itemId, parts)) parts++;
    return { parts, count: this.parts.overlay.countOver(itemId) ?? null };
  }

  /** A zombie's order bubble: its dish, tail and middles (screen px), or undefined if none. */
  orderBubble(customerId: number) {
    return this.parts.overlay.orderBubble(customerId);
  }

  /** How many pictures the load a worker carries is drawn with (two servings, a pile of plates). */
  carriedParts(workerId: number): number {
    let parts = 0;
    while (this.parts.overlay.carried(workerId, parts)) parts++;
    return parts;
  }

  /** Where the load a worker carries is drawn (its bottom centre, screen px), if any. */
  carriedLook(workerId: number) {
    const sprite = this.parts.overlay.carried(workerId);
    return sprite && this.parts.view.worldToScreen({ x: sprite.x, y: sprite.y });
  }
}
