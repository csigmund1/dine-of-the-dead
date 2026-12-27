/**
 * Aseprite commands (see docs/architecture/art-pipeline.md, "Aseprite"):
 *
 *   npm run sprites:ase -- import <sprite> <out.aseprite> [animation…]   PNG frames → an editable file
 *   npm run sprites:ase -- build <recipe.json> <out.aseprite>            a recipe → a layered file
 *   npm run sprites:ase -- spread <file> <layer> <tag> <frame>           one cel's picture → the whole tag
 *   npm run sprites:ase -- export <file> <sprite>                        → the sprite's PNG frames, then check
 *   npm run sprites:ase -- motion <sprite> [animation…]                  loop, flicker and foot numbers
 *   npm run sprites:ase -- gate <review.json>                            is everything the original did still there?
 *   npm run sprites:ase -- blind <review.json> <folder>                  unlabelled sheets for the blind reviewer
 *   npm run sprites:ase -- review <review.json> <out.html>               a before-and-after page, offline
 *
 * `animation` is with its direction ("walk-se"). `export` only writes to draft sprites:
 * approved frames are replaced by moving them, after the user's OK. `review` refuses to make the
 * page until `gate` passes and a blind review of exactly these frames is on file.
 */
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { exportFrames, readTags, runLua } from './aseprite.ts';
import { LAP_ROWS } from './actionChart.ts';
import type { Chart } from './chart.ts';
import { checkSprite } from './check.ts';
import { fingerprint, gateProblems, newIs, verdictProblems, type Verdict } from './gate.ts';
import { createImage, crop, opaqueBounds, readPng, writePng, type Image } from './image.ts';
import { groupFrames, namedDirections, parseManifest, type SpriteSpec } from './manifest.ts';
import { motionReport } from './motionReport.ts';
import { parsePalette, toHex } from './palette.ts';
import { resolveRecipe, type Recipe } from './recipe.ts';
import { reviewPage, type Clip, type ReviewText } from './review.ts';

const ROOT = join(import.meta.dirname, '..', '..');
const ART = join(ROOT, 'art');
const DEFAULT_FPS = 8;

const palette = parsePalette(readFileSync(join(ART, 'palette.hex'), 'utf8'));
const manifest = parseManifest(readFileSync(join(ART, 'sprites.json'), 'utf8'));
const readJson = (path: string): unknown => JSON.parse(readFileSync(path, 'utf8'));

function specFor(sprite: string): SpriteSpec {
  const spec = manifest[sprite];
  if (!spec) throw new Error(`"${sprite}" is not in art/sprites.json`);
  return spec;
}

/** The one folder a character's frames are in. */
function folderOf(sprite: string): string {
  const { sourceFolders } = specFor(sprite);
  if (!sourceFolders) return join(ART, 'sprites', sprite);
  const [folder, ...others] = sourceFolders;
  if (!folder || others.length) throw new Error(`${sprite} is packed from several folders`);
  return join(ART, 'final', folder);
}

/** A sprite's animations, or just the named ones. */
function animationsOf(sprite: string, wanted: string[]) {
  const stems = readdirSync(folderOf(sprite))
    .filter((file) => file.endsWith('.png'))
    .map((file) => file.slice(0, -4));
  const { groups } = groupFrames(stems, namedDirections(specFor(sprite)));
  const missing = wanted.filter((name) => !groups.some((g) => g.animation === name));
  if (missing.length) throw new Error(`${sprite} has no ${missing.join(', ')}`);
  return wanted.length ? groups.filter((g) => wanted.includes(g.animation)) : groups;
}

const fpsOf = (sprite: string, base: string): number => specFor(sprite).fps?.[base] ?? DEFAULT_FPS;

function build(recipe: Recipe, out: string): void {
  const framePath = (stem: string) => join(ROOT, recipe.source, `${stem}.png`);
  const job = resolveRecipe(recipe, {
    spec: specFor(recipe.sprite),
    palette: palette.map((c) => toHex(c).slice(1)),
    framePath,
    frame: (stem) => readPng(framePath(stem)),
    out: resolve(out),
  });
  runLua('build.lua', job);
  console.log(`${out}: ${job.animations.map((a) => `${a.tag} (${a.frames})`).join(', ')}`);
}

function importFrames(sprite: string, out: string, wanted: string[]): void {
  const animations: Recipe['animations'] = {};
  for (const { animation, base, stems } of animationsOf(sprite, wanted)) {
    animations[animation] = {
      frames: stems,
      fps: fpsOf(sprite, base),
      layers: [{ name: 'figure', cels: stems.map((from) => ({ from })) }],
    };
  }
  const source = relative(ROOT, folderOf(sprite));
  build({ sprite, source, animations }, out);
}

function exportTo(file: string, sprite: string): void {
  const spec = specFor(sprite);
  if (!spec.draft) throw new Error(`${sprite} is approved art: export to a draft sprite`);
  const folder = folderOf(sprite);
  const tags = readTags(file);
  const { groups } = groupFrames(
    tags.map((tag) => `${tag.name}-0`),
    namedDirections(spec),
  );
  for (const { name, durations } of tags) {
    // The game plays an animation at one speed (`fps` in art/sprites.json).
    const base = groups.find((g) => g.animation === name)?.base ?? name;
    const ms = Math.round(1000 / fpsOf(sprite, base));
    if (durations.some((d) => d !== ms))
      throw new Error(`${name}: frames last ${durations.join(', ')} ms, the manifest says ${ms}`);
    if (!existsSync(folder)) continue;
    const old = new RegExp(`^${name}-\\d+\\.png$`);
    for (const stale of readdirSync(folder)) if (old.test(stale)) rmSync(join(folder, stale));
  }
  exportFrames(resolve(file), folder);
  const frames = new Map(
    readdirSync(folder)
      .filter((name) => name.endsWith('.png'))
      .map((name) => [name.slice(0, -4), readPng(join(folder, name))]),
  );
  const problems = checkSprite(spec, frames, palette);
  for (const p of problems) console.log(`${p.level} ${p.frame ?? sprite}: ${p.message}`);
  console.log(`${sprite}: ${tags.map((t) => `${t.name} (${t.durations.length})`).join(', ')}`);
  if (problems.some((p) => p.level === 'error')) process.exitCode = 1;
}

function motion(sprite: string, wanted: string[]): void {
  for (const { animation, stems } of animationsOf(sprite, wanted)) {
    const frames = stems.map((stem) => readPng(join(folderOf(sprite), `${stem}.png`)));
    const report = motionReport(frames, specFor(sprite).anchor.y);
    console.log(`${sprite} ${animation}, ${report.frames} frames`);
    console.log(`  changed px  ${report.steps.join(' ')} (last: the seam)`);
    console.log(`  head redrawn ${report.head.join(' ')}`);
    console.log(`  top row     ${report.bob.join(' ')}`);
    console.log(
      `  feet        ${report.feet.map((f) => f.map((r) => r.join('-')).join('+')).join(' ')}`,
    );
    for (const warning of report.warnings) console.log(`  warn: ${warning}`);
  }
}

const GAIT = join(ART, 'gait');

function framesOf(
  sprite: string,
  animation: string,
): { frames: Image[]; stems: string[]; fps: number } {
  const [group] = animationsOf(sprite, [animation]);
  if (!group) throw new Error(`${sprite} has no ${animation}`);
  const { stems, base } = group;
  const frames = stems.map((stem) => readPng(join(folderOf(sprite), `${stem}.png`)));
  return { frames, stems, fps: fpsOf(sprite, base) };
}

type Reviewed = ReviewText['sprites'][number];
const printOf = (s: Reviewed): string =>
  fingerprint(
    s.animations.flatMap((a) => [framesOf(s.before, a).frames, framesOf(s.after, a).frames]),
  );

/** Everything that fails the gate, per sprite. `blind` adds the blind reviewer's findings. */
function gate(review: ReviewText, blind: boolean): string[] {
  return review.sprites.flatMap((s) => {
    const chartFile = join(GAIT, `${s.before}.json`);
    const charts = (existsSync(chartFile) ? readJson(chartFile) : {}) as Record<
      string,
      Chart | null
    >;
    const recipe = readJson(join(ROOT, dirname(s.source), 'recipe.json')) as Recipe;
    const problems = s.animations.flatMap((animation) => {
      const before = framesOf(s.before, animation);
      const after = framesOf(s.after, animation);
      const plan = recipe.animations[animation];
      if (!plan) return [`${animation}: not in the recipe`];
      const chart = charts[animation];
      const base = animation.replace(/-[a-z]+$/, '');
      // Anything else that moves may say `null`: looked at, and nothing to chart.
      if (chart === undefined || (chart === null && ['walk', 'eat'].includes(base)))
        return [`${animation}: no chart in art/gait/${s.before}.json`];
      return gateProblems({
        before: before.frames,
        after: after.frames,
        from: plan.frames.map((stem) => before.stems.indexOf(stem)),
        dropped: plan.dropped ?? {},
        window: plan.window,
        chart,
        loops: !specFor(s.before).playOnce?.includes(base),
        floor: specFor(s.before).anchor.y,
        tempo: after.frames.length / after.fps / (before.frames.length / before.fps),
      }).map((p) => `${animation}: ${p}`);
    });
    if (blind) {
      const file = join(GAIT, `${s.before}.verdict.json`);
      const verdict = existsSync(file) ? (readJson(file) as Verdict) : null;
      problems.push(...verdictProblems(verdict, printOf(s), s.animations, s.answers));
    }
    return problems.map((p) => `${s.before} ${p}`);
  });
}

/** Frames side by side, enlarged. */
function strip(frames: Image[], scale: number): Image {
  const [first] = frames;
  if (!first) throw new Error('No frames');
  const gap = 8;
  const w = first.width * scale + gap;
  const sheet = createImage(w * frames.length, first.height * scale);
  for (let i = 0; i < sheet.data.length; i += 4) sheet.data.set([111, 122, 134, 255], i);
  frames.forEach((frame, n) => {
    for (let y = 0; y < frame.height; y++)
      for (let x = 0; x < frame.width; x++) {
        const from = (y * frame.width + x) * 4;
        if ((frame.data[from + 3] ?? 0) === 0) continue;
        const pixel = frame.data.subarray(from, from + 4);
        for (let j = 0; j < scale; j++)
          for (let i = 0; i < scale; i++)
            sheet.data.set(pixel, ((y * scale + j) * sheet.width + n * w + x * scale + i) * 4);
      }
  });
  return sheet;
}

/** Sheets named X and Y, without a word on which is the new one. */
function blindSheets(review: ReviewText, folder: string): void {
  mkdirSync(folder, { recursive: true });
  copyFileSync(join(import.meta.dirname, 'blind-brief.md'), join(folder, 'brief.md'));
  for (const s of review.sprites) {
    const print = printOf(s);
    console.log(`${s.before} fingerprint ${print}`);
    for (const animation of s.animations) {
      const ours = newIs(print, animation);
      const { anchor } = specFor(s.before);
      const old = framesOf(s.before, animation).frames;
      const all = [...old, ...framesOf(s.after, animation).frames];
      const bounds = all.flatMap((f) => opaqueBounds(f) ?? []);
      const box = {
        x0: Math.min(...bounds.map((r) => r.x0)),
        y0: Math.min(...bounds.map((r) => r.y0)),
        x1: Math.max(...bounds.map((r) => r.x1)),
        y1: Math.max(...bounds.map((r) => r.y1)),
      };
      // What to look at closely: the feet of a walk, the face and hands of anything else.
      const near = animation.startsWith('walk')
        ? { part: '-legs', cut: { ...box, y0: anchor.y - 20 } }
        : { part: '-face', cut: { ...box, y1: anchor.y - LAP_ROWS } };
      for (const letter of ['X', 'Y'] as const) {
        const frames = letter === ours ? all.slice(old.length) : old;
        const name = join(folder, `${s.before}-${animation}-${letter}`);
        // Short rows, so that the pixels stay visible; each ends with the next row's first frame.
        for (let from = 0; from < frames.length; from += 4) {
          const row = frames.slice(from, from + 4);
          const next = frames[(from + row.length) % frames.length];
          if (next) row.push(next);
          for (const [part, cut] of [
            ['', box],
            [near.part, near.cut],
          ] as const)
            writePng(
              `${name}${part}-from${from}.png`,
              strip(
                row.map((f) => crop(f, cut)),
                6,
              ),
            );
        }
      }
    }
  }
}

function clipOf(sprite: string, name: string): Clip {
  const [group] = animationsOf(sprite, [name]);
  if (!group) throw new Error(`${sprite} has no ${name}`);
  const { anchor, frame } = specFor(sprite);
  const folder = folderOf(sprite);
  return {
    fps: fpsOf(sprite, group.base),
    anchor,
    width: frame.w,
    height: frame.h,
    path: `${relative(ROOT, folder)}/${name}-*.png`,
    frames: group.stems.map(
      (stem) =>
        `data:image/png;base64,${readFileSync(join(folder, `${stem}.png`)).toString('base64')}`,
    ),
  };
}

const [command, ...args] = process.argv.slice(2);
const [a, b, c, d] = args;
if (command === 'import' && a && b) importFrames(a, b, args.slice(2));
else if (command === 'build' && a && b) build(readJson(a) as Recipe, b);
else if (command === 'spread' && a && b && c && d) {
  runLua('spread.lua', { file: resolve(a), layer: b, tag: c, frame: Number(d) });
  console.log(`${a}: ${b} in ${c} is frame ${d}'s everywhere`);
} else if (command === 'export' && a && b) exportTo(a, b);
else if (command === 'review' && a && b) {
  const review = readJson(a) as ReviewText;
  const problems = gate(review, true);
  if (problems.length) {
    for (const p of problems) console.log(`FAIL ${p}`);
    throw new Error('Not ready for the user: no page made');
  }
  const template = readFileSync(join(import.meta.dirname, 'review.html'), 'utf8');
  writeFileSync(b, reviewPage(template, review, clipOf));
  console.log(b);
} else if (command === 'gate' && a) {
  const problems = gate(readJson(a) as ReviewText, false);
  for (const p of problems) console.log(`FAIL ${p}`);
  if (problems.length) process.exitCode = 1;
  else console.log('The gate passes. Next: the blind review.');
} else if (command === 'blind' && a && b) blindSheets(readJson(a) as ReviewText, b);
else if (command === 'motion' && a) motion(a, args.slice(1));
else {
  console.log(
    'Commands: import <sprite> <out> [animation…], build <recipe> <out>, spread <file> <layer> <tag> <frame>, export <file> <sprite>, motion <sprite> [animation…], gate <review.json>, blind <review.json> <folder>, review <review.json> <out.html>',
  );
  process.exitCode = 1;
}
