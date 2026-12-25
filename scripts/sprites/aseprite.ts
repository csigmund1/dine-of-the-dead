/** Finds and runs the local Aseprite, headless and without the user's extensions. */
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const CANDIDATES = [
  process.env['ASEPRITE'],
  '/Applications/Aseprite.app/Contents/MacOS/aseprite',
  join(
    process.env['HOME'] ?? '',
    'Library/Application Support/Steam/steamapps/common/Aseprite/Aseprite.app/Contents/MacOS/aseprite',
  ),
];

/** A run takes under a second; one still going after this long never started. */
const TIMEOUT_MS = 5_000;
const TRIES = 3;

export function asepritePath(): string {
  const found = CANDIDATES.find((path) => path && existsSync(path));
  if (!found) throw new Error('Aseprite not found: set ASEPRITE to its executable');
  return found;
}

/**
 * Runs Aseprite in batch mode and returns what it printed. An empty user folder keeps the user's
 * extensions out: the PixelLab one opens dialogs as it loads, which fails without a UI.
 *
 * On macOS a start now and then waits for ever on a launch event, before it reads any file (seen
 * with several starting at once), so a run that times out is tried again.
 */
export function runAseprite(args: string[]): string {
  const userFolder = mkdtempSync(join(tmpdir(), 'aseprite-'));
  try {
    for (let attempt = 1; ; attempt++) {
      try {
        return execFileSync(asepritePath(), ['--batch', ...args], {
          encoding: 'utf8',
          env: { ...process.env, ASEPRITE_USER_FOLDER: userFolder },
          timeout: TIMEOUT_MS,
        });
      } catch (error) {
        const timedOut = (error as NodeJS.ErrnoException).code === 'ETIMEDOUT';
        if (!timedOut || attempt === TRIES) throw error;
      }
    }
  } finally {
    rmSync(userFolder, { recursive: true, force: true });
  }
}

/**
 * Runs one of our Lua scripts with `params` as its JSON input. Aseprite exits 0 when a script
 * fails, so each script ends by printing "done".
 */
export function runLua(script: string, params: unknown): void {
  const dir = mkdtempSync(join(tmpdir(), 'aseprite-job-'));
  try {
    const job = join(dir, 'job.json');
    writeFileSync(job, JSON.stringify(params));
    const out = runAseprite([
      '--script-param',
      `job=${job}`,
      '--script',
      join(import.meta.dirname, 'lua', script),
    ]);
    if (!/^done$/m.test(out)) throw new Error(`${script} failed: ${out.trim() || 'no output'}`);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

export interface TagInfo {
  name: string;
  /** Each frame's time on screen, in ms. */
  durations: number[];
}

interface SheetData {
  frames: Array<{ duration: number }>;
  meta: { frameTags: Array<{ name: string; from: number; to: number }> };
}

/** A file's tags and frame durations. */
export function readTags(file: string): TagInfo[] {
  const dir = mkdtempSync(join(tmpdir(), 'aseprite-tags-'));
  try {
    const data = join(dir, 'data.json');
    runAseprite([file, '--list-tags', '--format', 'json-array', '--data', data]);
    const { frames, meta } = JSON.parse(readFileSync(data, 'utf8')) as SheetData;
    return meta.frameTags.map(({ name, from, to }) => ({
      name,
      durations: frames.slice(from, to + 1).map((f) => f.duration),
    }));
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

/** Writes every tag's frames as `<tag>-<n>.png` (visible layers only), the names the packer reads. */
export function exportFrames(file: string, outDir: string): void {
  mkdirSync(outDir, { recursive: true });
  runAseprite([file, '--color-mode', 'rgb', '--save-as', join(outDir, '{tag}-{tagframe}.png')]);
}
