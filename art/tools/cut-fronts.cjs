// Usage: node art/tools/cut-fronts.cjs
// Cuts the parts of approved art that stand nearer the viewer than someone in the middle of it,
// as frames of their own for the game to draw over that person (the whole frame is drawn under):
//   chair-back/chair-back-<set>-{ne,nw}-0.png  the back views' backrest: its rail and two posts (a
//                                        zombie sits on the seat, its back behind the rail)
//   wall-left/door-front-0.png           the doorway's near (lower-left) jamb and its lintel
// Pixels are only copied, each to the same place in a frame of the same size, so over the whole
// frame a cut-out changes nothing. Run again if the chair's or the door's art changes.
const { PNG } = require(process.cwd() + '/node_modules/pngjs');
const fs = require('fs');

const F = 'art/final/';

/** Copies the pixels of `from` that `keep(x, y)` picks into `to`. */
function cut(from, to, keep) {
  const src = PNG.sync.read(fs.readFileSync(F + from));
  const out = new PNG({ width: src.width, height: src.height });
  let count = 0;
  for (let y = 0; y < src.height; y++)
    for (let x = 0; x < src.width; x++) {
      const i = (y * src.width + x) * 4;
      if (src.data[i + 3] === 0 || !keep(x, y)) continue;
      out.data.set(src.data.subarray(i, i + 4), i);
      count++;
    }
  fs.mkdirSync((F + to).replace(/\/[^/]*$/, ''), { recursive: true });
  fs.writeFileSync(F + to, PNG.sync.write(out));
  console.log(`${F}${to}: ${count} px of ${from}`);
}

// NE: the posts are columns 12–14 and 22–25; the rail between them ends on row 32, above the seat.
const backrest = (x, y) => x <= 14 || (x >= 22 && x <= 25) || (x <= 25 && y <= 32);
// Every set's chair has the same shape.
const sets = fs
  .readdirSync(F + 'chair')
  .flatMap((f) => /^chair-(\w+)-ne-0\.png$/.exec(f)?.[1] ?? []);
for (const set of sets) {
  cut(`chair/chair-${set}-ne-0.png`, `chair-back/chair-back-${set}-ne-0.png`, backrest);
  cut(`chair/chair-${set}-nw-0.png`, `chair-back/chair-back-${set}-nw-0.png`, (x, y) =>
    backrest(47 - x, y),
  );
}
// The opening is columns 8–21; from column 22 on is the far jamb and the wall beside it.
cut('wall-left/door-0.png', 'wall-left/door-front-0.png', (x) => x < 22);
