// NautIQ online: player accounts, cloud saves and online head-to-head.
// Storage is Netlify Blobs (one store per kind). Passwords are salted scrypt hashes.
import { scryptSync, randomBytes, timingSafeEqual, createHash } from 'node:crypto';

// Accounts listed here get extra perks. 'cosmetics' unlocks every skin, hat, trail, accessory and title.
const GRANTS = { mayo: ['cosmetics'] };
const grantsFor = (u) => GRANTS[u] || [];

const DAY = 86400000;
const SESSION_DAYS = 120;
const DUEL_DAYS = 14;
const MAX_SAVE = 400_000; // bytes of JSON per account save
const CODE_ABC = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // no 0/O or 1/I

let storesP = null;
async function stores() {
  if (globalThis.__NQ_STORES__) return globalThis.__NQ_STORES__; // local tests
  if (!storesP) {
    storesP = import('@netlify/blobs').then(({ getStore }) => {
      const s = (name) => getStore({ name, consistency: 'strong' });
      return { users: s('nq-users'), sessions: s('nq-sessions'), saves: s('nq-saves'), duels: s('nq-duels') };
    });
  }
  return storesP;
}

const json = (body, status = 200) => Response.json(body, { status, headers: { 'cache-control': 'no-store' } });
const err = (code, status = 400) => json({ error: code }, status);
const now = () => Date.now();
const rand = (n) => randomBytes(n).toString('base64url');
const sha = (s) => createHash('sha256').update(s).digest('base64url');
const hashPw = (pw, salt) => scryptSync(pw, salt, 32).toString('base64url');
const same = (a, b) => { const x = Buffer.from(a), y = Buffer.from(b); return x.length === y.length && timingSafeEqual(x, y); };
const cleanUser = (u) => String(u ?? '').trim().toLowerCase();
const okUser = (u) => /^[a-z0-9_]{3,18}$/.test(u);
const okPass = (p) => typeof p === 'string' && p.length >= 6 && p.length <= 100;
const cleanName = (n) => String(n ?? '').replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, 18);
const recoveryCode = () => Array.from(randomBytes(12), (b) => CODE_ABC[b % 32]).join('').replace(/(.{4})(?=.)/g, '$1-');
const duelCode = () => Array.from(randomBytes(6), (b) => CODE_ABC[b % 32]).join('');

async function body(req) { try { return await req.json(); } catch { return {}; } }

async function newSession(S, user) {
  const token = rand(32);
  await S.sessions.setJSON(sha(token), { u: user, exp: now() + SESSION_DAYS * DAY });
  return token;
}
async function authed(S, req) {
  const h = req.headers.get('authorization') || '';
  const token = h.startsWith('Bearer ') ? h.slice(7) : '';
  if (!token || token.length > 100) return null;
  const s = await S.sessions.get(sha(token), { type: 'json' });
  if (!s || s.exp < now()) return null;
  return { user: s.u, key: sha(token) };
}

// ---------- accounts ----------
async function signup(S, b) {
  const u = cleanUser(b.user);
  if (!okUser(u)) return err('badUser');
  if (!okPass(b.pass)) return err('badPass');
  const salt = rand(16), code = recoveryCode(), rsalt = rand(16);
  const rec = { u, salt, h: hashPw(b.pass, salt), rsalt, rh: hashPw(code.replace(/-/g, ''), rsalt), created: now(), fails: 0, lockUntil: 0 };
  const w = await S.users.setJSON(u, rec, { onlyIfNew: true });
  if (w && w.modified === false) return err('taken', 409);
  return json({ user: u, token: await newSession(S, u), recovery: code });
}

async function checkLock(S, rec) {
  if (rec.lockUntil && rec.lockUntil > now()) return Math.ceil((rec.lockUntil - now()) / 60000);
  return 0;
}
async function noteFail(S, rec) {
  rec.fails = (rec.fails || 0) + 1;
  if (rec.fails >= 8) { rec.lockUntil = now() + 15 * 60000; rec.fails = 0; }
  await S.users.setJSON(rec.u, rec);
}

async function login(S, b) {
  const u = cleanUser(b.user);
  const rec = okUser(u) ? await S.users.get(u, { type: 'json' }) : null;
  if (!rec || typeof b.pass !== 'string') return err('badLogin', 401);
  const mins = await checkLock(S, rec);
  if (mins) return json({ error: 'locked', mins }, 429);
  if (!same(hashPw(b.pass.slice(0, 100), rec.salt), rec.h)) { await noteFail(S, rec); return err('badLogin', 401); }
  if (rec.fails) { rec.fails = 0; await S.users.setJSON(u, rec); }
  return json({ user: u, token: await newSession(S, u) });
}

async function recover(S, b) {
  const u = cleanUser(b.user);
  const rec = okUser(u) ? await S.users.get(u, { type: 'json' }) : null;
  if (!rec) return err('badRecovery', 401);
  const mins = await checkLock(S, rec);
  if (mins) return json({ error: 'locked', mins }, 429);
  const code = String(b.code ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (!same(hashPw(code, rec.rsalt), rec.rh)) { await noteFail(S, rec); return err('badRecovery', 401); }
  if (!okPass(b.pass)) return err('badPass');
  const fresh = recoveryCode();
  rec.salt = rand(16); rec.h = hashPw(b.pass, rec.salt);
  rec.rsalt = rand(16); rec.rh = hashPw(fresh.replace(/-/g, ''), rec.rsalt);
  rec.fails = 0; rec.lockUntil = 0;
  await S.users.setJSON(u, rec);
  return json({ user: u, token: await newSession(S, u), recovery: fresh });
}

// ---------- cloud save ----------
async function getSave(S, a) {
  const s = await S.saves.get(a.user, { type: 'json' });
  return json({ ...(s || { data: null, at: 0 }), grants: grantsFor(a.user) });
}
async function putSave(S, a, b) {
  const data = b.data;
  if (!data || typeof data !== 'object' || Array.isArray(data)) return err('badSave');
  const clean = {};
  for (const [k, v] of Object.entries(data)) {
    if (typeof k === 'string' && k.startsWith('nautiq-') && k.length <= 60 && typeof v === 'string') clean[k] = v;
  }
  const rec = { data: clean, at: now(), dev: String(b.dev ?? '').slice(0, 40) };
  if (JSON.stringify(rec).length > MAX_SAVE) return err('tooBig', 413);
  await S.saves.setJSON(a.user, rec);
  return json({ at: rec.at });
}

// ---------- online head-to-head ----------
// d/CODE holds the duel (fixed at creation). Each player has their own seat blob d/CODE/p1 … d/CODE/p10,
// so players never write the same blob. d/CODE/start marks when the host started a live room.
const MAXP = 10;
const SEATS = Array.from({ length: MAXP }, (_, i) => 'p' + (i + 1));
const seatView = (seat, p) => p && { seat, name: p.name, user: p.user || null, n: p.n || 0, pts: p.pts || 0, depth: p.depth || 0, pearls: p.pearls || 0, done: !!p.done, at: p.at || 0 };
const cleanCode = (c) => String(c ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '');

async function duelState(S, code) {
  const d = await S.duels.get('d/' + code, { type: 'json' });
  if (!d || d.exp < now()) return null;
  const [start, ...seats] = await Promise.all([S.duels.get('d/' + code + '/start', { type: 'json' }), ...SEATS.map((k) => S.duels.get('d/' + code + '/' + k, { type: 'json' }))]);
  return { d, start, seats };
}
const publicDuel = (code, st) => ({ code, kind: st.d.kind, ids: st.d.ids, topic: st.d.topic, ev: st.d.ev, created: st.d.created, max: MAXP,
  started: !!st.start || st.d.kind !== 'live', players: st.seats.map((p, i) => seatView(SEATS[i], p)).filter(Boolean) });

async function duelCreate(S, b, a) {
  const kind = b.kind === 'live' ? 'live' : 'challenge';
  const ids = Array.isArray(b.ids) ? b.ids.filter((x) => typeof x === 'string' && /^[A-Za-z0-9_]{1,12}$/.test(x)).slice(0, 7) : [];
  if (ids.length !== 7) return err('badDuel');
  const name = cleanName(b.name) || (a && a.user) || 'Player 1';
  for (let tries = 0; tries < 6; tries++) {
    const code = duelCode();
    const d = { kind, ids, topic: String(b.topic ?? '').slice(0, 60), ev: String(b.ev ?? '').slice(0, 20) || null, created: now(), exp: now() + DUEL_DAYS * DAY };
    const w = await S.duels.setJSON('d/' + code, d, { onlyIfNew: true });
    if (w && w.modified === false) continue;
    const key = rand(18);
    const p1 = { name, user: a ? a.user : null, kh: sha(key), at: now() };
    await S.duels.setJSON('d/' + code + '/p1', p1);
    return json({ code, seat: 'p1', key, duel: publicDuel(code, { d, start: null, seats: [p1] }) });
  }
  return err('busy', 503);
}

async function duelJoin(S, b, a) {
  const code = cleanCode(b.code);
  if (code.length !== 6) return err('noDuel', 404);
  const st = await duelState(S, code);
  if (!st) return err('noDuel', 404);
  if (st.d.kind === 'live' && st.start) return err('started', 409);
  const name = cleanName(b.name) || (a && a.user) || 'Player';
  const key = rand(18);
  const rec = { name, user: a ? a.user : null, kh: sha(key), at: now() };
  for (let i = 1; i < MAXP; i++) {
    if (st.seats[i]) continue;
    const w = await S.duels.setJSON('d/' + code + '/' + SEATS[i], rec, { onlyIfNew: true });
    if (w && w.modified === false) continue;
    st.seats[i] = rec;
    return json({ code, seat: SEATS[i], key, duel: publicDuel(code, st) });
  }
  return err('full', 409);
}

async function duelGet(S, code) {
  code = cleanCode(code);
  const st = code.length === 6 ? await duelState(S, code) : null;
  if (!st) return err('noDuel', 404);
  return json({ duel: publicDuel(code, st) });
}

async function seatOf(S, b) {
  const code = cleanCode(b.code);
  const seat = SEATS.includes(b.seat) ? b.seat : 'p1';
  const k = 'd/' + code + '/' + seat;
  const p = await S.duels.get(k, { type: 'json' });
  if (!p || typeof b.key !== 'string' || !same(sha(b.key), p.kh)) return null;
  return { code, seat, k, p };
}

async function duelStart(S, b) {
  const s = await seatOf(S, b);
  if (!s || s.seat !== 'p1') return err('notYours', 403);
  await S.duels.setJSON('d/' + s.code + '/start', { at: now() }, { onlyIfNew: true });
  return json({ ok: true });
}

async function duelProgress(S, b) {
  const s = await seatOf(S, b);
  if (!s) return err('notYours', 403);
  const p = s.p;
  if (p.done) return json({ ok: true });
  const num = (x, max) => Math.max(0, Math.min(max, Math.round(Number(x) || 0)));
  p.n = num(b.n, 7); p.pts = num(b.pts, 3e9); p.depth = num(b.depth, 13200); p.pearls = num(b.pearls, 7);
  p.done = !!b.done; p.at = now();
  await S.duels.setJSON(s.k, p);
  return json({ ok: true });
}

export default async (req) => {
  const S = await stores();
  const path = new URL(req.url).pathname.replace(/^\/api\/nq\/?/, '').replace(/\/$/, '');
  try {
    if (req.method === 'GET' && path === 'ping') return json({ ok: true });
    if (req.method === 'GET' && path.startsWith('duel/')) return duelGet(S, path.slice(5));
    if (req.method === 'GET' && path === 'me') {
      const a = await authed(S, req); return a ? json({ user: a.user, grants: grantsFor(a.user) }) : err('signedOut', 401);
    }
    if (req.method === 'GET' && path === 'save') {
      const a = await authed(S, req); return a ? getSave(S, a) : err('signedOut', 401);
    }
    if (req.method !== 'POST' && req.method !== 'PUT') return err('method', 405);
    const b = await body(req);
    switch (path) {
      case 'signup': return signup(S, b);
      case 'login': return login(S, b);
      case 'recover': return recover(S, b);
      case 'logout': { const a = await authed(S, req); if (a) await S.sessions.delete(a.key); return json({ ok: true }); }
      case 'save': { const a = await authed(S, req); return a ? putSave(S, a, b) : err('signedOut', 401); }
      case 'duel': return duelCreate(S, b, await authed(S, req));
      case 'join': return duelJoin(S, b, await authed(S, req));
      case 'progress': return duelProgress(S, b);
      case 'start': return duelStart(S, b);
      default: return err('notFound', 404);
    }
  } catch (e) {
    return err('server', 500);
  }
};

export const config = {
  path: '/api/nq/*',
  rateLimit: { windowLimit: 240, windowSize: 60, aggregateBy: ['ip', 'domain'] },
};
