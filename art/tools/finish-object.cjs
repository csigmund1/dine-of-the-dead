// Usage: node art/tools/finish-object.cjs <kind> <se.png> [outDir] [--back]
// Takes an approved furniture view facing SE (front toward screen down-right), already on the
// 48×64 furniture frame with its base centre on the anchor (24, 52), as the box-redraw recipe
// gives it, and writes <outDir>/<kind>-se-0.png plus its mirror <kind>-sw-0.png (front toward
// down-left). With --back the view is from behind, facing NE (front toward up-right): it writes
// <kind>-ne-0.png and its mirror <kind>-nw-0.png. Mirroring about the frame's centre line keeps the anchor and the 2:1 angle exact;
// the lit side flips with it (accepted, docs/art-style.md). outDir defaults to the drafts.
const { PNG } = require(process.cwd() + '/node_modules/pngjs');
const fs = require('fs');
const path = require('path');

const args = process.argv.slice(2);
const back = args.includes('--back');
const [kind, src, outDir = 'art/sprites/object-drafts'] = args.filter((a) => a !== '--back');
const [view, mirrorView] = back ? ['ne', 'nw'] : ['se', 'sw'];
if (!kind || !src) {
  console.error('usage: finish-object.cjs <kind> <se.png> [outDir] [--back]');
  process.exit(1);
}
const drawn = PNG.sync.read(fs.readFileSync(src));
if (drawn.width !== 48 || drawn.height !== 64) {
  console.error(`${src} is ${drawn.width}×${drawn.height}; furniture frames are 48×64`);
  process.exit(1);
}
const mirror = new PNG({ width: drawn.width, height: drawn.height });
for (let y = 0; y < drawn.height; y++) {
  for (let x = 0; x < drawn.width; x++) {
    const from = (y * drawn.width + x) * 4;
    const to = (y * drawn.width + (drawn.width - 1 - x)) * 4;
    drawn.data.copy(mirror.data, to, from, from + 4);
  }
}
fs.mkdirSync(outDir, { recursive: true });
fs.writeFileSync(path.join(outDir, `${kind}-${view}-0.png`), PNG.sync.write(drawn));
fs.writeFileSync(path.join(outDir, `${kind}-${mirrorView}-0.png`), PNG.sync.write(mirror));
console.log(`${outDir}/${kind}-${view}-0.png and ${kind}-${mirrorView}-0.png`);
