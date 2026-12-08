// Usage: node art/tools/iso-angles.cjs object.png...
// Measures how far an object's silhouette is from the floor's 2:1 isometric angle (26.6°).
// For each column it takes the topmost opaque pixel; a line fitted to that top profile left of the
// highest point is the top face's back-left edge, right of it the back-right edge. A true 2:1 box
// gives 26.6° on both sides with its highest point centred between its left and right extremes.
// Legs and handles make the bottom noisy, so only the top profile is used. That makes it valid only
// for box-topped objects: anything rising above the box (a tap, a backrest) reads OFF; judge those
// on a contact sheet with --iso-guides instead.
const { PNG } = require(process.cwd() + '/node_modules/pngjs');
const fs = require('fs');

const TARGET = (Math.atan(0.5) * 180) / Math.PI;

/** Least-squares slope of points [x, y]. */
function slope(points) {
  const n = points.length;
  if (n < 2) return NaN;
  const mx = points.reduce((s, [x]) => s + x, 0) / n;
  const my = points.reduce((s, [, y]) => s + y, 0) / n;
  let num = 0;
  let den = 0;
  for (const [x, y] of points) {
    num += (x - mx) * (y - my);
    den += (x - mx) ** 2;
  }
  return num / den;
}

for (const file of process.argv.slice(2)) {
  const png = PNG.sync.read(fs.readFileSync(file));
  const top = [];
  for (let x = 0; x < png.width; x++) {
    for (let y = 0; y < png.height; y++) {
      if (png.data[(y * png.width + x) * 4 + 3] > 0) {
        top.push([x, y]);
        break;
      }
    }
  }
  if (!top.length) {
    console.log(`${file}: empty`);
    continue;
  }
  const xL = top[0][0];
  const xR = top.at(-1)[0];
  const minY = Math.min(...top.map(([, y]) => y));
  const apexes = top.filter(([, y]) => y === minY).map(([x]) => x);
  const apex = (apexes[0] + apexes.at(-1)) / 2;
  // Skip 2 columns at each end and next to the apex: rounded corners and outline caps.
  const left = top.filter(([x]) => x >= xL + 2 && x <= apex - 2);
  const right = top.filter(([x]) => x >= apex + 2 && x <= xR - 2);
  const deg = (s) => (Math.atan(Math.abs(s)) * 180) / Math.PI;
  const a = deg(slope(left));
  const b = deg(slope(right));
  const off = apex - (xL + xR) / 2;
  const verdict =
    Math.abs(a - TARGET) <= 3 && Math.abs(b - TARGET) <= 3 && Math.abs(off) <= 2 ? 'OK' : 'OFF';
  console.log(
    `${file}: width ${xR - xL + 1}, back-left ${a.toFixed(1)}°, back-right ${b.toFixed(1)}°` +
      ` (floor ${TARGET.toFixed(1)}°), top corner ${off >= 0 ? '+' : ''}${off.toFixed(1)} px from centre: ${verdict}`,
  );
}
