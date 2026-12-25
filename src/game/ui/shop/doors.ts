import type { ShopImage } from '../../artUrls';
import { picture, type Art } from '../canvasArt';
import { clamp, easeInOut } from '../easing';
import { drawText, textWidth } from '../shelf/font';
import { INK, type Fill } from '../shelf/pixels';
import { RED } from './boards';

/** The way in: the shop's two doors swing open, and you walk through. */

/** The doors have come up at this much of it, and start to open at this much. */
const THERE = 0.16;
const OPENING = 0.34;
export const doorsFading = (shown: number): boolean => shown < THERE;

/** The two doors that were drawn: a wide one, and a narrow one for a phone held upright. */
interface DoorLook {
  door: ShopImage;
  /** Its carved lower part without the handle: what stands above it in a tall window. */
  panel: ShopImage;
  /** Where the sign's nail goes, counted from the top right corner, where the doors meet. */
  nail: { left: number; down: number };
}
const WIDE: DoorLook = {
  door: 'door',
  panel: 'door-panel',
  nail: { left: 106, down: 36 },
};
const NARROW: DoorLook = {
  door: 'door-narrow',
  panel: 'door-narrow-panel',
  nail: { left: 47, down: 44 },
};
/** Doors less wide than this are the narrow one. */
const NARROW_BELOW = 140;
const SIGN = 'Open';

/**
 * The left-hand door, `w` by `h`; the right one is its mirror image. The art is never stretched. Its
 * right edge, where the doors meet, stays in place: what is too wide or too tall goes off the screen
 * at the hinges or the floor. Beside a door that is too narrow is a plain post, and above one that
 * is too low are more of its panels.
 */
export function doorLeaf(art: Record<ShopImage, Art>, w: number, h: number, hasSign: boolean): Art {
  const { nail, ...look } = w < NARROW_BELOW ? NARROW : WIDE;
  const [door, panel, sign] = [art[look.door], art[look.panel], art['door-sign']];
  const left = w - door.width;
  const above = Math.max(0, h - door.height);
  return picture(w, h, (context, fill) => {
    fill(0, 0, left, h, '#2a1f33');
    for (let x = left - 9; x > 0; x -= 11) {
      fill(x, 0, 1, h, INK);
      fill(x + 1, 0, 1, h, '#47304f');
    }
    for (let foot = above; foot > 0; foot -= panel.height)
      context.drawImage(panel, left, foot - panel.height);
    context.drawImage(door, left, above);
    if (!hasSign) return;
    const x = w - nail.left - Math.floor(sign.width / 2);
    const y = above + nail.down;
    context.drawImage(sign, x, y);
    const textX = x + Math.round((sign.width - textWidth(SIGN, true)) / 2);
    drawText(fill, SIGN, textX, y + sign.height - 14, RED, { bold: true });
  });
}

/** Both doors at `shown` of the way in. They swing away from you, and you walk past them. */
export function drawDoors(
  context: CanvasRenderingContext2D,
  fill: Fill,
  leaves: { left: Art; right: Art },
  shown: number,
): void {
  const { width: w, height: h } = leaves.left;
  const open = clamp((shown - OPENING) / (1 - OPENING));
  const angle = easeInOut(open) * 1.45;
  const eye = w * 1.1;
  const zoom = 1 + 1.5 * easeInOut(clamp((open - 0.25) / 0.75));
  if (doorsFading(shown)) context.globalAlpha = shown / THERE;
  for (const [leaf, side] of [
    [leaves.left, -1],
    [leaves.right, 1],
  ] as const) {
    let last: number | null = null;
    // One column of the door at a time, smaller the further it has swung away.
    for (let i = 0; i <= w; i++) {
      const size = (eye / (eye + i * Math.sin(angle))) * zoom;
      const x = Math.round(w + side * (w - i * Math.cos(angle)) * size);
      if (last !== null && x !== last) {
        const [left, width] = [Math.min(x, last), Math.abs(x - last)];
        const tall = Math.round(h * size);
        const top = Math.round(h * 0.5 - tall / 2);
        if (left < 2 * w && left + width > 0) {
          context.drawImage(leaf, Math.min(w - 1, i), 0, 1, h, left, top, width, tall);
          if (open > 0) {
            context.globalAlpha = 0.45 * Math.sin(angle);
            fill(left, top, width, tall, INK);
            context.globalAlpha = 1;
          }
        }
      }
      last = x;
    }
  }
  context.globalAlpha = 1;
}
