// The whole table and its buttons fit on every screen.
import { test, before, after, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { startGame, DOM, TAUGHT, sleep } from './harness.mjs';

let g;
before(async () => (g = await startGame()));
after(async () => g?.stop());
afterEach(() => assert.deepEqual(g.page.errors, [], 'no errors in the browser console'));

const run = (js) => g.page.eval(DOM + js);

const start = async (level) => { await run(`$('[data-level=${level}]').click(); $('#one').click(); await wait(100); for (let i = 0; i < 100 && !game(); i++) await wait(50); await wait(100);`); };

for (const [name, width, height] of [['a small phone', 320, 568], ['a phone', 390, 844], ['a phone on its side', 740, 360], ['a tablet', 820, 1180], ['a tablet on its side', 1180, 820]]) {
  test(`everything fits on ${name}`, async () => {
    await g.fresh(TAUGHT);
    await start('hard');
    await g.page.cdp.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: true });
    await sleep(200);
    const r = await run(`const box = (s) => { const b = $(s).getBoundingClientRect(); return [b.left, b.top, innerWidth - b.right, innerHeight - b.bottom].every((v) => v >= -0.5); };
      return { board: box('#board'), tip: box('#tip'), menu: box('#menuGame'), say: box('#say'), wide: document.documentElement.scrollWidth <= innerWidth, cell: $('.cell').getBoundingClientRect().width };`);
    assert.deepEqual({ ...r, cell: 0 }, { board: true, tip: true, menu: true, say: true, wide: true, cell: 0 });
    assert.ok(r.cell >= 26, `squares are ${r.cell} px`);
  });
}

for (const [name, width, height] of [['a small phone', 320, 568], ['a phone on its side', 740, 360]]) {
  test(`the practice table fits on ${name}`, async () => {
    await g.fresh(null, '', { width, height, deviceScaleFactor: 1, mobile: true });
    await run("$('[data-level=easy]').click(); $('#one').click(); await wait(300)");
    assert.deepEqual(await run(`const box = (s) => { const b = $(s).getBoundingClientRect(); return [b.left, b.top, innerWidth - b.right, innerHeight - b.bottom].every((v) => v >= -0.5); };
      return ['#board', '#say', '#skip', '#back'].map(box);`), [true, true, true, true]);
  });
}
