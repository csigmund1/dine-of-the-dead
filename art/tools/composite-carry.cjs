// Builds walk-carry frames: the upper body of one template frame (arms held in front), shifted by
// each frame's bob, over each walk frame's own legs, with any hands below the cut removed. The arms
// are the same pixels in every frame, so they never swing.
// Usage: node art/tools/composite-carry.cjs se|ne <outDir> <template.png> <cut> <outName> <legsPrefix>
// e.g. se art/sprites/worker-drafts art/tools/templates/walk-carry-se.png 32 walk-carry-comp2
//      art/tools/templates/walk-carry-legs
// Reads <legsPrefix>-<dir>-<n>.png (n = 0..7), writes <outDir>/<outName>-<dir>-<n>.png.
const { PNG } = require(process.cwd() + '/node_modules/pngjs');
const fs = require('fs');
const [dir, outDir, templateFile, cutArg, outName, legsPrefix] = process.argv.slice(2);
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
const coloured = (c) => c !== '.' && c !== '0';

const cut = Number(cutArg);
const T = read(templateFile);
const tTop = top(T);
for (let n = 0; n < 8; n++) {
  const F = read(`${legsPrefix}-${dir}-${n}.png`);
  const bob = top(F) - tTop;
  const G = F.map((row) => row.map(() => '.'));
  // Upper body from the template, shifted by the bob.
  for (let y = 0; y < cut; y++)
    for (let x = 0; x < W; x++) if (y + bob >= 0 && y + bob < 48) G[y + bob][x] = T[y][x];
  // Lower body from the frame itself, minus the hands.
  for (let y = cut + bob; y < 48; y++) {
    for (let x = 0; x < W; x++) {
      const c = F[y][x];
      // Hand shading uses the apron's dark orange: count it as hand when it touches skin.
      const touchesSkin = [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ].some(([dx, dy]) => SKIN.has((F[y + dy] || [])[x + dx]));
      const hand = SKIN.has(c) || ((c === 'b' || c === 'c') && touchesSkin);
      if (!hand) {
        if (G[y][x] === '.' || c !== '.') G[y][x] = c;
        continue;
      }
      // Over the apron (apron beside it, and apron or leg just below the hand): fill with
      // apron; otherwise clear.
      const row = F[y];
      const apron = (dx) => {
        for (let k = 1; k <= 6; k++) {
          const v = row[x + dx * k];
          if (v === undefined || v === '.') return false;
          if (APRON.has(v)) return true;
        }
        return false;
      };
      const under = () => {
        for (let k = 1; k <= 4; k++) {
          const v = (F[y + k] || [])[x];
          if (v === undefined || v === '.') return false;
          if (v !== '0' && !SKIN.has(v)) return true;
        }
        return false;
      };
      G[y][x] = (apron(-1) || apron(1)) && under() ? 'c' : '.';
    }
  }
  // The hand's outline left inside the apron: outline pixels with apron on both sides.
  for (let y = cut + bob; y < 48; y++)
    for (let x = 1; x < W - 1; x++) {
      if (G[y][x] !== '0') continue;
      const l = x - 1 >= 0 && APRON.has(G[y][x - 1]);
      let r = x + 1;
      while (r < W && G[y][r] === '0' && r - x < 3) r++;
      if (l && APRON.has(G[y][r])) for (let k = x; k < r; k++) G[y][k] = 'c';
    }
  // Apron filled up to the edge of the figure gets an outline.
  for (let y = cut + bob; y < 48; y++)
    for (let x = 0; x < W; x++)
      if (G[y][x] === 'c' && [G[y][x - 1], G[y][x + 1]].some((v) => v === '.' || v === undefined))
        G[y][x] = '0';
  // Outline left floating once the hands are gone: drop black pixels that touch no colour.
  for (let pass = 0; pass < 2; pass++) {
    for (let y = cut + bob - 1; y < 48; y++)
      for (let x = 0; x < W; x++) {
        if (G[y][x] !== '0') continue;
        const nb = [
          [1, 0],
          [-1, 0],
          [0, 1],
          [0, -1],
        ].map(([dx, dy]) => (G[y + dy] || [])[x + dx]);
        if (!nb.some((v) => v && coloured(v))) G[y][x] = '.';
      }
  }
  // Single pixels left on their own.
  for (let y = cut + bob - 1; y < 48; y++)
    for (let x = 0; x < W; x++) {
      if (G[y][x] === '.') continue;
      const nb = [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ].map(([dx, dy]) => (G[y + dy] || [])[x + dx]);
      if (nb.every((v) => !v || v === '.')) G[y][x] = '.';
    }
  write(G, `${outDir}/${outName}-${dir}-${n}.png`);
}
console.log('built', dir);
