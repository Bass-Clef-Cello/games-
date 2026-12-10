// One round on one map. Everything that decides the outcome lives here and
// runs only where the authority runs (the Node server, or the in-browser host
// in offline mode). Clients send intent; this decides what happened.
import { RULES, HUNTER, SURVIVOR, ABILITIES, FH, CELL, terminalsRequired, terminalsSpawned } from './constants.js';
import { buildMap } from './maps.js';
import { Nav } from './nav.js';
import { stepMove, newBody, unstick, bodyHeight } from './physics.js';
import { findInteraction, canUse, exitSpot, lockerFront } from './interact.js';
import { rng } from './rng.js';
import { C } from './world.js';

const navCache = new Map();
export function navFor(id) { if (!navCache.has(id)) navCache.set(id, new Nav(buildMap(id))); return navCache.get(id); }

let matchSeq = 1;

export class Match {
  constructor(room, mapId, players, now) {
    this.room = room; this.mapId = mapId; this.players = players;
    this.id = `${room.code}-${Date.now().toString(36)}-${matchSeq++}`;
    this.world = buildMap(mapId, true);
    this.nav = navFor(mapId);
    this.r = rng(this.id);
    this.t0 = now; this.roundEnd = 0; this.started = false;
    this.ents = new Map();     // pid -> body + game state
    this.stats = new Map();
    this.events = [];
    this.alarms = [];
    this.ended = false; this.result = null; this.rewarded = false;
    this.powered = false; this.hunterId = null; this.survivorIds = [];
    this.lockerOcc = new Map();
    this.scSeq = 1;
  }

  // ---------- setup ----------
  assignRoles(rot, pref) {
    const ids = this.players.map(p => p.id);
    let cand;
    if (pref && pref.mode === 'hunter' && ids.includes(pref.pid)) cand = [pref.pid];
    else {
      const pool = pref && pref.mode === 'survivor' && ids.length > 1 ? ids.filter(i => i !== pref.pid) : ids;
      const best = Math.max(...pool.map(i => rot.get(i) ?? 99));
      cand = pool.filter(i => (rot.get(i) ?? 99) === best);
    }
    this.hunterId = cand[Math.floor(Math.random() * cand.length)];
    this.survivorIds = ids.filter(i => i !== this.hunterId);
    for (const i of ids) rot.set(i, i === this.hunterId ? 0 : (rot.get(i) ?? 0) + 1);
    const n = this.survivorIds.length;
    this.required = terminalsRequired(n);
    // spawn terminals spread over the map (farthest-point sampling from a random start)
    const spots = this.world.comps.map(c => c.id);
    const pick = [spots[Math.floor(this.r() * spots.length)]];
    while (pick.length < Math.min(spots.length, terminalsSpawned(n))) {
      let best = -1, bd = -1;
      for (const s of spots) {
        if (pick.includes(s)) continue;
        const c = this.world.comps[s];
        const d = Math.min(...pick.map(p => { const o = this.world.comps[p]; return Math.hypot(o.x - c.x, o.z - c.z) + Math.abs(o.f - c.f) * 14; })) * (0.75 + this.r() * 0.5);
        if (d > bd) { bd = d; best = s; }
      }
      pick.push(best);
    }
    this.comps = new Map(pick.map(id => [id, { prog: 0, done: false, hackers: new Set(), err: 0 }]));
    this.pods = this.world.pods.map(() => ({ occ: null, clearAt: 0, since: 0 }));
    this.exits = this.world.exits.map(() => ({ prog: 0, open: false }));
    // bodies
    const sp = this.r.shuffle(this.world.spawnS.slice());
    this.survivorIds.forEach((id, k) => {
      const s = sp[k % sp.length];
      const b = newBody('s', s.x + (k >= sp.length ? 0.8 : 0), s.f * FH, s.z, this.r() * 6.28);
      b.y = this.world.groundAt(b.x, b.z, s.f * FH + 0.5);
      this.ents.set(id, Object.assign(b, { mode: 'frozen', hp: 100, shield: 0, job: null, carry: null, carriedBy: null, nextSc: 0, sc: null, chased: 0, timesCaught: 0 }));
      this.stats.set(id, { role: 's', hack: 0, rescues: 0, escaped: false, out: false, timesCaught: 0, skillHits: 0, skillMiss: 0 });
    });
    const h = this.world.spawnH;
    const hb = newBody('h', h.x, h.f * FH, h.z, 0);
    hb.y = this.world.groundAt(hb.x, hb.z, h.f * FH + 0.5);
    this.ents.set(this.hunterId, Object.assign(hb, { mode: 'frozen', carry: null, swingAt: 0, swingT: 0, busy: null,
      abil: { name: 'runner', cd: 0, until: 0 }, carryStart: 0 }));
    this.stats.set(this.hunterId, { role: 'h', captures: 0, elims: 0, hits: 0 });
  }
  hunter() { return this.ents.get(this.hunterId); }

  begin(now) { // head start: survivors move, hunter waits
    for (const id of this.survivorIds) this.ents.get(id).mode = 'free';
    this.hunter().mode = 'caged';
  }
  release(now) {
    const h = this.hunter(); if (h.mode === 'caged') h.mode = 'free';
    this.started = true; this.roundEnd = now + this.room.settings.roundTime;
    this.emit({ e: 'hunterReleased' });
  }
  emit(ev) { this.events.push(ev); }
  pickAbility(pid, name) {
    if (pid !== this.hunterId || !ABILITIES[name] || this.started) return false;
    this.hunter().abil.name = name; return true;
  }

  // shared state snapshot used by interaction rules
  view() {
    return { comps: this.comps, pods: this.pods, exits: this.exits, powered: this.powered, ents: this.ents };
  }

  // ---------- per-input processing ----------
  applyInput(pid, inp, dt, now) {
    const e = this.ents.get(pid); if (!e) return;
    const moving = Math.abs(inp.mx || 0) + Math.abs(inp.mz || 0) > 0.2;
    e.yaw = inp.yaw ?? e.yaw; e.pitch = inp.pitch ?? e.pitch;
    if (e.role === 'h') this.hunterPress(pid, e, inp, now);
    else if (inp.ap || inp.use) this.survivorPress(pid, e, inp.use, now);
    if (e.mode === 'work' && (moving || (inp.jump && !e.jumpHeld))) this.stopWork(pid, e);
    if (e.mode === 'free') {
      stepMove(e, inp, dt, this.world);
      if (e.role === 's' && this.world.isOut(e.x, e.y, e.z)) this.escape(pid, e);
    } else e.jumpHeld = !!inp.jump;
  }

  survivorPress(pid, e, use, now) {
    const st = this.view();
    let t = use ? (canUse(this.world, st, e, pid, use) ? use : null) : findInteraction(this.world, st, e, pid);
    if (!t) return;
    switch (t.kind) {
      case 'stop': this.stopWork(pid, e); break;
      case 'leaveLocker': this.leaveLocker(pid, e); break;
      case 'hack': { e.mode = 'work'; e.job = { kind: 'hack', id: t.id }; const c = this.world.comps[t.id];
        e.x = c.hx; e.z = c.hz; e.yaw = Math.atan2(c.hx - c.x, c.hz - c.z); e.vx = e.vz = 0;
        this.comps.get(t.id).hackers.add(pid); e.nextSc = now + 1.5 + this.r() * (RULES.skillMax - 2); this.emit({ e: 'hackStart', id: pid, c: t.id }); break; }
      case 'rescue': e.mode = 'work'; e.job = { kind: 'rescue', id: t.id, t: 0 }; e.vx = e.vz = 0; this.emit({ e: 'rescueStart', id: pid, p: t.id }); break;
      case 'exit': e.mode = 'work'; e.job = { kind: 'exit', id: t.id }; e.vx = e.vz = 0; this.emit({ e: 'exitWork', id: pid, x: t.id }); break;
      case 'locker': {
        if (this.lockerOcc.has(t.id)) { this.emit({ e: 'lockerFull', id: pid, l: t.id, to: pid }); break; }
        const l = this.world.lockers[t.id];
        this.lockerOcc.set(t.id, pid); e.mode = 'locker'; e.lockerId = t.id; e.x = l.x; e.z = l.z; e.yaw = l.yaw; e.vx = e.vz = 0; e.crouch = false;
        this.emit({ e: 'locker', id: pid, l: t.id, in: 1 }); break;
      }
      case 'vault': this.startVault(pid, e, t.id, now); break;
      case 'door': this.toggleDoor(pid, e, t.id); break;
    }
  }
  hunterPress(pid, e, inp, now) {
    if (inp.b) this.useAbility(pid, e, now);
    if (inp.k) this.swing(pid, e, now);
    if (!(inp.ap || inp.use) || e.mode !== 'free') return;
    const st = this.view();
    const t = inp.use ? (canUse(this.world, st, e, pid, inp.use) ? inp.use : null) : findInteraction(this.world, st, e, pid);
    if (!t) return;
    switch (t.kind) {
      case 'place': this.place(pid, e, t.id, now); break;
      case 'pickup': this.pickup(pid, e, t.id, now); break;
      case 'search': e.mode = 'busy'; e.busy = { until: now + 0.55, then: 'search', id: t.id }; e.vx = e.vz = 0; this.emit({ e: 'searching', id: pid, l: t.id }); break;
      case 'vault': this.startVault(pid, e, t.id, now); break;
      case 'door': {
        const stalk = e.abil.name === 'stalker' && now < e.abil.until;
        e.mode = 'busy'; e.busy = { until: now + (stalk ? 0.2 : HUNTER.doorTime), then: 'door', id: t.id }; e.vx = e.vz = 0; break;
      }
    }
  }
  stopWork(pid, e) {
    if (e.job?.kind === 'hack') { const c = this.comps.get(e.job.id); c?.hackers.delete(pid); }
    e.job = null; e.sc = null; e.mode = 'free';
    this.emit({ e: 'workStop', id: pid });
  }
  leaveLocker(pid, e) {
    const l = this.world.lockers[e.lockerId];
    this.lockerOcc.delete(e.lockerId);
    const fr = lockerFront(l);
    e.x = fr.x; e.z = fr.z; e.mode = 'free'; e.lockerId = null;
    unstick(e, this.world);
    this.emit({ e: 'locker', id: pid, l: l.id, in: 0 });
  }
  startVault(pid, e, wid, now) {
    const w = this.world.windows[wid];
    const stalk = e.role === 'h' && e.abil.name === 'stalker' && now < e.abil.until;
    const dur = e.role === 'h' ? (stalk ? 0.55 : HUNTER.vaultTime) : SURVIVOR.vaultTime;
    let tx = e.x, tz = e.z;
    if (w.axis === 0) { const s = Math.sign(e.x - w.x) || 1; tx = w.x - s * 1.0; tz = Math.max(w.z - 0.8, Math.min(w.z + 0.8, e.z)); }
    else { const s = Math.sign(e.z - w.z) || 1; tz = w.z - s * 1.0; tx = Math.max(w.x - 0.8, Math.min(w.x + 0.8, e.x)); }
    e.vault = { fx: e.x, fz: e.z, tx, tz, y: e.y, t0: now, dur };
    e.yaw = Math.atan2(-(tx - e.x), -(tz - e.z));
    e.mode = 'vault'; e.vx = e.vz = 0;
    this.emit({ e: 'vault', id: pid, w: wid, h: e.role === 'h' ? 1 : 0 });
  }
  toggleDoor(pid, e, did) {
    const d = this.world.doors[did], open = this.world.doorOpen[did];
    if (open) { // refuse to close on anybody standing in the doorway
      for (const [, o] of this.ents) {
        if (o.mode === 'escaped' || o.mode === 'out' || o.mode === 'locker' || o.mode === 'pod') continue;
        const r = (o.role === 'h' ? HUNTER.radius : SURVIVOR.radius) + 0.2;
        const inside = d.axis === 0 ? (Math.abs(o.x - d.x) < r && Math.abs(o.z - d.z) < CELL / 2 + r) : (Math.abs(o.z - d.z) < r && Math.abs(o.x - d.x) < CELL / 2 + r);
        if (inside && Math.abs(o.y - d.y) < 2.5) return;
      }
    }
    this.world.doorOpen[did] = open ? 0 : 1;
    this.emit({ e: 'door', d: did, o: open ? 0 : 1, by: pid });
  }

  useAbility(pid, e, now) {
    if (!this.started || e.mode === 'caged' || now < e.abil.cd) return;
    const A = ABILITIES[e.abil.name];
    e.abil.cd = now + A.cooldown; e.abil.until = now + A.duration;
    this.emit({ e: 'ability', id: pid, a: e.abil.name });
  }
  swing(pid, e, now) {
    if (!this.started || (e.mode !== 'free') || now < e.swingAt) return;
    e.swingAt = now + HUNTER.swingCooldown; e.swingT = now;
    this.emit({ e: 'swing', id: pid });
    const fx = -Math.sin(e.yaw), fz = -Math.cos(e.yaw);
    let best = null, bd = 1e9;
    for (const sid of this.survivorIds) {
      const s = this.ents.get(sid);
      if (!['free', 'work', 'vault'].includes(s.mode) || now < s.shield) continue;
      const dx = s.x - e.x, dz = s.z - e.z, d = Math.hypot(dx, dz);
      if (d > HUNTER.swingRange + SURVIVOR.radius || Math.abs(s.y - e.y) > 1.8) continue;
      const ang = Math.acos(Math.max(-1, Math.min(1, (dx * fx + dz * fz) / Math.max(0.01, d))));
      if (d > 0.9 && ang > HUNTER.swingArc) continue;
      if (!this.world.los(e.x, e.y + 1.6, e.z, s.x, s.y + 1.0, s.z)) continue;
      if (d < bd) { bd = d; best = sid; }
    }
    if (best) this.hit(pid, e, best, now);
  }
  hit(hid, h, sid, now) {
    const s = this.ents.get(sid);
    if (s.mode === 'work') this.stopWork(sid, s);
    if (s.mode === 'vault') { s.x = s.vault.fx; s.z = s.vault.fz; unstick(s, this.world); }
    s.mode = 'downed'; s.downUntil = now + RULES.downedTime; s.vx = s.vz = 0; s.crouch = false;
    this.stats.get(hid).hits++;
    this.emit({ e: 'hit', id: sid, by: hid });
  }
  pickup(hid, h, sid, now) {
    const s = this.ents.get(sid);
    if (!s || s.mode !== 'downed' || h.carry != null) return;
    s.mode = 'carried'; s.carriedBy = hid; h.carry = sid; h.carryStart = now;
    this.emit({ e: 'carried', id: sid, by: hid });
  }
  place(hid, h, podId, now) {
    const pod = this.pods[podId], sid = h.carry; if (pod.occ != null || sid == null) return;
    const s = this.ents.get(sid), w = this.world.pods[podId];
    s.mode = 'pod'; s.podId = podId; s.carriedBy = null; s.x = w.x; s.z = w.z; s.y = w.f * FH + 0.35;
    s.timesCaught++; this.stats.get(sid).timesCaught++;
    pod.occ = sid; pod.since = now; h.carry = null;
    this.stats.get(hid).captures++;
    this.emit({ e: 'podded', id: sid, p: podId, by: hid, hp: Math.round(s.hp) });
  }
  escape(pid, e) {
    e.mode = 'escaped'; this.stats.get(pid).escaped = true;
    this.emit({ e: 'escaped', id: pid });
  }

  // ---------- simulation tick ----------
  tick(dt, now) {
    const h = this.hunter();
    // hunter state
    if (h) {
      const A = h.abil;
      h.speedMul = (A.name === 'runner' && now < A.until) ? ABILITIES.runner.mul : 1;
      if (h.carry != null) h.speedMul *= HUNTER.carryMul;
      if (h.mode === 'busy' && now >= h.busy.until) {
        const b = h.busy; h.busy = null; h.mode = 'free';
        if (b.then === 'door') this.toggleDoor(this.hunterId, h, b.id);
        else if (b.then === 'search') {
          const occ = this.lockerOcc.get(b.id);
          if (occ != null) { const s = this.ents.get(occ); this.leaveLocker(occ, s); s.shield = 0; this.emit({ e: 'found', id: occ, by: this.hunterId }); }
          else this.emit({ e: 'lockerEmpty', l: b.id, to: this.hunterId });
        }
      }
    }
    for (const [pid, e] of this.ents) {
      if (e.mode === 'vault') {
        const t = Math.min(1, (now - e.vault.t0) / e.vault.dur);
        e.x = e.vault.fx + (e.vault.tx - e.vault.fx) * t; e.z = e.vault.fz + (e.vault.tz - e.vault.fz) * t;
        e.y = e.vault.y + Math.sin(t * Math.PI) * 1.15;
        if (t >= 1) { e.mode = 'free'; e.y = this.world.groundAt(e.x, e.z, e.vault.y + 0.5); e.vy = 0; e.grounded = true; unstick(e, this.world); }
      }
    }
    if (h && h.carry != null) {
      const s = this.ents.get(h.carry);
      if (s && s.mode === 'carried') {
        s.x = h.x + Math.sin(h.yaw) * 0.55; s.z = h.z + Math.cos(h.yaw) * 0.55; s.y = h.y + 1.35; s.yaw = h.yaw;
        if (now - h.carryStart > RULES.carryBreak) {
          const sid = h.carry;
          s.mode = 'downed'; s.downUntil = now + 1.5; s.carriedBy = null; h.carry = null;
          s.x = h.x; s.z = h.z; s.y = h.y; unstick(s, this.world);
          this.emit({ e: 'wriggle', id: sid });
        }
      } else h.carry = null;
    }
    // survivors
    let doneCount = 0;
    for (const [, c] of this.comps) c.rate = 0;
    for (const sid of this.survivorIds) {
      const s = this.ents.get(sid);
      if (s.mode === 'downed' && now >= s.downUntil) { s.mode = 'free'; s.shield = now + 2; this.emit({ e: 'recovered', id: sid }); }
      if (s.mode === 'pod') {
        s.hp -= RULES.podDrain * dt;
        if (s.hp <= 0) {
          s.hp = 0; s.mode = 'out'; this.stats.get(sid).out = true;
          const pod = this.pods[s.podId]; pod.clearAt = now + 4;
          this.stats.get(this.hunterId).elims++;
          this.emit({ e: 'eliminated', id: sid, p: s.podId });
        }
      }
      if (s.mode === 'work' && s.job) {
        const j = s.job;
        if (j.kind === 'rescue') {
          const pod = this.pods[j.id];
          if (pod.occ == null || this.ents.get(pod.occ).mode !== 'pod') { this.stopWork(sid, s); continue; }
          j.t += dt;
          if (j.t >= RULES.rescueTime) this.rescue(sid, s, j.id, now);
        } else if (j.kind === 'exit') {
          const x = this.exits[j.id];
          if (x.open) { this.stopWork(sid, s); continue; }
          x.prog = Math.min(1, x.prog + dt / RULES.exitTime);
          if (x.prog >= 1) { x.open = true; this.world.exitOpen[j.id] = 1; this.emit({ e: 'exitOpen', x: j.id }); this.stopWork(sid, s); }
        } else if (j.kind === 'hack') {
          const c = this.comps.get(j.id);
          if (!c || c.done) { this.stopWork(sid, s); continue; }
          this.skillChecks(sid, s, now);
        }
      }
    }
    // terminal progress with cooperative bonus
    for (const [id, c] of this.comps) {
      if (c.done) { doneCount++; continue; }
      const n = c.hackers.size; if (!n) continue;
      const rate = (1 / RULES.hackTime) * (1 + RULES.coopBonus * (n - 1));
      c.prog = Math.min(1, c.prog + rate * dt);
      for (const hid of c.hackers) { const st = this.stats.get(hid); if (st) st.hack += rate * dt / n; }
      if (c.prog >= 1) {
        c.done = true; doneCount++;
        for (const hid of [...c.hackers]) { const s = this.ents.get(hid); if (s) this.stopWork(hid, s); }
        c.hackers.clear();
        this.emit({ e: 'compDone', c: id });
      }
    }
    this.doneCount = doneCount;
    if (!this.powered && doneCount >= this.required) {
      this.powered = true; this.emit({ e: 'powered' });
      // spare terminals are no longer needed
    }
    for (const p of this.pods) if (p.occ != null && p.clearAt && now >= p.clearAt) { p.occ = null; p.clearAt = 0; }
    // chase detection: hunter has line of sight inside 18 m
    if (h && this.started) for (const sid of this.survivorIds) {
      const s = this.ents.get(sid);
      if (!['free', 'work', 'vault'].includes(s.mode)) { s.chased = 0; continue; }
      const d = Math.hypot(s.x - h.x, s.z - h.z);
      if (d < 18 && Math.abs(s.y - h.y) < 3 && (s._losT ?? 0) <= now) {
        s._losT = now + 0.2;
        if (this.world.los(h.x, h.y + 2.2, h.z, s.x, s.y + 1.2, s.z)) s.chased = now + 3;
      }
    }
    this.alarms = this.alarms.filter(a => a.until > now);
  }
  skillChecks(sid, s, now) {
    if (s.sc && now > s.sc.at + s.sc.period + 0.6 + (this.room.rttOf(sid) || 0)) { this.resolveSkill(sid, s, false, now); return; }
    if (!s.sc && now >= s.nextSc) {
      const zone = 0.45 + this.r() * 0.4, w = 0.1 + this.r() * 0.06;
      s.sc = { id: this.scSeq++, zone, w, period: RULES.skillPeriod, at: now };
      if (this.room.isBot(sid)) {
        // bots: a slightly imperfect hacker
        const ok = this.r() < 0.9;
        s.sc.botAt = now + RULES.skillPeriod * (zone + w / 2); s.sc.botOk = ok;
      } else this.room.sendTo(sid, { t: 'sc', id: s.sc.id, zone, w, period: s.sc.period });
    }
    if (s.sc && s.sc.botAt && now >= s.sc.botAt) this.resolveSkill(sid, s, s.sc.botOk, now);
  }
  // client reports where the needle was when they pressed; server checks timing plausibility
  skillAnswer(sid, id, pos, now) {
    const s = this.ents.get(sid);
    if (!s || !s.sc || s.sc.id !== id) return;
    const rtt = this.room.rttOf(sid) || 0.1;
    const expected = (now - s.sc.at - rtt) / s.sc.period; // send + return legs
    const plausible = Math.abs(expected - pos) < 0.22 + rtt * 0.6;
    const ok = plausible && pos >= s.sc.zone - 0.015 && pos <= s.sc.zone + s.sc.w + 0.015;
    this.resolveSkill(sid, s, ok, now);
  }
  resolveSkill(sid, s, ok, now) {
    const st = this.stats.get(sid);
    s.sc = null; s.nextSc = now + RULES.skillMin + this.r() * (RULES.skillMax - RULES.skillMin);
    const cid = s.job?.id;
    if (ok) { st.skillHits++; this.emit({ e: 'skillOk', id: sid, to: sid }); return; }
    st.skillMiss++;
    const c = cid != null ? this.comps.get(cid) : null;
    if (c) { c.prog = Math.max(0, c.prog - RULES.skillFailPenalty); c.err = now + 1.2; }
    const w = this.world.comps[cid];
    if (w) this.alarms.push({ c: cid, x: w.x, z: w.z, f: w.f, until: now + 8 });
    this.emit({ e: 'skillFail', id: sid, c: cid });
  }
  rescue(sid, s, podId, now) {
    const pod = this.pods[podId], tid = pod.occ, t = this.ents.get(tid), w = this.world.pods[podId];
    const dx = s.x - w.x, dz = s.z - w.z, d = Math.hypot(dx, dz) || 1;
    t.mode = 'free'; t.x = w.x + dx / d * 1.4; t.z = w.z + dz / d * 1.4; t.y = w.f * FH; t.vy = 0; t.shield = now + RULES.rescueShield; t.podId = null;
    unstick(t, this.world);
    pod.occ = null; pod.since = 0;
    this.stats.get(sid).rescues++;
    this.stopWork(sid, s);
    this.emit({ e: 'rescued', id: tid, by: sid, hp: Math.round(t.hp) });
  }

  // ---------- leaving ----------
  removePlayer(pid) { // permanent leave of a survivor: free everything they held
    const e = this.ents.get(pid); if (!e) return;
    if (e.role === 's') {
      if (e.mode === 'work') this.stopWork(pid, e);
      if (e.mode === 'locker') this.lockerOcc.delete(e.lockerId);
      if (e.mode === 'carried') { const h = this.hunter(); if (h) h.carry = null; }
      if (e.mode === 'pod') this.pods[e.podId].occ = null;
      e.mode = 'left';
      this.emit({ e: 'left', id: pid });
    }
  }

  // ---------- results ----------
  checkEnd(now) {
    if (this.ended) return null;
    const inPlay = this.survivorIds.filter(id => !['escaped', 'out', 'left'].includes(this.ents.get(id).mode));
    const timeUp = this.started && now >= this.roundEnd;
    if (inPlay.length && !timeUp) return null;
    this.ended = true;
    const escaped = this.survivorIds.filter(id => this.ents.get(id).mode === 'escaped');
    const winner = escaped.length ? 'survivors' : 'hunter';
    this.result = { winner, reason: timeUp && inPlay.length ? 'time' : (escaped.length ? 'escape' : 'captured'), escaped, dur: Math.round(now - this.t0), map: this.mapId, id: this.id };
    return this.result;
  }

  // ---------- network views ----------
  entView(pid, e, viewer) {
    const o = { i: pid, x: +e.x.toFixed(2), y: +e.y.toFixed(2), z: +e.z.toFixed(2), yw: +e.yaw.toFixed(3), pt: +(e.pitch || 0).toFixed(2), m: e.mode,
      c: e.crouch ? 1 : 0, g: e.grounded ? 1 : 0, dj: e.dj > 0 ? 1 : 0, vx: +e.vx.toFixed(1), vz: +e.vz.toFixed(1), vy: +e.vy.toFixed(1), r: e.role };
    if (e.role === 's') { o.hp = Math.round(e.hp); if (e.shield) o.sh = e.shield; if (e.job) o.jb = e.job.kind; if (e.chased) o.ch = e.chased; if (e.carriedBy) o.cb = e.carriedBy; }
    else {
      o.cr = e.carry; o.sw = e.swingT; o.ab = e.abil.name; o.au = e.abil.until; if (pid === viewer) o.cd = e.abil.cd;
      if (e.busy) o.bz = e.busy.then;
    }
    return o;
  }
  snapshotFor(viewer) {
    const ents = [];
    const vr = this.ents.get(viewer);
    for (const [pid, e] of this.ents) {
      if (pid !== viewer && (e.mode === 'locker' || e.mode === 'escaped' || e.mode === 'left')) continue;
      ents.push(this.entView(pid, e, viewer));
    }
    const comps = []; for (const [id, c] of this.comps) comps.push([id, +c.prog.toFixed(3), c.done ? 1 : 0, c.hackers.size, c.err > (this.room.core.now()) ? 1 : 0]);
    const M = {
      c: comps, p: this.pods.map(p => [p.occ, p.clearAt ? 1 : 0]), x: this.exits.map(x => [+x.prog.toFixed(3), x.open ? 1 : 0]),
      d: [...this.world.doorOpen].map((v, i) => v ? i : -1).filter(i => i >= 0),
      pw: this.powered ? 1 : 0, rq: this.required, dn: this.doneCount || 0, re: this.roundEnd, st: this.started ? 1 : 0,
    };
    if (viewer === this.hunterId) M.al = this.alarms.map(a => [a.x, a.z, a.f]);
    if (vr && vr.sc && !vr.sc.botAt) M.sc = { id: vr.sc.id, zone: vr.sc.zone, w: vr.sc.w, period: vr.sc.period };
    return { ents, M };
  }
}
