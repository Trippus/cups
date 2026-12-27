// Zero-dependency static server for local development.
// Listens on all interfaces so you can open the game on your iPhone over Wi-Fi.
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const port = Number(process.env.PORT) || 5185;
const types = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json',
  '.webmanifest': 'application/manifest+json',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.mp3': 'audio/mpeg',
};

http
  .createServer(async (req, res) => {
    let p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    if (p.endsWith('/')) p += 'index.html';
    const file = path.join(root, p);
    if (!file.startsWith(root) || p.split('/').some((s) => s.startsWith('.'))) {
      res.writeHead(404).end('Not found');
      return;
    }
    try {
      const data = await readFile(file);
      const head = { 'content-type': types[path.extname(file)] || 'application/octet-stream', 'cache-control': 'no-cache', 'accept-ranges': 'bytes' };
      // music is asked for in pieces, as from the real site
      const part = /^bytes=(\d+)-(\d*)$/.exec(req.headers.range || '');
      if (part && Number(part[1]) < data.length) {
        const from = Number(part[1]), to = Math.min(part[2] ? Number(part[2]) : Infinity, data.length - 1);
        res.writeHead(206, { ...head, 'content-range': `bytes ${from}-${to}/${data.length}`, 'content-length': to - from + 1 });
        res.end(data.subarray(from, to + 1));
        return;
      }
      res.writeHead(200, { ...head, 'content-length': data.length });
      res.end(data);
    } catch {
      res.writeHead(404).end('Not found');
    }
  })
  .listen(port, '0.0.0.0', () => {
    console.log(`Kaffepause running at http://localhost:${port}`);
    for (const nets of Object.values(os.networkInterfaces())) {
      for (const n of nets || []) if (n.family === 'IPv4' && !n.internal) console.log(`  on your phone: http://${n.address}:${port}`);
    }
  });
