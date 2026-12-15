// Usage: node art/tools/backdrop-batch2.cjs
// Finishes the batch-2 PixelLab drafts (art/sprites/object-drafts/raw/) into
// art/sprites/object-drafts/backdrop/: every pixel snapped to art/palette.hex (nearest colour,
// half-transparent pixels dropped), then
// - dead-tree-<2|3|4>.png, street-lamp.png: as drawn (front view; round objects read the same from any side);
// - cemetery-gate.png: skewed onto the street's 2:1 line (shear-2to1.cjs, up);
// - fence.png: one tile edge of fence (24 px: the raw section's columns 8..31, which start and end
//   between bars so it repeats with an even bar rhythm), skewed the same way;
// - headstone-<a|b|c>-<sw|se|ne|nw>.png: the rotated headstones (below).
const { PNG } = require(process.cwd() + '/node_modules/pngjs');
const fs = require('fs');
const { execFileSync } = require('child_process');

const RAW = 'art/sprites/object-drafts/raw/',
  OUT = 'art/sprites/object-drafts/backdrop/';
const hex = (h) => [
  parseInt(h.slice(0, 2), 16),
  parseInt(h.slice(2, 4), 16),
  parseInt(h.slice(4, 6), 16),
];
const PALETTE = fs.readFileSync('art/palette.hex', 'utf8').split(/\s+/).filter(Boolean).map(hex);
const nearest = (r, g, b) =>
  PALETTE.reduce(
    (best, p) => {
      const d = (p[0] - r) ** 2 + (p[1] - g) ** 2 + (p[2] - b) ** 2;
      return d < best.d ? { p, d } : best;
    },
    { p: null, d: Infinity },
  ).p;

function snap(name, crop) {
  const src = PNG.sync.read(fs.readFileSync(RAW + name));
  const { x0, w } = crop || { x0: 0, w: src.width };
  const out = new PNG({ width: w, height: src.height });
  for (let y = 0; y < src.height; y++)
    for (let x = 0; x < w; x++) {
      const i = (y * src.width + x0 + x) * 4,
        j = (y * w + x) * 4;
      if (src.data[i + 3] < 128) continue;
      out.data.set([...nearest(src.data[i], src.data[i + 1], src.data[i + 2]), 255], j);
    }
  return out;
}
const write = (png, name) => fs.writeFileSync(OUT + name, PNG.sync.write(png));
const shear = (name) =>
  execFileSync('node', ['art/tools/shear-2to1.cjs', OUT + name, OUT + name, 'up']);

// The lone dead trees (no stones at the foot; 2026-12-14, three create_object_pro_flash seeds).
[2, 3, 4].forEach((n) => write(snap(`dead-tree-${n}.png`), `dead-tree-${n}.png`));
write(snap('street-lamp.png'), 'street-lamp.png');
write(snap('cemetery-gate.png'), 'cemetery-gate.png');
shear('cemetery-gate.png');
write(snap('iron-fence.png', { x0: 8, w: 24 }), 'fence.png');
shear('fence.png');
// Rotated headstones (the user's PixelLab 8-direction exports, 2026-12-14; raw copies are
// headstone-rot-<a|b|c>-<sw|ne>.png): SW and NE as drawn, SE and NW their mirrors.
const mirror = (png) => {
  const m = new PNG({ width: png.width, height: png.height });
  for (let y = 0; y < png.height; y++)
    for (let x = 0; x < png.width; x++) {
      const i = (y * png.width + x) * 4;
      png.data.copy(m.data, (y * png.width + png.width - 1 - x) * 4, i, i + 4);
    }
  return m;
};
for (const k of ['a', 'b', 'c']) {
  const sw = snap(`headstone-rot-${k}-sw.png`),
    ne = snap(`headstone-rot-${k}-ne.png`);
  write(sw, `headstone-${k}-sw.png`);
  write(mirror(sw), `headstone-${k}-se.png`);
  write(ne, `headstone-${k}-ne.png`);
  write(mirror(ne), `headstone-${k}-nw.png`);
}
console.log('wrote dead trees, headstones, street-lamp, cemetery-gate (sheared), fence (sheared)');
