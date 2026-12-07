// Places each PixelLab furniture view into a 48x64 frame with the centre of its floor footprint on
// the anchor (24, 52) (pixel-edge coordinates), by whole-pixel translation only, and measures how
// high its working surface sits above the anchor (TOP).
// Usage: node art/tools/normalize-objects.cjs [--review-only] [reviewOut.png]
//   --review-only: leave the frames alone (e.g. after sprites:snap) and redraw the review from them.
// Reads  art/sprites/object-drafts/raw/<folder>-rot/{1-south-east,7-south-west}.png (untouched)
// Writes art/sprites/object-drafts/<kind>-<se|sw>-0.png and a review sheet (default
//        art/review/furniture-norm.png, scale 4): one row per kind, se then sw, with the anchor and
//        the 48x24 floor diamond drawn under the object (guides only in the review, never in frames).
//
// Base centre: x = middle of the object's horizontal extent over its lower part (the bottom
// LOWER_FRAC of its height: feet, legs or the box sides); y = (lowest opaque row + 1) - width / 4,
// as a 2:1 diamond's centre sits width/4 above its bottom tip.
// TOP: the surface's centre y is the middle of the first row where the object is widest inside the
// surface's row window (where the top face's left and right corners are, the slab or sides start
// below them), TOP = 52 - that y.
const { PNG } = require(process.cwd() + '/node_modules/pngjs');
const fs = require('fs');

const W = 48;
const H = 64;
const AX = 24;
const AY = 52;
const LOWER_FRAC = 0.3;
const RAW = 'art/sprites/object-drafts/raw';
const OUT = 'art/sprites/object-drafts';

// folder: raw folder name. surface: rows (of the raw image) holding the working surface's widest
// part, searched for TOP. shift: per-view override of the computed [dx, dy], with the reason.
const KINDS = {
  stove: { folder: 'stove-b', surface: [8, 24] },
  oven: { folder: 'oven', surface: [4, 16] },
  counter: { folder: 'counter', surface: [12, 30] },
  sink: { folder: 'sink', surface: [14, 30] },
  table: { folder: 'table', surface: [4, 16] },
  // Seat only: the back rises above it and the back leg reaches further out below it.
  chair: { folder: 'chair', surface: [18, 28] },
};
const OVERRIDES = {
  // Centre y 36.5 is a rounding tie (the back leg makes sw 1 px wider): take se's dy, as both
  // views' feet end on the same row, so the chair doesn't sit 1 px lower when turned.
  'chair-sw': { shift: [1, 15], why: 'tie; same dy as se' },
};
const VIEWS = { se: '1-south-east', sw: '7-south-west' };

const read = (f) => PNG.sync.read(fs.readFileSync(f));
const alpha = (p, x, y) => p.data[(y * p.width + x) * 4 + 3];
const rowSpan = (p, y) => {
  let min = Infinity;
  let max = -Infinity;
  for (let x = 0; x < p.width; x++)
    if (alpha(p, x, y)) {
      min = Math.min(min, x);
      max = Math.max(max, x);
    }
  return max < min ? null : [min, max];
};

function measure(p, surface) {
  const rows = [];
  for (let y = 0; y < p.height; y++) if (rowSpan(p, y)) rows.push(y);
  const top = rows[0];
  const bottom = rows.at(-1);
  let minX = Infinity;
  let maxX = -Infinity;
  for (let y = Math.round(bottom - LOWER_FRAC * (bottom - top)); y <= bottom; y++) {
    const s = rowSpan(p, y);
    if (s) [minX, maxX] = [Math.min(minX, s[0]), Math.max(maxX, s[1])];
  }
  const width = maxX + 1 - minX;
  const cx = (minX + maxX + 1) / 2;
  const cy = bottom + 1 - width / 4;
  // surface: first widest row in the window holds the top face's corners
  let best = -1;
  let cornerRow = surface[0];
  for (let y = surface[0]; y <= surface[1]; y++) {
    const s = rowSpan(p, y);
    const w = s ? s[1] - s[0] : -1;
    if (w > best) [best, cornerRow] = [w, y];
  }
  const surfaceY = cornerRow + 0.5;
  return { top, bottom, minX, maxX, width, cx, cy, surfaceY };
}

const reviewOnly = process.argv.includes('--review-only');
const args = process.argv.slice(2).filter((a) => a !== '--review-only');
const results = [];
for (const [kind, cfg] of Object.entries(KINDS))
  for (const [view, file] of Object.entries(VIEWS)) {
    const src = read(`${RAW}/${cfg.folder}-rot/${file}.png`);
    const m = measure(src, cfg.surface);
    const ov = OVERRIDES[`${kind}-${view}`];
    const [dx, dy] = ov ? ov.shift : [Math.round(AX - m.cx), Math.round(AY - m.cy)];
    const out = new PNG({ width: W, height: H });
    let lost = 0;
    for (let y = 0; y < src.height; y++)
      for (let x = 0; x < src.width; x++) {
        const si = (y * src.width + x) * 4;
        if (!src.data[si + 3]) continue;
        const [nx, ny] = [x + dx, y + dy];
        if (nx < 0 || ny < 0 || nx >= W || ny >= H) {
          lost++;
          continue;
        }
        src.data.copy(out.data, (ny * W + nx) * 4, si, si + 4);
      }
    const frameFile = `${OUT}/${kind}-${view}-0.png`;
    if (reviewOnly) out.data = read(frameFile).data;
    else fs.writeFileSync(frameFile, PNG.sync.write(out));
    const topH = AY - (m.surfaceY + dy);
    results.push({ kind, view, out, dx, dy, lost, m, topH, override: ov?.why });
    console.log(
      `${kind}-${view}: base x ${m.minX}..${m.maxX} (w ${m.width}) bottom ${m.bottom} ` +
        `centre (${m.cx}, ${m.cy}) -> shift (${dx}, ${dy})${ov ? ' OVERRIDE' : ''}; ` +
        `lost ${lost}; TOP ${topH}`,
    );
  }

// Review sheet: guides drawn on the checker background, the object over them.
const S = 4;
const GAP = 8;
const kinds = Object.keys(KINDS);
const sheet = new PNG({ width: 2 * (W * S + GAP), height: kinds.length * (H * S + GAP) });
const put = (x, y, c) => sheet.data.set([...c, 255], (y * sheet.width + x) * 4);
for (let i = 0; i < sheet.data.length; i += 4) sheet.data.set([30, 28, 36, 255], i);
// 48x24 diamond centred on the anchor: rows AY-12 .. AY+11, half-width 2 px per row from the tips.
const onDiamond = (x, y) => {
  const r = y - (AY - 12);
  if (r < 0 || r >= 24) return false;
  const hw = r < 12 ? 2 * (r + 1) : 2 * (24 - r);
  return x === AX - hw || x === AX - hw + 1 || x === AX + hw - 1 || x === AX + hw - 2;
};
results.forEach(({ kind, view, out, topH }) => {
  const ox = (view === 'se' ? 0 : 1) * (W * S + GAP);
  const oy = kinds.indexOf(kind) * (H * S + GAP);
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const i = (y * W + x) * 4;
      let c = (x + y) % 2 ? [70, 64, 80] : [60, 54, 70];
      if (onDiamond(x, y)) c = [90, 200, 220];
      if (out.data[i + 3]) c = [out.data[i], out.data[i + 1], out.data[i + 2]];
      for (let dy = 0; dy < S; dy++)
        for (let dx = 0; dx < S; dx++) put(ox + x * S + dx, oy + y * S + dy, c);
    }
  // anchor: red cross on the pixel-edge point (24, 52), drawn over everything
  for (let d = -6; d < 6; d++) {
    put(ox + AX * S + d, oy + AY * S, [255, 40, 40]);
    put(ox + AX * S, oy + AY * S + d, [255, 40, 40]);
  }
  // TOP: short yellow ticks at the frame edges, at y = 52 - TOP
  const ty = oy + Math.round((AY - topH) * S);
  for (let d = 0; d < 10; d++) {
    put(ox + d, ty, [255, 220, 60]);
    put(ox + W * S - 1 - d, ty, [255, 220, 60]);
  }
});
const reviewOut = args[0] ?? 'art/review/furniture-norm.png';
fs.writeFileSync(reviewOut, PNG.sync.write(sheet));
console.log(`review: ${reviewOut}`);
