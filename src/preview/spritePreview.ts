/**
 * Dev page (/sprites.html): plays every packed sprite animation in every facing, so new art can be
 * judged in motion before it goes into the game. Reads public/assets/sprites/index.json.
 */
import { TILE_H, TILE_W } from '../game/iso';
import { drawDiamond } from '../game/placeholderArt';
import { SPRITES_URL, type SpriteEntry, type SpriteIndex } from '../game/spriteIndex';
import { frameAt, previewRows, type PreviewView } from './previewModel';

interface AtlasJson {
  frames: Record<string, { frame: { x: number; y: number; w: number; h: number } }>;
}

interface Cell {
  canvas: HTMLCanvasElement;
  view: PreviewView;
  sheet: HTMLImageElement;
  atlas: AtlasJson;
  entry: SpriteEntry;
}

const BACKGROUNDS = { dark: '#120d16', light: '#cfc8d6', floor: '#120d16' } as const;
/** The game's placeholder floor colours. */
const FLOOR = { fill: '#3a2f45', edge: '#2a2133' };
const GUIDE = 'rgba(193, 210, 106, 0.6)';

const el = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const controls = {
  fps: el<HTMLInputElement>('fps'),
  zoom: el<HTMLInputElement>('zoom'),
  zoomValue: el<HTMLSpanElement>('zoomValue'),
  pause: el<HTMLButtonElement>('pause'),
  step: el<HTMLButtonElement>('step'),
  guides: el<HTMLInputElement>('guides'),
  background: el<HTMLSelectElement>('background'),
  reload: el<HTMLButtonElement>('reload'),
  status: el<HTMLSpanElement>('status'),
};

let cells: Cell[] = [];
let paused = false;
/** Animation time in ms; advances only while playing, or by one frame per Step. */
let clock = 0;
let last = performance.now();

function fps(): number {
  return Math.max(1, Number(controls.fps.value) || 8);
}

function zoom(): number {
  return Number(controls.zoom.value);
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
  controls.fps.value = String(index.fps);
  const root = el<HTMLDivElement>('sprites');
  root.replaceChildren();
  cells = [];
  for (const [name, entry] of Object.entries(index.sprites)) {
    const [sheet, atlas] = await Promise.all([
      loadImage(`${SPRITES_URL}/${entry.image}${bust}`),
      fetch(`${SPRITES_URL}/${entry.atlas}${bust}`).then((r) => r.json() as Promise<AtlasJson>),
    ]);
    const heading = document.createElement('h2');
    heading.textContent = `${name} — ${entry.frame.w}×${entry.frame.h}`;
    root.append(heading);
    for (const row of previewRows(entry)) {
      const line = document.createElement('div');
      line.className = 'row';
      const label = document.createElement('div');
      label.className = 'name';
      label.textContent = `${row.base} (${row.views[0]?.frames.length ?? 0} fr)`;
      line.append(label);
      for (const view of row.views) {
        const figure = document.createElement('figure');
        const canvas = document.createElement('canvas');
        const caption = document.createElement('figcaption');
        caption.textContent = view.label;
        figure.append(canvas, caption);
        line.append(figure);
        cells.push({ canvas, view, sheet, atlas, entry });
      }
      root.append(line);
    }
  }
  controls.status.textContent = `${cells.length} views, loaded ${new Date().toLocaleTimeString()}`;
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`Could not load ${src}`));
    img.src = src;
  });
}

function draw(): void {
  const z = zoom();
  const background = controls.background.value as keyof typeof BACKGROUNDS;
  for (const { canvas, view, sheet, atlas, entry } of cells) {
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

    const name = view.frames[frameAt(clock, fps(), view.frames.length)];
    const src = name ? atlas.frames[name]?.frame : undefined;
    if (src) {
      ctx.save();
      if (view.flip) ctx.setTransform(-z, 0, 0, z, w * z, 0); // mirror within the frame, as Phaser's flipX
      ctx.drawImage(sheet, src.x, src.y, src.w, src.h, 0, 0, src.w, src.h);
      ctx.restore();
    }
    if (controls.guides.checked) {
      ctx.fillStyle = GUIDE;
      ctx.fillRect(0, entry.anchor.y, w, 1 / z);
      ctx.fillRect(entry.anchor.x, 0, 1 / z, h);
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
  // Into the middle of the next frame, so rounding never lands back on the current one.
  clock = (Math.floor((clock / 1000) * fps()) + 1.5) * (1000 / fps());
});
controls.reload.addEventListener('click', () => void load());

void load();
requestAnimationFrame(tick);
