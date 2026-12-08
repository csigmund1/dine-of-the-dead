// Builds the worker's standing-carry frame (last frame of the pick-up): the upper body of a
// walk-carry frame (jacket, arms held in front) spliced onto the legs of the idle frame, with idle's
// head (rows above `head`), so the pick-up animation keeps one head from idle to its last frame.
// Rows above the belt come from walk-carry shifted by (dx, dy); rows from the belt down come from
// idle, so the feet stay exactly where idle has them. Only the join is fixed:
// - below the belt, idle's hanging hands (skin i j x d) and sleeve ends (jacket q r s t u) are
//   erased, along with idle outline pixels next to them that border no colour any more;
// - on the belt row, an erased pixel under the walk body becomes outline, an empty pixel under a
//   coloured walk pixel becomes outline, and an outline pixel bordering no colour is dropped
//   unless it joins the outline above it to the one below it.
// Usage: node art/tools/make-stand-carry.cjs [outDir]   (default art/sprites/worker-drafts)
// Reads art/sprites/worker/{idle-<dir>-0,walk-carry-<dir>-N}.png, writes <outDir>/stand-carry-<dir>-0.png.
const { PNG } = require(process.cwd() + '/node_modules/pngjs');
const fs = require('fs');
const outDir = process.argv[2] || 'art/sprites/worker-drafts';
const pal = fs
  .readFileSync('art/palette.hex', 'utf8')
  .split(/\s+/)
  .filter((l) => /^[0-9a-f]{6}$/i.test(l));
const C = '0123456789abcdefghijklmnopqrstuvwxyz';
const W = 48;
const SRC = 'art/sprites/worker';
// belt: idle's belt row (first idle row kept). head: rows above it are idle's head (hat to chin).
// dx, dy: walk-carry pixel (x, y) goes to (x+dx, y+dy).
const SETUPS = {
  se: { walk: 'walk-carry-se-6', belt: 29, head: 19, dx: 0, dy: -1 },
  ne: { walk: 'walk-carry-ne-4', belt: 29, head: 18, dx: 0, dy: 1 },
};
const ARM = new Set('ijxdqrstu');

const read = (f) => {
  const p = PNG.sync.read(fs.readFileSync(f));
  const g = [];
  for (let y = 0; y < W; y++) {
    g.push([]);
    for (let x = 0; x < W; x++) {
      const i = (y * W + x) * 4;
      if (!p.data[i + 3]) g[y].push('.');
      else {
        const hex = [0, 1, 2].map((k) => p.data[i + k].toString(16).padStart(2, '0')).join('');
        const c = C[pal.indexOf(hex)];
        if (!c) throw new Error(`${f}: colour #${hex} at ${x},${y} is not in the palette`);
        g[y].push(c);
      }
    }
  }
  return g;
};
const write = (g, f) => {
  const p = new PNG({ width: W, height: W });
  for (let y = 0; y < W; y++)
    for (let x = 0; x < W; x++) {
      const i = (y * W + x) * 4;
      if (g[y][x] === '.') continue;
      const hex = pal[C.indexOf(g[y][x])];
      [0, 1, 2].forEach((k) => (p.data[i + k] = parseInt(hex.slice(k * 2, k * 2 + 2), 16)));
      p.data[i + 3] = 255;
    }
  fs.writeFileSync(f, PNG.sync.write(p));
};
const at = (g, x, y) => (x < 0 || y < 0 || x >= W || y >= W ? '.' : g[y][x]);
const isColour = (c) => c !== '.' && c !== '0';
const N4 = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
];
const N8 = [...N4, [1, 1], [1, -1], [-1, 1], [-1, -1]];

for (const [dir, s] of Object.entries(SETUPS)) {
  const idle = read(`${SRC}/idle-${dir}-0.png`);
  const walk = read(`${SRC}/${s.walk}.png`);
  const out = idle.map((r) => r.slice());
  // Upper body from walk-carry.
  // Torso and arms from walk-carry; the head (rows above s.head) stays idle's.
  for (let y = s.head; y < s.belt; y++)
    for (let x = 0; x < W; x++) out[y][x] = at(walk, x - s.dx, y - s.dy);
  // Erase idle's arms below the belt row.
  const erased = new Set();
  for (let y = s.belt + 1; y < W; y++)
    for (let x = 0; x < W; x++)
      if (ARM.has(out[y][x])) {
        out[y][x] = '.';
        erased.add(`${x},${y}`);
      }
  // Belt row: idle arm pixels there are erased too, then the seam is closed.
  const b = s.belt;
  for (let x = 0; x < W; x++) {
    const above = out[b - 1][x];
    const c = out[b][x];
    if (ARM.has(c)) {
      out[b][x] = above !== '.' ? '0' : '.';
      erased.add(`${x},${b}`);
    } else if (c === '.' && isColour(above)) out[b][x] = '0';
  }
  // Drop outline pixels left next to erased pixels (or on the belt row) that border no colour,
  // in passes until none is left.
  let dropped = 0;
  for (let drop = [null]; drop.length; dropped += drop.length) {
    drop = [];
    for (let y = b; y < W; y++)
      for (let x = 0; x < W; x++) {
        if (out[y][x] !== '0') continue;
        const nearErased = N8.some(([ax, ay]) => erased.has(`${x + ax},${y + ay}`));
        if (y !== b && !nearErased) continue;
        if (N4.some(([ax, ay]) => isColour(at(out, x + ax, y + ay)))) continue;
        // On the belt row, keep an outline pixel that joins the outline above to the one below.
        if (y === b && out[y - 1][x] !== '.' && out[y + 1][x] !== '.') continue;
        drop.push([x, y]);
      }
    for (const [x, y] of drop) out[y][x] = '.';
  }
  const f = `${outDir}/stand-carry-${dir}-0.png`;
  write(out, f);
  console.log(
    `${f}: belt ${b}, walk offset dx ${s.dx} dy ${s.dy}, ${erased.size} erased, ${dropped} outline dropped`,
  );
}
