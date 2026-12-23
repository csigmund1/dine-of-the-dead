// Pictures of a mockup in any state, with its clock stepped by hand. From the bookcase: adapt a copy.
// The mockup must set window.ready, wait when window.MANUAL is set, and have a step(ms) function.
// node states.mjs <outdir> name:hash:steps ...   steps: o=open w=settle n=next b=book f=flip, digits=ms
import { chromium } from '@playwright/test';
import path from 'path';
const [, , out, ...jobs] = process.argv;
const b = await chromium.launch();
for (const j of jobs) {
  const [name, hash, steps = ''] = j.split(':');
  const p = await b.newPage({ viewport: { width: 1300, height: 1250 } });
  p.on('pageerror', (e) => console.log(name, 'ERR', e.stack.slice(0, 400)));
  await p.addInitScript(() => {
    window.MANUAL = true;
  });
  await p.goto('file://' + path.resolve('bookcase.html') + '#' + hash);
  await p.waitForFunction(() => window.ready);
  await p.evaluate((s) => {
    const run = (ms) => {
      for (let i = 0; i < ms; i += 10) step(10);
    };
    step(0);
    for (const c of s.match(/\d+|[a-z]/g) ?? []) {
      if (/\d/.test(c)) run(+c);
      else if (c === 'o') openFrom(cfg.from);
      else if (c === 'w') run(1600);
      else if (c === 'n') pick(list()[list().indexOf(st.sel) + 1]);
      else if (c === 'b') openIt();
      else if (c === 'f') flip(1);
      else if (c === 'g') flip(-1);
      else if (c === 'k') back();
      else if (c === 'c') close();
      else if (c === 'l') levelUp();
      else if (c === 's') openShop();
      else if (c === 'm') ((st.coins += 1000), makeSpines());
      else if (c === 'y') hitList.find((h) => h.id === 'open').fn();
    }
    step(0);
  }, steps);
  await p.locator('#stage').screenshot({ path: `${out}/${name}.png` });
  await p.close();
}
await b.close();
