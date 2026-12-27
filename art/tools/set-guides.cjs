// Usage: node art/tools/set-guides.cjs
// Writes the plain grey guides PixelLab redraws for a furniture set (docs/plans/furniture-sets.md)
// to art/sprites/object-drafts/raw/guide-<piece>.png. The guide fixes the angle, size and layout, so
// the prompt only has to say what the set looks like, and all sets share their proportions.
// - stove: a grate with four openings centred on the cooktop, a burner in each, four even knobs, a
//   rail handle and a centred oven door, on the 44×24 box (as tall as the first approved stove).
// - counter: a worktop with a lip and two even doors, on the 44×18 box.
// - sink, table, chair, chair-back: the first approved pieces (raw/first-*.png) without their colour.
// Every line runs at the floor's 2:1 angle.
const { PNG } = require(process.cwd() + '/node_modules/pngjs');
const fs = require('fs');
const RAW = 'art/sprites/object-drafts/raw';
const read = (file) => PNG.sync.read(fs.readFileSync(file));
const save = (piece, png) => fs.writeFileSync(`${RAW}/guide-${piece}.png`, PNG.sync.write(png));
const half = (x) => Math.floor(x / 2);

/** An iso box: `rim(x)` is the row of its top's front edge, `edge` its outline. */
function openBox(height) {
  const png = read(`${RAW}/box-44x${height}.png`);
  const solid = (x, y) => png.data[(y * 48 + x) * 4 + 3] > 0;
  const inside = [];
  for (let y = 1; y < 63; y++) for (let x = 1; x < 47; x++) if (solid(x, y)) inside.push([x, y]);
  const edge = inside.filter(
    ([x, y]) => !(solid(x + 1, y) && solid(x - 1, y) && solid(x, y + 1) && solid(x, y - 1)),
  );
  const put = (x, y, hex) => png.data.set([...Buffer.from(hex, 'hex'), 255], (y * 48 + x) * 4);
  const RIM = 74 - height;
  const rim = (x) => (x < 24 ? RIM - 23 + half(x) : RIM - half(x));
  const outline = () => edge.forEach(([x, y]) => put(x, y, '0a0a0e'));
  return { png, inside, put, RIM, rim, on: (x, k, hex) => put(x, rim(x) + k, hex), outline };
}

function stove() {
  const { png, inside, put, RIM, rim, on, outline } = openBox(24);
  // Lines at the floor's angle: p is constant climbing to the right, q climbing to the left.
  const BARS = [31, 39, 47];
  for (const [x, y] of inside) {
    const [p, q] = [y + half(x), y + 23 - half(x)];
    if (p > RIM || q > RIM) {
      put(x, y, x < 24 ? 'b4bac4' : '8a92a0');
      continue;
    }
    const inGrate = Math.min(p, q) >= BARS[0] && Math.max(p, q) <= BARS[2];
    const bar = inGrate && (BARS.includes(p) || BARS.includes(q));
    put(x, y, bar ? '16161c' : p === RIM || q === RIM ? 'f2f4f6' : inGrate ? '9aa2ae' : 'd4d9e0');
  }
  const BURNER = ['..aaaa..', 'aabbbbaa', 'aabbbbaa', '..aaaa..'];
  for (const [bx, by] of [
    [20, 22],
    [12, 26],
    [28, 26],
    [20, 30],
  ])
    BURNER.forEach((row, j) =>
      [...row].forEach((c, i) => c !== '.' && put(bx + i, by + j, c === 'a' ? '3a3e48' : '6a707c')),
    );
  // The front: columns 24 to 44, everything centred on 34.5.
  for (const x of [28, 32, 36, 40])
    for (const [dx, dy] of [
      [0, 0],
      [1, 0],
      [0, 1],
      [1, 1],
    ])
      put(x + dx, rim(x) + 2 + dy, '26262e');
  for (let x = 27; x <= 42; x++) {
    on(x, 6, 'f2f4f6');
    on(x, 7, '4a505c');
    for (let k = 9; k <= 19; k++)
      on(x, k, x === 27 || x === 42 || k === 9 || k === 19 ? '4a505c' : '2a2e38');
  }
  outline();
  save('stove', png);
}

function counter() {
  const { png, inside, put, rim, on, outline } = openBox(18);
  for (const [x, y] of inside) {
    const k = y - rim(x);
    const left = x < 24;
    if (k < 0) put(x, y, 'd4d9e0');
    else if (k === 0) put(x, y, 'f2f4f6');
    else if (k <= 2) put(x, y, left ? 'c4cad4' : 'a4abb8');
    else if (k === 3) put(x, y, '4a505c');
    else put(x, y, left ? 'b4bac4' : '8a92a0');
  }
  // Two doors, 9 columns each, with a gap between them and a handle on each beside it.
  for (const [x0, x1, handle] of [
    [25, 33, 32],
    [35, 43, 36],
  ])
    for (let x = x0; x <= x1; x++)
      for (let k = 5; k <= 15; k++)
        if (x === x0 || x === x1 || k === 5 || k === 15) on(x, k, '5c6470');
        else if (x === handle && k >= 7 && k <= 11) on(x, k, 'f2f4f6');
  outline();
  save('counter', grey(png)); // a blue tint would end up in the art
}

/** The picture without its colour. */
function grey(png) {
  for (let i = 0; i < png.data.length; i += 4) {
    const [r, g, b] = png.data.subarray(i, i + 3);
    png.data.fill(Math.round(0.3 * r + 0.59 * g + 0.11 * b), i, i + 3);
  }
  return png;
}

stove();
counter();
save('sink', grey(read(`${RAW}/first-sink.png`)));
save('table', grey(read(`${RAW}/first-table.png`)));
save('chair', grey(read(`${RAW}/first-chair.png`)));
save('chair-back', grey(read(`${RAW}/first-chair-back.png`)));
