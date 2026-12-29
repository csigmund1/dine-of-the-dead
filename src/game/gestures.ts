import Phaser from 'phaser';
import type { Point } from './iso';

/** A pointer that moves further than this (screen px) is a drag, not a tap. */
const DRAG_THRESHOLD = 6;

/** What the scene does for each gesture. Points are in world coordinates. */
export interface GestureHandlers {
  /** Something is pressed here at once, before it can become a tap or a pan: true if it was. */
  press(world: Point): boolean;
  /** The item a press here would drag, or null to pan the camera instead. */
  draggableAt(world: Point): number | null;
  tap(world: Point): void;
  /** The camera follows the pointer by this screen-space distance. */
  pan(dx: number, dy: number): void;
  drag(itemId: number, world: Point): void;
  endDrag(): void;
  /** +1 zooms in a step, -1 out. */
  zoom(step: number): void;
}

/**
 * Turns pointer input into gestures: a press-and-move on a draggable item drags it, any other
 * press-and-move pans, a press without moving is a tap, and the wheel zooms.
 */
export function listenForGestures(
  scene: Phaser.Scene,
  toWorld: (screenX: number, screenY: number) => Point,
  on: GestureHandlers,
): void {
  let pressedItemId: number | null = null;
  let gesture: 'tap' | 'pan' | 'drag' | 'pressed' = 'tap';
  const worldAt = (p: Phaser.Input.Pointer): Point => toWorld(p.x, p.y);
  const input = scene.input;

  input.on(Phaser.Input.Events.POINTER_DOWN, (pointer: Phaser.Input.Pointer) => {
    gesture = on.press(worldAt(pointer)) ? 'pressed' : 'tap';
    if (gesture === 'pressed') return;
    pressedItemId = on.draggableAt(worldAt(pointer));
  });

  input.on(Phaser.Input.Events.POINTER_MOVE, (pointer: Phaser.Input.Pointer) => {
    if (!pointer.isDown) return;
    if (gesture === 'tap' && pointer.getDistance() > DRAG_THRESHOLD) {
      gesture = pressedItemId === null ? 'pan' : 'drag';
    }
    if (gesture === 'pan') {
      on.pan(pointer.x - pointer.prevPosition.x, pointer.y - pointer.prevPosition.y);
    } else if (gesture === 'drag' && pressedItemId !== null) {
      on.drag(pressedItemId, worldAt(pointer));
    }
  });

  input.on(Phaser.Input.Events.POINTER_UP, (pointer: Phaser.Input.Pointer) => {
    if (gesture === 'drag') on.endDrag();
    else if (gesture === 'tap') on.tap(worldAt(pointer));
  });

  input.on(
    Phaser.Input.Events.POINTER_WHEEL,
    (_p: Phaser.Input.Pointer, _over: unknown, _dx: number, dy: number) => {
      on.zoom(dy > 0 ? -1 : 1);
    },
  );
}
