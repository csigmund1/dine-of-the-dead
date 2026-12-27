/**
 * Animation recipes: how an animation is cleaned up in Aseprite, from its own frames.
 *
 * Generated frames redraw the whole figure each time, so faces and clothes flicker. A recipe keeps
 * every frame (`cels`) and lays one clean picture (`still`) over the parts that flicker. A still
 * part follows the movement measured in the original frames (`match`), so nothing stops moving.
 */
import type { Image } from './image.ts';
import type { SpriteSpec } from './manifest.ts';
import { cutOut, findPart, flashes, lagBehind, type Box, type Dot, type Offset } from './settle.ts';

/** Pixels [x0, y0, x1, y1], inclusive; with a list of colours, only pixels in those. */
export type MaskBox = [x0: number, y0: number, x1: number, y1: number, ...only: string[]];

interface Piece {
  /** A source frame, e.g. "walk-se-0". */
  from: string;
  /** Which of its pixels. Default: all. */
  mask?: MaskBox[];
  dx?: number;
  dy?: number;
  /** Colour swaps, from → to. */
  recolor?: Record<string, string>;
  /** Pixels to draw ("" erases), in the source frame's coordinates. */
  paint?: Dot[];
}

interface LayerRecipe {
  name: string;
  /** One picture for the whole animation, moved along with `match`… */
  still?: Piece;
  /** …or each frame's own pieces. */
  cels?: Array<Piece | Piece[]>;
  /** The part whose movement is measured in the original frames. */
  match?: { from: string; mask: MaskBox[] };
  /** `still` follows one frame late, by at most 1 px (hair, cloth). */
  lag?: boolean;
  /** For `cels`: boxes to empty, in the matched frame's coordinates, moving with `match`. */
  cut?: MaskBox[];
  /** For `cels`: rows, moving with `match`, in which one-frame flashes are removed. */
  settle?: [y0: number, y1: number];
}

interface AnimationRecipe {
  fps: number;
  /** The original frame behind each new frame, in order. The gate checks what is left out. */
  frames: string[];
  /** Why an original frame is left out, by its number. The gate refuses one without a reason. */
  dropped?: Record<string, string>;
  /** Why the background shows through a new opening, e.g. between a raised arm and the body. */
  window?: string;
  /** Moves whole new frames, by their number: takes out a jump of the figure. */
  nudge?: Record<string, Offset>;
  /** Bottom to top. */
  layers: LayerRecipe[];
}

export interface Recipe {
  /** The sprite in art/sprites.json whose frame size and anchor apply. */
  sprite: string;
  /** Folder of the source frames, from the repo root. */
  source: string;
  animations: Record<string, AnimationRecipe>;
}

interface JobPiece {
  png: string;
  mask?: Array<Box & { only?: string[] }>;
  dx: number;
  dy: number;
  recolor?: Record<string, string>;
  paint?: Dot[];
}

/** What lua/build.lua reads. */
export interface BuildJob {
  out: string;
  width: number;
  height: number;
  anchor: { x: number; y: number };
  palette: string[];
  layers: string[];
  hidden: Record<string, true>;
  animations: Array<{
    tag: string;
    ms: number;
    frames: number;
    cels: Record<string, JobPiece[][]>;
  }>;
}

const ORIGINAL = 'original (hidden)';

export interface BuildContext {
  spec: SpriteSpec;
  /** Palette colours as `rrggbb`. */
  palette: string[];
  /** A source frame's file, and its picture. */
  framePath: (stem: string) => string;
  frame: (stem: string) => Image;
  out: string;
}

const asArray = <T>(value: T | T[]): T[] => (Array.isArray(value) ? value : [value]);

/** Lua reads arrays or objects, not both in one, so a box's colours get their own field. */
const toBox = ([x0, y0, x1, y1, ...only]: MaskBox): Box & { only?: string[] } => ({
  x0,
  y0,
  x1,
  y1,
  ...(only.length > 0 && { only }),
});

/** Turns a recipe into one flat job: every movement measured and every pixel to paint listed. */
export function resolveRecipe(recipe: Recipe, context: BuildContext): BuildJob {
  const { spec, palette, framePath, frame, out } = context;
  const layers: string[] = [ORIGINAL];

  const toJob = (piece: Piece, [dx, dy]: Offset, extra: Dot[] = []): JobPiece => {
    const { from, mask, paint = [], ...rest } = piece;
    const dots = [...paint, ...extra];
    return {
      ...rest,
      png: framePath(from),
      ...(mask && { mask: mask.map(toBox) }),
      ...(dots.length > 0 && { paint: dots }),
      dx: (piece.dx ?? 0) + dx,
      dy: (piece.dy ?? 0) + dy,
    };
  };

  const animations = Object.entries(recipe.animations).map(([tag, animation]) => {
    const originals = animation.frames.map(frame);
    const cels: Record<string, JobPiece[][]> = {
      [ORIGINAL]: animation.frames.map((from) => [toJob({ from }, [0, 0])]),
    };
    for (const layer of animation.layers) {
      const { name, still, match } = layer;
      if (!still === !layer.cels)
        throw new Error(`${tag}: layer "${name}" needs either "still" or "cels"`);
      if (!layers.includes(name)) layers.push(name);
      const part = match && cutOut(frame(match.from), match.mask.map(toBox));
      const path = originals.map((img): Offset => (part ? findPart(part, img) : [0, 0]));
      if (still) {
        cels[name] = (layer.lag ? lagBehind(path) : path).map((offset) => [toJob(still, offset)]);
        continue;
      }
      const own = layer.cels ?? [];
      if (own.length !== originals.length)
        throw new Error(
          `${tag}: layer "${name}" has ${own.length} cels for ${originals.length} frames`,
        );
      const flash = layer.settle && flashes(originals, path, layer.settle);
      cels[name] = own.map((pieces, n) => {
        const [dx, dy] = path[n] ?? [0, 0];
        const erased = (layer.cut ?? []).flatMap(([x0, y0, x1, y1]) => {
          const dots: Dot[] = [];
          for (let y = y0; y <= y1; y++)
            for (let x = x0; x <= x1; x++) dots.push([x + dx, y + dy, '']);
          return dots;
        });
        return asArray(pieces).map((piece) =>
          toJob(piece, [0, 0], [...(flash?.[n] ?? []), ...erased]),
        );
      });
    }
    for (const [n, [dx, dy]] of Object.entries(animation.nudge ?? {}))
      for (const [name, frames] of Object.entries(cels))
        if (name !== ORIGINAL)
          for (const piece of frames[Number(n)] ?? []) {
            piece.dx += dx;
            piece.dy += dy;
          }
    return { tag, ms: Math.round(1000 / animation.fps), frames: originals.length, cels };
  });
  return {
    out,
    width: spec.frame.w,
    height: spec.frame.h,
    anchor: spec.anchor,
    palette,
    layers,
    hidden: { [ORIGINAL]: true },
    animations,
  };
}
