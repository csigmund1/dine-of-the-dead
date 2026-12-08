// The hand-made idle fidget (a 1 px breath): every row above `seam` of the idle
// frame moves down 1 px, the rows from `seam` down stay as they are (idle row
// seam-1 is covered). Writes the same frame `count` times.
// Usage: node art/tools/make-fidget.cjs idle.png seam outPrefix [count=3]
const { PNG } = require(process.cwd() + '/node_modules/pngjs');
const fs = require('fs');

const [idlePath, seamArg, outPrefix, countArg = '3'] = process.argv.slice(2);
const seam = Number(seamArg);
const idle = PNG.sync.read(fs.readFileSync(idlePath));
const out = new PNG({ width: idle.width, height: idle.height });
const rowBytes = idle.width * 4;
for (let y = 0; y < idle.height; y++) {
  const from = y === 0 ? -1 : y < seam ? y - 1 : y;
  if (from >= 0) idle.data.copy(out.data, y * rowBytes, from * rowBytes, (from + 1) * rowBytes);
}
for (let n = 0; n < Number(countArg); n++) {
  fs.writeFileSync(`${outPrefix}-${n}.png`, PNG.sync.write(out));
}
