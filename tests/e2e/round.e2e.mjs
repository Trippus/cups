// The coffee round: five tables, one set of hearts, one clock.
import { test, before, after, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { startGame, DOM, TAUGHT, sleep } from './harness.mjs';

let g;
before(async () => (g = await startGame()));
after(async () => g?.stop());
afterEach(() => assert.deepEqual(g.page.errors, [], 'no errors in the browser console'));

const run = (js) => g.page.eval(DOM + js);
const spill = 'const spill = () => { const t = game().table; A.tap(t.cloth.findIndex((_, c) => !t.cups.includes(c) && !$("#board").children[c].dataset.look)); };';
const solve = 'game().table.cups.slice().forEach((c) => A.tap(c));';
const begin = async (more = {}) => { await g.fresh({ ...TAUGHT, ...more }); await run("$('#round').click(); for (let i = 0; i < 60 && !game(); i++) await wait(50)"); };

test('a round goes over five tables; hearts and clock go along, and the record is kept', async () => {
  await begin();
  const levels = [];
  for (let i = 0; i < 5; i++) {
    levels.push(await run('return game().table.level'));
    assert.equal(await run("return $('#title').textContent"), `Bord ${i + 1} af 5`);
    await run(`${spill} game().ms = 60000; ${i === 1 ? 'spill();' : ''} ${solve}`);
    await sleep(2700);
    if (i === 4) break;
    assert.match(await run("return $('#askT').textContent"), new RegExp(`^${i + 1} af 5`));
    assert.match(await run("return $('#askText').textContent"), new RegExp(`Du har ${i ? 2 : 3} hjerter.*${i + 1}:0\\d`));
    await run("$('#askYes').click(); await wait(100)");
  }
  assert.deepEqual(levels, ['easy', 'easy', 'easy', 'easy', 'easy']);
  const s = await run("return { open: $('#won').open, title: $('#wonT').textContent, s: A.state.stats }");
  assert.equal(s.open, true);
  assert.equal(s.title, 'Hele kaffebordet er klaret!');
  assert.deepEqual([s.s.rounds.easy.played, s.s.rounds.easy.won, s.s.rounds.easy.flawless], [1, 1, 0]);
  assert.ok(s.s.rounds.easy.best >= 300000 && s.s.rounds.easy.best < 303000, `${s.s.rounds.easy.best}`);
  assert.deepEqual([s.s.easy.played, s.s.easy.best], [0, null], 'the levels keep their own numbers');
  await run("$('#toHome').click()");
  assert.match(await run("return $('#round span').textContent"), /rekord 5:0/);
});

test('the third spill ends the round, also when they fall at different tables', async () => {
  await begin();
  await run(`${spill} spill(); spill(); ${solve}`);
  await sleep(2700);
  await run("$('#askYes').click(); await wait(100)");
  await run(`${spill} spill()`);
  await sleep(2100);
  assert.equal(await run("return $('#askT').textContent"), 'Kanden er tom');
  assert.match(await run("return $('#askText').textContent"), /1 af 5 borde/);
  await run("$('#askNo').click()");
  assert.deepEqual(await run("return [$('#home').hidden, $('#resume').hidden, A.state.stats.rounds.easy.won]"), [false, true, 0]);
});

test('a round can rest on the front page and be taken up, and stopping it is asked about', async () => {
  await begin();
  await run(solve);
  await sleep(2700);
  await run("$('#askNo').click()");
  await g.reload();
  assert.equal(await run("return $('#resume').textContent"), 'Fortsæt: kaffebord 2 af 5, let');
  await run("$('[data-level=easy]').click(); $('#one').click()");
  assert.equal(await run("return $('#askT').textContent"), 'Stop kaffebordet?');
  await run("$('#askNo').click(); $('#resume').click()");
  assert.equal(await run("return $('#title').textContent"), 'Bord 2 af 5');
});

test('Tip helps in a round, but then it sets no record; a round without a spill gives a golden cup', async () => {
  const played = { played: 2, won: 1, flawless: 0, best: 400000 }, blank = { played: 0, won: 0, flawless: 0, best: null };
  await begin({ stats: { easy: blank, medium: blank, hard: blank, extra: blank, cups: 0, rounds: { easy: played, medium: blank, hard: blank, extra: blank }, daily: { last: '', streak: 0, best: 0 } } });
  assert.equal(await run("return $('#best').textContent"), 'rekord 6:40');
  await run("$('#tip').click()");
  await run(`game().round.at = 4; game().ms = 5000; ${solve}`);
  await sleep(2700);
  const s = await run('return A.state.stats.rounds.easy');
  assert.deepEqual([s.best, s.flawless], [400000, 1]);
  assert.match(await run("return $('#wonText').textContent"), /Med tip.*guldkop/);
});
