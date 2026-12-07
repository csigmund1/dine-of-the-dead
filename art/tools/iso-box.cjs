// Usage: node art/tools/iso-box.cjs out.png baseWidth wallHeight [mask.png]
// Draws an exact 2:1 isometric box in a 48×64 frame, the shape a furniture item should have: its
// base is a floor diamond `baseWidth` px wide (a multiple of 4; the floor tile is 48) centred on
// the furniture anchor (24, 52), and it rises `wallHeight` px. Flat tones, lit from the top left:
// light top, mid left face, dark right face, black silhouette outline. Used as the starting image
// for PixelLab redraws (inpaint/edit), so every object shares the floor's angle. With mask.png it
// also writes the box's silhouette in white on black (what an inpaint may repaint).
const { PNG } = require(process.cwd() + '/node_modules/pngjs');
const fs = require('fs');

const [out, wS, hS, maskOut] = process.argv.slice(2);
const W = Number(wS);
const WALL = Number(hS);
if (!out || W % 4 || W > 48 || !(WALL >= 0)) {
  console.error('usage: iso-box.cjs out.png baseWidth(multiple of 4, ≤48) wallHeight [mask.png]');
  process.exit(1);
}
const FRAME = { w: 48, h: 64 };
const ANCHOR = { x: 24, y: 52 };
const COLORS = {
  outline: [0x0e, 0x0b, 0x14],
  top: [0xd9, 0xe0, 0xe4],
  left: [0xab, 0xbe, 0xcf],
  right: [0x6c, 0x79, 0x92],
};

const D = W / 2; // diamond height
const left = ANCHOR.x - W / 2;
const baseTop = ANCHOR.y - D / 2; // top row of the base diamond

/** Columns [start, end) of row y (0-based) of a 2:1 diamond W wide, D tall (same as the floor). */
function span(y) {
  const step = y < D / 2 ? y : D - 1 - y;
  const half = (step + 1) * 2;
  return [W / 2 - half, W / 2 + half];
}
const inDiamond = (x, y, top) => {
  const r = y - top;
  if (r < 0 || r >= D) return false;
  const [a, b] = span(r);
  return x - left >= a && x - left < b;
};
const inTop = (x, y) => inDiamond(x, y, baseTop - WALL);
/** The box is the base diamond swept straight up by the wall height. */
const inside = (x, y) => {
  for (let k = 0; k <= WALL; k++) if (inDiamond(x, y + k, baseTop)) return true;
  return false;
};

const png = new PNG({ width: FRAME.w, height: FRAME.h });
const mask = new PNG({ width: FRAME.w, height: FRAME.h });
const set = (img, x, y, [r, g, b], a = 255) => img.data.set([r, g, b, a], (y * FRAME.w + x) * 4);
const filled = (x, y) => x >= 0 && y >= 0 && x < FRAME.w && y < FRAME.h && inside(x, y);
for (let y = 0; y < FRAME.h; y++) {
  for (let x = 0; x < FRAME.w; x++) {
    set(mask, x, y, filled(x, y) ? [255, 255, 255] : [0, 0, 0]);
    if (!filled(x, y)) continue;
    const edge = !filled(x - 1, y) || !filled(x + 1, y) || !filled(x, y - 1) || !filled(x, y + 1);
    const face = inTop(x, y) ? COLORS.top : x < ANCHOR.x ? COLORS.left : COLORS.right;
    set(png, x, y, edge ? COLORS.outline : face);
  }
}
fs.writeFileSync(out, PNG.sync.write(png));
if (maskOut) fs.writeFileSync(maskOut, PNG.sync.write(mask));
console.log(`${out}: base ${W}×${D}, wall ${WALL}, height ${D + WALL} px`);
