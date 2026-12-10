// Context-sensitive interaction targeting. The client uses it for prompts and
// the server uses the very same rules to validate, so a prompt never lies.
import { RULES, FH } from './constants.js';

const near = (a, x, z, y, r) => Math.hypot(a.x - x, a.z - z) <= r && Math.abs(a.y - y) < 1.6;

export function exitSpot(world, ex) {
  // console sits just inside the exit door
  const n = [1, 0, -1, 0][ex.dir], m = [0, 1, 0, -1][ex.dir];
  return { x: ex.x - n * 1.2, z: ex.z - m * 1.2 };
}
export function lockerFront(l, d = 0.95) { return { x: l.x - Math.sin(l.yaw) * d, z: l.z - Math.cos(l.yaw) * d }; }

// state: { comps: Map(worldCompId -> {prog, done}), pods: [{occ}], exits: [{prog, open}], powered, ents: Map(id -> ent) }
export function findInteraction(world, st, me, meId) {
  if (!me) return null;
  const y = me.y, list = [];
  if (me.role === 's') {
    if (me.mode === 'locker') return { kind: 'leaveLocker', id: me.lockerId, label: 'Leave locker' };
    if (me.mode === 'work') return { kind: 'stop', label: me.job === 'hack' ? 'Stop hacking' : me.job === 'exit' ? 'Stop' : 'Stop' };
    if (me.mode !== 'free') return null;
    for (const [id, c] of st.comps) {
      if (c.done) continue;
      const w = world.comps[id];
      const d = Math.hypot(me.x - w.hx, me.z - w.hz);
      if (d < 1.7 && Math.abs(y - w.f * FH) < 1.4) list.push({ kind: 'hack', id, label: 'Hack terminal', score: d - 10 });
    }
    st.pods.forEach((p, id) => {
      if (p.occ == null || p.occ === meId) return;
      const o = st.ents.get(p.occ); if (!o || o.mode !== 'pod') return;
      const w = world.pods[id];
      if (near(me, w.x, w.z, w.f * FH, RULES.podRange)) list.push({ kind: 'rescue', id, label: 'Release teammate', score: -9 });
    });
    if (st.powered) st.exits.forEach((x, id) => {
      if (x.open) return;
      const s = exitSpot(world, world.exits[id]);
      if (near(me, s.x, s.z, 0, 2.6)) list.push({ kind: 'exit', id, label: 'Open exit door', score: -8 });
    });
    world.lockers.forEach((l, id) => {
      const fr = lockerFront(l);
      const d = Math.hypot(me.x - fr.x, me.z - fr.z);
      if (d < 1.15 && Math.abs(y - l.f * FH) < 1) list.push({ kind: 'locker', id, label: 'Hide in locker', score: d });
    });
  } else {
    if (me.mode !== 'free') return null;
    if (me.carry != null) st.pods.forEach((p, id) => {
      if (p.occ != null) return;
      const w = world.pods[id];
      if (near(me, w.x, w.z, w.f * FH, RULES.podRange + 0.3)) list.push({ kind: 'place', id, label: 'Seal in cradle', score: -10 });
    });
    if (me.carry == null) for (const [id, o] of st.ents) {
      if (o.role !== 's' || o.mode !== 'downed') continue;
      if (near(me, o.x, o.z, o.y, 2.6)) list.push({ kind: 'pickup', id, label: 'Bind survivor', score: -9 });
    }
    world.lockers.forEach((l, id) => {
      const fr = lockerFront(l, 1.1);
      const d = Math.hypot(me.x - fr.x, me.z - fr.z);
      if (d < 1.3 && Math.abs(y - l.f * FH) < 1) list.push({ kind: 'search', id, label: 'Search locker', score: d });
    });
  }
  for (const w of world.windows) {
    const d = Math.hypot(me.x - w.x, me.z - w.z);
    if (d < 1.5 && Math.abs(y - w.y) < 1) list.push({ kind: 'vault', id: w.id, label: 'Vault window', score: d + 0.2 });
  }
  for (const dr of world.doors) {
    const d = Math.hypot(me.x - dr.x, me.z - dr.z);
    if (d < 1.9 && Math.abs(y - dr.y) < 1.2) list.push({ kind: 'door', id: dr.id, label: world.doorOpen[dr.id] ? 'Close door' : 'Open door', score: d + 0.5 });
  }
  if (!list.length) return null;
  list.sort((a, b) => a.score - b.score);
  return list[0];
}

// Server-side check for an explicit target (bots name one directly). Slightly
// more generous ranges than the prompt to absorb a tick of movement.
function collect(world, st, me, meId) {
  const y = me.y, list = [];
  if (me.role === 's') {
    if (me.mode === 'locker') return [{ kind: 'leaveLocker', id: me.lockerId }];
    if (me.mode !== 'free') return [];
    for (const [id, c] of st.comps) { if (c.done) continue; const w = world.comps[id]; if (Math.hypot(me.x - w.hx, me.z - w.hz) < 1.9 && Math.abs(y - w.f * FH) < 1.4) list.push({ kind: 'hack', id }); }
    st.pods.forEach((p, id) => { if (p.occ == null || p.occ === meId) return; const w = world.pods[id]; if (near(me, w.x, w.z, w.f * FH, RULES.podRange + 0.2)) list.push({ kind: 'rescue', id }); });
    if (st.powered) st.exits.forEach((x, id) => { if (x.open) return; const s = exitSpot(world, world.exits[id]); if (near(me, s.x, s.z, 0, 2.8)) list.push({ kind: 'exit', id }); });
    world.lockers.forEach((l, id) => { const fr = lockerFront(l); if (Math.hypot(me.x - fr.x, me.z - fr.z) < 1.4 && Math.abs(y - l.f * FH) < 1) list.push({ kind: 'locker', id }); });
  } else {
    if (me.mode !== 'free') return [];
    if (me.carry != null) st.pods.forEach((p, id) => { if (p.occ != null) return; const w = world.pods[id]; if (near(me, w.x, w.z, w.f * FH, RULES.podRange + 0.5)) list.push({ kind: 'place', id }); });
    if (me.carry == null) for (const [id, o] of st.ents) if (o.role === 's' && o.mode === 'downed' && near(me, o.x, o.z, o.y, 2.8)) list.push({ kind: 'pickup', id });
    world.lockers.forEach((l, id) => { const fr = lockerFront(l, 1.1); if (Math.hypot(me.x - fr.x, me.z - fr.z) < 1.5 && Math.abs(y - l.f * FH) < 1) list.push({ kind: 'search', id }); });
  }
  for (const w of world.windows) if (Math.hypot(me.x - w.x, me.z - w.z) < 1.7 && Math.abs(y - w.y) < 1) list.push({ kind: 'vault', id: w.id });
  for (const dr of world.doors) if (Math.hypot(me.x - dr.x, me.z - dr.z) < 2.1 && Math.abs(y - dr.y) < 1.2) list.push({ kind: 'door', id: dr.id });
  return list;
}
export function canUse(world, st, me, meId, t) {
  return collect(world, st, me, meId).some(c => c.kind === t.kind && c.id === t.id);
}
