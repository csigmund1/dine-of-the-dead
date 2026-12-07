// Builds walk-carry frames from the approved walk: still upper body from a template frame (shifted by
// each frame's bob), each frame's own legs, swinging hands removed. Usage: node build.cjs <dir> <outDir>
const { PNG } = require(process.cwd() + '/node_modules/pngjs');
const fs = require('fs');
const [dir, outDir] = process.argv.slice(2);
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

// dir: se or ne. template frame, the row the lower body starts (in template coords), hands to draw.
const CFG = {
  se: {
    template: 3,
    cut: 30,
    hands: [
      // [x, y, colour] in template coords: near hand left of centre, far hand right, both over the belt.
      ...[
        [20, 28],
        [21, 28],
        [20, 29],
        [21, 29],
        [22, 29],
      ].map(([x, y]) => [x, y, 'j']),
      [22, 28, 'i'],
      [19, 28, '0'],
      [19, 29, '0'],
      [20, 30, '0'],
      [21, 30, '0'],
      [22, 30, '0'],
      [23, 29, '0'],
      [23, 28, '0'],
      ...[
        [27, 27],
        [28, 27],
        [27, 28],
        [28, 28],
      ].map(([x, y]) => [x, y, 'j']),
      [26, 27, '0'],
      [26, 28, '0'],
      [27, 29, '0'],
      [28, 29, '0'],
      [29, 28, 'i'],
      [29, 27, '0'],
      [27, 26, '0'],
      [28, 26, '0'],
      [30, 29, '0'], // the far arm's hanging hand
    ],
  },
  ne: { template: 1, cut: 28, hands: [] },
};

const { template, cut, hands } = CFG[dir];
const T = read(`art/sprites/worker/walk-${dir}-${template}.png`);
const tTop = top(T);
for (const [x, y, c] of hands) T[y][x] = c;
for (let n = 0; n < 8; n++) {
  const F = read(`art/sprites/worker/walk-${dir}-${n}.png`);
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
      // Over the apron (apron pixels to both sides nearby): fill with apron; otherwise clear.
      const row = F[y];
      const near = (dx) => {
        for (let k = 1; k <= 6; k++) {
          const v = row[x + dx * k];
          if (APRON.has(v)) return true;
          if (v === '.') return false;
        }
        return false;
      };
      G[y][x] = near(-1) && near(1) ? 'c' : '.';
    }
  }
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
  write(G, `${outDir}/walk-carry-${dir}-${n}.png`);
}
console.log('built', dir);
