// Regression tests for reported bugs in the game screen (buttons, saving, layout).
// One test per bug, named after its report in bugs/: test('BUG-001: …', …). See bugs/README.md.
import { test, before, after, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { startGame, DOM, TAUGHT, sleep } from './harness.mjs';

let g;
before(async () => (g = await startGame()));
after(async () => g?.stop());
beforeEach(async () => g.fresh());
afterEach(() => assert.deepEqual(g.page.errors, [], 'no errors in the browser console'));

const run = (js) => g.page.eval(DOM + js);


test('regression suite loads the game', async () => {
  assert.equal(await run('return document.querySelectorAll("[data-level]").length'), 4);
});

const at = (view, state, q) => g.fresh(state, q, view);
const seen = (sel) => run(`const b = document.querySelector('${sel}').getBoundingClientRect(), x = b.x + b.width / 2, y = b.y + b.height / 2;
  return b.top >= 0 && b.bottom <= innerHeight && !!document.elementFromPoint(x, y)?.closest('${sel}');`);
const cells = 'const t = __cups.state.game.table, cups = [...t.cups], free = t.cloth.map((_, c) => c).filter((c) => !cups.includes(c));';

test('BUG-001: the way out of every dialog is on the screen without scrolling', async () => {
  for (const [width, height] of [[360, 560], [320, 480], [780, 360]]) {
    const size = { width, height, deviceScaleFactor: 1, mobile: true };
    await at(size, TAUGHT, '?bord=5&niveau=easy');
    await run("document.getElementById('menuGame').click(); document.getElementById('howMenu').click()");
    await sleep(300);
    assert.equal(await run("return document.getElementById('rules').open"), true);
    for (const sel of ['#rules .foot [data-close]', '#rules .x-close']) assert.ok(await seen(sel), `${sel} at ${width}x${height}`);
    await run("document.querySelector('#rules .foot [data-close]').click(); document.getElementById('menuGame').click()");
    for (const sel of ['#menu .foot [data-close]', '#menu .x-close']) assert.ok(await seen(sel), `${sel} at ${width}x${height}`);
    await run("document.querySelector('#menu .x-close').click()");
    await run(cells + 'cups.forEach((c) => __cups.tap(c))');
    await sleep(2700);
    for (const sel of ['#again', '#toHome']) assert.ok(await seen(sel), `${sel} at ${width}x${height}`);
  }
});

test('BUG-001: a tap beside the rules closes them, a tap on them does not', async () => {
  await at(undefined, TAUGHT, '?bord=5&niveau=easy');
  await run("document.getElementById('menuGame').click(); document.getElementById('howMenu').click()");
  await sleep(300);
  const click = (x, y) => run(`document.elementFromPoint(${x}, ${y}).dispatchEvent(new MouseEvent('click', { bubbles: true, clientX: ${x}, clientY: ${y} })); return document.getElementById('rules').open`);
  assert.equal(await click(195, 422), true);
  assert.equal(await click(195, 4), false);
});

test('BUG-001: a dialog closed by the phone itself never leaves a dead table', async () => {
  await at(undefined, TAUGHT, '?bord=5&niveau=easy');
  await run(cells + 'cups.forEach((c) => __cups.tap(c))');
  await sleep(2700);
  await run("document.getElementById('won').close()");
  await sleep(100);
  assert.equal(await run("return document.getElementById('home').hidden"), false);
  await at(undefined, TAUGHT, '?bord=5&niveau=easy');
  await run(cells + 'free.slice(0, 3).forEach((c) => __cups.tap(c))');
  await sleep(2100);
  await run("document.getElementById('ask').close()");
  await sleep(100);
  assert.deepEqual(await run("return [document.getElementById('home').hidden, document.getElementById('resume').hidden]"), [false, false]);
});

test('BUG-001: solved with Tip, through an ad and on to the next table', async () => {
  await at(undefined, TAUGHT, '?bord=5&niveau=easy&reklame=demo');
  await run("for (let i = 0; i < 90 && __cups.state.game; i++) { document.getElementById('tip').click(); document.getElementById('sayDo').click(); }");
  await sleep(2700);
  await run("document.getElementById('again').click()");
  await sleep(5400);
  await run("document.querySelector('.ad-close').click()");
  await sleep(500);
  assert.deepEqual(await run("document.getElementById('tip').click(); return [__cups.state.game.table.seed !== 5, document.querySelectorAll('#board .cell').length, document.getElementById('sayDo').hidden]"), [true, 36, false]);
});
