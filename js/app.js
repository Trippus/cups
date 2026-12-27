import { EMPTY, CROSS, CUP, SPILT, makeTable, clash, isSolved, hint, units } from './cups.js';
import { CLOTHS, clothsSvg } from './cloth.js';
import { Sound } from './audio.js';
import { Music } from './music.js';
import { Ads } from './ads.js';

const $ = (id) => document.getElementById(id);
const KEY = 'cups.v1';
const LIVES = 3;
const NAMES = { easy: 'Let', medium: 'Mellem', hard: 'Svær', extra: 'Ekstra svær' };
const LEVEL_IDS = Object.keys(NAMES);
const TABLES = 5; // at a coffee table round (Sønderjysk kaffebord)
const roundLevel = (level, at) => level; // the level of table number `at`: the same all the way, for now
const CUPS = { easy: 6, medium: 8, hard: 9, extra: 9 };
const GOLD = '#f2bd3d';
const CHINA = ['#f7ecd6', '#f6b5ae', '#f8df8b', '#a9dcb0', '#afcff5', '#f8c38d', '#d3bdee', '#9fe0dc'];

const blank = () => ({ played: 0, won: 0, flawless: 0, best: null });
const perLevel = (make) => Object.fromEntries(LEVEL_IDS.map((l) => [l, make()]));
const blankStats = () => ({ ...perLevel(blank), rounds: perLevel(blank), dailies: perLevel(() => ({ last: '', ms: 0, best: null })), cups: 0, daily: { last: '', streak: 0, best: 0 } });
const save = { game: null, stats: blankStats(), auto: true, sound: true, music: true, weave: false, taught: 0, level: 'easy' };
try {
  const old = JSON.parse(localStorage.getItem(KEY) || '{}');
  // the prototype kept its few numbers directly in the save
  if (old.won && !old.stats) {
    old.stats = blankStats();
    for (const l of LEVEL_IDS) Object.assign(old.stats[l], { played: old.won[l] || 0, won: old.won[l] || 0, best: old.best?.[l] ?? null });
    old.stats.cups = LEVEL_IDS.reduce((sum, l) => sum + (old.won[l] || 0), 0);
    if (old.daily) old.stats.daily = { last: old.daily, streak: 1, best: 1 };
  }
  for (const key of Object.keys(save)) if (key in old) save[key] = old[key];
  const { stats } = save;
  save.stats = { ...blankStats(), ...stats }; // a level may be newer than the save
  // there used to be one table of the day, always Mellem
  if (stats.daily?.last && !stats.dailies) Object.assign(save.stats.dailies.medium, { last: stats.daily.last, ms: stats.daily.ms || 0 });
  if (!NAMES[save.level]) save.level = 'easy';
} catch { /* start fresh */ }
const store = () => { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch { /* private window */ } };

if (save.game && !save.game.lives) save.game = null; // from before a wrong tap cost a heart
let game = save.game; // { table, marks, past, ms, daily, lives }
let crossing = false; // a tap sets a cross instead of looking for a cup
let shown = null;     // the hint on the board
let since = 0;        // when the clock last started
let busy = false;     // celebrating or laying a table
let visited = false;  // a table has been played since the game was opened

const cupSvg = (cls = 'cup', style = '') => `<svg class="${cls}" style="${style}" aria-hidden="true"><use href="#cup"/></svg>`;
const crossSvg = (soft) => `<svg class="x${soft ? ' soft' : ''}" viewBox="0 0 100 100" aria-hidden="true"><path class="halo" d="M12 12L88 88M88 12L12 88"/><path class="ink" d="M12 12L88 88M88 12L12 88"/></svg>`;
const spillSvg = '<svg class="spill" aria-hidden="true"><use href="#spill"/></svg>';
const dayName = (back = 0) => { const d = new Date(); d.setDate(d.getDate() - back); return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`; };
const today = () => dayName();
const streak = () => ([today(), dayName(1)].includes(save.stats.daily.last) ? save.stats.daily.streak : 0);
const short = (ms) => { const s = Math.round(ms / 1000); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
const clock = (ms) => { const s = Math.round(ms / 1000), m = Math.floor(s / 60); return m ? `${m} min. ${s % 60} sek.` : `${s} sek.`; };

// ---------- the clock counts only while the table is in view ----------

function tick() {
  if (since && game) game.ms += Date.now() - since;
  since = !$('game').hidden && !document.hidden && !busy && !document.querySelector('dialog[open]') ? Date.now() : 0;
}
addEventListener('visibilitychange', () => {
  tick();
  store();
  if (document.hidden) pause(); // it is still on when the player comes back
});
for (const d of document.querySelectorAll('dialog')) d.addEventListener('close', () => { if (game) tick(); });

// A pause puts the table away too (see the style sheet).
function pause() {
  if (busy || !game || game.guide || $('game').hidden || document.querySelector('dialog[open]')) return;
  $('pause').showModal();
  tick();
  store();
  showTime();
  $('pauseTime').textContent = short(spent(game));
}
addEventListener('pagehide', () => { tick(); store(); });

// The time and the record to beat. A record is only for a table solved on one's own: not with Tip,
// and not on a second try, when some of the cups are known.
const counts = (g) => !g.helped && !g.again && !g.round?.helped;
// In a round the clock goes on from table to table.
const spent = (g) => (g.round?.ms || 0) + g.ms;
// Each kind of game has its own records, one for each level.
const recordsFor = (g) => { const { level } = g.table, s = save.stats; return g.round ? s.rounds[level] : g.daily ? s.dailies[level] : s[level]; };
function showTime() {
  if (!game || game.guide || $('game').hidden) return;
  const { best } = recordsFor(game);
  $('time').textContent = short(spent(game) + (since ? Date.now() - since : 0));
  $('best').textContent = !counts(game) ? 'uden for rekord' : best === null ? '' : `rekord ${short(best)}`;
}
setInterval(showTime, 500);

// ---------- front page ----------

function home() {
  leaveGuide();
  tick();
  store();
  $('game').hidden = true;
  $('home').hidden = false;
  since = 0;
  $('resume').hidden = !game;
  if (game) $('resume').textContent = `Fortsæt: ${game.round ? `kaffebord ${game.round.at + 1} af ${TABLES}` : game.daily ? 'dagens kaffepause' : 'bordet'}, ${NAMES[game.table.level].toLowerCase()}`;
  showGames();
}

// The three kinds of game at the chosen level, each with its record.
function showGames() {
  const { level, stats } = save, day = stats.dailies[level], done = day.last === today(), days = streak();
  for (const b of document.querySelectorAll('[data-level]')) b.setAttribute('aria-pressed', b.dataset.level === level);
  const note = (id, ...parts) => { $(id).querySelector('span').textContent = parts.filter(Boolean).join(' · '); };
  const best = (s) => s.best !== null && `rekord ${short(s.best)}`;
  note('one', `${CUPS[level]} kopper`, best(stats[level]));
  note('round', `${TABLES} borde`, `${LIVES} hjerter i alt`, best(stats.rounds[level]));
  if (done) note('daily', day.ms && `Din tid: ${short(day.ms)}`, days > 1 && `${days} dage i træk`, !day.ms && 'Der er et nyt i morgen');
  else note('daily', 'Nyt hver dag, ens for alle');
  $('daily').querySelector('b').textContent = done ? 'Dagens kaffepause er holdt ✓' : 'Dagens kaffepause';
  $('daily').disabled = done;
}

let answered = true;
function ask(title, text, yes, then, no = 'Nej, spil videre', otherwise = () => {}) {
  $('askT').textContent = title;
  $('askText').textContent = text;
  $('askYes').textContent = yes;
  answered = false;
  $('askYes').onclick = () => { answered = true; $('ask').close(); then(); };
  $('askNo').textContent = no;
  $('askNo').onclick = () => { answered = true; $('ask').close(); otherwise(); };
  $('ask').showModal();
  tick();
}

$('ask').addEventListener('cancel', (e) => { e.preventDefault(); $('askNo').click(); });
// A phone's back key may close a dialog without asking first. That counts as the quiet answer.
$('ask').addEventListener('close', () => { if (!answered) { answered = true; $('askNo').onclick(); } });

const fresh = (table, daily, again = false) => ({ table, again, helped: false, marks: Array(table.n ** 2).fill(EMPTY), past: [], ms: 0, daily, lives: LIVES });

function start(level, daily = false, number = 0, round = null) {
  if (save.taught !== 2) return guide(() => start(level, daily, number, round), round ? 'Til kaffebordet' : daily ? 'Til dagens kaffepause' : `Spil ${NAMES[level]}`);
  const go = async () => {
    const d = new Date();
    const seed = daily ? d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate() : number || 1 + Math.floor(Math.random() * 1e6);
    busy = true;
    since = 0;
    if (visited) await Ads.interstitial().catch(() => {}); // no ad may stand in the way of the next table
    $('home').hidden = true;
    $('game').hidden = false;
    $('title').textContent = 'Lægger duge på …';
    $('board').replaceChildren();
    say('');
    // let the words be drawn first: a hard table can take a moment on a phone
    setTimeout(() => {
      const table = makeTable(seed, level);
      game = save.game = fresh(table, daily ? today() : '');
      if (round) { game.round = round; save.stats.rounds[level].played++; }
      busy = false;
      play();
    }, 40);
  };
  if (game?.round && (game.round.at || game.marks.some(Boolean))) ask('Stop kaffebordet?', 'Så slutter det kaffebord, du er i gang med.', 'Ja, stop det', go, 'Nej, bliv ved');
  else if (game?.marks.some(Boolean)) ask('Et nyt bord?', 'Så rydder vi bordet, du er i gang med.', 'Ja, nyt bord', go);
  else go();
}

function play() {
  since = 0;
  shown = null;
  crossing = false;
  warned = false;
  visited = true;
  if (!game.counted && !game.round) save.stats[game.table.level].played++;
  game.counted = true;
  $('home').hidden = true;
  $('game').hidden = false;
  $('title').textContent = game.round ? `Bord ${game.round.at + 1} af ${TABLES}` : game.daily ? 'Dagens kaffepause' : NAMES[game.table.level];
  layBoard();
  draw();
  tick();
  showTime();
  store();
  say('Der står én kop på hver dug, i hver række og i hver kolonne.');
  Music.play();
}

// ---------- the board ----------

function layBoard() {
  const { n, cloth } = game.table, board = $('board');
  board.className = '';
  board.style.gridTemplateColumns = board.style.gridTemplateRows = `repeat(${n}, minmax(0, 1fr))`;
  board.innerHTML = cloth.map((_, c) => `<button type="button" class="cell" data-c="${c}"></button>`).join('') + clothsSvg(n, cloth, save.weave);
}

const auto = () => save.auto || !!game?.guide;
const cupsOnBoard = () => game.marks.flatMap((m, c) => (m === CUP ? [c] : []));
const blockers = (c) => cupsOnBoard().filter((x) => clash(game.table, x, c));

function draw() {
  const { table, marks } = game, { n, cloth } = table;
  const from = new Set(shown?.from.flatMap((u) => u.cells)), goal = new Set(shown && [...(shown.cross || shown.clear || [shown.place])]);
  $('board').classList.toggle('dim', !!shown);
  marks.forEach((m, c) => {
    const el = $('board').children[c], blocked = blockers(c).length > 0;
    const look = m === CUP ? 'cup' : m === SPILT ? 'spilt' : m === CROSS ? 'cross' : auto() && blocked ? 'soft' : '';
    if (el.dataset.look !== look) {
      el.dataset.look = look;
      el.innerHTML = look === 'cup' ? `${cupSvg()}<svg class="steam" aria-hidden="true"><use href="#steam"/></svg>` : look === 'spilt' ? spillSvg : look ? crossSvg(look === 'soft') : '';
    }
    el.classList.toggle('from', from.has(c));
    el.classList.toggle('goal', goal.has(c));
    el.setAttribute('aria-label', `Række ${Math.floor(c / n) + 1}, kolonne ${(c % n) + 1}, den ${CLOTHS[cloth[c]].name} dug: ${{ cup: 'kop', cross: 'kryds', spilt: 'spildt kaffe, ingen kop', soft: 'ingen plads' }[look] || 'ukendt'}`);
  });
  $('undo').disabled = !game.past.length;
  $('mark').setAttribute('aria-pressed', crossing);
  $('hearts').innerHTML = Array.from({ length: LIVES }, (_, i) => `<svg class="${i < game.lives ? '' : 'gone'}" viewBox="0 0 24 24"><path d="M12 21C5 16 2 12 2 8a5 5 0 0110-2 5 5 0 0110 2c0 4-3 8-10 13z"/></svg>`).join('');
  $('found').innerHTML = `${cupSvg()}<span>${cupsOnBoard().length} af ${n}</span>`;
  $('found').setAttribute('aria-label', `${cupsOnBoard().length} af ${n} kopper fundet`);
  $('hearts').setAttribute('aria-label', `${game.lives} hjerter tilbage`);
}

function say(text, button, action) {
  $('sayText').textContent = text;
  $('sayDo').hidden = !button;
  $('sayDo').textContent = button || '';
  $('sayDo').onclick = action || null;
}

function dropHint() {
  if (!shown) return;
  shown = null;
  say('');
}

const remember = () => game.past.push(game.marks.join(''));

function shake(cells) {
  for (const c of cells) {
    const el = $('board').children[c];
    el.classList.remove('no');
    void el.offsetWidth;
    el.classList.add('no');
  }
}

// The pot comes in over the square and pours: into the cup, or beside it.
const OOPS = ['Ups, ved siden af!', 'Hov, ingen kop!', 'Åh nej, på dugen!'];
function pour(c, hit) {
  const { n } = game.table, el = document.createElement('div');
  el.className = 'pour';
  el.setAttribute('aria-hidden', 'true');
  el.style.cssText = `--n:${n};--x:${c % n};--y:${Math.floor(c / n)}`;
  const word = OOPS[(LIVES - 1 - game.lives) % OOPS.length], col = c % n;
  el.innerHTML = '<i></i><svg viewBox="0 0 120 100"><use href="#pot"/></svg>'
    + (hit ? '' : `<b class="${col < 2 ? 'left' : col > n - 3 ? 'right' : ''}">${word}</b>`);
  $('board').append(el);
  setTimeout(() => el.remove(), hit ? 750 : 1900);
}

// A cloth, row or column with every square crossed off and no cup: one of the player's own crosses
// hides it. Without a word the table would just stand there. Which cross it is stays for Tip to say.
let warned = false;
function lookForHidden() {
  const { rows, cols, cloths } = units(game.table);
  const full = [...cloths, ...rows, ...cols].find((u) => u.cells.every((c) =>
    game.marks[c] === CROSS || game.marks[c] === SPILT || (game.marks[c] === EMPTY && auto() && blockers(c).length)));
  if (full) say(`${big(nameOf(full))} mangler en kop, men alle felter er krydset af. Et af dine kryds skjuler koppen.`);
  else if (warned) say('');
  warned = !!full;
}

function changed() {
  dropHint();
  draw();
  store();
  if (isSolved(game.table, game.marks)) win();
  else lookForHidden();
}

// A tap looks for a cup. An empty cell costs a heart, so a cross protects its cell: tapping it
// only takes the cross away. Where a found cup already rules a cell out, nothing is lost.
function tap(c) {
  if (game.guide) return guideTap(c);
  const { marks, table } = game, blocking = blockers(c);
  if (marks[c] === CUP || marks[c] === SPILT) return;
  if (save.auto && blocking.length && marks[c] === EMPTY) {
    dropHint();
    draw();
    Sound.play('no');
    shake(blocking);
    return;
  }
  if (crossing || marks[c] === CROSS) {
    remember();
    marks[c] = marks[c] === CROSS ? EMPTY : CROSS;
    Sound.play(marks[c] === CROSS ? 'cross' : 'lift');
    changed();
  } else if (table.cups.includes(c)) {
    marks[c] = CUP;
    Sound.play('pour');
    Sound.play('cup');
    pour(c, true);
    changed();
  } else {
    marks[c] = SPILT;
    game.lives--;
    Sound.play('spill');
    pour(c, false);
    changed();
    if (game.lives) say(`Du hældte ved siden af. Du har ${game.lives === 1 ? 'ét hjerte' : `${game.lives} hjerter`} tilbage.`);
    else lose();
  }
}

// The same table again with full hearts, now or later from the front page.
function lose() {
  if (game.round) return endRound();
  busy = true;
  since = 0;
  game = save.game = fresh(game.table, game.daily, true);
  store();
  say('');
  setTimeout(() => {
    busy = false;
    ask('Kaffen er løbet ud', 'Du hældte ved siden af tre gange. Vi lægger rene duge på, så du kan prøve bordet igen.', 'Fyld kanden, og prøv igen', play, 'Til forsiden', home);
  }, 1800);
}

// A stroke draws crosses, or rubs them out if it began on one.
let stroke = null;
const cellAt = (e) => {
  const c = document.elementFromPoint(e.clientX, e.clientY)?.closest?.('#board .cell');
  return c ? Number(c.dataset.c) : null;
};
$('board').addEventListener('pointerdown', (e) => {
  Sound.unlock();
  const c = cellAt(e);
  if (busy || !game || c === null || e.button) return;
  if (stroke && $('board').hasPointerCapture(stroke.id)) return; // a second finger; a lost stroke is dropped
  stroke = { id: e.pointerId, first: c, last: c, moved: false };
  $('board').setPointerCapture(e.pointerId);
});
$('board').addEventListener('pointermove', (e) => {
  if (stroke?.id !== e.pointerId || !game) return;
  const c = cellAt(e);
  if (c === null || c === stroke.last) return;
  if (game.guide) { for (const x of [stroke.moved ? c : stroke.first, c]) guideCross(x); stroke.moved = true; stroke.last = c; return; }
  const paint = (x) => {
    if (game.marks[x] !== (stroke.to === CROSS ? EMPTY : CROSS) || (stroke.to === CROSS && save.auto && blockers(x).length)) return;
    if (!stroke.kept) { remember(); stroke.kept = true; }
    game.marks[x] = stroke.to;
    Sound.play(stroke.to === CROSS ? 'cross' : 'lift');
  };
  if (!stroke.moved) {
    stroke.moved = true;
    stroke.to = game.marks[stroke.first] === CROSS ? EMPTY : CROSS;
    paint(stroke.first);
  }
  stroke.last = c;
  paint(c);
  dropHint();
  draw();
});
$('board').addEventListener('pointerup', (e) => {
  if (stroke?.id !== e.pointerId) return;
  const s = stroke;
  stroke = null;
  if (game.guide) { if (!s.moved) tap(s.first); return; }
  if (s.moved) { store(); lookForHidden(); }
  else tap(s.first);
});
$('board').addEventListener('pointercancel', () => { stroke = null; });
$('board').addEventListener('click', (e) => {
  const c = e.target.closest('.cell');
  if (c && !e.detail && !busy && game) tap(Number(c.dataset.c)); // from the keyboard
});
$('board').addEventListener('keydown', (e) => {
  const c = Number(document.activeElement.dataset.c), n = game.table.n;
  const to = { ArrowLeft: c % n ? c - 1 : c, ArrowRight: c % n < n - 1 ? c + 1 : c, ArrowUp: c - n, ArrowDown: c + n }[e.key];
  if (to === undefined) return;
  e.preventDefault();
  if (to >= 0 && to < n * n) $('board').children[to].focus();
});

// ---------- hints ----------

const list = (a) => (a.length < 2 ? a.join('') : `${a.slice(0, -1).join(', ')} og ${a.at(-1)}`);
const big = (s) => s[0].toUpperCase() + s.slice(1);
const nameOf = (u) => (u.kind === 'cloth' ? `den ${CLOTHS[u.i].name} dug` : `${u.kind === 'row' ? 'række' : 'kolonne'} ${u.i + 1}`);
function group(us) {
  if (us.length === 1) return nameOf(us[0]);
  if (us[0].kind === 'cloth') return `den ${list(us.map((u) => CLOTHS[u.i].name))} dug`;
  return `${us[0].kind === 'row' ? 'række' : 'kolonne'} ${list(us.map((u) => u.i + 1))}`;
}
const at = (us) => `${us[0].kind === 'cloth' ? 'på' : 'i'} ${group(us)}`;

function explain(h) {
  if (h.kind === 'wrongCup') return h.clear.length > 1 ? 'Disse kopper står ikke rigtigt.' : 'Denne kop står ikke rigtigt.';
  if (h.kind === 'wrongCross') return h.clear.length > 1 ? 'Her har du krydset steder af, hvor der skal stå en kop.' : 'Her har du et kryds, hvor der skal stå en kop.';
  if (h.kind === 'single') return `Der er kun ét sted tilbage ${at(h.from)}. Dér står koppen.`;
  if (h.kind === 'touch') {
    const [one] = h.from, many = h.cross.length > 1;
    return `${big(nameOf(one))} har kun ${h.left} felter tilbage. ${many ? 'De markerede felter' : 'Det markerede felt'} rører ${h.left === 2 ? 'dem begge' : 'dem alle'}, så der kan ikke stå en kop.`;
  }
  // only on tables laid before the tables were made to do without it
  if (h.kind === 'trial') return `Stod der en kop her, var der ikke plads til en ${at(h.from)}.`;
  const rest = `Så kan der ikke stå en kop på ${h.cross.length > 1 ? 'de markerede felter' : 'det markerede felt'}.`;
  if (h.from.length === 1) return `Koppen ${at(h.from)} skal stå ${at(h.to)}. ${rest}`;
  return `${big(group(h.from))} har kun plads ${at(h.to)}. De tager ${h.to.length === 2 ? 'begge' : 'alle'} kopper dér. ${rest}`;
}

function tip() {
  if (busy || !game) return;
  Sound.unlock();
  const h = hint(game.table, game.marks);
  if (!h) return;
  shown = h;
  game.helped = true;
  showTime();
  store();
  draw();
  const act = h.place !== undefined ? 'Skænk op' : h.clear ? 'Fjern' : h.cross.length > 1 ? 'Sæt kryds' : 'Sæt krydset';
  say(explain(h), act, () => {
    if (h.place === undefined) remember();
    if (h.place !== undefined) { game.marks[h.place] = CUP; pour(h.place, true); }
    else for (const c of h.cross || h.clear) game.marks[c] = h.clear ? EMPTY : CROSS;
    Sound.play(h.place !== undefined ? 'cup' : h.clear ? 'lift' : 'cross');
    changed();
  });
}

// ---------- the table is laid ----------

// The time beside the record, as two bars: the shorter, the better.
function showRecord(where, ms, before, valid) {
  const beat = valid && before !== null && ms < before, first = valid && before === null;
  $('wonT').textContent = beat ? 'Ny rekord!' : 'Der er kaffe til alle!';
  $('won').classList.toggle('beat', beat);
  $('record').hidden = !valid;
  if (!valid) return;
  const most = Math.max(ms, before ?? 0), gap = Math.max(1, Math.round(Math.abs(ms - before) / 1000)) * 1000;
  const bar = (label, t, cls) => `<div class="bar ${cls}"><span>${label}</span><i><b style="width:${Math.max(4, (t / most) * 100)}%"></b></i><span>${short(t)}</span></div>`;
  $('record').innerHTML = first
    ? `<p><strong>${short(ms)}</strong> er din første rekord ${where}. Den skal du slå næste gang.</p>`
    : bar('Nu', ms, 'now') + bar(beat ? 'Før' : 'Rekord', before, '')
      + `<p>${beat ? `${clock(gap)} hurtigere end før ${where}` : ms === before ? 'Præcis din rekord' : `${clock(gap)} fra din rekord ${where}`}</p>`;
}

// All the cups hop, and then what comes next.
function celebrate(table, then) {
  const board = $('board');
  table.cups.forEach((c, i) => board.children[c].style.setProperty('--d', `${i * 0.13}s`));
  board.classList.add('party');
  Sound.play('won');
  $('undo').disabled = true;
  setTimeout(() => { busy = false; then(); }, 2400);
}

function win() {
  if (game.round) return winRoundTable();
  tick();
  busy = true;
  since = 0;
  const { table, ms, daily, lives, again } = game, { level } = table, { stats } = save, mine = stats[level], records = recordsFor(game), flawless = lives === LIVES;
  const china = Math.floor(Math.random() * CHINA.length), before = records.best, valid = counts(game), record = valid && (before === null || ms < before);
  mine.won++;
  if (flawless) mine.flawless++;
  if (record) records.best = ms;
  if (daily) Object.assign(records, { last: daily, ms });
  stats.cups++;
  if (daily && stats.daily.last !== daily) {
    const d = stats.daily;
    d.streak = d.last === dayName(1) ? d.streak + 1 : 1;
    d.best = Math.max(d.best, d.streak);
    d.last = daily;
  }
  save.game = game = null;
  store();
  say('');
  celebrate(table, () => {
    $('won').querySelector('.cup').style.setProperty('--china', CHINA[china]);
    showRecord(daily ? `i dagens kaffepause, ${NAMES[level].toLowerCase()}` : `på ${NAMES[level]}`, ms, before, valid);
    if (record && before !== null) Sound.play('record');
    const days = daily ? streak() : 0;
    $('wonText').textContent = [!valid && `Bordet tog ${clock(ms)} ${again ? 'Et nyt forsøg på samme bord tæller ikke som rekord.' : 'Med tip tæller tiden ikke som rekord.'}`, flawless && 'Du spildte ikke en dråbe.', days > 1 && `Du har klaret dagens kaffepause ${days} dage i træk.`].filter(Boolean).join(' ');
    $('again').textContent = 'Næste bord';
    $('again').onclick = () => { $('won').close(); start(level); };
    $('won').showModal();
    Ads.showBanner();
  });
}

// ---------- the coffee round ----------

// Five tables in a row with one set of hearts and one clock. The hearts left and the time so far
// travel with the game, so a round can be put away and taken up like any other table.
const startRound = (level = save.level) => start(roundLevel(level, 0), false, 0, { at: 0, ms: 0, helped: false });
const heartsLeft = (n) => (n === 1 ? 'ét hjerte' : `${n} hjerter`);

function winRoundTable() {
  tick();
  busy = true;
  since = 0;
  const { table, lives, round, helped } = game, ms = spent(game), next = round.at + 1, valid = counts(game);
  if (next < TABLES) {
    say('');
    celebrate(table, () => {
      game = save.game = fresh(makeTable(1 + Math.floor(Math.random() * 1e6), roundLevel(table.level, next)), '');
      Object.assign(game, { lives, round: { at: next, ms, helped: round.helped || helped } });
      store();
      ask(`${next} af ${TABLES} borde klaret`, `Du har ${heartsLeft(lives)} tilbage, og uret står stille på ${short(ms)}.`, 'Næste bord', play, 'Hold pause på forsiden', home);
    });
    return;
  }
  const mine = recordsFor(game), before = mine.best, record = valid && (before === null || ms < before), flawless = lives === LIVES;
  const china = flawless ? GOLD : CHINA[Math.floor(Math.random() * CHINA.length)];
  mine.won++;
  if (flawless) mine.flawless++;
  if (record) mine.best = ms;
  save.game = game = null;
  store();
  say('');
  celebrate(table, () => {
    $('won').querySelector('.cup').style.setProperty('--china', china);
    showRecord(`ved kaffebordet på ${NAMES[table.level]}`, ms, before, valid);
    if ($('wonT').textContent !== 'Ny rekord!') $('wonT').textContent = 'Hele kaffebordet er klaret!';
    if (record && before !== null) Sound.play('record');
    $('wonText').textContent = [!valid && `Kaffebordet tog ${clock(ms)} Med tip tæller tiden ikke som rekord.`, flawless ? 'Du spildte ikke en dråbe ved fem borde. Det giver en guldkop!' : `Du havde ${heartsLeft(lives)} tilbage.`].filter(Boolean).join(' ');
    $('again').textContent = 'Et kaffebord til';
    $('again').onclick = () => { $('won').close(); startRound(table.level); };
    $('won').showModal();
    Ads.showBanner();
  });
}

// The third spill ends the round, however far it got.
function endRound() {
  tick();
  busy = true;
  since = 0;
  const { at } = game.round, { level } = game.table, ms = spent(game);
  save.game = game = null;
  store();
  say('');
  setTimeout(() => {
    busy = false;
    ask('Kanden er tom', `Du hældte ved siden af tre gange. ${at ? `Du nåede ${at} af ${TABLES} borde på ${short(ms)}.` : 'Det første bord drillede.'}`, 'Prøv et nyt kaffebord', () => startRound(level), 'Til forsiden', home);
  }, 1800);
}
$('won').addEventListener('cancel', (e) => { e.preventDefault(); $('toHome').click(); });
$('won').addEventListener('close', () => {
  Ads.hideBanner();
  if (!game && !busy) home(); // closed by the phone's back key, without a choice
});

// ---------- rules ----------

const EXAMPLES = [
  ['Én kop i hver række og kolonne', [6, 6, 6, 6, 6, 6, 6, 6, 6], [4], [1, 3, 5, 7]],
  ['Én kop på hver dug', [1, 1, 3, 1, 1, 3, 3, 3, 3], [0], [1, 3, 4]],
  ['Kopper må ikke røre hinanden, heller ikke på skrå', [2, 2, 2, 2, 2, 2, 2, 2, 2], [4], [0, 1, 2, 3, 5, 6, 7, 8]],
];
$('examples').innerHTML = EXAMPLES.map(([text, cloth, cups, crosses]) => `<div><div class="mini">${cloth.map((_, c) =>
  `<div class="cell">${cups.includes(c) ? cupSvg() : crosses.includes(c) ? crossSvg() : ''}</div>`).join('')}${clothsSvg(3, cloth)}</div>${text}</div>`).join('');
function rules() {
  $('rules').showModal();
  tick();
  $('rules').scrollTop = 0;
}

// ---------- the practice table ----------

// Few read rules, so the first table is played hand in hand: one thing at a time, and only the square
// in question answers. The last cups the player finds alone. It is never saved and never counted.
const PRACTICE = { n: 6, cloth: [...'000222000222000422504433114443111443'].map(Number), cups: [4, 7, 15, 18, 29, 32], level: 'guide' };
const GUIDE = [
  { goal: [18], text: (dug) => `Der står én kop på hver dug. ${big(dug(5))} har kun ét felt, så dér må koppen stå. Tryk på feltet, og skænk.` },
  { read: true, text: () => 'Sådan! Der er kun én kop i hver række og kolonne, og kopper rører aldrig hinanden. Felterne, der ikke kan bruges mere, bliver krydset af.' },
  { goal: [33, 34, 35], cross: true, from: 1, text: (dug) => `${big(dug(1))} har kun plads i nederste række. Så kan der ikke stå andre kopper dér. Stryg hen over de tre felter, og kryds dem af.` },
  { goal: [29], from: 3, text: (dug) => `Nu har ${dug(3)} kun ét felt tilbage. Tryk på det.` },
  { free: true, text: () => 'Resten kan du selv. Find en dug, række eller kolonne med kun ét felt tilbage.' },
];
let stepNo = 0, after = null, afterText = '';

function guide(then, label) {
  if (busy) return;
  after = then;
  afterText = label;
  game = { ...fresh(PRACTICE, ''), guide: true };
  crossing = false;
  shown = null;
  $('home').hidden = true;
  $('game').hidden = false;
  $('game').classList.add('guide');
  $('title').textContent = 'Øvebord';
  layBoard();
  guideStep(0);
}

function leaveGuide() {
  $('game').classList.remove('guide');
  if (!game?.guide) return;
  game = save.game;
  shown = null;
}

function guideStep(i) {
  stepNo = i;
  const { goal, from, text, read } = GUIDE[i], cells = (k) => PRACTICE.cloth.flatMap((x, c) => (x === k && !blockers(c).length ? [c] : []));
  shown = goal ? { cross: goal, from: from === undefined ? [] : [{ cells: cells(from) }] } : null;
  draw();
  say(text((k) => `den ${CLOTHS[k].name} dug`), read && 'Videre', () => guideStep(i + 1));
}

function guideCross(c) {
  const { goal, cross } = GUIDE[stepNo];
  if (!cross || !goal.includes(c) || game.marks[c] === CROSS) return;
  game.marks[c] = CROSS;
  Sound.play('cross');
  draw();
  if (goal.every((x) => game.marks[x] === CROSS)) guideStep(stepNo + 1);
}

function guideTap(c) {
  const { goal, cross, free } = GUIDE[stepNo], { marks, table } = game;
  if (busy || marks[c] === CUP || marks[c] === SPILT || (!goal && !free)) return;
  if (cross && goal.includes(c)) return guideCross(c);
  if (goal && !goal.includes(c)) return shake(goal);
  if (free && (marks[c] === CROSS || blockers(c).length)) { Sound.play('no'); return shake(blockers(c)); }
  const hit = table.cups.includes(c);
  marks[c] = hit ? CUP : SPILT;
  Sound.play(hit ? 'pour' : 'spill');
  if (hit) Sound.play('cup');
  pour(c, hit);
  draw();
  if (!hit) return say('Ved siden af! I et rigtigt spil koster det et af dine tre hjerter. Se efter et sted, hvor der kun er ét felt tilbage.');
  if (!free) return guideStep(stepNo + 1);
  const left = table.n - cupsOnBoard().length;
  if (left) return say(`Flot! ${left === 1 ? 'Der mangler én kop' : `Der mangler ${left} kopper`}. Hvor er der nu kun ét felt tilbage?`);
  busy = true;
  say('Der er kaffe til alle!');
  table.cups.forEach((x, i) => $('board').children[x].style.setProperty('--d', `${i * 0.13}s`));
  $('board').classList.add('party');
  Sound.play('won');
  setTimeout(() => {
    busy = false;
    const go = after;
    taught();
    ask('Så kan du spillet!', 'Går du i stå, forklarer Tip det næste skridt. Knappen Kryds er god til felter, hvor der ikke kan stå en kop.', afterText, () => { leaveGuide(); go(); }, 'Til forsiden', home);
  }, 1900);
}

const taught = () => { save.taught = 2; store(); };
$('skip').onclick = () => { if (busy) return; const go = after; taught(); leaveGuide(); go(); };
$('practise').onclick = () => {
  $('rules').close();
  guide(() => (save.game ? play() : start('easy')), save.game ? 'Fortsæt dit bord' : 'Spil Let');
};

// ---------- menu ----------

function menu() {
  const { stats } = save;
  const time = (s) => `<td>${s.best === null ? '–' : short(s.best)}</td>`;
  $('stats').innerHTML = '<tr><th scope="col">Niveau</th><th scope="col">Enkelt bord</th><th scope="col">Kaffebord</th><th scope="col">Dagens</th></tr>'
    + LEVEL_IDS.map((l) => `<tr><th scope="row">${NAMES[l]}</th>${[stats[l], stats.rounds[l], stats.dailies[l]].map(time).join('')}</tr>`).join('');
  $('days').textContent = `Dagens kaffepause: ${streak()} dage i træk, bedst ${stats.daily.best}`;
  $('number').textContent = game ? `Bord nr. ${game.table.seed}, ${NAMES[game.table.level].toLowerCase()}` : '';
  for (const key of ['auto', 'weave', 'sound', 'music']) $(key).checked = save[key];
  if (!$('menu').open) {
    $('menu').showModal();
    tick();
    $('menu').scrollTop = 0;
  }
}
for (const key of ['auto', 'weave', 'sound', 'music']) $(key).onchange = () => {
  save[key] = $(key).checked;
  store();
  Sound.on = save.sound;
  Music.enabled = save.music;
  if (key === 'sound') Sound.play('cup');
  if (key === 'music') save.music ? Music.play() : Music.pause();
  if (key === 'weave' && game && !$('game').hidden) layBoard();
  if ((key === 'auto' || key === 'weave') && game && !$('game').hidden) draw();
};
$('reset').onclick = () => {
  $('menu').close();
  ask('Nulstil rekorder?', 'Alle dine rekorder forsvinder. Bordet, du er i gang med, bliver stående.', 'Ja, nulstil', () => {
    save.stats = blankStats();
    store();
    if (!$('home').hidden) home();
    menu();
  }, 'Nej, behold');
};

// ---------- buttons ----------

for (const b of document.querySelectorAll('[data-close]')) b.onclick = () => b.closest('dialog').close();
// a tap beside the rules or the menu puts them away
for (const d of [$('rules'), $('menu')]) d.addEventListener('click', (e) => {
  const box = d.getBoundingClientRect();
  if (e.target === d && (e.clientX < box.left || e.clientX > box.right || e.clientY < box.top || e.clientY > box.bottom)) d.close();
});
for (const b of document.querySelectorAll('[data-level]')) b.onclick = () => { save.level = b.dataset.level; store(); showGames(); };
$('one').onclick = () => start(save.level);
$('daily').onclick = () => (game?.daily === today() && game.table.level === save.level ? play() : start(save.level, true));
$('resume').onclick = play;
$('round').onclick = () => startRound();
$('how').onclick = rules;
$('howMenu').onclick = () => { $('menu').close(); rules(); };
$('menuHome').onclick = $('menuGame').onclick = () => { if (!busy) menu(); };
$('back').onclick = () => { if (!busy) home(); };
$('toHome').onclick = () => { $('won').close(); home(); };
$('hold').onclick = pause;
$('pauseHome').onclick = () => { $('pause').close(); home(); };
$('tip').onclick = tip;
$('undo').onclick = () => {
  if (busy || !game?.past.length) return;
  // only crosses can be undone: a cell that has been looked at stays known
  const now = game.marks.join('');
  while (game.past.length && game.marks.join('') === now) {
    const old = game.past.pop();
    game.marks = game.marks.map((m, c) => (m === CUP || m === SPILT ? m : Number(old[c]) === CROSS ? CROSS : EMPTY));
  }
  Sound.play('lift');
  changed();
};
$('mark').onclick = () => { if (busy) return; crossing = !crossing; if (game) draw(); };

// Sound may only start from a tap, and the music rests while the game is out of sight.
// It begins with the first table, not with the first touch, and softly.
document.addEventListener('pointerdown', () => { Sound.unlock(); if (visited) Music.play(); }, { capture: true });
document.addEventListener('visibilitychange', () => (document.hidden ? Music.pause() : visited && Music.play()));
Music.enabled = save.music;
Sound.on = save.sound;
home();
// ?bord=123&niveau=hard lays a given table, for bug reports
const asked = new URLSearchParams(location.search);
if (Number(asked.get('bord')) && NAMES[asked.get('niveau')]) start(asked.get('niveau'), false, Number(asked.get('bord')));

try {
  if (!/^(localhost|127\.|\[::1\])/.test(location.hostname)) navigator.serviceWorker?.register('sw.js').catch(() => {});
} catch { /* no offline copy where service workers are not allowed */ }
window.__cups = { get state() { return save; }, tap, Music, Sound };
