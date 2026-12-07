// Proves which pixels of a derived animation differ from the frames it claims to reuse.
// Usage: node art/tools/diff-frames.cjs <sourcePrefix> <draftPrefix> se|ne [fromBelowTop] [-v]
// Compares <sourcePrefix>-<dir>-<n>.png with <draftPrefix>-<dir>-<n>.png for every n, from row
// top(source) + fromBelowTop down (default 0: the whole frame; the worker's belt is top + 27).
// Prints per frame the number of differing pixels and the rows they are on; -v lists each pixel
// as x,y:source>draft (palette letters, '.' transparent).
// e.g. node art/tools/diff-frames.cjs art/sprites/worker/walk art/sprites/worker-drafts/walk-carry-comp3 se 27
const { PNG } = require(process.cwd() + '/node_modules/pngjs');
const fs = require('fs');
const args = process.argv.slice(2);
const verbose = args.includes('-v');
const [srcPrefix, draftPrefix, dir, fromArg = '0'] = args.filter((a) => a !== '-v');
const pal = fs
  .readFileSync('art/palette.hex', 'utf8')
  .split(/\s+/)
  .filter((l) => /^[0-9a-f]{6}$/i.test(l));
const C = '0123456789abcdefghijklmnopqrstuvwxyz';
const read = (f) => {
  const p = PNG.sync.read(fs.readFileSync(f));
  const g = [];
  for (let y = 0; y < p.height; y++) {
    g.push([]);
    for (let x = 0; x < p.width; x++) {
      const i = (y * p.width + x) * 4;
      if (!p.data[i + 3]) g[y].push('.');
      else {
        const hex = [0, 1, 2].map((k) => p.data[i + k].toString(16).padStart(2, '0')).join('');
        g[y].push(C[pal.indexOf(hex)] ?? '?');
      }
    }
  }
  return g;
};
const top = (g) => g.findIndex((row) => row.some((c) => c !== '.'));
for (let n = 0; fs.existsSync(`${srcPrefix}-${dir}-${n}.png`); n++) {
  const draftFile = `${draftPrefix}-${dir}-${n}.png`;
  if (!fs.existsSync(draftFile)) {
    console.log(`frame ${n}: MISSING ${draftFile}`);
    continue;
  }
  const A = read(`${srcPrefix}-${dir}-${n}.png`);
  const B = read(draftFile);
  const from = top(A) + Number(fromArg);
  const diffs = [];
  for (let y = from; y < A.length; y++)
    for (let x = 0; x < A[y].length; x++)
      if (A[y][x] !== B[y][x]) diffs.push({ x, y, s: `${x},${y}:${A[y][x]}>${B[y][x]}` });
  const rows = diffs.length
    ? `rows ${Math.min(...diffs.map((d) => d.y))}-${Math.max(...diffs.map((d) => d.y))}`
    : 'identical';
  console.log(`frame ${n}: from row ${from}, ${diffs.length} differ, ${rows}`);
  if (verbose && diffs.length) console.log('  ' + diffs.map((d) => d.s).join(' '));
}
