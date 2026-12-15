// Usage: node art/tools/backdrop-fix.cjs
// Free fixes on the graveyard backdrop's batch-1 PixelLab drafts (art/sprites/object-drafts/raw/),
// written to art/sprites/object-drafts/backdrop/:
// - ground-dirt.png: the dirt tile's top diamond cut to the floor's exact 48×24
//   diamond and recoloured onto a night ramp of art/palette.hex (rank-based: the tile's darkest
//   pixels take the ramp's first colour, and so on, so the texture is kept).
// - wall-right.png, wall-right-mid.png, wall-store-corner.png, wall-store.png, wall-door.png: the
//   wall redraw with its 8 px / 2 px padding trimmed (back to the
//   32×78 guide), the wallpaper recoloured to bruised purples with a faint stripe; the wainscot and
//   outline pixels are only snapped to the palette. wall-right is wall-left mirrored.
const { PNG } = require(process.cwd() + '/node_modules/pngjs');
const fs = require('fs');

const RAW = 'art/sprites/object-drafts/raw/';
const OUT = 'art/sprites/object-drafts/backdrop/';
fs.mkdirSync(OUT, { recursive: true });

const hex = (h) => [
  parseInt(h.slice(0, 2), 16),
  parseInt(h.slice(2, 4), 16),
  parseInt(h.slice(4, 6), 16),
];
const PALETTE = fs.readFileSync('art/palette.hex', 'utf8').split(/\s+/).filter(Boolean).map(hex);
const lum = ([r, g, b]) => 0.299 * r + 0.587 * g + 0.114 * b;
const nearest = (c) =>
  PALETTE.reduce(
    (best, p) => {
      const d = (p[0] - c[0]) ** 2 + (p[1] - c[1]) ** 2 + (p[2] - c[2]) ** 2;
      return d < best.d ? { p, d } : best;
    },
    { p: PALETTE[0], d: Infinity },
  ).p;

const read = (f) => PNG.sync.read(fs.readFileSync(f));
const blank = (w, h) => new PNG({ width: w, height: h });
const get = (png, x, y) => {
  const i = (y * png.width + x) * 4;
  return png.data[i + 3] > 127 ? [png.data[i], png.data[i + 1], png.data[i + 2]] : null;
};
const set = (png, x, y, c) => {
  if (x < 0 || y < 0 || x >= png.width || y >= png.height) return;
  const i = (y * png.width + x) * 4;
  [png.data[i], png.data[i + 1], png.data[i + 2]] = c;
  png.data[i + 3] = 255;
};
const write = (png, name) => fs.writeFileSync(OUT + name, PNG.sync.write(png));

/** Columns [start, end) of row y of the 48×24 floor diamond (same rule as iso-box.cjs). */
function span(y) {
  const step = y < 12 ? y : 23 - y;
  return [24 - (step + 1) * 2, 24 + (step + 1) * 2];
}

/** Recolours a list of pixels by rank onto `ramp` (dark → light), with the given shares. */
function rankRecolour(pixels, ramp, shares) {
  const sorted = [...pixels].sort((a, b) => lum(a.c) - lum(b.c));
  const total = shares.reduce((a, b) => a + b, 0);
  let k = 0;
  let acc = 0;
  sorted.forEach((px, i) => {
    while (i >= ((acc + shares[k]) / total) * sorted.length && k < ramp.length - 1)
      acc += shares[k++];
    px.out = hex(ramp[k]);
  });
}

// ---- ground tiles ----
const TILES = {
  dirt: { ramp: ['2a1f33', '3b2418', '5e3a22', '6e3f2e'], shares: [2, 4, 3, 1] },
};
for (const [name, { ramp, shares }] of Object.entries(TILES)) {
  const src = read(`${RAW}tile-${name}.png`);
  // The top diamond's widest rows are its rows 11 and 12: find the first widest row.
  let widest = 0;
  let wy = 0;
  for (let y = 0; y < src.height; y++) {
    let n = 0;
    for (let x = 0; x < src.width; x++) if (get(src, x, y)) n++;
    if (n > widest) [widest, wy] = [n, y];
  }
  const top = wy - 11;
  const pixels = [];
  for (let y = 0; y < 24; y++) {
    const [a, b] = span(y);
    for (let x = a; x < b; x++) pixels.push({ x, y, c: get(src, x, top + y) || [0, 0, 0] });
  }
  rankRecolour(pixels, ramp, shares);
  const out = blank(48, 24);
  pixels.forEach((p) => set(out, p.x, p.y, p.out));
  write(out, `ground-${name}.png`);
}

// ---- street tiles (hand-drawn): sidewalk with curb, asphalt, centre-line dash ----
{
  const P = Object.fromEntries(
    ['0e0b14', '191c37', '272f3b', '373e5d', '4c545d', '6c7992', '8b9ab1', 'f5a947', '945124'].map(
      (h) => [h, hex(h)],
    ),
  );
  const hash = (x, y, s) => ((x * 73856093) ^ (y * 19349663) ^ (s * 83492791)) >>> 0;
  /** Fills the 48×24 diamond with `base`, speckled (≈1 in `every`) with the `specks` colours. */
  const groundTile = (base, specks, every, seed) => {
    const out = blank(48, 24);
    for (let y = 0; y < 24; y++) {
      const [a, b] = span(y);
      for (let x = a; x < b; x++) {
        const h = hash(x, y, seed) % (every * specks.length);
        set(out, x, y, P[h < specks.length ? specks[h] : base]);
      }
    }
    return out;
  };
  const inTile = (x, y) => {
    if (y < 0 || y > 23) return false;
    const [a, b] = span(y);
    return x >= a && x < b;
  };
  /** A 2:1 line from (x0, y0), `len` px along x, stepping one row every 2 px (dy = ±1 per step). */
  const line = (png, x0, y0, len, dy, c, rows = 1) => {
    for (let t = 0; t < len; t++) {
      const x = x0 + t,
        y = y0 + dy * Math.floor(t / 2);
      for (let k = 0; k < rows; k++) if (inTile(x, y + k)) set(png, x, y + k, c);
    }
  };
  // Sidewalk: concrete slabs, joints running across the walk (parallel to the lower-left edge).
  const sidewalk = (curb) => {
    const t = groundTile('4c545d', ['373e5d', '6c7992'], 9, 3);
    line(t, 0, 12, 24, 1, P['373e5d']); // joint on the lower-left edge
    line(t, 12, 6, 24, 1, P['373e5d']); // joint through the middle
    if (curb === 'upper-left') {
      // road beyond the upper-left edge (near sidewalk)
      line(t, 0, 11, 24, -1, P['8b9ab1']);
      line(t, 2, 11, 22, -1, P['6c7992']);
    } else {
      // road beyond the lower-right edge (far sidewalk)
      line(t, 24, 23, 24, -1, P['272f3b']);
      line(t, 22, 23, 24, -1, P['8b9ab1']);
    }
    return t;
  };
  write(sidewalk('upper-left'), 'sidewalk-near.png');
  write(sidewalk('lower-right'), 'sidewalk-far.png');
  const road = () => groundTile('272f3b', ['191c37', '373e5d'], 7, 5);
  write(road(), 'road.png');
  const centre = road();
  line(centre, 5, 9, 12, -1, P['f5a947'], 2); // dash on the upper-left edge (the lane between)
  write(centre, 'road-centre.png');
}

// ---- back walls ----
{
  const src = read(`${RAW}wall-back.png`);
  const PAD = { x: 8, y: 2 },
    W = 32,
    H = 78;
  const out = blank(W, H);
  const paper = [];
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const c = get(src, x + PAD.x, y + PAD.y);
      if (!c) continue;
      const brown = c[0] > c[2] + 12; // the wainscot
      if (brown || lum(c) < 32) set(out, x, y, nearest(c));
      else paper.push({ x, y, c });
    }
  rankRecolour(paper, ['2a1f33', '47304f', '6b4473', '9a6a9e'], [1, 6, 4, 1]);
  const STEP = { '47304f': '2a1f33', '6b4473': '47304f' };
  paper.forEach((p) => {
    const h = p.out.map((v) => v.toString(16).padStart(2, '0')).join('');
    set(out, p.x, p.y, p.x % 4 === 1 && STEP[h] ? hex(STEP[h]) : p.out); // faint vertical stripe
  });
  const copy = (img) => {
    const c = blank(W, H);
    img.data.copy(c.data);
    return c;
  };
  const clear = (img, x, y) => {
    img.data[(y * W + x) * 4 + 3] = 0;
  };
  const mirror = (img) => {
    const m = blank(W, H);
    for (let y = 0; y < H; y++)
      for (let x = 0; x < W; x++) {
        const c = get(img, x, y);
        if (c) set(m, W - 1 - x, y, c);
      }
    return m;
  };
  /** The segment without its up-right end (x ≥ 27): the next segment along shows there instead. */
  const trimmed = (img) => {
    const t = copy(img);
    for (let y = 0; y < H; y++) for (let x = 27; x < W; x++) clear(t, x, y);
    return t;
  };
  // Each column's top, wainscot top (first brown row) and bottom, measured on the drawn wall.
  const col = (x) => {
    let top = -1,
      div = -1,
      bot = -1;
    for (let y = 0; y < H; y++) {
      const c = get(out, x, y);
      if (!c) continue;
      if (top < 0) top = y;
      bot = y;
      if (div < 0 && y > top + 5 && c[0] > c[2] + 12) div = y;
    }
    return { top, div, bot };
  };
  const WOOD = hex('5e3a22'),
    WOOD_LIT = hex('8a5a32'),
    WOOD_DARK = hex('3b2418'),
    GLINT = hex('779abd');
  /** Shopfront: a wood-framed window (two empty panes) over the wainscot, columns 5..24. */
  const storefront = (img) => {
    const s = copy(img);
    for (let x = 5; x <= 24; x++) {
      const { top, div } = col(x);
      const post = x <= 6 || x >= 23 || x === 14 || x === 15;
      for (let y = top + 3; y <= div - 1; y++) {
        const head = y <= top + 4,
          sill = y >= div - 2;
        if (post || head || sill)
          set(
            s,
            x,
            y,
            head && y === top + 3
              ? WOOD_DARK
              : x === 6 || x === 15 || y === top + 4
                ? WOOD_LIT
                : WOOD,
          );
        else clear(s, x, y);
      }
      const glint = (x - 7) % 9; // a short diagonal glint in each pane's top-left corner
      if (!post && glint >= 0 && glint < 3) set(s, x, top + 6 + glint * 2, GLINT);
    }
    return s;
  };
  /** Doorway: an empty opening 44 px tall in a wood frame, columns 8..21. */
  const doorway = (img) => {
    const d = copy(img);
    for (let x = 6; x <= 23; x++) {
      const { bot } = col(x);
      const post = x <= 7 || x >= 22;
      for (let y = bot - 46; y <= bot; y++) {
        const lintel = y <= bot - 45;
        if (post || lintel)
          set(
            d,
            x,
            y,
            lintel && y === bot - 46 ? WOOD_DARK : x === 7 || (lintel && !post) ? WOOD_LIT : WOOD,
          );
        else clear(d, x, y);
      }
    }
    return d;
  };
  write(mirror(out), 'wall-right.png');
  write(mirror(trimmed(out)), 'wall-right-mid.png');
  write(storefront(out), 'wall-store-corner.png');
  write(storefront(trimmed(out)), 'wall-store.png');
  write(doorway(trimmed(out)), 'wall-door.png');
}
console.log('wrote', fs.readdirSync(OUT).join(', '));
