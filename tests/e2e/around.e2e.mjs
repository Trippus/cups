// Around the table: front page, menu, saving, the daily table and music.
import { test, before, after, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { startGame, DOM, TAUGHT, sleep } from './harness.mjs';

let g;
before(async () => (g = await startGame()));
after(async () => g?.stop());
afterEach(() => assert.deepEqual(g.page.errors, [], 'no errors in the browser console'));

const run = (js) => g.page.eval(DOM + js);

const start = async (level) => { await run(`$('[data-level=${level}]').click(); $('#one').click(); await wait(100); for (let i = 0; i < 100 && !game(); i++) await wait(50); await wait(100);`); };
const day = (back = 0) => { const d = new Date(); d.setDate(d.getDate() - back); return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`; };

test('the front page opens, and the first table is the practice table, played hand in hand', async () => {
  await g.fresh();
  assert.equal(await run("return !$('#home').hidden && $('#resume').hidden"), true);
  await run("$('[data-level=medium]').click(); $('#one').click(); await wait(200)");
  const said = () => run("return $('#sayText').textContent");
  const cup = () => run("return $('#found').textContent");
  assert.equal(await run("return $('#title').textContent"), 'Øvebord');
  assert.equal(await run('return game()'), null, 'it is never saved');
  await g.tap(0);
  assert.equal(await cup(), '0 af 6', 'only the square in question answers');
  await g.tap(18);
  assert.match(await said(), /^Sådan!/);
  await run("$('#sayDo').click()");
  await g.stroke([33, 34, 35]);
  assert.match(await said(), /^Nu har den/);
  await g.tap(29);
  assert.match(await said(), /^Resten kan du selv/);
  await g.tap(9);
  assert.match(await said(), /^Ved siden af/);
  for (const c of [15, 4, 7]) await g.tap(c);
  assert.match(await said(), /mangler én kop/);
  await g.tap(32);
  await sleep(2100);
  assert.equal(await run("return $('#askYes').textContent"), 'Spil Mellem');
  await run("$('#askYes').click(); for (let i = 0; i < 60 && !game(); i++) await wait(50)");
  assert.deepEqual(await run("return [game().table.level, A.state.stats.cups, getComputedStyle($('nav')).display]"), ['medium', 0, 'grid']);
});

test('the practice table can be skipped, left, and found again under the rules', async () => {
  await g.fresh();
  await run("$('[data-level=easy]').click(); $('#one').click(); await wait(100); $('#back').click()");
  assert.equal(await run("return $('#home').hidden"), false);
  await run("$('[data-level=easy]').click(); $('#one').click(); await wait(100); $('#skip').click(); for (let i = 0; i < 60 && !game(); i++) await wait(50)");
  const seed = await run('return game().table.seed');
  await run("A.tap(game().table.cups[0]); $('#menuGame').click(); $('#howMenu').click(); $('#practise').click(); await wait(100)");
  assert.equal(await run("return $('#title').textContent"), 'Øvebord');
  await run("$('#skip').click(); await wait(100)");
  assert.deepEqual(await run("return [game().table.seed, $('#found').textContent, $('#title').textContent]"), [seed, '1 af 6', 'Let'], 'the table in play is untouched');
});

for (const [level, n] of [['easy', 6], ['medium', 8], ['hard', 9], ['extra', 9]]) test(`${level} lays a table of ${n} by ${n}`, async () => {
  await g.fresh(TAUGHT);
  await start(level);
  assert.deepEqual(await run("return [game().table.level, document.querySelectorAll('#board .cell').length]"), [level, n * n]);
});

test('a table is there again after closing the game', async () => {
  await g.fresh(TAUGHT);
  await start('medium');
  await run("A.tap(game().table.cups[0])");
  const before = await run('return JSON.stringify([game().table, game().marks, game().lives])');
  await g.reload();
  assert.match(await run("return $('#resume').textContent"), /Fortsæt: bordet, mellem/);
  await run("$('#resume').click()");
  assert.equal(await run('return JSON.stringify([game().table, game().marks, game().lives])'), before);
});

test('a new table asks before clearing the one in play', async () => {
  await g.fresh(TAUGHT);
  await start('easy');
  const seed = await run("A.tap(game().table.cups[0]); $('#back').click(); $('[data-level=easy]').click(); $('#one').click(); return game().table.seed");
  assert.equal(await run("return $('#ask').open"), true);
  await run("$('#askNo').click()");
  assert.equal(await run('return game().table.seed'), seed);
  await run("$('[data-level=hard]').click(); $('#one').click(); $('#askYes').click(); await wait(100); for (let i = 0; i < 100 && game().table.level !== 'hard'; i++) await wait(50);");
  assert.equal(await run('return game().table.level'), 'hard');
});

test('the daily table comes from the date, is marked done and keeps the streak', async () => {
  const blank = { played: 0, won: 0, flawless: 0, best: null };
  await g.fresh({ ...TAUGHT, stats: { easy: blank, medium: blank, hard: blank, cups: 0, shelf: [], daily: { last: day(1), streak: 4, best: 4 } } });
  await run("$('[data-level=medium]').click(); $('#daily').click(); for (let i = 0; i < 100 && !game(); i++) await wait(50);");
  const d = new Date();
  assert.equal(await run('return game().table.seed'), d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate());
  await run("for (const c of [...game().table.cups]) A.tap(c); await wait(2700); $('#toHome').click();");
  assert.deepEqual(await run('const { ms, ...rest } = A.state.stats.daily; return rest'), { last: day(), streak: 5, best: 5 });
  assert.match(await run("return $('#daily').textContent"), /holdt ✓Din tid: \d+:\d\d · 5 dage i træk/);
  assert.equal(await run("return $('#daily').disabled"), true);
  assert.equal(await run("return getComputedStyle($('#daily')).backgroundColor"), 'rgba(0, 0, 0, 0)', 'it no longer looks like a button');
});

test('settings are remembered, and Autokryds changes the table at once', async () => {
  await g.fresh(TAUGHT);
  await start('easy');
  await run("A.tap(game().table.cups[0])");
  assert.ok(await run("return document.querySelectorAll('.x.soft').length") > 0);
  await run("$('#menuGame').click(); for (const id of ['auto', 'sound', 'music']) $('#' + id).click(); $('#menu [data-close]').click();");
  assert.equal(await run("return document.querySelectorAll('.x.soft').length"), 0);
  await g.reload();
  assert.deepEqual(await run('return [A.state.auto, A.state.sound, A.state.music, A.Sound.on, A.Music.enabled]'), [false, false, false, false, false]);
});

test('patterned cloths are a choice, and keep what is on the table', async () => {
  await g.fresh(TAUGHT);
  await start('easy');
  const dots = "return $('#board .cloths defs').innerHTML.length";
  await run("A.tap(game().table.cups[0])");
  const plain = await run(dots);
  await run("$('#menuGame').click(); $('#weave').click(); $('#menu [data-close]').click();");
  assert.notEqual(await run(dots), plain);
  assert.equal(await run("return document.querySelectorAll('#board .cup').length"), 1);
  await g.reload();
  assert.equal(await run('return A.state.weave'), true);
});

test('the music waits for the first table, and stops from the menu', async () => {
  await g.fresh(TAUGHT);
  assert.equal(await run('return A.Music.playing'), false);
  await g.mouse('mousePressed', { x: 5, y: 300 });
  await g.mouse('mouseReleased', { x: 5, y: 300 });
  await sleep(300);
  assert.equal(await run('return A.Music.playing'), false, 'a touch on the front page starts nothing');
  const easy = await run("const b = $('#one').getBoundingClientRect(); return { x: b.x + b.width / 2, y: b.y + b.height / 2 }");
  await g.mouse('mousePressed', easy);
  await g.mouse('mouseReleased', easy);
  await sleep(800);
  assert.equal(await run('return A.Music.playing'), true);
  await run("$('#menuGame').click(); $('#music').click();");
  assert.equal(await run('return A.Music.playing'), false);
});

test('statistics can be reset, after asking, and the table in play stays', async () => {
  const s = { played: 3, won: 2, flawless: 1, best: 61000 };
  await g.fresh({ ...TAUGHT, stats: { easy: s, medium: s, hard: s, cups: 6, shelf: [1, 2], daily: { last: '', streak: 0, best: 3 } } });
  await start('easy');
  await run("$('#menuGame').click()");
  assert.match(await run("return $('#stats').textContent"), /1:01/);
  await run("$('#reset').click(); await wait(50); $('#askYes').click();");
  assert.deepEqual(await run('return [A.state.stats.cups, A.state.stats.easy.won, !!game()]'), [0, 0, true]);
});

test('what was saved by the prototype is carried over', async () => {
  await g.fresh({ taught: 2, won: { easy: 2, medium: 1, hard: 0 }, best: { easy: 50000 }, shelf: [1, 2, 3], daily: day(), auto: true, sound: true, game: null });
  assert.deepEqual(await run('return [A.state.stats.cups, A.state.stats.easy.best, A.state.stats.daily.streak]'), [3, 50000, 1]);
});

test('a phone whose sound fails can still finish a table', async () => {
  await g.fresh(TAUGHT, '?bord=5&niveau=easy');
  await run(`A.Sound.unlock(); AudioContext.prototype.createOscillator = () => { throw new Error('no sound'); };
    const t = game().table; A.tap(t.cloth.findIndex((_, c) => !t.cups.includes(c))); t.cups.forEach((c) => A.tap(c));`);
  await sleep(2700);
  assert.equal(await run("return $('#won').open"), true);
});

const covered = () => run("return ['.cell', '.cloths', '#sayText'].map((s) => getComputedStyle($(s === '#sayText' ? s : '#board ' + s)).visibility).every((v) => v === 'hidden')");

test('a pause stops the clock and puts the table away; going on brings both back', async () => {
  await g.fresh(TAUGHT, '?bord=5&niveau=easy');
  await run("A.tap(game().table.cups[0]); $('#tip').click(); $('#hold').click()");
  assert.equal(await covered(), true);
  const before = await run('return game().ms');
  await sleep(1200);
  assert.equal(await run("$('#goOn').click(); return game().ms"), before);
  assert.equal(await covered(), false);
  await sleep(1100);
  await run("$('#hold').click()");
  const gone = await run('return game().ms') - before;
  assert.ok(gone >= 1000 && gone < 2500, `${gone} ms`);
  await run("$('#pauseHome').click()");
  assert.deepEqual(await run("return [$('#home').hidden, $('#resume').hidden, $('#pause').open]"), [false, false, false]);
});

test('the menu, the rules and a question put the table away as well, and stop the clock', async () => {
  await g.fresh(TAUGHT, '?bord=5&niveau=easy');
  for (const open of ["$('#menuGame').click()", "$('#howMenu').click()", "$('#rules [data-close]').click(); $('#menuGame').click(); $('#reset').click()"]) {
    await run(open);
    assert.equal(await covered(), true, open);
    const before = await run('return game().ms');
    await sleep(700);
    await run("dispatchEvent(new Event('visibilitychange'))");
    assert.equal(await run('return game().ms'), before, open);
  }
});

test('leaving the game for another app pauses it, once and only at a table', async () => {
  await g.fresh(TAUGHT);
  const away = (yes) => run(`Object.defineProperty(document, 'hidden', { configurable: true, value: ${yes} }); document.dispatchEvent(new Event('visibilitychange', { bubbles: true })); return $('#pause').open`);
  assert.equal(await away(true), false);
  await away(false);
  await g.fresh(TAUGHT, '?bord=5&niveau=easy');
  assert.equal(await away(true), true);
  assert.equal(await away(false), true);
});

test('a save from before the extra hard level still opens, and gets a row for it', async () => {
  const s = { played: 3, won: 2, flawless: 1, best: 61000 };
  await g.fresh({ ...TAUGHT, stats: { easy: s, medium: s, hard: s, cups: 6, shelf: [1], daily: { last: '', streak: 0, best: 0 } } });
  await run("$('[data-level=extra]').click(); $('#one').click(); await wait(400)");
  assert.deepEqual(await run('return [game().table.level, A.state.stats.extra.played, A.state.stats.easy.won]'), ['extra', 1, 2]);
  assert.equal(await run("$('#menuGame').click(); return $('#stats').rows.length"), 5);
});

test('the level is chosen first and remembered, and each kind of game keeps its own records', async () => {
  await g.fresh(TAUGHT);
  assert.equal(await run("return $('[data-level=easy]').getAttribute('aria-pressed')"), 'true');
  await run("$('[data-level=hard]').click()");
  assert.equal(await run('return game()'), null, 'choosing a level starts nothing');
  await g.reload();
  assert.deepEqual(await run("return [$('[data-level=hard]').getAttribute('aria-pressed'), $('#one span').textContent]"), ['true', '9 kopper']);
  await run("$('[data-level=easy]').click(); $('#daily').click(); for (let i = 0; i < 60 && !game(); i++) await wait(50); game().ms = 90000; game().table.cups.slice().forEach((c) => A.tap(c));");
  await sleep(2700);
  await run("$('#toHome').click()");
  const s = await run('return A.state.stats');
  assert.ok(s.dailies.easy.best >= 90000);
  assert.deepEqual([s.easy.best, s.rounds.easy.best, s.dailies.medium.best, s.daily.streak], [null, null, null, 1]);
  assert.equal(await run("return $('#daily').disabled"), true);
  await run("$('[data-level=medium]').click()");
  assert.equal(await run("return $('#daily').disabled"), false, 'there is one for each level');
  await run("$('#daily').click(); for (let i = 0; i < 60 && !game(); i++) await wait(50); game().table.cups.slice().forEach((c) => A.tap(c));");
  await sleep(2700);
  assert.equal(await run('return A.state.stats.daily.streak'), 1, 'two on one day is still one day');
  assert.match(await run("$('#toHome').click(); $('#menuHome').click(); return $('#stats').textContent"), /Let––1:3\d/);
});

test('the table of the day from before the levels counts as Mellem', async () => {
  const s = { played: 1, won: 1, flawless: 1, best: 61000 };
  await g.fresh({ ...TAUGHT, stats: { easy: s, medium: s, hard: s, cups: 3, shelf: [1], daily: { last: day(), streak: 2, best: 2, ms: 75000 } } });
  await run("$('[data-level=medium]').click()");
  assert.match(await run("return $('#daily').textContent"), /holdt ✓Din tid: 1:15 · 2 dage/);
});
