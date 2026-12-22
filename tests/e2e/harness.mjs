// Shared setup for the end-to-end tests: starts the game's own dev server on a free
// port and a headless Edge, and gives each test a fresh page with empty storage.
import { spawn } from 'node:child_process';
import net from 'node:net';
import { fileURLToPath } from 'node:url';
import { launchEdge, sleep } from '../../tools/edge.mjs';

export { sleep };
export const PHONE = { width: 390, height: 844, deviceScaleFactor: 1, mobile: true };

const root = fileURLToPath(new URL('../../', import.meta.url));

export async function startGame() {
  // a port that is free now, since the test files run side by side
  const port = await new Promise((r) => { const s = net.createServer().listen(0, () => { const { port } = s.address(); s.close(() => r(port)); }); });
  const server = spawn(process.execPath, ['tools/serve.mjs'], { cwd: root, env: { ...process.env, PORT: String(port) }, stdio: ['ignore', 'pipe', 'inherit'] });
  await new Promise((resolve, reject) => {
    server.stdout.on('data', (d) => String(d).includes('running at') && resolve());
    server.on('exit', (code) => reject(new Error(`dev server exited (${code})`)));
  });
  const base = `http://localhost:${port}/`;
  const { page, close } = await launchEdge();

  return {
    page,
    base,
    // Opens the game with clean storage, optionally seeded with a saved game (an object).
    async fresh(saved = null, query = '', view = PHONE) {
      await page.open(base + 'privacy.html', view);
      await page.eval(`localStorage.clear(); ${saved ? `localStorage.setItem('cups.v1', ${JSON.stringify(JSON.stringify(saved))});` : ''}`);
      page.errors.length = 0;
      await page.open(base + query, view);
      await sleep(300);
    },
    async reload() {
      await page.eval('window.dispatchEvent(new Event("pagehide"))');
      await page.open(base, PHONE);
      await sleep(300);
    },
    // Real presses, at the middle of a square.
    async at(c) {
      return page.eval(`const b = document.querySelectorAll('#board .cell')[${c}].getBoundingClientRect(); return { x: b.x + b.width / 2, y: b.y + b.height / 2 };`);
    },
    async mouse(type, p) {
      await page.cdp.send('Input.dispatchMouseEvent', { type, ...p, button: 'left', buttons: type === 'mouseReleased' ? 0 : 1, clickCount: 1 });
    },
    async tap(c) {
      const p = await this.at(c);
      await this.mouse('mousePressed', p);
      await this.mouse('mouseReleased', p);
    },
    async stroke(cells) {
      const ps = [];
      for (const c of cells) ps.push(await this.at(c));
      await this.mouse('mousePressed', ps[0]);
      for (const p of ps.slice(1)) await this.mouse('mouseMoved', p);
      await this.mouse('mouseReleased', ps.at(-1));
    },
    async stop() {
      await close();
      server.kill();
    },
  };
}

// Small DOM helpers that run inside the page. They act through the real buttons and
// the board's pointer events, the same way a player does.
export const DOM = `
  const $ = (s) => document.querySelector(s);
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const A = window.__cups;
  const game = () => A.state.game;
`;

// A save whose player has read the rules, so they do not open by themselves.
export const TAUGHT = { taught: 2 };
