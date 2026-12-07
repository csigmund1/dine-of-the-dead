// Builds walk-carry frames: the upper body of one template frame (arms held in front), shifted by
// each frame's bob, over each walk frame's own belt, apron and legs. The legs frame's swinging
// hands below the belt are erased; only pixels within 2 px of those hands may change, so the rest
// of the legs stays pixel-identical. The arms are the same pixels in every frame, so they never swing.
// Usage: node art/tools/composite-carry.cjs se|ne <outDir> <template.png> <belt> <outName> <legsPrefix>
// <belt> is the template's belt row: rows above it come from the template, rows from it down
// from the legs frame (the template's belt outline only fills gaps there).
// e.g. se art/sprites/worker-drafts art/tools/templates/walk-carry-se.png 30 walk-carry-comp3
//      art/sprites/worker/walk
// Reads <legsPrefix>-<dir>-<n>.png (n = 0..7), writes <outDir>/<outName>-<dir>-<n>.png.
const { PNG } = require(process.cwd() + '/node_modules/pngjs');
const fs = require('fs');
const [dir, outDir, templateFile, beltArg, outName, legsPrefix] = process.argv.slice(2);
const pal = fs
  .readFileSync('art/palette.hex', 'utf8')
  .split(/\s+/)
  .filter((l) => /^[0-9a-f]{6}$/i.test(l));
const C = '0123456789abcdefghijklmnopqrstuvwxyz';
const W = 48;
const read = (f) => {
  const p = PNG.sync.read(fs.readFileSync(f));
  const g = [];
  for (let y = 0; y < 48; y++) {
    g.push([]);
    for (let x = 0; x < W; x++) {
      const i = (y * W + x) * 4;
      if (!p.data[i + 3]) {
        g[y].push('.');
        continue;
      }
      const hex = [0, 1, 2].map((k) => p.data[i + k].toString(16).padStart(2, '0')).join('');
      g[y].push(C[pal.indexOf(hex)]);
    }
  }
  return g;
};
const write = (g, f) => {
  const p = new PNG({ width: W, height: 48 });
  g.forEach((row, y) =>
    row.forEach((c, x) => {
      const i = (y * W + x) * 4;
      if (c === '.') return p.data.set([0, 0, 0, 0], i);
      const h = pal[C.indexOf(c)];
      p.data.set(
        [
          parseInt(h.slice(0, 2), 16),
          parseInt(h.slice(2, 4), 16),
          parseInt(h.slice(4, 6), 16),
          255,
        ],
        i,
      );
    }),
  );
  fs.writeFileSync(f, PNG.sync.write(p));
};
const top = (g) => g.findIndex((row) => row.some((c) => c !== '.'));
const SKIN = new Set(['i', 'j', 'x', 'd']);
const APRON = new Set(['c', 'w', 'b', 'v']);
const coloured = (c) => c !== undefined && c !== '.' && c !== '0';
const SIDES = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
];
const near = (g, x, y) => SIDES.map(([dx, dy]) => (g[y + dy] || [])[x + dx]);

const belt = Number(beltArg);
const T = read(templateFile);
const tTop = top(T);
for (let n = 0; n < 8; n++) {
  const F = read(`${legsPrefix}-${dir}-${n}.png`);
  const bob = top(F) - tTop;
  const b = belt + bob;
  // Hands below the belt: skin, plus the apron's dark orange where it shades a hand.
  const hand = F.map((row, y) =>
    row.map(
      (c, x) =>
        y >= b &&
        (SKIN.has(c) || ((c === 'b' || c === 'c') && near(F, x, y).some((v) => SKIN.has(v)))),
    ),
  );
  // Pixels that may change: within 2 px of a hand.
  const zone = (x, y) => {
    for (let dy = -2; dy <= 2; dy++)
      for (let dx = -2; dx <= 2; dx++) if ((hand[y + dy] || [])[x + dx]) return true;
    return false;
  };
  // Upper body from the template, shifted by the bob; the legs frame from the belt down. On the
  // belt row the template's outline (under its hands) fills what the legs frame leaves open.
  const beltOutline = (x, y) => y === b && ((T[y - bob] || [])[x] ?? '.') === '0';
  const G = F.map((row, y) =>
    row.map((c, x) => {
      if (y < b) return (T[y - bob] || [])[x] ?? '.';
      if (beltOutline(x, y) && (!coloured(c) || hand[y][x])) return '0';
      return c;
    }),
  );
  const fix = (fn) => {
    for (let y = b; y < 48; y++)
      for (let x = 0; x < W; x++) if (zone(x, y) && !beltOutline(x, y)) fn(x, y);
  };
  // The apron colour of this column below (past outline and hands), if the apron is what's there.
  const apronBelow = (x, y) => {
    for (let k = 1; k <= 4; k++) {
      const v = (F[y + k] || [])[x];
      if (v === '0' || (hand[y + k] || [])[x]) continue;
      return APRON.has(v) ? v : null;
    }
    return null;
  };
  const apronBeside = (x, y, dx) => {
    for (let k = 1; k <= 6; k++) {
      const v = F[y][x + dx * k];
      if (v === undefined || v === '.') return false;
      if (APRON.has(v) && !hand[y][x + dx * k]) return true;
    }
    return false;
  };
  // A hand over the apron (apron beside it in the row and below it in the column) becomes that
  // apron colour; any other hand pixel is cleared.
  const filled = new Set();
  const cleared = new Set();
  fix((x, y) => {
    if (!hand[y][x]) return;
    const v = (apronBeside(x, y, -1) || apronBeside(x, y, 1)) && apronBelow(x, y);
    G[y][x] = v || '.';
    (v ? filled : cleared).add(y * W + x);
  });
  // The hand's outline left inside the apron: up to 2 outline pixels with apron on both sides.
  fix((x, y) => {
    if (G[y][x] !== '0' || !APRON.has(G[y][x - 1])) return;
    let r = x + 1;
    while (G[y][r] === '0' && r - x < 2) r++;
    if (!APRON.has(G[y][r])) return;
    for (let k = x; k < r; k++) {
      G[y][k] = apronBelow(k, y) || 'c';
      filled.add(y * W + k);
    }
  });
  // Filled apron at the edge of the figure gets an outline: in the cleared hand pixel beside it,
  // else on itself.
  fix((x, y) => {
    if (!filled.has(y * W + x)) return;
    for (const dx of [-1, 1]) {
      if (G[y][x + dx] !== '.' && G[y][x + dx] !== undefined) continue;
      if (cleared.has(y * W + x + dx)) G[y][x + dx] = '0';
      else G[y][x] = '0';
    }
  });
  // A cleared hand pixel with figure on its left, right and below is a hole: outline it.
  fix((x, y) => {
    if (cleared.has(y * W + x) && G[y][x] === '.')
      if ([G[y][x - 1], G[y][x + 1], (G[y + 1] || [])[x]].every((v) => v && v !== '.'))
        G[y][x] = '0';
  });
  // The hand's own outline: outline pixels with no colour among their 8 neighbours, either next
  // to a cleared hand pixel or right beside such an outline pixel in the row (a double outline). Outline elsewhere (the legs' thick outline) stays.
  const around = (x, y) => [-1, 0, 1].flatMap((dy) => [-1, 0, 1].map((dx) => [x + dx, y + dy]));
  const bare = (x, y) =>
    G[y][x] === '0' && !around(x, y).some(([i, j]) => coloured((G[j] || [])[i]));
  const loose = [];
  fix((x, y) => {
    if (bare(x, y) && around(x, y).some(([i, j]) => cleared.has(j * W + i))) loose.push([x, y]);
  });
  for (const [x, y] of loose) G[y][x] = '.';
  for (const [x, y] of loose)
    for (const dx of [-1, 1])
      if (zone(x + dx, y) && !beltOutline(x + dx, y) && bare(x + dx, y)) G[y][x + dx] = '.';
  write(G, `${outDir}/${outName}-${dir}-${n}.png`);
}
console.log('built', dir);
