import { contextOf } from '../dom';

/** Where each bone lies: x, y, tilt and how far its bobbing is out of step. */
const BONES = [
  [29, 63, -0.48, 0],
  [51, 64, 0.48, 2],
] as const;
/** The column each bubble rises in. */
const BUBBLES = [25, 31, 54, 37, 27, 52, 33, 56];
/** Worn paint on the lid and scratches on the glass: x, y, width, height, colour. */
const FLECKS = [
  [22, -4, 4, 1, '#957e54'],
  [24, -5, 2, 1, '#a7a5a3'],
  [22, -3, 2, 1, '#5c1420'],
  [51, 0, 2, 2, '#66543c'],
  [53, -1, 2, 1, '#a7a5a3'],
  [50, 1, 2, 1, '#957e54'],
  [58, 26, 2, 1, '#abbecf80'],
  [56, 27, 2, 1, '#abbecf80'],
  [55, 28, 1, 1, '#abbecf80'],
  [59, 29, 1, 1, '#abbecf60'],
  [58, 30, 1, 1, '#abbecf60'],
  [18, 45, 2, 1, '#d9e0e470'],
  [20, 44, 1, 1, '#d9e0e470'],
  [18, 48, 1, 1, '#d9e0e460'],
] as const;
/** The see-through part of the jar, from shoulder to rounded base: x, y, width, height. */
const CLEAR_GLASS = [
  [23, 10, 34, 1],
  [21, 11, 38, 1],
  [19, 12, 42, 1],
  [17, 13, 46, 55],
  [18, 68, 44, 1],
  [19, 69, 42, 1],
  [20, 70, 40, 1],
] as const;
/** The label's letters: five rows of three bits each. */
const LABEL_GLYPHS: Readonly<Record<string, string>> = {
  L: '44447',
  V: '55552',
  0: '75557',
  1: '26227',
  2: '71747',
  3: '71717',
  4: '55711',
  5: '74717',
  6: '74757',
  7: '71111',
  8: '75757',
  9: '75717',
};

/** The jar's canvas is a square of this many pixels. */
export const JAR_SIZE = 90;

/** Draws the jar `fraction` full at `seconds` of animation, with the level on its label. */
export type DrawJar = (fraction: number, seconds: number, level: number) => void;

/**
 * The pickle jar that shows the level and its XP: glass, brine, a floating eye and bones. A port
 * of the approved renderer (art/final/xp-jar/render.js); a browser test checks that both draw the
 * same pixels.
 */
export function createJarRenderer(
  canvas: HTMLCanvasElement,
  shell: HTMLImageElement | HTMLCanvasElement,
  iris: HTMLImageElement | HTMLCanvasElement,
  bone: HTMLImageElement | HTMLCanvasElement,
): DrawJar {
  const ctx = contextOf(canvas);
  ctx.imageSmoothingEnabled = false;
  function rect(x: number, y: number, w: number, h: number, color: string): void {
    ctx.fillStyle = color;
    ctx.fillRect(x, y, w, h);
  }

  function roundEye(): HTMLCanvasElement {
    const c = document.createElement('canvas');
    c.width = c.height = 13;
    const g = contextOf(c);
    g.imageSmoothingEnabled = false;
    g.drawImage(iris, 5, 4, 55, 55, 0, 0, 13, 13);
    for (let j = -6; j <= 6; j++)
      for (let i = -6; i <= 6; i++) {
        const r = i * i + j * j;
        if (r > 42) g.clearRect(i + 6, j + 6, 1, 1);
        else if (r >= 31) {
          g.fillStyle = '#191c37';
          g.fillRect(i + 6, j + 6, 1, 1);
        }
      }
    g.fillStyle = '#f3f6ef';
    g.fillRect(4, 4, 2, 1);
    g.fillRect(4, 5, 1, 1);
    return c;
  }
  const eye = roundEye();
  return function drawJar(fraction, t, level) {
    ctx.setTransform(1, 0, 0, 1, 5, 10);
    ctx.clearRect(-5, -10, 90, 90);
    ctx.drawImage(shell, 13, 4, 38, 23, 14, -9, 52, 28);
    ctx.drawImage(shell, 13, 27, 38, 18, 14, 19, 52, 36);
    ctx.drawImage(shell, 13, 45, 38, 17, 14, 55, 52, 23);
    const fill = Math.max(0, Math.min(1, fraction));
    const surface = 71 - 52 * fill,
      motion = Math.min(1, fill * 6);
    const wave = (x: number) =>
      Math.max(19, Math.min(71, Math.round(surface + motion * 0.55 * Math.sin(t * 3 + x * 0.18))));
    // Clear glass: the shell's painted shoulder and middle come out, down to a faint tint, so
    // whatever is behind the jar shows through.
    for (const [x, y, w, h] of CLEAR_GLASS) {
      ctx.clearRect(x, y, w, h);
      rect(x, y, w, h, '#abbecf2e');
    }
    // The light on the shoulder.
    rect(21, 14, 5, 1, '#d9e0e4b0');
    rect(20, 15, 3, 2, '#f3f6efd0');
    ctx.save();
    ctx.beginPath();

    // One continuous chamber from shoulder to rounded base.
    ctx.rect(17, 19, 46, 49);
    for (let inset = 1; inset <= 3; inset++) ctx.rect(17 + inset, 67 + inset, 46 - 2 * inset, 1);
    ctx.clip();
    function water(front: boolean): void {
      if (fill <= 0) return;
      for (let x = 17; x < 63; x++) {
        const y = wave(x);
        if (front) {
          rect(x, y, 1, 71 - y, '#91ce433d');
          continue;
        }
        rect(x, y, 1, 71 - y, '#373e5d'); // keeps the brine's colour the same over any floor
        rect(x, y, 1, 71 - y, '#35552fcf');
        rect(x, y, 1, Math.min(71 - y, 9), '#5a7f3acf');
        rect(x, y, 1, 3, '#8aaa4a');
        rect(x, y, 1, 1, '#d9ed85');
      }
    }
    water(false);
    {
      for (const [x, y, a, phase] of BONES) {
        const buoy = Math.max(0, Math.min(1, (y - surface) / 12));
        const bounce = buoy * (Math.min(15, (y - surface) * 0.56) + Math.sin(t * 1.75 + phase));
        ctx.save();
        ctx.translate(x, Math.round(y - bounce));
        ctx.rotate(a + buoy * 0.11 * Math.sin(phase + t * 1.25));
        ctx.drawImage(bone, -12, -12);
        ctx.restore();
      }
    }
    {
      const x = 41 + Math.round(2 * motion * Math.sin(t * 1.35));
      const crest = Math.max(...Array.from({ length: 13 }, (_, i) => wave(x - 6 + i)));
      const y = Math.min(63, crest + 8 + Math.round(0.55 + 0.55 * Math.sin(t * 2.2)));
      ctx.drawImage(eye, x - 6, y - 6);
    }
    water(true);
    for (let i = 0; i < BUBBLES.length; i++) {
      const x = BUBBLES[i] ?? 0,
        y = 69 - Math.floor((t * (3 + (i % 4)) + i * 11) % 51);
      if (y > wave(x) + 2 && fill > 0) {
        rect(x, y, 1, 1, '#c1d26a');
        if (i % 2 === 0) rect(x + 1, y - 1, 1, 1, '#e8e4d7');
      }
    }
    ctx.restore();

    // Surface details remain fixed as the contents move behind the glass.
    rect(17, 19, 1, 47, '#d9e0e44d');
    rect(19, 20, 1, 9, '#d9e0e47a');
    rect(61, 19, 2, 46, '#0e0b1430');
    // Flecks of worn paint on the cap and fine scratches along the glass.
    for (const [x, y, w, h, color] of FLECKS) rect(x, y, w, h, color);

    ctx.drawImage(shell, 18, 45, 28, 10, 21, 55, 38, 14);
    const text = `LV ${level}`;
    rect(24, 57, 32, 11, '#e8e4d7');
    let pen = 40 - Math.floor((text.length * 7 - 5) / 2);
    for (const ch of text) {
      if (ch === ' ') {
        pen += 3;
        continue;
      }
      const rows = LABEL_GLYPHS[ch] ?? '';
      for (let y = 0; y < 5; y++)
        for (let x = 0; x < 3; x++)
          if (Number(rows[y]) & (4 >> x)) rect(pen + x * 2, 58 + y * 2, 2, 2, '#2a1f33');
      pen += 7;
    }
  };
}
