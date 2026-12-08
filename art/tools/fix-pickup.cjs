// Cleans up the worker's pick-up, SE and NE (7 frames, play once; place = the same frames
// reversed). Frames 1-5 are PixelLab skeleton frames; this script fixes them and leaves the arm
// poses alone. Per direction (DIRS):
// - head: rows 0..headLast of idle (SE 0..18: hat, hair, face, ears, chin down to the collar;
//   NE 0..17: hat, hair, ears) replace the generated rows 0..headLast+dy, shifted by the frame's
//   lean (dx, dy), measured from where the generated head sits;
// - copies: [source, x0, x1, y0, y1] boxes taken unshifted from idle or stand-carry (NE: the
//   trousers behind a hand that should be hidden in front of the body);
// - patches: hand-picked pixel runs (stray pixels, noise in hands and cuffs, outline gaps);
// - outline pixels left touching no colour (8-neighbour) in rows headLast+1..36 are dropped,
//   unless idle has outline there too;
// - rows 37 and below (legs, feet) are copied from idle, so they stay pixel-identical.
// Frame 0 = idle-<dir>-0, frame 6 = stand-carry-<dir>-0 (built by make-stand-carry.cjs), both
// unchanged.
// Usage: node art/tools/fix-pickup.cjs [outDir] [se|ne ...]   (default art/sprites/worker-drafts,
// both directions)
// Reads art/sprites/worker-drafts/raw/pickup-<dir>-v1/pickup-<dir>-N.png (the generated frames,
// never written), art/sprites/worker/idle-<dir>-0.png and
// art/sprites/worker-drafts/stand-carry-<dir>-0.png; writes <outDir>/pickup-<dir>-0..6.png and
// prints, per frame, what it dropped and any colour pixel still touching transparency (an outline
// gap) above the legs.
const { PNG } = require(process.cwd() + '/node_modules/pngjs');
const fs = require('fs');
const outDir = process.argv[2] || 'art/sprites/worker-drafts';
const pal = fs
  .readFileSync('art/palette.hex', 'utf8')
  .split(/\s+/)
  .filter((l) => /^[0-9a-f]{6}$/i.test(l));
const C = '0123456789abcdefghijklmnopqrstuvwxyz';
const W = 48;
const LEGS = 37; // first row of the legs, always idle's
// [x, y, run]: run's letters go to (x, y), (x+1, y), ... ('.' = transparent).
const SE_PATCHES = {
  1: [
    [18, 20, '0'], // left jacket edge had no outline on rows 20-23
    [17, 21, '0'],
    [17, 22, '0'],
    [17, 23, '0'],
    [17, 24, 's'], // '1' noise
    [32, 25, '0'], // right sleeve pixel poking through the outline
    [22, 28, '0'], // '1' between sleeve and jacket
    [16, 29, '0'],
    [19, 29, '0'],
    [17, 30, '0'],
    [19, 30, 'd'], // left hand: red top -> skin
    [22, 31, '0'], // left hand: outline against the apron
    [22, 32, '0w'],
    [23, 33, 'w'],
    [23, 34, 'w'],
    [21, 34, 'h'], // brown 'k' in the hand
    [21, 35, '0w'],
    [30, 29, '0'], // right hand: red/brown left edge -> outline
    [30, 30, '0'],
    [33, 30, 'i'], // '1' in the hand
  ],
  2: [
    [17, 30, '.0'], // '1' noise under the left cuff
    [18, 32, '..'], // grey stick under the left sleeve
    [18, 33, '..'],
    [22, 30, 'j0w'], // left hand: brown/wine top -> skin, outline, apron edge
    [21, 34, 'j'],
    [24, 35, '0'],
    [30, 29, '0j'], // right hand: '1' -> outline, lit top
  ],
  3: [
    [20, 30, '0'], // nub under the left cuff
    [18, 32, '..'], // grey stick
    [18, 33, '..'],
    [21, 35, '0'], // lone apron pixel left of the hand
    [23, 36, '000'], // left hand reached into the legs' row: end it on row 35
    [33, 29, '0'], // red dot on the right hand's top
    [31, 30, 'j'], // red pixel on the right hand's top-left
  ],
  4: [
    [20, 31, '0'], // '1' under the left cuff
    [18, 32, '..'], // grey stick
    [18, 33, '..'],
    [24, 30, 'j'], // apron red on the hand's top
    [25, 32, 'h'], // brown 'k' in the hand
    [24, 36, '000'], // left hand reached into the legs' row: end it on row 35
    [30, 30, '0'], // right hand: red/brown left edge -> outline
    [30, 31, '0'],
  ],
  5: [
    [18, 31, '..'], // grey stick
    [18, 32, '..'],
    [18, 33, '..'],
    [25, 28, 'r'], // '1' in the jacket hem
    [23, 33, 'c'], // skin pixel below the left hand's outline
    [30, 29, 'jj'], // right hand: wine/red/brown left column -> skin
    [30, 30, 'j'],
    [29, 31, '0i'],
  ],
};
// NE (back view): the generated upper body leans 1 px right in frames 1-5 (head too); the hips
// and legs stay put. Hands go in front of the body: frame 1 keeps idle's right hand, frame 2 a
// shorter one under the cuff, frames 3-5 none (the trousers behind them come from stand-carry,
// which is idle without the hand).
const NE_COPIES = {
  1: [['idle', 23, 31, 31, 36]],
  2: [['standCarry', 23, 31, 33, 36]],
  3: [['standCarry', 23, 31, 31, 36]],
  4: [['standCarry', 23, 31, 31, 36]],
  5: [['standCarry', 23, 31, 31, 36]],
};
const NE_PATCHES = {
  1: [
    [29, 19, '0'], // right outline was missing on rows 19-28
    [29, 20, 's0'],
    [30, 22, 's0'],
    [31, 23, '0'],
    [31, 24, '0'],
    [31, 25, '0'],
    [31, 26, '0'],
    [32, 27, '0'],
    [32, 28, '0'],
    [17, 22, '0'], // left outline was missing on rows 22-23
    [17, 23, '0'],
    [25, 23, 'u0'], // crease between back and right sleeve, as in idle
  ],
  2: [
    [26, 30, '0'], // '1' noise under the cuff
    [27, 32, 'idi0'], // hand: red 'b' -> orange, '1' -> outline
    [28, 33, '00'], // hand ends on row 32 ('l' tip -> outline)
    [18, 29, '0'], // left cuff had no bottom outline on frames 2-4
  ],
  3: [[18, 29, '0']],
  4: [[18, 29, '0']],
  5: [
    [31, 27, '0'], // trouser greys on the right sleeve's edge -> outline
    [31, 28, '0'],
    [25, 29, '00r'], // hand in the middle of the back -> jacket hem outline, cuff
    [25, 30, 'p0'],
  ],
};
const DIRS = {
  se: {
    headLast: 18, // idle's chin row; the collar starts on row 19
    lean: { 1: [0, 0], 2: [1, 1], 3: [1, 1], 4: [1, 1], 5: [0, 0] },
    copies: {},
    patches: SE_PATCHES,
  },
  ne: {
    headLast: 17, // idle's hair/ear bottom; the collar starts on row 18
    lean: { 1: [1, 0], 2: [1, 0], 3: [1, 0], 4: [1, 0], 5: [1, 0] },
    copies: NE_COPIES,
    patches: NE_PATCHES,
  },
};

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
        if (!c || p.data[i + 3] !== 255) throw new Error(`${f}: bad pixel #${hex} at ${x},${y}`);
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
      const c = g[y][x];
      if (c === '.') continue;
      const hex = pal[C.indexOf(c)];
      const i = (y * W + x) * 4;
      for (let k = 0; k < 3; k++) p.data[i + k] = parseInt(hex.slice(2 * k, 2 * k + 2), 16);
      p.data[i + 3] = 255;
    }
  fs.writeFileSync(f, PNG.sync.write(p));
};
const at = (g, x, y) => (x < 0 || y < 0 || x >= W || y >= W ? '.' : g[y][x]);
const isColour = (c) => c !== '.' && c !== '0';

for (const dir of process.argv.length > 3 ? process.argv.slice(3) : Object.keys(DIRS)) {
  const { headLast, lean, copies, patches } = DIRS[dir];
  const RAW = `art/sprites/worker-drafts/raw/pickup-${dir}-v1`;
  const src = {
    idle: read(`art/sprites/worker/idle-${dir}-0.png`),
    standCarry: read(`art/sprites/worker-drafts/stand-carry-${dir}-0.png`),
  };
  const { idle } = src;
  write(idle, `${outDir}/pickup-${dir}-0.png`);
  write(src.standCarry, `${outDir}/pickup-${dir}-6.png`);

  for (let n = 1; n <= 5; n++) {
    const g = read(`${RAW}/pickup-${dir}-${n}.png`);
    const [dx, dy] = lean[n];
    for (let y = 0; y <= headLast + dy; y++)
      for (let x = 0; x < W; x++) g[y][x] = at(idle, x - dx, y - dy);
    for (const [s, x0, x1, y0, y1] of copies[n] || [])
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) g[y][x] = src[s][y][x];
    for (const [x, y, run] of patches[n]) [...run].forEach((c, i) => (g[y][x + i] = c));
    const dropped = [];
    for (let y = headLast + 1; y < LEGS; y++)
      for (let x = 0; x < W; x++) {
        if (g[y][x] !== '0' || idle[y][x] === '0') continue;
        let touches = false;
        for (let v = -1; v <= 1; v++)
          for (let u = -1; u <= 1; u++) touches ||= isColour(at(g, x + u, y + v));
        if (!touches) ((g[y][x] = '.'), dropped.push(`${x},${y}`));
      }
    for (let y = LEGS; y < W; y++) g[y] = [...idle[y]];
    const gaps = [];
    for (let y = 0; y < LEGS; y++)
      for (let x = 0; x < W; x++)
        if (
          isColour(g[y][x]) &&
          [
            [1, 0],
            [-1, 0],
            [0, 1],
            [0, -1],
          ].some(([u, v]) => at(g, x + u, y + v) === '.')
        )
          gaps.push(`${x},${y}`);
    console.log(
      `${dir} frame ${n}: lean ${dx},${dy}; dropped ${dropped.join(' ') || '-'}; gaps ${gaps.join(' ') || '-'}`,
    );
    write(g, `${outDir}/pickup-${dir}-${n}.png`);
  }
}
