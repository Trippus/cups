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

test('a tap on an empty square costs one heart and spills the coffee', async () => {
  await open();
  await g.tap(empties[0]);
  assert.equal(await lives(), 2);
  assert.deepEqual(await run('return [document.querySelectorAll(".spill").length, document.querySelectorAll("#hearts .gone").length]'), [1, 1]);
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
  await sleep(2000);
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
  assert.match(r.text, /ikke en dråbe/);
  await run("$('#toHome').click()");
  assert.match(await run("return $('#shelfText').textContent"), /^1 kop /);
});

// Wins the open table in `ms` and tells what the player sees.
const winIn = (ms) => run(`const g = game(); g.ms = ${ms}; for (const c of [...g.table.cups]) A.tap(c); await wait(2700);
  return { title: $('#wonT').textContent, record: $('#record').hidden ? null : $('#record').textContent, text: $('#wonText').textContent, best: A.state.stats.easy.best };`);
const withBest = async (best) => {
  const s = { played: 1, won: 1, flawless: 0, best };
  await g.fresh({ ...TAUGHT, stats: { easy: s, medium: s, hard: s, cups: 1, shelf: [], daily: { last: '', streak: 0, best: 0 } } }, `?bord=${SEED}&niveau=easy`);
  await sleep(200);
};

test('the record to beat stands over the table, and beating it is celebrated', async () => {
  await withBest(100000);
  assert.equal(await run("return $('#best').textContent"), 'rekord 1:40');
  const r = await winIn(80000);
  assert.equal(r.title, 'Ny rekord!');
  assert.match(r.record, /1:2\d.*1:40.*(19|20) sek\. hurtigere/);
  assert.ok(r.best >= 80000 && r.best < 82000);
});

test('a slower time shows how far it was from the record and leaves the record alone', async () => {
  await withBest(60000);
  const r = await winIn(90000);
  assert.equal(r.title, 'Der er kaffe til alle!');
  assert.match(r.record, /(30|31) sek\. fra din rekord/);
  assert.equal(r.best, 60000);
});

test('the first time on a level becomes the record', async () => {
  await withBest(null);
  assert.equal(await run("return $('#best').textContent"), '');
  const r = await winIn(70000);
  assert.match(r.record, /første rekord på Let/);
  assert.ok(r.best >= 70000);
});

test('a table solved with Tip, or on a second try, sets no record', async () => {
  await withBest(100000);
  await run("$('#tip').click()");
  assert.equal(await run("return $('#best').textContent"), 'uden for rekord');
  let r = await winIn(5000);
  assert.deepEqual([r.record, r.best], [null, 100000]);
  assert.match(r.text, /Med tip tæller/);
  await withBest(100000);
  for (const c of empties.slice(0, 3)) await g.tap(c);
  await sleep(2000);
  await run("$('#askYes').click()");
  r = await winIn(5000);
  assert.deepEqual([r.record, r.best], [null, 100000]);
  assert.match(r.text, /nyt forsøg/);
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

test('a cup hidden under a cross of one\'s own: the game says which cloth misses it, and goes on when the cross is gone', async () => {
  await withBest(null);
  const said = () => run("return $('#sayText').textContent");
  const last = await run(`const t = game().table; $('#mark').click(); A.tap(t.cups[5]); $('#mark').click(); return t.cups[5];`);
  assert.doesNotMatch(await said(), /mangler en kop/);
  await run('game().table.cups.slice(0, 5).forEach((c) => A.tap(c))');
  assert.match(await said(), /^Den .+ dug mangler en kop.*Et af dine kryds skjuler koppen/);
  assert.equal(await run('return !!game()'), true);
  await run(`A.tap(${last})`);
  assert.doesNotMatch(await said(), /mangler en kop/);
  await run(`A.tap(${last})`);
  await sleep(2700);
  assert.equal(await run("return $('#won').open"), true);
});

test('the counter tells how many cups are found, and a spill does not count', async () => {
  await withBest(null);
  const count = () => run("return $('#found').textContent");
  assert.equal(await count(), '0 af 6');
  await run('const t = game().table; A.tap(t.cloth.findIndex((_, c) => !t.cups.includes(c))); t.cups.slice(0, 5).forEach((c) => A.tap(c))');
  assert.equal(await count(), '5 af 6');
});
