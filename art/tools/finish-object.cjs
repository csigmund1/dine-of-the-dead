// Usage: node art/tools/finish-object.cjs <kind> <se.png> [outDir]
// Takes an approved furniture view facing SE (front toward screen down-right), already on the
// 48×64 furniture frame with its base centre on the anchor (24, 52), as the box-redraw recipe
// gives it, and writes <outDir>/<kind>-se-0.png plus its mirror <kind>-sw-0.png (front toward
// down-left). Mirroring about the frame's centre line keeps the anchor and the 2:1 angle exact;
// the lit side flips with it (accepted, docs/art-style.md). outDir defaults to the drafts.
const { PNG } = require(process.cwd() + '/node_modules/pngjs');
const fs = require('fs');
const path = require('path');

const [kind, src, outDir = 'art/sprites/object-drafts'] = process.argv.slice(2);
if (!kind || !src) {
  console.error('usage: finish-object.cjs <kind> <se.png> [outDir]');
  process.exit(1);
}
const se = PNG.sync.read(fs.readFileSync(src));
if (se.width !== 48 || se.height !== 64) {
  console.error(`${src} is ${se.width}×${se.height}; furniture frames are 48×64`);
  process.exit(1);
}
const sw = new PNG({ width: se.width, height: se.height });
for (let y = 0; y < se.height; y++) {
  for (let x = 0; x < se.width; x++) {
    const from = (y * se.width + x) * 4;
    const to = (y * se.width + (se.width - 1 - x)) * 4;
    se.data.copy(sw.data, to, from, from + 4);
  }
}
fs.mkdirSync(outDir, { recursive: true });
fs.writeFileSync(path.join(outDir, `${kind}-se-0.png`), PNG.sync.write(se));
fs.writeFileSync(path.join(outDir, `${kind}-sw-0.png`), PNG.sync.write(sw));
console.log(`${outDir}/${kind}-se-0.png and ${kind}-sw-0.png`);
