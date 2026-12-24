import type { Point } from '../../iso';
import type { BrainMotion } from './brainMotion';
import { zoomed, type BrainLayout, type Camera } from './camera';

/** Moving the brain about with one finger, two, the mouse or its wheel. */

/** A press that moves further than this many screen pixels is a drag, not a press. */
const DRAG_PX = 8;
const WHEEL = 0.0022;
/** A pinch on a trackpad comes as a wheel with Ctrl held, in smaller steps. */
const PINCH = 0.01;

interface Grab {
  middle: Point;
  /** How far apart two fingers are; 0 for one. */
  spread: number;
  camera: Camera;
  moved: boolean;
}

export class Handling {
  private readonly pointers = new Map<number, Point>();
  private grab: Grab | null = null;
  /** The press that ends a drag must not also press what is under it. */
  private swallow = false;

  constructor(
    area: HTMLElement,
    private readonly motion: BrainMotion,
    /** Null while there is nothing to move. */
    private readonly layout: () => BrainLayout | null,
  ) {
    area.addEventListener('pointerdown', this.onDown);
    area.addEventListener('wheel', this.onWheel, { passive: false });
    area.addEventListener('click', this.onClick, { capture: true });
    window.addEventListener('pointermove', this.onMove);
    window.addEventListener('pointerup', this.onUp);
    window.addEventListener('pointercancel', this.onUp);
  }

  destroy(): void {
    window.removeEventListener('pointermove', this.onMove);
    window.removeEventListener('pointerup', this.onUp);
    window.removeEventListener('pointercancel', this.onUp);
  }

  /** Lets go of everything, as when the screen closes. */
  letGo(): void {
    this.pointers.clear();
    this.grab = null;
  }

  private readonly onDown = (event: PointerEvent): void => {
    const layout = this.layout();
    if (!layout) return;
    const at = inPicture(event, layout);
    if (this.motion.label > 0 && at.y >= layout.label.y) return; // the label stays where it is
    this.pointers.set(event.pointerId, at);
    this.hold(this.pointers.size > 1);
  };

  private readonly onMove = (event: PointerEvent): void => {
    const layout = this.layout();
    const { grab } = this;
    if (!layout || !grab || !this.pointers.has(event.pointerId)) return;
    this.pointers.set(event.pointerId, inPicture(event, layout));
    const { middle, spread } = this.fingers();
    const [dx, dy] = [middle.x - grab.middle.x, middle.y - grab.middle.y];
    if (Math.hypot(dx, dy) * layout.scale > DRAG_PX) grab.moved = true;
    if (!grab.moved) return;
    const zoom = grab.camera.zoom * (grab.spread ? spread / grab.spread : 1);
    this.motion.jumpTo(zoomed(layout, grab.camera, zoom, grab.middle, middle));
  };

  private readonly onUp = (event: PointerEvent): void => {
    if (!this.pointers.delete(event.pointerId)) return;
    const moved = this.grab?.moved ?? false;
    if (moved) {
      this.swallow = true;
      setTimeout(() => (this.swallow = false)); // the click comes before this
    }
    this.hold(moved);
  };

  private readonly onClick = (event: MouseEvent): void => {
    if (!this.swallow) return;
    event.stopImmediatePropagation(); // the area listens for clicks on itself too
    event.preventDefault();
  };

  private readonly onWheel = (event: WheelEvent): void => {
    const layout = this.layout();
    if (!layout) return;
    event.preventDefault();
    const { target } = this.motion;
    const zoom = target.zoom * Math.exp(-event.deltaY * (event.ctrlKey ? PINCH : WHEEL));
    this.motion.moveTo(zoomed(layout, target, zoom, inPicture(event, layout)));
  };

  /** Starts again from where the fingers are now. */
  private hold(moved: boolean): void {
    this.grab =
      this.pointers.size > 0 ? { ...this.fingers(), camera: this.motion.target, moved } : null;
  }

  private fingers(): Pick<Grab, 'middle' | 'spread'> {
    const all = [...this.pointers.values()];
    const mean = (of: (p: Point) => number) => all.reduce((sum, p) => sum + of(p), 0) / all.length;
    const [a, b] = all;
    return {
      middle: { x: mean(({ x }) => x), y: mean(({ y }) => y) },
      spread: a && b ? Math.hypot(a.x - b.x, a.y - b.y) : 0,
    };
  }
}

/** The picture fills the window, so its pixels are the window's, `scale` at a time. */
const inPicture = (
  { clientX, clientY }: MouseEvent,
  { scale }: Pick<BrainLayout, 'scale'>,
): Point => ({ x: clientX / scale, y: clientY / scale });
