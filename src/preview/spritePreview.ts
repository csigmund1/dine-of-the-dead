/**
 * Dev page (/sprites.html): a gallery of every character standing, and a page per character
 * (`?sprite=zombie`) that plays each of its animations in its drawn facings, so new art can be
 * judged in motion before it goes into the game. Reads public/assets/sprites/index.json.
 */
import { TILE_H, TILE_W } from '../game/iso';
import { drawDiamond } from '../game/placeholderArt';
import { SPRITES_URL, type SpriteEntry, type SpriteIndex } from '../game/spriteIndex';
import { button, el } from '../game/ui/dom';
import {
  characterSearch,
  characterSprites,
  frameAt,
  pageFromSearch,
  previewRows,
  standingFrame,
  type PreviewRow,
  type PreviewView,
  vipNote,
} from './previewModel';

interface AtlasJson {
  frames: Record<string, { frame: { x: number; y: number; w: number; h: number } }>;
}

/** A sprite's sheet image and atlas. */
interface Sheet {
  entry: SpriteEntry;
  image: HTMLImageElement;
  atlas: AtlasJson;
}

interface Cell {
  canvas: HTMLCanvasElement;
  view: PreviewView;
  sheet: Sheet;
}

const BACKGROUNDS = { dark: '#120d16', light: '#cfc8d6', floor: '#120d16' } as const;
/** The game's placeholder floor colours. */
const FLOOR = { fill: '#3a2f45', edge: '#2a2133' };
const GUIDE = 'rgba(193, 210, 106, 0.6)';
type Rect = { x: number; y: number; w: number; h: number };
/** The torso's centre line, drawn over a frame (see `torsoCentre`). */
const TORSO_GUIDE = 'rgba(255, 120, 200, 0.85)';
/** The rows of a frame that count as the torso when finding its centre. */
const TORSO_ROWS: [number, number] = [20, 35];

const byId = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const controls = {
  fps: byId<HTMLInputElement>('fps'),
  zoom: byId<HTMLInputElement>('zoom'),
  zoomValue: byId<HTMLSpanElement>('zoomValue'),
  pause: byId<HTMLButtonElement>('pause'),
  step: byId<HTMLButtonElement>('step'),
  guides: byId<HTMLInputElement>('guides'),
  torso: byId<HTMLInputElement>('torso'),
  background: byId<HTMLSelectElement>('background'),
  reload: byId<HTMLButtonElement>('reload'),
  status: byId<HTMLSpanElement>('status'),
};
const gallery = byId<HTMLElement>('gallery');
const character = byId<HTMLElement>('character');

let cells: Cell[] = [];
let paused = false;
/** Animation time in ms; advances only while playing, or by one frame per Step. */
let clock = 0;
let last = performance.now();

/** Playback speed multiplier, 1 = the game's speed. */
function speed(): number {
  return Math.max(0.1, Number(controls.fps.value) || 1);
}

function zoom(): number {
  return Number(controls.zoom.value);
}

/** A canvas that draw() keeps showing `view`. */
function cell(view: PreviewView, sheet: Sheet): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  cells.push({ canvas, view, sheet });
  return canvas;
}

async function load(): Promise<void> {
  controls.status.textContent = 'loading…';
  const bust = `?t=${Date.now()}`; // re-read after `npm run sprites:pack` without a page reload
  const res = await fetch(`${SPRITES_URL}/index.json${bust}`);
  if (!res.ok) {
    controls.status.textContent = 'No sprites packed yet: run npm run sprites:pack';
    return;
  }
  const index = (await res.json()) as SpriteIndex;
  const loadSheet = async (entry: SpriteEntry): Promise<Sheet> => {
    const [image, atlas] = await Promise.all([
      loadImage(`${SPRITES_URL}/${entry.image}${bust}`),
      fetch(`${SPRITES_URL}/${entry.atlas}${bust}`).then((r) => r.json() as Promise<AtlasJson>),
    ]);
    return { entry, image, atlas };
  };
  cells = [];
  const page = pageFromSearch(location.search);
  const entry = page.page === 'character' ? index.sprites[page.sprite] : undefined;
  if (page.page === 'gallery') {
    const characters = characterSprites(index);
    showGallery(
      await Promise.all(
        characters.map(async ([name, e]): Promise<[string, Sheet]> => [name, await loadSheet(e)]),
      ),
    );
  } else if (entry?.kind === 'character') {
    showCharacter(page.sprite, await loadSheet(entry), page.animation);
  } else {
    showPage('character');
    byId('characterName').textContent = `No character called "${page.sprite}"`;
    byId('animations').replaceChildren();
    byId('views').replaceChildren();
    controls.status.textContent = '';
    return;
  }
  controls.status.textContent += `, loaded ${new Date().toLocaleTimeString()}`;
}

function showPage(name: 'gallery' | 'character'): void {
  gallery.hidden = name !== 'gallery';
  character.hidden = name !== 'character';
  // Speed, Pause and Step only matter where something moves.
  for (const c of document.querySelectorAll<HTMLElement>('.anim-only'))
    c.hidden = name === 'gallery';
}

/** Every character standing, with its name under it; each links to its own page. */
function showGallery(characters: Array<[name: string, sheet: Sheet]>): void {
  showPage('gallery');
  document.title = 'Sprites — Dine of the Dead';
  gallery.replaceChildren(
    ...characters.map(([name, sheet]) => {
      const frame = standingFrame(sheet.entry);
      const link = el('a', { href: characterSearch(name) });
      link.append(
        cell({ label: name, frames: frame ? [frame] : [], fps: 1 }, sheet),
        el('div', { className: 'name', textContent: name }),
      );
      if (sheet.entry.draft)
        link.append(el('div', { className: 'draft', textContent: 'draft, not in the game' }));
      const vip = vipNote(name);
      if (vip) link.append(el('div', { className: 'vip', textContent: vip }));
      return link;
    }),
  );
  controls.status.textContent = `${characters.length} characters`;
}

/** One character: a button per animation down the left, the chosen one playing beside them. */
function showCharacter(name: string, sheet: Sheet, wanted: string | null): void {
  showPage('character');
  document.title = `${name} — Sprites — Dine of the Dead`;
  const { entry } = sheet;
  const draft = entry.draft ? ' (drafts for review, not in the game)' : '';
  const vip = vipNote(name);
  byId('characterName').textContent =
    `${name} — ${entry.frame.w}×${entry.frame.h}${draft}` + (vip ? ` (${vip})` : '');
  const rows = previewRows(entry);
  const buttons = rows.map((row) =>
    button(`${row.base} (${row.frameCount} fr)`, () => select(row)),
  );
  byId('animations').replaceChildren(...buttons);
  const select = (row: PreviewRow) => {
    buttons.forEach((b, i) => b.setAttribute('aria-pressed', String(rows[i] === row)));
    history.replaceState(null, '', characterSearch(name, row.base));
    cells = [];
    clock = 0;
    byId('views').replaceChildren(
      ...row.views.map((view) => {
        const figure = el('figure', {});
        figure.append(cell(view, sheet), el('figcaption', { textContent: view.label }));
        return figure;
      }),
    );
    controls.status.textContent = `${row.base}: ${row.views.length} views`;
  };
  const first = rows.find((r) => r.base === wanted) ?? rows[0];
  if (first) select(first);
  else controls.status.textContent = 'no animations';
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`Could not load ${src}`));
    img.src = src;
  });
}

/** Torso centre per drawn frame (keyed by sheet and frame name), found once from its pixels. */
const torsoCache = new Map<string, number | null>();

/**
 * The x (px, in frame coordinates) at the middle of the opaque pixels in TORSO_ROWS, or null when
 * the frame has none there. Computed on an offscreen canvas and kept, so drawing stays cheap.
 */
function torsoCentre(image: CanvasImageSource, key: string, src: Rect): number | null {
  const cached = torsoCache.get(key);
  if (cached !== undefined) return cached;
  const off = document.createElement('canvas');
  off.width = src.w;
  off.height = src.h;
  const offCtx = off.getContext('2d', { willReadFrequently: true });
  let centre: number | null = null;
  if (offCtx) {
    offCtx.drawImage(image, src.x, src.y, src.w, src.h, 0, 0, src.w, src.h);
    const { data } = offCtx.getImageData(0, 0, src.w, src.h);
    let sum = 0;
    let count = 0;
    for (let y = TORSO_ROWS[0]; y <= Math.min(TORSO_ROWS[1], src.h - 1); y++)
      for (let x = 0; x < src.w; x++)
        if ((data[(y * src.w + x) * 4 + 3] ?? 0) > 127) {
          sum += x + 0.5;
          count++;
        }
    if (count > 0) centre = sum / count;
  }
  torsoCache.set(key, centre);
  return centre;
}

function draw(): void {
  const z = zoom();
  const background = controls.background.value as keyof typeof BACKGROUNDS;
  for (const { canvas, view, sheet } of cells) {
    const { entry, image, atlas } = sheet;
    const { w } = entry.frame;
    // Tall enough for the whole floor tile under the feet, which reaches below the frame.
    const h = Math.max(entry.frame.h, entry.anchor.y + TILE_H / 2);
    if (canvas.width !== w * z) canvas.width = w * z;
    if (canvas.height !== h * z) canvas.height = h * z;
    const ctx = canvas.getContext('2d');
    if (!ctx) continue;
    ctx.imageSmoothingEnabled = false;
    ctx.setTransform(z, 0, 0, z, 0, 0);
    ctx.fillStyle = BACKGROUNDS[background];
    ctx.fillRect(0, 0, w, h);
    if (background === 'floor')
      drawDiamond(
        ctx,
        entry.anchor.x - TILE_W / 2,
        entry.anchor.y - TILE_H / 2,
        FLOOR.fill,
        FLOOR.edge,
      );

    const name = view.frames[frameAt(clock * speed(), view.fps, view.frames.length)];
    const src = name ? atlas.frames[name]?.frame : undefined;
    if (src) ctx.drawImage(image, src.x, src.y, src.w, src.h, 0, 0, src.w, src.h);
    if (controls.guides.checked) {
      ctx.fillStyle = GUIDE;
      ctx.fillRect(0, entry.anchor.y, w, 1 / z);
      ctx.fillRect(entry.anchor.x, 0, 1 / z, h);
    }
    if (controls.torso.checked && src && name) {
      const torso = torsoCentre(image, `${image.src}|${name}`, src);
      if (torso !== null) {
        ctx.fillStyle = TORSO_GUIDE;
        ctx.fillRect(torso - 0.5 / z, 0, 1 / z, h);
      }
    }
  }
}

function tick(now: number): void {
  if (!paused) clock += now - last;
  last = now;
  draw();
  requestAnimationFrame(tick);
}

controls.zoom.addEventListener('input', () => {
  controls.zoomValue.textContent = `${zoom()}×`;
});
controls.pause.addEventListener('click', () => {
  paused = !paused;
  controls.pause.textContent = paused ? 'Play' : 'Pause';
  controls.step.disabled = !paused;
});
controls.step.addEventListener('click', () => {
  // One frame of the fastest view on screen, so every view moves on at most one frame per Step.
  const fastest = Math.max(...cells.map((c) => c.view.fps)) * speed();
  clock += 1000 / fastest;
});
controls.reload.addEventListener('click', () => void load());

void load();
requestAnimationFrame(tick);
