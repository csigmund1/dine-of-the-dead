import { picture, type Art } from '../canvasArt';
import { clamp, easeInOut } from '../easing';
import { drawText, textWidth } from '../shelf/font';
import { INK, PAPER, type Fill } from '../shelf/pixels';
import { RED } from './boards';

/** The way in: the shop's two doors swing open, and you walk through. */

/** The doors have come up at this much of it, and start to open at this much. */
const THERE = 0.16;
const OPENING = 0.34;
export const doorsFading = (shown: number): boolean => shown < THERE;

const GREEN = { dark: '#1f3324', middle: '#35552f', light: '#5a7f3a' };

/** The left-hand door; the right one is drawn as its mirror image. A sign can hang in its window. */
export function doorLeaf(w: number, h: number, sign: string): Art {
  return picture(w, h, (_, fill) => {
    fill(0, 0, w, h, GREEN.dark);
    for (let x = 0; x < w; x += 14) {
      fill(x, 0, 1, h, INK);
      fill(x + 1, 0, 1, h, GREEN.middle);
    }
    const [x, y] = [Math.round(w * 0.14), Math.round(h * 0.13)];
    const [glassW, glassH] = [w - 2 * x, Math.round(h * 0.47)];
    drawWindow(fill, x, y, glassW, glassH, w);
    const panel = y + glassH + 16;
    const panelH = h - panel - 14;
    if (panelH > 12) {
      fill(x - 4, panel, glassW + 8, panelH, INK);
      fill(x - 3, panel + 1, glassW + 6, panelH - 2, GREEN.middle);
      fill(x - 3, panel + 1, glassW + 6, 1, GREEN.light);
      fill(x + 1, panel + 5, glassW - 2, panelH - 10, GREEN.dark);
    }
    const handle = y + glassH - 8;
    fill(w - 11, handle, 6, 34, INK);
    fill(w - 10, handle + 1, 4, 32, '#d8a741');
    fill(w - 10, handle + 1, 1, 32, '#fde3a0');
    fill(w - 1, 0, 1, h, INK);
    if (sign) drawSign(fill, sign, x, y, glassW, glassH);
  });
}

/** Four panes with warm light behind them. */
function drawWindow(fill: Fill, x: number, y: number, w: number, h: number, doorW: number): void {
  fill(x - 5, y - 5, w + 10, h + 10, INK);
  fill(x - 4, y - 4, w + 8, h + 8, GREEN.light);
  fill(x - 4, y + h + 1, w + 8, 3, GREEN.middle);
  fill(x - 1, y - 1, w + 2, h + 2, INK);
  for (let j = 0; j < h; j++)
    for (let i = 0; i < w; i++) {
      const dither = ((i * 2 + j * 3) % 5) * 0.012;
      const far = Math.hypot(i - w * 0.75, (j - h * 0.35) * 1.2) / doorW + dither;
      const rings = [0.2, 0.38, 0.6].filter((ring) => far >= ring).length;
      fill(x + i, y + j, 1, 1, ['#f5a947', '#b55c32', '#6e3f2e', '#3b2418'][rings] ?? INK);
    }
  const [midX, midY] = [x + (w >> 1), y + (h >> 1)];
  fill(midX - 1, y, 3, h, INK);
  fill(midX, y, 1, h, GREEN.light);
  fill(x, midY - 1, w, 3, INK);
  fill(x, midY, w, 1, GREEN.light);
}

function drawSign(fill: Fill, text: string, x: number, y: number, w: number, h: number): void {
  const signW = textWidth(text, true) + 14;
  const left = x + Math.round((w - signW) / 2);
  const top = y + Math.round(h * 0.3);
  fill(left + (signW >> 1), y, 1, top - y, INK);
  fill(left - 1, top - 1, signW + 2, 19, INK);
  fill(left, top, signW, 17, PAPER);
  fill(left, top + 15, signW, 2, '#d3c1ad');
  drawText(fill, text, left + 7, top + 5, RED, { bold: true });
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
