// Renders the Google Play store graphics with headless Microsoft Edge:
// phone screenshots (1080×1920) and the feature graphic (1024×500).
// Usage: start the dev server (npm start), then: npm run shots
import { mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { withEdge } from './edge.mjs';

const BASE = process.env.BASE || 'http://localhost:5185/';
const out = fileURLToPath(new URL('../store/', import.meta.url));

const PHONE = { width: 360, height: 640, deviceScaleFactor: 3, mobile: true }; // → 1080×1920
const BANNER = { width: 1024, height: 500, deviceScaleFactor: 1, mobile: false };
const wait = (ms) => `await new Promise(r => setTimeout(r, ${ms}));`;

const STATS = JSON.stringify({
  taught: 2, level: 'medium',
  stats: {
    easy: { played: 14, won: 14, flawless: 11, best: 48000 },
    medium: { played: 22, won: 19, flawless: 9, best: 171000 },
    hard: { played: 9, won: 6, flawless: 2, best: 402000 },
    extra: { played: 3, won: 2, flawless: 0, best: 903000 },
    cups: 39, rounds: { easy: { played: 9, won: 7, flawless: 3, best: 251000 }, medium: { played: 6, won: 4, flawless: 1, best: 702000 }, hard: { played: 2, won: 1, flawless: 0, best: 2290000 }, extra: { played: 0, won: 0, flawless: 0, best: null } }, dailies: { easy: { last: '', ms: 0, best: 49000 }, medium: { last: '', ms: 0, best: 146000 }, hard: { last: '', ms: 0, best: 431000 }, extra: { last: '', ms: 0, best: null } }, daily: { last: '', streak: 0, best: 11 },
  },
});
// A table in progress: some cups found, a few crosses of the player's own.
const PLAY = `
  const A = window.__cups, $ = (s) => document.querySelector(s);
  ${wait(1500)}
  const g = A.state.game;
  for (const i of [1, 4, 6]) A.tap(g.table.cups[i]);
  $('#mark').click();
  [...document.querySelectorAll('#board .cell')].forEach((e, c) => { if (!e.dataset.look && !g.table.cups.includes(c) && c % 3 === 0) A.tap(c); });
  $('#mark').click();
  ${wait(500)}`;
const TABLE = BASE + '?bord=2024&niveau=medium';

const shots = [
  { file: 'screenshots/1-forside.png', view: PHONE, url: BASE, storage: STATS, setup: wait(900) },
  { file: 'screenshots/2-spil.png', view: PHONE, url: TABLE, storage: STATS, setup: PLAY },
  { file: 'screenshots/3-tip.png', view: PHONE, url: TABLE, storage: STATS, setup: PLAY + `$('#tip').click(); ${wait(400)}` },
  { file: 'screenshots/4-sejr.png', view: PHONE, url: TABLE, storage: STATS, setup: PLAY + `g.ms = 164000; for (const c of [...g.table.cups]) A.tap(c); ${wait(3200)}` },
  { file: 'screenshots/5-menu.png', view: PHONE, url: TABLE, storage: STATS, setup: PLAY + `$('#menuGame').click(); ${wait(500)}` },
  { file: 'feature-graphic-da.png', view: BANNER, url: BASE + 'store/feature-graphic.html', setup: wait(800) },
  { file: 'feature-graphic-en.png', view: BANNER, url: BASE + 'store/feature-graphic.html?lang=en', setup: wait(800) },
];

mkdirSync(out + 'screenshots', { recursive: true });
await withEdge(async (page) => {
  for (const shot of shots) {
    // Start every shot from a clean slate (optionally with saved stats). The storage is
    // prepared on a page without the game, so the game can't save over it on unload.
    await page.open(BASE + 'privacy.html', shot.view);
    const seed = shot.storage ? `localStorage.setItem('cups.v1', ${JSON.stringify(shot.storage)});` : '';
    await page.eval(`localStorage.clear(); ${seed}`);
    await page.open(shot.url, shot.view);
    await page.eval(shot.setup);
    writeFileSync(out + shot.file, await page.shot());
    console.log('store/' + shot.file);
  }
});
