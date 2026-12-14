// Finds the colours a new character's frames need that art/palette.hex lacks, and proposes
// palette additions (a proposal only: the user approves every addition).
// Usage: node art/tools/palette-gaps.cjs <frames dir> [max new colours, default 4]
//
// Snapping maps every pixel to its nearest palette colour. Pixels farther than FAR from every
// palette colour change visibly (the police zombie's navy uniform snapped grey). Near-black
// pixels are left out: they are outline and deep shadow, which snap to the palette's darkest
// colours without harm. The far pixels are clustered (k-means, seeded by brightness) into 1..max
// colours; the smallest count that leaves under LEFT_OVER of them far is proposed.
// Prints the proposal as hex lines, ready to append to art/palette.hex.
const { PNG } = require(process.cwd() + '/node_modules/pngjs');
const fs = require('fs');
const path = require('path');

const [dir, maxArg = '4'] = process.argv.slice(2);
if (!dir) throw new Error('Usage: palette-gaps.cjs <frames dir> [max new colours]');
const FAR = 20; // RGB distance that shows after snapping
const DARK = 60; // r + g + b below this is outline or deep shadow
const LEFT_OVER = 0.1;

const hexToRgb = (h) => [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16));
const toHex = (c) => '#' + c.map((v) => v.toString(16).padStart(2, '0')).join('');
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const nearest = (c, colours) => Math.min(...colours.map((q) => dist(c, q)));

const palette = fs
  .readFileSync('art/palette.hex', 'utf8')
  .split(/\s+/)
  .filter(Boolean)
  .map((h) => hexToRgb(h.replace('#', '')));

const pixels = [];
for (const file of fs.readdirSync(dir).filter((f) => f.endsWith('.png'))) {
  const png = PNG.sync.read(fs.readFileSync(path.join(dir, file)));
  for (let i = 0; i < png.data.length; i += 4)
    if (png.data[i + 3] > 127) pixels.push([png.data[i], png.data[i + 1], png.data[i + 2]]);
}
const far = pixels.filter((c) => c[0] + c[1] + c[2] >= DARK && nearest(c, palette) > FAR);
console.log(`${pixels.length} pixels, ${far.length} far from the palette (> ${FAR})`);
if (far.length < pixels.length * 0.02) {
  console.log('The palette covers these frames: no colours needed.');
  process.exit(0);
}

function kmeans(points, k) {
  const sorted = [...points].sort((a, b) => a[0] + a[1] + a[2] - (b[0] + b[1] + b[2]));
  let centres = Array.from(
    { length: k },
    (_, j) => sorted[Math.floor(((j + 0.5) * sorted.length) / k)],
  );
  for (let round = 0; round < 40; round++) {
    const sums = centres.map(() => [0, 0, 0, 0]);
    for (const p of points) {
      let best = 0;
      for (let j = 1; j < k; j++) if (dist(p, centres[j]) < dist(p, centres[best])) best = j;
      sums[best][0] += p[0];
      sums[best][1] += p[1];
      sums[best][2] += p[2];
      sums[best][3]++;
    }
    centres = sums.map((s, j) =>
      s[3] ? s.slice(0, 3).map((v) => Math.round(v / s[3])) : centres[j],
    );
  }
  return centres;
}

const max = Number(maxArg);
for (let k = 1; k <= max; k++) {
  const added = kmeans(far, k);
  const stillFar = far.filter((c) => nearest(c, palette.concat(added)) > FAR).length;
  if (stillFar <= far.length * LEFT_OVER || k === max) {
    console.log(`Propose ${k} colour(s); ${stillFar} of the far pixels stay far:`);
    for (const c of added) console.log(toHex(c).slice(1));
    break;
  }
}
