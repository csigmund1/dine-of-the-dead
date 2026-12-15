// Usage: node art/tools/backdrop-final.cjs
// Builds the backdrop props' approved frames in art/final/ from the drafts in
// art/sprites/object-drafts/backdrop/, moving each so its foot lands on its sprite's anchor
// (frame size and anchor come from art/sprites.json):
//   headstones/    the twelve headstone views
//   trees/         the three dead trees and their mirrors
//   street-props/  gate, fence and lamp
//   ground/dirt-0.png  the dirt path tile
// Pixels are only moved or mirrored. Each written file is read back and its figure (the box round
// its visible pixels) compared with the draft's; the script stops if any pixel differs.
const { PNG } = require(process.cwd() + '/node_modules/pngjs');
const fs = require('fs');

const D = 'art/sprites/object-drafts/backdrop/';
const F = 'art/final/';
const { sprites } = JSON.parse(fs.readFileSync('art/sprites.json', 'utf8'));
const read = (f) => PNG.sync.read(fs.readFileSync(f));

/** The image's visible pixels as rows of colours, cropped to the box round them. */
function figure(img) {
  const rows = Array.from({ length: img.height }, (_, y) =>
    Array.from({ length: img.width }, (_, x) => {
      const i = (y * img.width + x) * 4;
      return img.data[i + 3] ? img.data.subarray(i, i + 4).toString('hex') : '';
    }),
  ).filter((row) => row.some(Boolean));
  const left = Math.min(...rows.map((row) => row.findIndex(Boolean)));
  const right = Math.max(...rows.map((row) => row.findLastIndex(Boolean)));
  return rows.map((row) => row.slice(left, right + 1));
}

/** Writes `draft` as a frame of `sprite`, its foot (fx, fy) on the sprite's anchor. */
function build(sprite, name, draft, [fx, fy], mirror = false) {
  const src = read(`${D}${draft}.png`);
  const { frame, anchor } = sprites[sprite];
  const out = new PNG({ width: frame.w, height: frame.h });
  for (let y = 0; y < src.height; y++)
    for (let x = 0; x < src.width; x++) {
      const i = (y * src.width + x) * 4;
      if (src.data[i + 3] === 0) continue;
      const moved = x - fx + anchor.x;
      const tx = mirror ? frame.w - 1 - moved : moved;
      const ty = y - fy + anchor.y;
      if (tx < 0 || ty < 0 || tx >= frame.w || ty >= frame.h)
        throw new Error(`${sprite}/${name}: pixel ${x},${y} falls outside the frame`);
      out.data.set(src.data.subarray(i, i + 4), (ty * frame.w + tx) * 4);
    }
  const file = `${F}${sprite}/${name}-0.png`;
  fs.mkdirSync(`${F}${sprite}`, { recursive: true });
  fs.writeFileSync(file, PNG.sync.write(out));

  const want = figure(src).map((row) => (mirror ? [...row].reverse() : row));
  const got = figure(read(file));
  if (JSON.stringify(got) !== JSON.stringify(want))
    throw new Error(`${file} differs from ${draft}`);
  console.log(`${file}: ${want.flat().filter(Boolean).length} px, same as ${draft}`);
}

// Each draft's foot: the trunk's base, the gate's and fence's back edge, the lamp's base.
for (const [name, draft, foot] of [
  ['a', 'dead-tree-2', [27, 79]],
  ['b', 'dead-tree-3', [32, 76]],
  ['c', 'dead-tree-4', [31, 73]],
]) {
  build('trees', name, draft, foot);
  build('trees', `${name}-mirror`, draft, foot, true);
}
build('street-props', 'gate', 'cemetery-gate', [44, 76]);
build('street-props', 'fence', 'fence', [24, 38]);
build('street-props', 'lamp', 'street-lamp', [16, 66]);
for (const stone of ['a', 'b', 'c'])
  for (const view of ['sw', 'se', 'ne', 'nw'])
    build('headstones', `${stone}-${view}`, `headstone-${stone}-${view}`, [25, 40]);
build('ground', 'dirt', 'ground-dirt', [24, 12]);
