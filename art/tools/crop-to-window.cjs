// Finds the 48x48 window of a generated canvas that best matches a reference frame (by opaque mask),
// using `matchIndex`, then crops every frame there. Usage: node crop.cjs ref.png matchIndex outPrefix in0.png in1.png ...
const { PNG } = require(process.cwd() + '/node_modules/pngjs');
const fs = require('fs');
const [refF, matchS, outPrefix, ...ins] = process.argv.slice(2);
const ref = PNG.sync.read(fs.readFileSync(refF));
const frames = ins.map((f) => PNG.sync.read(fs.readFileSync(f)));
const m = frames[Number(matchS)];
const op = (p, x, y) =>
  x >= 0 && y >= 0 && x < p.width && y < p.height && p.data[(y * p.width + x) * 4 + 3] > 127;
let best = { score: -1 };
for (let oy = 0; oy <= m.height - 48; oy++)
  for (let ox = 0; ox <= m.width - 48; ox++) {
    let s = 0;
    for (let y = 0; y < 48; y++)
      for (let x = 0; x < 48; x++) if (op(ref, x, y) === op(m, x + ox, y + oy)) s++;
    if (s > best.score) best = { score: s, ox, oy };
  }
console.log('window', best);
frames.forEach((p, n) => {
  const out = new PNG({ width: 48, height: 48 });
  for (let y = 0; y < 48; y++)
    for (let x = 0; x < 48; x++) {
      const sx = x + best.ox,
        sy = y + best.oy;
      if (sx < p.width && sy < p.height)
        p.data.copy(
          out.data,
          (y * 48 + x) * 4,
          (sy * p.width + sx) * 4,
          (sy * p.width + sx) * 4 + 4,
        );
    }
  // Anything outside the window is lost: report it.
  let lost = 0;
  for (let y = 0; y < p.height; y++)
    for (let x = 0; x < p.width; x++)
      if (op(p, x, y) && (x < best.ox || y < best.oy || x >= best.ox + 48 || y >= best.oy + 48))
        lost++;
  if (lost) console.log(`frame ${n}: ${lost} px outside the window`);
  fs.writeFileSync(`${outPrefix}-${n}.png`, PNG.sync.write(out));
});
