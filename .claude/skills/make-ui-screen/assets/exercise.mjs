// Uses a mockup as a player would, then checks every button on every screen. From the bookcase: adapt a copy.
// Uses the round 3 page as a player would.
import { chromium } from '@playwright/test';
import path from 'path';
const out = process.argv[2];
const b = await chromium.launch();
const p = await b.newPage({ viewport: { width: 1300, height: 1100 } });
const errors = [];
p.on('pageerror', (e) => errors.push(e.stack.slice(0, 400)));
await p.goto('file://' + path.resolve('bookcase.html'));
await p.waitForFunction(() => window.ready);
const btn = (name) => p.locator('#stage').getByRole('button', { name, exact: true });
const ui = (name) => p.locator('main').getByRole('button', { name, exact: true });
const ok = (what, pass) => console.log(pass ? 'ok  ' : 'FAIL', what);
const get = (f) => p.evaluate(f);
await btn('Cookbook').click();
await btn('Cook from The Graveyard Grill').waitFor();
await btn('Next book').click();
await btn('Buy the parcel, 150 coins').click();
await btn('Cook from Dead of Morning').click();
await btn('Next page').click();
await p.waitForTimeout(850);
ok('bought, opened, page turned', (await get(() => st.phase + st.spread)) === 'book1');
for (let i = 0; i < 5; i++) await p.keyboard.press('ArrowRight');
await p.waitForTimeout(900);
ok(
  'quick page presses stop at the last page',
  (await get(() => st.spread + ':' + !st.turn)) === '2:true',
);
await btn('Previous page').click();
await p.waitForTimeout(250);
await btn('Previous page').click();
await p.waitForTimeout(900);
ok('back to the first page, pressed mid-flip', (await get(() => st.spread)) === 0);
await p.keyboard.press('Escape');
await btn('Cook from Dead of Morning').waitFor();
await ui('All six').click();
await btn('Cookbook').click();
await btn('Cook from The Graveyard Grill').waitFor();
for (let i = 0; i < 4; i++) await p.keyboard.press('ArrowRight'); // faster than the motion
await p.waitForTimeout(1500);
ok(
  'quick presses end on the right book, the rest back in',
  (await get(() => st.sel + ':' + st.p.map(Math.round).join(''))) === '4:0000100',
);
await btn('Take out The Graveyard Grill').click();
await btn('Cook from The Graveyard Grill').waitFor();
ok('a spine beside the held book can be pressed', true);
for (const n of [
  'The Gut Noodle House',
  "The Butcher's Crypt",
  'Dead of Morning',
  'The Graveyard Grill',
]) {
  await btn('Take out ' + n).click();
  await btn('Cook from ' + n).waitFor();
}
ok('beside: every spine can be pressed', true);
await p.screenshot({ path: `${out}/page3.png`, fullPage: true });
await btn('Close').click();
await p.waitForTimeout(1200);
await btn('Brains').click();
ok('Brains shows its window', await p.locator('#brainpic').isVisible());
await btn('Close the picture of the Brain window').click();
for (const name of ['the']) {
  await ui('Play the whole motion').click();
  await p.waitForTimeout(8300);
  ok(name + ' tour reaches the open book', (await get(() => st.phase)) === 'book');
}
const bad = await p.evaluate(() => {
  stopDemo();
  const bad = [];
  cfg.rm = true;
  for (const move of ['beside'])
    for (const vp of ['desk', 'land', 'up'])
      for (const pre of ['new', 'one', 'mid', 'late', 'six', 'full']) {
        Object.assign(cfg, { move, vp, pre });
        resetTo();
        openFrom('books');
        const look = (t) => {
          for (const h of hitList)
            if (
              h.x < 0 ||
              h.y < 0 ||
              h.x + h.w > U + 1 ||
              h.y + h.h > H + 1 ||
              h.w * u < 38 ||
              h.h * u < 38
            )
              bad.push([vp, pre, t, h.id, h.w * u, h.h * u].join(' '));
        };
        for (const i of list()) {
          pick(i);
          for (let k = 0; k < 4; k++) step(10);
          if (!isOut(i)) bad.push('not out ' + i);
          look('case');
          openIt();
          step(10);
          step(10);
          step(10);
          look('book');
          if (st.phase === 'book') back();
          step(10);
        }
      }
  return bad;
});
ok('every button on screen and at least 38 px', bad.length === 0);
console.log([...new Set(bad)].slice(0, 12).join('\n'), errors);
await b.close();
