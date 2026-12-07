// Usage: node art/tools/iso-angles.cjs object.png...
// Measures how far an object's silhouette is from the floor's 2:1 isometric angle (26.6°).
// For each column it takes the topmost opaque pixel; a line fitted to that top profile left of the
// highest point is the top face's back-left edge, right of it the back-right edge. A true 2:1 box
// gives 26.6° on both sides with its highest point centred between its left and right extremes.
// Legs and handles make the bottom noisy, so only the top profile is used.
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

const sheetArg = process.argv.indexOf('--sheet');
const inputs = process.argv
  .slice(2)
  .filter((_, i) => sheetArg < 0 || (i + 2 !== sheetArg && i + 2 !== sheetArg + 1));
for (const file of inputs) {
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

// --sheet out.png: also draws each object at 6× with 2:1 guide lines from its highest point (red)
// and its lowest point (cyan), so a box that matches the floor has its edges along the lines.
const sheetAt = process.argv.indexOf('--sheet');
if (sheetAt > 0) {
  const out = process.argv[sheetAt + 1];
  const files = inputs;
  const S = 6;
  const pngs = files.map((f) => PNG.sync.read(fs.readFileSync(f)));
  const W = Math.max(...pngs.map((p) => p.width));
  const H = Math.max(...pngs.map((p) => p.height));
  const sheet = new PNG({ width: pngs.length * (W * S + 6), height: H * S });
  for (let i = 0; i < sheet.data.length; i += 4) sheet.data.set([40, 36, 48, 255], i);
  const put = (x, y, c) => {
    if (x < 0 || y < 0 || x >= sheet.width || y >= sheet.height) return;
    sheet.data.set(c, (y * sheet.width + x) * 4);
  };
  pngs.forEach((p, n) => {
    const ox = n * (W * S + 6);
    let minY = Infinity,
      maxY = -1,
      topX = [],
      botX = [];
    for (let y = 0; y < p.height; y++)
      for (let x = 0; x < p.width; x++) {
        const i = (y * p.width + x) * 4;
        if (!p.data[i + 3]) continue;
        for (let dy = 0; dy < S; dy++)
          for (let dx = 0; dx < S; dx++)
            put(ox + x * S + dx, y * S + dy, [p.data[i], p.data[i + 1], p.data[i + 2], 255]);
        if (y < minY) {
          minY = y;
          topX = [x];
        } else if (y === minY) topX.push(x);
        if (y > maxY) {
          maxY = y;
          botX = [x];
        } else if (y === maxY) botX.push(x);
      }
    const line = (cx, cy, dir, color) => {
      for (let t = -W * S; t <= W * S; t++)
        put(ox + Math.round(cx + t), Math.round(cy + (dir * t) / 2), color);
    };
    const tx = ((topX[0] + topX.at(-1)) / 2 + 0.5) * S,
      ty = minY * S;
    const bx = ((botX[0] + botX.at(-1)) / 2 + 0.5) * S,
      by = (maxY + 1) * S;
    line(tx, ty, 1, [255, 80, 80, 255]);
    line(tx, ty, -1, [255, 80, 80, 255]);
    line(bx, by, 1, [80, 220, 255, 255]);
    line(bx, by, -1, [80, 220, 255, 255]);
  });
  fs.writeFileSync(out, PNG.sync.write(sheet));
  console.log(`sheet: ${out}`);
}
