/**
 * Sprite pipeline commands (see docs/art-style.md):
 *
 *   node scripts/sprites/cli.ts snap <sprite>    snap a sprite's frames onto the palette, in place
 *   node scripts/sprites/cli.ts check [sprite…]  check frames against the art rules
 *   node scripts/sprites/cli.ts pack [sprite…]   check, then write public/assets/sprites/<sprite>.png/.json
 *   node scripts/sprites/cli.ts swatch           write art/palette.png from art/palette.hex
 *
 * With no sprite names, check and pack cover every sprite in art/sprites.json.
 */
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { checkSprite, type Problem } from './check.ts';
import { readPng, writePng, type Image } from './image.ts';
import { parseManifest, type SpriteSpec } from './manifest.ts';
import type { SpriteIndex } from '../../src/game/spriteIndex.ts';
import { indexEntry, packSprite } from './pack.ts';
import { paletteSwatch, parsePalette, snapToPalette } from './palette.ts';

const ROOT = join(import.meta.dirname, '..', '..');
const ART = join(ROOT, 'art');
const OUT = join(ROOT, 'public', 'assets', 'sprites');

const palette = parsePalette(readFileSync(join(ART, 'palette.hex'), 'utf8'));
const manifest = parseManifest(readFileSync(join(ART, 'sprites.json'), 'utf8'));

function framePaths(name: string): Map<string, string> {
  const sources = manifest[name]?.sourceFolders;
  const dirs = sources
    ? sources.map((source) => join(ART, 'final', source))
    : [join(ART, 'sprites', name)];
  const paths = new Map<string, string>();
  for (const dir of dirs) {
    if (!existsSync(dir) && !sources) continue;
    for (const file of readdirSync(dir).sort()) {
      if (!file.endsWith('.png')) continue;
      const stem = file.slice(0, -4);
      if (paths.has(stem)) throw new Error(`Duplicate ${name} frame: ${file} in ${dir}`);
      paths.set(stem, join(dir, file));
    }
  }
  return paths;
}

function loadFrames(name: string): Map<string, Image> {
  return new Map([...framePaths(name)].map(([stem, path]) => [stem, readPng(path)]));
}

function specFor(name: string): SpriteSpec {
  const spec = manifest[name];
  if (!spec) throw new Error(`"${name}" is not in art/sprites.json`);
  return spec;
}

/** Prints the problems; returns true if any is an error. */
function report(name: string, problems: Problem[]): boolean {
  for (const p of problems) {
    console.log(
      `${p.level === 'error' ? 'ERROR' : 'warn '} ${name}${p.frame ? '/' + p.frame : ''}: ${p.message}`,
    );
  }
  return problems.some((p) => p.level === 'error');
}

/** Checks the loaded sprites; returns true if none has an error. */
function check(sprites: Map<string, Map<string, Image>>): boolean {
  let failed = false;
  for (const [name, frames] of sprites) {
    failed = report(name, checkSprite(specFor(name), frames, palette)) || failed;
    if (frames.size) console.log(`${name}: ${frames.size} frames checked`);
  }
  return !failed;
}

const [command, ...args] = process.argv.slice(2);
const names = args.length ? args : Object.keys(manifest);
const loadAll = () => new Map(names.map((name) => [name, loadFrames(name)]));

switch (command) {
  case 'snap': {
    const [name] = args;
    if (args.length !== 1 || !name) throw new Error('Usage: snap <sprite>');
    for (const [stem, path] of framePaths(name)) {
      const { image, changed, worst } = snapToPalette(readPng(path), palette);
      writePng(path, image);
      console.log(`${stem}: ${changed} pixels moved, worst distance ${worst.toFixed(0)}`);
    }
    break;
  }
  case 'check':
    if (!check(loadAll())) process.exit(1);
    console.log(names.length ? 'Sprites OK' : 'No sprites in art/sprites.json yet');
    break;
  case 'pack': {
    const sprites = loadAll();
    if (!check(sprites)) process.exit(1);
    mkdirSync(OUT, { recursive: true });
    const indexFile = join(OUT, 'index.json');
    const index: SpriteIndex = existsSync(indexFile)
      ? (JSON.parse(readFileSync(indexFile, 'utf8')) as SpriteIndex)
      : { sprites: {} };
    for (const [name, frames] of sprites) {
      if (frames.size === 0) {
        // An empty draft: nothing to preview.
        index.sprites = Object.fromEntries(
          Object.entries(index.sprites).filter(([k]) => k !== name),
        );
        for (const ext of ['png', 'json']) rmSync(join(OUT, `${name}.${ext}`), { force: true });
        console.log(`${name}: no frames, left out`);
        continue;
      }
      index.sprites[name] = indexEntry(name, specFor(name), frames.keys());
      const { sheet, atlas } = packSprite(`${name}.png`, specFor(name), frames);
      writePng(join(OUT, `${name}.png`), sheet);
      writeFileSync(join(OUT, `${name}.json`), JSON.stringify(atlas, null, 2) + '\n');
      console.log(`${name}: packed ${Object.keys(atlas.frames).length} frames`);
    }
    // Drop what the manifest no longer has (a renamed draft, say), files and index entry both.
    for (const name of Object.keys(index.sprites)) {
      if (manifest[name]) continue;
      for (const ext of ['png', 'json']) rmSync(join(OUT, `${name}.${ext}`), { force: true });
      console.log(`${name}: not in art/sprites.json, removed`);
    }
    index.sprites = Object.fromEntries(
      Object.entries(index.sprites).filter(([name]) => manifest[name]),
    );
    writeFileSync(indexFile, JSON.stringify(index, null, 2) + '\n');
    break;
  }
  case 'swatch':
    writePng(join(ART, 'palette.png'), paletteSwatch(palette));
    console.log(`art/palette.png: ${palette.length} colours`);
    break;
  default:
    console.log('Commands: snap <sprite>, check [sprite…], pack [sprite…], swatch');
    process.exit(1);
}
