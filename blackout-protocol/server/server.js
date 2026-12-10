// HTTP static server + WebSocket transport around the authoritative Core.
// Profiles persist to data/profiles.json (debounced, atomic writes).
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { WebSocketServer } from 'ws';
import { Core } from '../shared/core.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PORT = +process.env.PORT || 8080;
const DATA = process.env.DATA_DIR || path.join(ROOT, 'data');
const TICK = 30;

// ---------------------------------------------------------------- store
class FileStore {
  constructor(file) {
    this.file = file; this.m = new Map();
    try { for (const p of JSON.parse(fs.readFileSync(file, 'utf8'))) this.m.set(p.token, p); } catch { }
    this.timer = null;
  }
  get(t) { const p = this.m.get(t); return p ? structuredClone(p) : null; }
  put(p) { this.m.set(p.token, structuredClone(p)); this.schedule(); }
  top(n) { return [...this.m.values()].sort((a, b) => b.xp - a.xp).slice(0, n); }
  schedule() { if (!this.timer) this.timer = setTimeout(() => this.flush(), 1500); }
  flush() {
    this.timer = null;
    fs.mkdirSync(path.dirname(this.file), { recursive: true });
    const tmp = this.file + '.tmp';
    fs.writeFileSync(tmp, JSON.stringify([...this.m.values()]));
    fs.renameSync(tmp, this.file);
  }
}

const store = new FileStore(path.join(DATA, 'profiles.json'));
const core = new Core({ store, now: () => performance.now() / 1000 });

// ---------------------------------------------------------------- static files
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml', '.ico': 'image/x-icon' };
const MOUNTS = [
  ['/shared/', path.join(ROOT, 'shared')],
  ['/vendor/jsm/', path.join(ROOT, 'node_modules/three/examples/jsm')],
  ['/vendor/three.module.js', path.join(ROOT, 'node_modules/three/build/three.module.js')],
  ['/vendor/three.core.js', path.join(ROOT, 'node_modules/three/build/three.core.js')],
  ['/', path.join(ROOT, 'client')],
];
function resolve(url) {
  const p = decodeURIComponent(url.split('?')[0]);
  for (const [prefix, dir] of MOUNTS) {
    if (prefix.endsWith('.js')) { if (p === prefix) return dir; continue; }
    if (!p.startsWith(prefix)) continue;
    const rel = p.slice(prefix.length) || 'index.html';
    const f = path.resolve(dir, rel);
    if (!f.startsWith(dir + path.sep) && f !== dir) return null; // no escaping the mount
    return f;
  }
  return null;
}
const server = http.createServer((req, res) => {
  if (req.method !== 'GET' && req.method !== 'HEAD') { res.writeHead(405); return res.end(); }
  if (req.url === '/health') { res.writeHead(200, { 'content-type': 'application/json' }); return res.end(JSON.stringify({ ok: true, rooms: core.rooms.size, clients: core.clients.size })); }
  const f = resolve(req.url);
  if (!f) { res.writeHead(404); return res.end('Not found'); }
  fs.stat(f, (err, st) => {
    if (err || !st.isFile()) { res.writeHead(404); return res.end('Not found'); }
    res.writeHead(200, { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream', 'content-length': st.size, 'cache-control': 'no-cache' });
    if (req.method === 'HEAD') return res.end();
    fs.createReadStream(f).pipe(res);
  });
});

// ---------------------------------------------------------------- websocket
const wss = new WebSocketServer({ server, path: '/ws', maxPayload: 16 * 1024 });
wss.on('connection', ws => {
  const cid = core.connect(m => { if (ws.readyState === 1) ws.send(JSON.stringify(m)); });
  let tokens = 60, last = Date.now();
  ws.on('message', data => {
    // flood guard: ~120 messages/s sustained
    const now = Date.now(); tokens = Math.min(240, tokens + (now - last) * 0.12); last = now;
    if (--tokens < 0) return;
    let m; try { m = JSON.parse(data); } catch { return; }
    try { core.message(cid, m); } catch (e) { console.error('message failed', e); }
  });
  ws.on('close', () => core.disconnect(cid));
  ws.on('error', () => { });
});

let prev = performance.now();
setInterval(() => {
  const t = performance.now();
  let el = Math.min(0.5, (t - prev) / 1000); prev = t;
  while (el > 1e-4) { const d = Math.min(0.05, el); core.tick(d); el -= d; }
}, 1000 / TICK);

const shutdown = () => { try { store.flush(); } catch { } process.exit(0); };
process.on('SIGINT', shutdown); process.on('SIGTERM', shutdown);

server.listen(PORT, () => console.log(`Blackout Protocol server on http://localhost:${PORT}`));
