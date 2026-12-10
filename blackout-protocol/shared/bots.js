// Server-side AI for empty seats and for players who drop mid-round.
// Bots produce the same input a human client would, plus an explicit
// interaction target that the match validates with the same rules.
import { FH, CELL, RULES, ABILITIES } from './constants.js';
import { DX, DZ, C } from './world.js';
import { exitSpot, lockerFront } from './interact.js';
import { rng } from './rng.js';

const IDLE = { mx: 0, mz: 0, run: false, jump: false, crouch: false };

export class BotBrain {
  constructor(pid, seed) {
    this.pid = pid; this.r = rng(seed || pid);
    this.path = null; this.goal = null; this.goalKey = ''; this.thinkAt = 0; this.losAt = 0;
    this.lastPos = null; this.progT = 0; this.stuck = 0; this.mem = { seen: new Map() };
    this.lockerUntil = 0; this.wanderAt = 0;
    this.skill = 0.75 + this.r() * 0.25;
  }

  // ---------- path following ----------
  setGoal(match, node, key, opts) {
    if (key === this.goalKey && this.path && this.path.length) return;
    const e = match.ents.get(this.pid);
    const from = match.nav.nodeOf(e.x, e.y + 0.1, e.z);
    this.path = match.nav.path(from, node, e.role, { exitsOpen: match.exits.map(x => x.open), ...opts });
    this.goalKey = key; this.goal = node;
  }
  follow(match, e, now, run = true) {
    const inp = { ...IDLE, yaw: e.yaw, run };
    if (!this.path || !this.path.length) return inp;
    const nav = match.nav;
    let step = this.path[0], p = nav.pos(step.n);
    let d = Math.hypot(p.x - e.x, p.z - e.z);
    if (d < 0.6 && Math.abs(p.y - e.y) < 1.8) { this.path.shift(); if (!this.path.length) return inp; step = this.path[0]; p = nav.pos(step.n); d = Math.hypot(p.x - e.x, p.z - e.z); }
    // look ahead one node when the corner is clear, for smoother movement
    let tx = p.x, tz = p.z;
    if (this.path.length > 1 && step.kind === 'walk' && this.path[1].kind === 'walk' && d < 1.6) {
      const q = nav.pos(this.path[1].n);
      if (Math.abs(q.y - e.y) < 0.6 && match.world.los(e.x, e.y + 0.5, e.z, q.x, q.y + 0.5, q.z, 0.4)) { tx = q.x; tz = q.z; }
    }
    const dx = tx - e.x, dz = tz - e.z;
    inp.yaw = Math.atan2(-dx, -dz); inp.mz = 1;
    if (step.kind === 'door' && step.ref && !match.world.doorOpen[step.ref.id]) {
      const dd = Math.hypot(step.ref.x - e.x, step.ref.z - e.z);
      if (dd < 1.8) { inp.use = { kind: 'door', id: step.ref.id }; inp.mz = 0; }
    }
    if (step.kind === 'window' && step.ref) {
      const dd = Math.hypot(step.ref.x - e.x, step.ref.z - e.z);
      if (dd < 1.45) inp.use = { kind: 'vault', id: step.ref.id };
    }
    if (step.kind === 'vent' || step.kind === 'duct') inp.crouch = true;
    // stuck detection
    if (!this.lastPos || Math.hypot(e.x - this.lastPos[0], e.z - this.lastPos[1]) > 0.4) { this.lastPos = [e.x, e.z]; this.progT = now; }
    else if (now - this.progT > 1.3) {
      this.progT = now; this.stuck++;
      inp.jump = true; this.goalKey = ''; // force repath
      if (this.stuck > 3) { this.path = null; this.stuck = 0; }
    }
    return inp;
  }
  nodeAt(match, x, y, z) { return match.nav.nodeOf(x, y + 0.1, z); }
  sees(match, e, o, range) {
    const d = Math.hypot(o.x - e.x, o.z - e.z);
    if (d > range || Math.abs(o.y - e.y) > 3.2) return false;
    return match.world.los(e.x, e.y + (e.role === 'h' ? 2.2 : 1.5), e.z, o.x, o.y + 1.1, o.z);
  }

  think(match, now) {
    const e = match.ents.get(this.pid);
    if (!e) return { ...IDLE, yaw: 0 };
    return e.role === 'h' ? this.hunterThink(match, e, now) : this.survivorThink(match, e, now);
  }

  // ---------- survivor ----------
  survivorThink(match, e, now) {
    const idle = { ...IDLE, yaw: e.yaw };
    if (!['free', 'work', 'locker'].includes(e.mode)) { this.path = null; return idle; }
    const h = match.hunter();
    const hd = h ? Math.hypot(h.x - e.x, h.z - e.z) : 99;
    const hunterActive = h && match.started && h.mode !== 'caged';
    if (now >= this.losAt) { this.losAt = now + 0.25; this.seen = hunterActive && (hd < 6 || this.sees(match, e, h, 20)); if (this.seen) this.lastThreat = now; }
    const threat = hunterActive && this.seen && hd < 16;
    if (e.mode === 'locker') {
      if (now > this.lockerUntil && now - (this.lastThreat || 0) > 4) return { ...idle, ap: true };
      return idle;
    }
    if (e.mode === 'work') {
      const stay = !threat || (hd > 10 && e.job?.kind === 'exit') || (e.job?.kind === 'hack' && hd > 12 && this.r() < 0.5);
      if (stay) return idle;
      this.goalKey = ''; // drop out of work and run
      return { ...idle, mz: 1, yaw: Math.atan2((h.x - e.x), (h.z - e.z)), run: true };
    }
    // free
    if (threat) {
      // hide if a locker is right here and the hunter cannot see us yet
      if (hd > 7 && !this.sees(match, h, e, 30)) {
        const near = this.nearestLocker(match, e, 4);
        if (near != null && !match.lockerOcc.has(near)) {
          const fr = lockerFront(match.world.lockers[near]);
          if (Math.hypot(fr.x - e.x, fr.z - e.z) < 1.0) { this.lockerUntil = now + 6 + this.r() * 8; return { ...idle, use: { kind: 'locker', id: near } }; }
          this.setGoal(match, this.nodeAt(match, fr.x, match.world.lockers[near].f * FH, fr.z), 'locker' + near);
          return this.follow(match, e, now);
        }
      }
      if (now >= this.thinkAt || this.goalKey.slice(0, 4) !== 'flee') {
        this.thinkAt = now + 1.2;
        const goal = this.fleeNode(match, e, h);
        if (goal != null) { this.goalKey = ''; this.setGoal(match, goal, 'flee' + goal, { avoid: { x: h.x, z: h.z, r: 10 } }); }
      }
      return this.follow(match, e, now);
    }
    if (now >= this.thinkAt) {
      this.thinkAt = now + 0.5;
      this.pickSurvivorGoal(match, e, h, now);
    }
    // act on arrival
    const g = this.task;
    if (g) {
      if (g.kind === 'hack') {
        const c = match.world.comps[g.id];
        if (Math.hypot(c.hx - e.x, c.hz - e.z) < 1.2 && Math.abs(e.y - c.f * FH) < 1) return { ...idle, use: { kind: 'hack', id: g.id } };
      } else if (g.kind === 'rescue') {
        const p = match.world.pods[g.id];
        const dp = Math.hypot(p.x - e.x, p.z - e.z), level = Math.abs(p.f * FH - e.y) < 1.5;
        if (match.pods[g.id].occ == null) this.task = null;
        else if (dp < RULES.podRange - 0.2 && level) return { ...idle, use: { kind: 'rescue', id: g.id } };
        else if (dp < 4.6 && level) return { ...idle, yaw: Math.atan2(-(p.x - e.x), -(p.z - e.z)), mz: 1, run: true };
      } else if (g.kind === 'exit') {
        const s = exitSpot(match.world, match.world.exits[g.id]);
        if (Math.hypot(s.x - e.x, s.z - e.z) < 1.6) return { ...idle, use: { kind: 'exit', id: g.id } };
      }
    }
    return this.follow(match, e, now);
  }
  pickSurvivorGoal(match, e, h, now) {
    const w = match.world;
    const openExit = match.exits.findIndex(x => x.open);
    if (openExit >= 0) {
      // head for the nearest open exit and run outside
      let best = null, bd = 1e9;
      match.exits.forEach((x, i) => { if (!x.open) return; const ex = w.exits[i]; const d = Math.hypot(ex.x - e.x, ex.z - e.z); if (d < bd) { bd = d; best = i; } });
      const ex = w.exits[best];
      const ox = ex.cx + DX[ex.dir] * 2 > w.W - 1 ? ex.cx + DX[ex.dir] : ex.cx + DX[ex.dir] * 2;
      const oz = ex.cz + DZ[ex.dir] * 2 > w.D - 1 || ex.cz + DZ[ex.dir] * 2 < 0 ? ex.cz + DZ[ex.dir] : ex.cz + DZ[ex.dir] * 2;
      const node = match.nav.id(0, Math.max(0, ox), Math.max(0, oz));
      this.task = { kind: 'escape' }; this.setGoal(match, node, 'escape' + best);
      return;
    }
    if (match.powered) {
      let best = null, bd = 1e9;
      match.exits.forEach((x, i) => { const s = exitSpot(w, w.exits[i]); let d = Math.hypot(s.x - e.x, s.z - e.z) + Math.abs(e.y) * 3; if (h && Math.hypot(s.x - h.x, s.z - h.z) < 10) d += 40; if (d < bd) { bd = d; best = i; } });
      const s = exitSpot(w, w.exits[best]);
      this.task = { kind: 'exit', id: best }; this.setGoal(match, this.nodeAt(match, s.x, 0, s.z), 'exit' + best);
      return;
    }
    // rescue a captured teammate if the hunter is not standing guard
    for (let i = 0; i < match.pods.length; i++) {
      const p = match.pods[i]; if (p.occ == null || p.clearAt) continue;
      const o = match.ents.get(p.occ); if (!o || o.mode !== 'pod') continue;
      const pw = w.pods[i];
      const guard = h ? Math.hypot(h.x - pw.x, h.z - pw.z) : 99;
      const dist = Math.hypot(pw.x - e.x, pw.z - e.z) + Math.abs(pw.f * FH - e.y) * 3;
      if (guard > 13 && (o.hp < 75 || dist < 40)) {
        this.task = { kind: 'rescue', id: i };
        const tgt = this.podApproach(match, i, e);
        if (tgt != null) { this.setGoal(match, tgt, 'pod' + i); return; }
      }
    }
    // hack the best terminal, judged by real walking distance
    if (!this.distMap || now - this.distAt > 1.5) { this.distAt = now; this.distMap = match.nav.distances(match.nav.nodeOf(e.x, e.y + 0.3, e.z), 's'); }
    let best = null, bs = 1e9;
    for (const [id, c] of match.comps) {
      if (c.done) continue;
      const wc = w.comps[id];
      const nd = this.distMap[match.nav.nodeOf(wc.hx, wc.f * FH + 0.3, wc.hz)];
      let s = (Number.isFinite(nd) ? nd * CELL : Math.hypot(wc.hx - e.x, wc.hz - e.z) * 2 + 60) - c.prog * 25 + c.hackers.size * 6;
      if (h && match.started && Math.hypot(wc.x - h.x, wc.z - h.z) < 12 && Math.abs(wc.f * FH - h.y) < 2) s += 30;
      if (this.task?.kind === 'hack' && this.task.id === id) s -= 25; // stick with the current pick
      if (s < bs) { bs = s; best = id; }
    }
    if (best != null) {
      const wc = w.comps[best];
      this.task = { kind: 'hack', id: best };
      this.setGoal(match, this.nodeAt(match, wc.hx, wc.f * FH, wc.hz), 'comp' + best);
      return;
    }
    this.task = null;
  }
  podApproach(match, i, e) {
    const pw = match.world.pods[i];
    for (let d = 0; d < 4; d++) {
      const n = match.nav.nodeOf(pw.x + DX[d] * CELL, pw.f * FH + 0.1, pw.z + DZ[d] * CELL);
      if (n >= 0 && match.nav.adj[n].length) return n;
    }
    return null;
  }
  nearestLocker(match, e, r) {
    let best = null, bd = r;
    match.world.lockers.forEach((l, i) => { if (Math.abs(l.f * FH - e.y) > 1) return; const fr = lockerFront(l); const d = Math.hypot(fr.x - e.x, fr.z - e.z); if (d < bd) { bd = d; best = i; } });
    return best;
  }
  fleeNode(match, e, h) {
    const nav = match.nav, w = match.world;
    let best = null, bs = -1e9;
    const here = nav.nodeOf(e.x, e.y + 0.1, e.z); if (here < 0) return null;
    // sample nearby reachable cells (BFS ring) and pick the one farthest from the hunter
    const seen = new Set([here]), q = [[here, 0]];
    while (q.length) {
      const [n, dd] = q.shift();
      if (dd > 9) continue;
      const p = nav.pos(n);
      const s = Math.hypot(p.x - h.x, p.z - h.z) * 1.0 - Math.abs(p.y - h.y) * -1.5 + this.r() * 3 - dd * 0.4;
      if (dd >= 3 && s > bs) { bs = s; best = n; }
      for (const ed of nav.adj[n]) {
        if (seen.has(ed.to)) continue;
        if (ed.kind === 'exit' && !match.exits[ed.ref]?.open) continue;
        seen.add(ed.to); q.push([ed.to, dd + 1]);
      }
    }
    return best;
  }

  // ---------- hunter ----------
  hunterThink(match, e, now) {
    const idle = { ...IDLE, yaw: e.yaw };
    if (e.mode !== 'free') { return idle; }
    const w = match.world;
    const inp0 = {};
    // carry to a cradle
    if (e.carry != null) {
      let best = null, bd = 1e9;
      match.pods.forEach((p, i) => { if (p.occ != null) return; const pw = w.pods[i]; const d = Math.hypot(pw.x - e.x, pw.z - e.z) + Math.abs(pw.f * FH - e.y) * 6; if (d < bd) { bd = d; best = i; } });
      if (best == null) return idle;
      const pw = w.pods[best];
      const dp = Math.hypot(pw.x - e.x, pw.z - e.z), level = Math.abs(pw.f * FH - e.y) < 1.5;
      if (dp < RULES.podRange - 0.1 && level) return { ...idle, use: { kind: 'place', id: best } };
      if (dp < 4.6 && level) return { ...idle, yaw: Math.atan2(-(pw.x - e.x), -(pw.z - e.z)), mz: 1, run: true };
      const tgt = this.podApproach(match, best, e);
      this.setGoal(match, tgt, 'cradle' + best);
      return this.follow(match, e, now);
    }
    // bind a downed survivor
    for (const sid of match.survivorIds) {
      const s = match.ents.get(sid);
      if (s.mode !== 'downed') continue;
      const d = Math.hypot(s.x - e.x, s.z - e.z);
      if (d < 2.4 && Math.abs(s.y - e.y) < 1.5) return { ...idle, use: { kind: 'pickup', id: sid } };
      if (d < 30) { this.setGoal(match, this.nodeAt(match, s.x, s.y, s.z), 'down' + sid + Math.floor(s.x) + Math.floor(s.z)); return this.follow(match, e, now); }
    }
    // perception
    const seer = e.abil.name === 'seer' && now < e.abil.until;
    if (now >= this.losAt) {
      this.losAt = now + 0.3;
      for (const sid of match.survivorIds) {
        const s = match.ents.get(sid);
        if (!['free', 'work', 'vault'].includes(s.mode)) continue;
        const loud = s.mode === 'work' || Math.hypot(s.vx, s.vz) > 5.5; // running and hacking are noisy
        const hearR = loud ? 16 : 6;
        if (seer || this.sees(match, e, s, 32) || Math.hypot(s.x - e.x, s.z - e.z) < hearR) this.mem.seen.set(sid, { x: s.x, y: s.y, z: s.z, t: now });
      }
    }
    let target = null, td = 1e9;
    for (const [sid, m] of this.mem.seen) {
      const s = match.ents.get(sid);
      if (!s || !['free', 'work', 'vault', 'locker'].includes(s.mode) || now - m.t > 7) { this.mem.seen.delete(sid); continue; }
      if (now < s.shield) continue;
      const d = Math.hypot(m.x - e.x, m.z - e.z) + (now - m.t) * 3;
      if (d < td) { td = d; target = sid; }
    }
    if (target != null) {
      const m = this.mem.seen.get(target), s = match.ents.get(target);
      const fresh = now - m.t < 0.4;
      const d = Math.hypot(s.x - e.x, s.z - e.z);
      // abilities
      if (now >= e.abil.cd) {
        if (e.abil.name === 'runner' && fresh && d > 5 && d < 22) inp0.b = true;
        if (e.abil.name === 'stalker' && d > 10) inp0.b = true;
      }
      if (fresh && d < 7 && Math.abs(s.y - e.y) < 1.5 && match.world.los(e.x, e.y + 1.2, e.z, s.x, s.y + 1, s.z, 0.3)) {
        const dx = s.x - e.x, dz = s.z - e.z;
        const yaw = Math.atan2(-dx, -dz);
        const ang = Math.abs(((yaw - e.yaw + Math.PI * 3) % (Math.PI * 2)) - Math.PI);
        const out = { ...idle, ...inp0, yaw, mz: d > 1.2 ? 1 : 0, run: true };
        if (d < 2.6 && ang < 0.5 && this.r() < this.skill) out.k = true;
        return out;
      }
      if (!fresh && d < 3 && s.mode === 'locker') return { ...idle, use: { kind: 'search', id: s.lockerId } };
      // lost them near lockers: search the closest
      if (!fresh && Math.hypot(m.x - e.x, m.z - e.z) < 2) {
        const l = this.nearestLocker(match, e, 3.5);
        if (l != null && !this.searched?.has(l)) { (this.searched ||= new Set()).add(l); return { ...idle, use: { kind: 'search', id: l } }; }
        this.mem.seen.delete(target);
      }
      this.setGoal(match, this.nodeAt(match, m.x, m.y, m.z), 'chase' + target + Math.floor(m.x / 3) + Math.floor(m.z / 3));
      return { ...this.follow(match, e, now), ...inp0 };
    }
    this.searched?.clear();
    // alarms from failed skill checks
    const al = match.alarms[match.alarms.length - 1];
    if (al) {
      const c = w.comps[al.c];
      this.setGoal(match, this.nodeAt(match, c.hx, c.f * FH, c.hz), 'alarm' + al.c);
      return this.follow(match, e, now);
    }
    if (now >= e.abil.cd && e.abil.name === 'seer' && match.started) inp0.b = true;
    // patrol: terminals with progress, occupied cradles, random rooms
    if (now >= this.wanderAt || !this.path || !this.path.length) {
      this.wanderAt = now + 8 + this.r() * 8;
      const opts = [];
      for (const [id, c] of match.comps) if (!c.done) { const wc = w.comps[id]; opts.push({ n: this.nodeAt(match, wc.hx, wc.f * FH, wc.hz), wgt: 1 + c.prog * 3 + c.hackers.size * 4 }); }
      match.pods.forEach((p, i) => { if (p.occ != null) { const n = this.podApproach(match, i, e); if (n != null) opts.push({ n, wgt: 2 }); } });
      if (match.powered) w.exits.forEach((ex, i) => { const s = exitSpot(w, ex); opts.push({ n: this.nodeAt(match, s.x, 0, s.z), wgt: 3 + match.exits[i].prog * 6 }); });
      if (!opts.length || this.r() < 0.25) { const rm = w.rooms[Math.floor(this.r() * w.rooms.length)]; opts.push({ n: match.nav.id(rm.f, rm.x + (rm.w >> 1), rm.z + (rm.d >> 1)), wgt: 2 }); }
      let tot = opts.reduce((a, o) => a + o.wgt, 0), pick = this.r() * tot, ch = opts[0];
      for (const o of opts) { pick -= o.wgt; if (pick <= 0) { ch = o; break; } }
      this.goalKey = ''; this.setGoal(match, ch.n, 'patrol' + ch.n);
    }
    const out = this.follow(match, e, now, true);
    return { ...out, ...inp0 };
  }

  // ---------- lobby ----------
  lobbyThink(e, world, now) {
    if (now >= this.wanderAt) {
      this.wanderAt = now + 3 + this.r() * 6;
      this.wt = this.r() < 0.5 ? null : { x: (4 + this.r() * 14) * CELL, z: (4 + this.r() * 10) * CELL };
    }
    if (!this.wt) return { ...IDLE, yaw: e.yaw };
    const dx = this.wt.x - e.x, dz = this.wt.z - e.z;
    if (Math.hypot(dx, dz) < 0.8) { this.wt = null; return { ...IDLE, yaw: e.yaw }; }
    return { ...IDLE, yaw: Math.atan2(-dx, -dz), mz: 1, run: false };
  }
}
