// Usage: node art/tools/fix-chair-back.cjs <chair-ne.png> <out.png>
// Hand fixes for the chair's back view (PixelLab try cd494c9d, snapped; user's request,
// 2026-12-07), so it matches the approved front views:
// 1. Colour: the seat's peach and the pale highlight become the approved seat brown.
// 2. Backrest: the solid board becomes a rail on two posts, like the front views. Below the
//    rail, between the posts (columns 15–21), the seat shows through: air above the seat's
//    far edge, the edge outlined, seat below down to its near edge. The posts get their inner
//    outlines (columns 14 and 22). No other pixel changes.
// 3. Placement: the whole drawing moves down 3 px, so the legs end on the approved chair's rows
//    (side legs 50, front leg 55–56); the draft stood 3 px higher.
const { PNG } = require(process.cwd() + '/node_modules/pngjs');
const fs = require('fs');

const [src, out] = process.argv.slice(2);
if (!src || !out) {
  console.error('usage: fix-chair-back.cjs <chair-ne.png> <out.png>');
  process.exit(1);
}
const im = PNG.sync.read(fs.readFileSync(src));
const W = im.width;

const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const OUTLINE = hex('#0e0b14');
const SEAT = hex('#b98550');
const RECOLOUR = { '#f3aa75': SEAT, '#fde3a0': SEAT };

const at = (x, y) => (y * W + x) * 4;
const alpha = (x, y) => im.data[at(x, y) + 3];
const hexAt = (x, y) =>
  '#' + [0, 1, 2].map((i) => im.data[at(x, y) + i].toString(16).padStart(2, '0')).join('');
const set = (x, y, rgb) => {
  im.data.set(rgb, at(x, y));
  im.data[at(x, y) + 3] = 255;
};
const clear = (x, y) => im.data.fill(0, at(x, y), at(x, y) + 4);

// 1. Colour.
for (let y = 0; y < im.height; y++) {
  for (let x = 0; x < W; x++) {
    const to = alpha(x, y) && RECOLOUR[hexAt(x, y)];
    if (to) set(x, y, to);
  }
}

// 2. Backrest. Each column's first opaque row is the rail's top outline; the rail is 8 rows
// tall with its outlines, as in the front views.
const RAIL = 8;
const top = (x) => {
  for (let y = 0; y < im.height; y++) if (alpha(x, y)) return y;
  return -1;
};
const lastOpaque = (x, from) => {
  let y = from;
  while (y + 1 < im.height && alpha(x, y + 1)) y++;
  return y;
};
// The seat's far-left edge runs from its left corner (13, 33) toward its back corner
// (26.5, 26.5), measured on the draft.
const seatFarEdge = (x) => Math.round(33 - (x - 13) * ((33 - 26.5) / (26.5 - 13)));

// Measure every gap column before changing any: railEnd is the rail's bottom outline, nearEdge
// the seat's near edge (kept as drawn).
const gap = [15, 16, 17, 18, 19, 20, 21].map((x) => {
  const railEnd = top(x) + RAIL - 1;
  return { x, railEnd, nearEdge: lastOpaque(x, railEnd) };
});
for (const { x, railEnd, nearEdge } of gap) {
  set(x, railEnd, OUTLINE);
  for (let y = railEnd + 1; y < nearEdge; y++) {
    const edge = seatFarEdge(x);
    if (y < edge) clear(x, y);
    else if (y === edge) set(x, y, OUTLINE);
    else set(x, y, SEAT);
  }
}
// Inner post outlines, from under the rail down to the seat's near edge beside them.
for (const [x, beside] of [
  [14, gap[0]],
  [22, gap[gap.length - 1]],
]) {
  for (let y = beside.railEnd + 1; y <= beside.nearEdge; y++) set(x, y, OUTLINE);
}

// 3. Placement (rows that fall off the bottom are empty).
const SHIFT = 3;
const moved = new PNG({ width: W, height: im.height });
im.data.copy(moved.data, SHIFT * W * 4, 0, (im.height - SHIFT) * W * 4);

fs.writeFileSync(out, PNG.sync.write(moved));
console.log(out);
