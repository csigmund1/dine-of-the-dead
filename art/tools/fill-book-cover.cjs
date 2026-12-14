// Fills the see-through front of a PixelLab book cover with one colour. PixelLab's background
// removal sometimes takes the cover colour for background and leaves only the outline and picture.
//
// Usage: node art/tools/fill-book-cover.cjs in.png out.png <fill hex> <outline hex> [band]
//
// The book is the box round its opaque pixels. Clear pixels inside it are filled, except those
// joined to the outside through the outer `band` px of the box (default 2), so the corners and
// edge notches keep the shape PixelLab drew. Filled pixels that touch the outside become the
// outline colour, so a cover whose outline is missing still gets a clean edge. Opaque pixels are
// never changed.
const { PNG } = require(process.cwd() + '/node_modules/pngjs');
const fs = require('fs');

const [inFile, outFile, fillHex, outlineHex, bandArg] = process.argv.slice(2);
if (!outlineHex) throw new Error('Usage: fill-book-cover.cjs in.png out.png fill outline [band]');
const band = Number(bandArg ?? 2);
const rgb = (hex) => [0, 2, 4].map((i) => parseInt(hex.replace('#', '').slice(i, i + 2), 16));
const img = PNG.sync.read(fs.readFileSync(inFile));
const { width: W, height: H, data } = img;
const clear = (x, y) => data[(y * W + x) * 4 + 3] === 0;

let x0 = W,
  y0 = H,
  x1 = -1,
  y1 = -1;
for (let y = 0; y < H; y++)
  for (let x = 0; x < W; x++)
    if (!clear(x, y)) {
      x0 = Math.min(x0, x);
      y0 = Math.min(y0, y);
      x1 = Math.max(x1, x);
      y1 = Math.max(y1, y);
    }
const inBox = (x, y) => x >= x0 && x <= x1 && y >= y0 && y <= y1;
const inBand = (x, y) => Math.min(x - x0, x1 - x, y - y0, y1 - y) < band;

// Outside: clear pixels off the box, and clear band pixels joined to them.
const outside = new Uint8Array(W * H);
const queue = [];
for (let y = 0; y < H; y++)
  for (let x = 0; x < W; x++)
    if (!inBox(x, y)) {
      outside[y * W + x] = 1;
      queue.push([x, y]);
    }
while (queue.length) {
  const [x, y] = queue.pop();
  for (const [dx, dy] of [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ]) {
    const nx = x + dx,
      ny = y + dy;
    if (nx < 0 || ny < 0 || nx >= W || ny >= H || outside[ny * W + nx]) continue;
    if (!clear(nx, ny) || !inBand(nx, ny)) continue;
    outside[ny * W + nx] = 1;
    queue.push([nx, ny]);
  }
}

const fill = rgb(fillHex),
  edge = rgb(outlineHex);
const filled = [];
for (let y = y0; y <= y1; y++)
  for (let x = x0; x <= x1; x++) if (clear(x, y) && !outside[y * W + x]) filled.push([x, y]);
const touchesOutside = (x, y) =>
  [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ].some(([dx, dy]) => {
    const nx = x + dx,
      ny = y + dy;
    return nx < 0 || ny < 0 || nx >= W || ny >= H || outside[ny * W + nx] === 1;
  });
let edges = 0;
for (const [x, y] of filled) {
  const isEdge = touchesOutside(x, y);
  if (isEdge) edges++;
  data.set([...(isEdge ? edge : fill), 255], (y * W + x) * 4);
}
fs.writeFileSync(outFile, PNG.sync.write(img));
console.log(
  `${outFile}: ${filled.length} px filled (${edges} as outline), box ${x0},${y0}–${x1},${y1}`,
);
