// Headless full rounds: one autopilot "human" plus four bots, every map.
// node tests/sim.js [rounds]
import { Core } from '../shared/core.js';
import { MAPS } from '../shared/maps.js';

class MemStore { constructor() { this.m = new Map(); } get(t) { const p = this.m.get(t); return p ? JSON.parse(JSON.stringify(p)) : null; } put(p) { this.m.set(p.token, JSON.parse(JSON.stringify(p))); } top(n) { return [...this.m.values()].sort((a, b) => b.xp - a.xp).slice(0, n); } }

const rounds = +process.argv[2] || MAPS.length;
let clock = 0;
const store = new MemStore();
const core = new Core({ store, now: () => clock });
const inbox = [];
const cid = core.connect(m => inbox.push(m));
core.message(cid, { t: 'hello', name: 'Tester' });
const token = inbox.find(m => m.t === 'welcome').token;
core.message(cid, { t: 'create' });
const room = [...core.rooms.values()][0];
room.players.get(cid).auto = true;
room.settings.roundTime = 600;
const results = []; let errors = 0;
const counts = { compDone: 0, hit: 0, podded: 0, rescued: 0, eliminated: 0, escaped: 0, exitOpen: 0, vault: 0, door: 0, locker: 0, skillFail: 0, powered: 0 };
for (let r = 0; r < rounds; r++) {
  room.lastMap = null;
  // force a map per round
  const want = MAPS[r % MAPS.length].id;
  let guard = 0, ended = false;
  while (!ended && guard++ < 30 * 60 * 14) {
    if (room.phase === 'intermission' && !room.choices.includes(want)) room.choices[0] = want;
    if (room.phase === 'intermission') room.votes.set(cid, want);
    clock += 1 / 30;
    try { core.tick(1 / 30); } catch (e) { errors++; console.error(e); break; }
    for (const m of inbox.splice(0)) {
      if (m.t === 'start') core.message(cid, { t: 'ready', match: m.match });
      if (m.t === 'ev') for (const ev of m.list) if (counts[ev.e] !== undefined) counts[ev.e]++;
      if (m.t === 'end') { results.push(m.result); ended = true; }
    }
  }
  const res = results[results.length - 1];
  if (!ended) { console.log(`round ${r} on ${want}: DID NOT END (phase ${room.phase})`); errors++; continue; }
  console.log(`round ${r} ${res.map.padEnd(12)} ${res.winner.padEnd(9)} ${res.reason.padEnd(8)} ${String(res.dur).padStart(4)}s  ` + res.rows.map(x => `${x.role}:${x.outcome}`).join(' '));
  // wait for the lobby again
  let g2 = 0; while (room.phase !== 'lobby' && room.phase !== 'intermission' && g2++ < 30 * 30) { clock += 1 / 30; core.tick(1 / 30); inbox.length = 0; }
}
const prof = store.get(token);
console.log('events', JSON.stringify(counts));
console.log(`profile: xp ${prof.xp} shards ${prof.shards} matches ${prof.stats.matches} rewarded ${prof.rewarded.length}`);
const sw = results.filter(r => r.winner === 'survivors').length;
console.log(`survivor wins ${sw}/${results.length}`);
if (prof.stats.matches !== results.length) { console.log('FAIL: rewards not applied exactly once per match'); errors++; }
process.exit(errors ? 1 : 0);
