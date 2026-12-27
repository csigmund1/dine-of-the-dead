/** Checks a sprite's frames against the rules in docs/art-style.md. */
import { fillRect, getPixel, opaqueBounds, patches, type Image, type Rgb } from './image.ts';
import { groupFrames, namedDirections, type FrameGroup, type SpriteSpec } from './manifest.ts';
import { colorKey, toHex } from './palette.ts';

/**
 * A character's frames per animation, from docs/art-style.md. Others may have any number:
 * animations keep their full length (user, 2026-12-13).
 */
const FRAME_COUNTS: Record<string, [min: number, max: number]> = {
  idle: [1, 1], // standing still; movement comes from occasional fidgets
};

/** How far the feet's middle may sit from the anchor, sideways, in px. */
const ANCHOR_SLACK_X = 3;
/** How far feet may lift off the anchor line (a walk's bob), in px. */
const ANCHOR_LIFT = 1;
/** The bottom rows of a figure that count as its feet when centring it on the anchor. */
const FEET_ROWS = 6;

export interface Problem {
  level: 'error' | 'warning';
  /** The frame (file name without .png), or null for the sprite as a whole. */
  frame: string | null;
  message: string;
}

const error = (frame: string | null, message: string): Problem => ({
  level: 'error',
  frame,
  message,
});
const warning = (frame: string | null, message: string): Problem => ({
  level: 'warning',
  frame,
  message,
});

/** Checks one sprite's frames, keyed by file name without .png. */
export function checkSprite(
  spec: SpriteSpec,
  frames: Map<string, Image>,
  palette: Rgb[],
): Problem[] {
  // A draft sprite is empty between review rounds.
  if (frames.size === 0) return spec.draft ? [] : [error(null, 'no frames')];
  const problems: Problem[] = [];
  const named = namedDirections(spec);
  const { groups, badNames } = groupFrames(frames.keys(), named);
  const shape = spec.directions ? '<animation>-<direction>-<n>' : '<animation>-<n>';
  for (const stem of badNames) {
    problems.push(
      error(stem, `name should be ${shape} (directions: ${named?.join(', ') ?? 'none'})`),
    );
  }

  const allowed = new Set(palette.map(colorKey));
  const seated = new Set(spec.seated);
  for (const group of groups) {
    const checkFeet = spec.kind === 'character' && !seated.has(group.base);
    for (const stem of group.stems) {
      const img = frames.get(stem);
      if (!img) continue;
      if (img.width !== spec.frame.w || img.height !== spec.frame.h) {
        problems.push(
          error(stem, `is ${img.width}×${img.height}, should be ${spec.frame.w}×${spec.frame.h}`),
        );
        continue;
      }
      problems.push(...checkPixels(stem, img, allowed));
      if (checkFeet) problems.push(...checkFigure(stem, img, spec));
    }
  }

  for (const { animation, base, indexes } of groups) {
    if (indexes.some((n, i) => n !== i)) {
      problems.push(
        error(
          null,
          `${animation}: frames should be numbered 0–${indexes.length - 1}, got ${indexes.join(', ')}`,
        ),
      );
    }
    const range = spec.kind === 'character' ? FRAME_COUNTS[base] : undefined;
    if (range && (indexes.length < range[0] || indexes.length > range[1])) {
      problems.push(
        error(
          null,
          `${animation}: ${indexes.length} frames, ${base} needs ${range[0]}–${range[1]}`,
        ),
      );
    }
  }
  if (spec.directions) {
    const found = checkDirections(spec.directions, groups);
    // A draft may hold one direction of a candidate while the other waits for review.
    problems.push(
      ...(spec.draft ? found.map((p) => ({ ...p, level: 'warning' as const })) : found),
    );
  }
  return problems;
}

function checkPixels(stem: string, img: Image, allowed: Set<number>): Problem[] {
  let partial = 0;
  const offPalette = new Set<string>();
  for (let y = 0; y < img.height; y++) {
    for (let x = 0; x < img.width; x++) {
      const px = getPixel(img, x, y);
      if (px.a === 0) continue;
      if (px.a !== 255) partial++;
      else if (!allowed.has(colorKey(px))) offPalette.add(toHex(px));
    }
  }
  const problems: Problem[] = [];
  if (partial)
    problems.push(error(stem, `${partial} half-transparent pixels (alpha must be 0 or 255)`));
  if (offPalette.size) {
    const sample = [...offPalette].slice(0, 5).join(', ');
    const more = offPalette.size > 5 ? ', …' : '';
    problems.push(error(stem, `${offPalette.size} colours not in the palette (${sample}${more})`));
  }
  return problems;
}

/** `img` without its prop (the largest patch of the prop's colours, and 1 px round it for its outline). */
function withoutProp(img: Image, propColors: string[] = []): Image {
  if (!propColors.length) return img;
  const colors = new Set(propColors.map((hex) => `#${hex}`));
  const [prop] = patches(img, (x, y) => colors.has(toHex(getPixel(img, x, y)))).sort(
    (a, b) => b.length - a.length,
  );
  if (!prop) return img;
  const [xs, ys] = [prop.map(([x]) => x), prop.map(([, y]) => y)];
  const [x0, y0] = [Math.max(0, Math.min(...xs) - 1), Math.max(0, Math.min(...ys) - 1)];
  const x1 = Math.min(img.width - 1, Math.max(...xs) + 1);
  const y1 = Math.min(img.height - 1, Math.max(...ys) + 1);
  const rest: Image = { ...img, data: new Uint8Array(img.data) };
  fillRect(rest, x0, y0, x1 - x0 + 1, y1 - y0 + 1, { r: 0, g: 0, b: 0, a: 0 });
  return rest;
}

/** Feet on the anchor (centred on the feet, so an arm or a carried plate doesn't count), and size. */
function checkFigure(stem: string, frame: Image, spec: SpriteSpec): Problem[] {
  const img = withoutProp(frame, spec.propColors);
  const box = opaqueBounds(img);
  if (!box) return [error(stem, 'is empty')];
  const problems: Problem[] = [];
  const feetLine = box.y1 + 1;
  if (feetLine > spec.anchor.y || feetLine < spec.anchor.y - ANCHOR_LIFT) {
    problems.push(error(stem, `feet end at y=${feetLine}, anchor is y=${spec.anchor.y}`));
  }
  const feet = opaqueBounds(img, Math.max(box.y0, box.y1 - FEET_ROWS + 1)) ?? box;
  const middle = (feet.x0 + feet.x1 + 1) / 2;
  if (Math.abs(middle - spec.anchor.x) > (spec.anchorSlackX ?? ANCHOR_SLACK_X)) {
    problems.push(error(stem, `feet are centred at x=${middle}, anchor is x=${spec.anchor.x}`));
  }
  const w = box.x1 - box.x0 + 1;
  const h = box.y1 - box.y0 + 1;
  const size = spec.figure;
  if (size && (w < size.w[0] || w > size.w[1] || h < size.h[0] || h > size.h[1])) {
    const expected = `${size.w.join('–')} × ${size.h.join('–')}`;
    problems.push(warning(stem, `figure is ${w}×${h}, about ${expected} expected`));
  }
  return problems;
}

/** Every animation must be drawn for every direction, with the same number of frames. */
function checkDirections(directions: string[], groups: FrameGroup[]): Problem[] {
  const problems: Problem[] = [];
  for (const base of new Set(groups.map((g) => g.base))) {
    const own = groups.filter((g) => g.base === base);
    const missing = directions.filter((d) => !own.some((g) => g.direction === d));
    if (missing.length)
      problems.push(error(null, `${base}: missing direction ${missing.join(', ')}`));
    if (new Set(own.map((g) => g.indexes.length)).size > 1) {
      const list = own.map((g) => `${g.direction} ${g.indexes.length}`).join(', ');
      problems.push(error(null, `${base}: directions have different frame counts (${list})`));
    }
  }
  return problems;
}
