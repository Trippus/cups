// Playing: taps, strokes, hearts, hints, winning and losing, through the real buttons.
import { test, before, after, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { startGame, DOM, TAUGHT, sleep } from './harness.mjs';
import { makeTable } from '../../js/cups.js';

let g;
before(async () => (g = await startGame()));
after(async () => g?.stop());
afterEach(() => assert.deepEqual(g.page.errors, [], 'no errors in the browser console'));

const run = (js) => g.page.eval(DOM + js);

const SEED = 11, t = makeTable(SEED, 'easy');
const open = async () => { await g.fresh(TAUGHT, `?bord=${SEED}&niveau=easy`); await sleep(200); };
const marks = () => run('return game().marks');
const lives = () => run('return game().lives');
const empties = t.cloth.map((_, c) => c).filter((c) => !t.cups.includes(c));

test('a tap on the right square finds the cup and crosses out what it rules out', async () => {
  await open();
  await g.tap(t.cups[0]);
  assert.equal((await marks())[t.cups[0]], 2);
  assert.equal(await lives(), 3);
  assert.ok(await run('return document.querySelectorAll(".x.soft").length') >= 10);
});

test('a tap on an empty square costs one heart and shows an empty plate', async () => {
  await open();
  await g.tap(empties[0]);
  assert.equal(await lives(), 2);
  assert.deepEqual(await run('return [document.querySelectorAll(".plate").length, document.querySelectorAll("#hearts .gone").length]'), [1, 1]);
  await g.tap(empties[0]);
  assert.equal(await lives(), 2, 'the same square costs nothing more');
});

test('a square that a found cup rules out costs nothing', async () => {
  await open();
  await g.tap(t.cups[0]);
  const c = empties.find((x) => Math.floor(x / t.n) === 0);
  await g.tap(c);
  assert.equal(await lives(), 3);
  assert.equal((await marks())[c], 0);
});

test('a stroke draws crosses, a crossed square is safe to tap, and undo takes the stroke back', async () => {
  await open();
  const row = [0, 1, 2, 3].map((x) => 2 * t.n + x);
  await g.stroke(row);
  assert.deepEqual((await marks()).slice(row[0], row[0] + 4), [1, 1, 1, 1]);
  await g.tap(row[1]);
  assert.equal((await marks())[row[1]], 0);
  assert.equal(await lives(), 3);
  await run("$('#undo').click(); $('#undo').click();");
  assert.ok((await marks()).every((m) => m === 0));
  assert.equal(await run("return $('#undo').disabled"), true);
});

test('undo keeps what has been found and what has been lost', async () => {
  await open();
  await run("$('#mark').click()");
  await g.tap(empties.at(-1));
  await run("$('#mark').click()");
  await g.tap(t.cups[0]);
  await g.tap(empties.find((c) => c > 2 * t.n && t.cloth[c] !== t.cloth[t.cups[0]] && c % t.n !== t.cups[0] % t.n && c !== empties.at(-1)));
  await run("$('#undo').click()");
  const m = await marks();
  assert.equal(m[empties.at(-1)], 0);
  assert.equal(m[t.cups[0]], 2);
  assert.equal(await lives(), 2);
});

test('three wrong taps end the table, and it can be tried again with full hearts', async () => {
  await open();
  for (const c of empties.slice(0, 3)) await g.tap(c);
  await sleep(1100);
  assert.equal(await run("return $('#ask').open"), true);
  await run("$('#askYes').click(); await wait(100)");
  assert.equal(await lives(), 3);
  assert.deepEqual([await run('return game().table.seed'), await run('return A.state.stats.easy.played')], [SEED, 2]);
  assert.ok((await marks()).every((m) => m === 0));
});

test('the hints alone solve the table and cost no hearts', async () => {
  await open();
  const r = await run(`let i = 0; const texts = [];
    while (game() && i++ < 100) { $('#tip').click(); texts.push($('#sayText').textContent); $('#sayDo').click(); }
    return { i, texts, stats: A.state.stats.easy };`);
  assert.ok(r.i < 100);
  assert.ok(r.texts.every((x) => x.length > 20 && !/undefined|null/.test(x)));
  assert.equal(r.stats.flawless, 1);
});

test('finding all cups wins, counts in the statistics and puts a cup on the shelf', async () => {
  await open();
  for (const c of t.cups) await g.tap(c);
  await sleep(2700);
  const r = await run("return { won: $('#won').open, game: game(), s: A.state.stats.easy, cups: A.state.stats.cups, text: $('#wonText').textContent }");
  assert.equal(r.won, true);
  assert.equal(r.game, null);
  assert.deepEqual([r.s.played, r.s.won, r.s.flawless, r.cups], [1, 1, 1, 1]);
  assert.match(r.text, /ikke et eneste hjerte/);
  await run("$('#toHome').click()");
  assert.match(await run("return $('#shelfText').textContent"), /^1 kop /);
});

test('a wrong cross is what the hint speaks of, and it offers to remove it', async () => {
  await open();
  await run("$('#mark').click()");
  await g.tap(t.cups[2]);
  await run("$('#tip').click()");
  assert.match(await run("return $('#sayText').textContent"), /kryds, hvor der skal stå en kop/);
  await run("$('#sayDo').click()");
  assert.equal((await marks())[t.cups[2]], 0);
});
