/* =====================================================================
   JERUSALEM AT NIGHT — the open-world phase (engine side, no DOM)
   Each round opens with a walk through the lower city, from the Upper Room
   to the house of the Pharisees. The faithful do tasks that earn clues;
   Judas fakes his tasks, sabotages, and slips away to the Pharisees.
   Nothing here is decided by dice: every clue is a record of something
   that really happened in the streets.
   ===================================================================== */
const JERUSALEM = (() => {
  /* metres: x runs east, z runs south */
  const walk = [
    { x0: -57, x1: 56, z0: -3, z1: 3, name: 'the main street' },
    { x0: -3, x1: 3, z0: -34, z1: 46, name: 'the market road' },
    { x0: -13, x1: 13, z0: -10, z1: 10, name: 'the market' },
    { x0: -57, x1: -37, z0: 2, z1: 13, name: 'the Upper Room' },
    { x0: -33, x1: -28, z0: -33, z1: 3, name: 'the potters’ lane' },
    { x0: -33, x1: 3, z0: -33, z1: -28, name: 'the potters’ lane' },
    { x0: -11, x1: 11, z0: -46, z1: -34, name: 'the house of the Pharisees' },
    { x0: -12, x1: 15, z0: 33, z1: 48, name: 'the Pool of Siloam' },
    { x0: -3, x1: 30, z0: 27, z1: 32, name: 'the Siloam road' },
    { x0: 25, x1: 30, z0: 3, z1: 32, name: 'the Siloam road' },
    { x0: 37, x1: 56, z0: -13, z1: 13, name: 'the Temple gate' },
  ];
  const inWalk = (x, z, pad = 0) => walk.some(r => x > r.x0 - pad && x < r.x1 + pad && z > r.z0 - pad && z < r.z1 + pad);
  const hit = (b, x0, x1, z0, z1) => b.x0 < x1 && b.x1 > x0 && b.z0 < z1 && b.z1 > z0;
  /* hand-placed landmarks */
  const landmarks = [
    { kind: 'upperRoom', x0: -57, x1: -41, z0: -15, z1: -3, h: 9 },
    { kind: 'pharisees', x0: -10, x1: 10, z0: -54, z1: -46, h: 8 },
    { kind: 'temple', x0: 56, x1: 62, z0: -34, z1: 34, h: 14 },
    { kind: 'pool', x0: -4, x1: 8, z0: 39, z1: 45, h: 0.3, low: true },
    { kind: 'well', x0: 4, x1: 6.4, z0: -6.2, z1: -3.8, h: 1.1 },
    { kind: 'stall', x0: 6.5, x1: 10, z0: 7.5, z1: 9.6, h: 2.4 },
    { kind: 'stall', x0: -10, x1: -6.5, z0: 7.5, z1: 9.6, h: 2.4 },
    { kind: 'stall', x0: -9.5, x1: -6, z0: -9.6, z1: -7.5, h: 2.4 },
    { kind: 'courtWall', x0: -11, x1: -3, z0: -34.5, z1: -33.5, h: 3 },
    { kind: 'courtWall', x0: 3, x1: 11, z0: -34.5, z1: -33.5, h: 3 },
    { kind: 'courtWall', x0: -11.5, x1: -10.5, z0: -46, z1: -34.5, h: 3 },
    { kind: 'courtWall', x0: 10.5, x1: 11.5, z0: -46, z1: -34.5, h: 3 },
  ];
  /* ordinary houses fill every block the streets leave free; the pattern is fixed */
  const houses = [];
  let s = 7;
  const r = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  for (let x = -60; x < 60; x += 7) for (let z = -54; z < 52; z += 7) {
    const b = { x0: x + 0.4, x1: x + 6.6, z0: z + 0.4, z1: z + 6.6 };
    const blocked = walk.some(w => hit(b, w.x0 - 0.2, w.x1 + 0.2, w.z0 - 0.2, w.z1 + 0.2)) || landmarks.some(l => hit(b, l.x0, l.x1, l.z0, l.z1));
    const h = 3.6 + r() * 4.2, roof = r();
    if (!blocked) houses.push({ kind: 'house', ...b, h, roof, lit: r() < 0.35 });
    else {
      /* a half-size house where only part of the block is free */
      for (const [ax, az] of [[0, 0], [3.3, 0], [0, 3.3], [3.3, 3.3]]) {
        const c = { x0: x + ax + 0.3, x1: x + ax + 3.3, z0: z + az + 0.3, z1: z + az + 3.3 };
        if (!walk.some(w => hit(c, w.x0 - 0.2, w.x1 + 0.2, w.z0 - 0.2, w.z1 + 0.2)) && !landmarks.some(l => hit(c, l.x0, l.x1, l.z0, l.z1))) houses.push({ kind: 'house', ...c, h: 3 + r() * 3, roof: r(), lit: r() < 0.3 });
      }
    }
  }
  const solid = landmarks.filter(l => !l.low).concat(houses);
  const blockers = landmarks.concat(houses);  // everything a body cannot pass
  const nodes = {
    UR: [-47, 7], UR2: [-40, 0.5], M1: [-30.5, 0], M2: [-15, 0], MK: [0, 0], M3: [15, 0], M4: [27.5, 0], TP: [46, 0],
    LA: [-30.5, -15], LB: [-30.5, -30.5], LB2: [-15, -30.5], NS1: [0, -30.5], PH: [0, -38], PD: [0, -44],
    NS0: [0, -15], NS2: [0, 16], LC: [0, 29.5], SL: [2, 36], SLW: [-8, 40], SLE: [12, 40], LC2: [15, 29.5], LD1: [27.5, 29.5], LD0: [27.5, 15],
    MKW: [-9, 4], MKE: [9, 4], MKN: [-4, -6],
  };
  const edges = [['UR', 'UR2'], ['UR2', 'M1'], ['M1', 'M2'], ['M2', 'MK'], ['MK', 'M3'], ['M3', 'M4'], ['M4', 'TP'], ['M1', 'LA'], ['LA', 'LB'], ['LB', 'LB2'], ['LB2', 'NS1'],
    ['NS1', 'PH'], ['PH', 'PD'], ['NS1', 'NS0'], ['NS0', 'MK'], ['MK', 'NS2'], ['NS2', 'LC'], ['LC', 'SL'], ['SL', 'SLW'], ['SL', 'SLE'], ['LC', 'LC2'], ['LC2', 'LD1'], ['LD1', 'LD0'], ['LD0', 'M4'],
    ['MK', 'MKW'], ['MK', 'MKE'], ['MK', 'MKN']];
  const tasks = [
    { id: 'well', name: 'Fill the water jar at the well', place: 'the market well', x: 5.2, z: -2.6, ms: 7000 },
    { id: 'lampsM', name: 'Light the lamps in the market', place: 'the market', x: -11, z: 2, ms: 6000 },
    { id: 'oil', name: 'Buy oil for the lamps', place: 'the oil stall', x: 8.2, z: 6.4, ms: 5000 },
    { id: 'bread', name: 'Carry bread to the Upper Room', place: 'the Upper Room', x: -51, z: 4.5, ms: 6000 },
    { id: 'basin', name: 'Prepare the basin for the washing of feet', place: 'the Upper Room', x: -44, z: 4.5, ms: 7000 },
    { id: 'net', name: 'Mend a fishing net', place: 'the main street', x: -20, z: 1.8, ms: 8000 },
    { id: 'potter', name: 'Fetch a clay lamp from the potter', place: 'the potters’ lane', x: -29, z: -18, ms: 6000 },
    { id: 'siloam', name: 'Draw water at the Pool of Siloam', place: 'the Pool of Siloam', x: 2, z: 37.4, ms: 7000 },
    { id: 'alms', name: 'Give alms at the Temple gate', place: 'the Temple gate', x: 53.5, z: 2, ms: 5000 },
    { id: 'scroll', name: 'Deliver a scroll to the Temple scribes', place: 'the Temple gate', x: 47, z: -10, ms: 6000 },
    { id: 'lampsS', name: 'Light the lamps on the Siloam road', place: 'the Siloam road', x: 16, z: 30.5, ms: 6000 },
    { id: 'lamb', name: 'Lead a lamb back to its pen', place: 'the Siloam road', x: 28.6, z: 18, ms: 7000 },
    { id: 'figs', name: 'Sort the figs at the fruit stall', place: 'the market', x: -7.8, z: -6.4, ms: 5000 },
  ];
  const door = { x: 0, z: -44.6 };
  const chokes = [
    { id: 'laneA', name: 'the potters’ lane', x0: -33, x1: -28, z0: -9, z1: -7.6 },
    { id: 'laneB', name: 'the lane behind the Pharisees', x0: -20, x1: -18.6, z0: -33, z1: -28 },
    { id: 'mainW', name: 'the main street', x0: -24, x1: -22.6, z0: -3, z1: 3 },
    { id: 'siloamRd', name: 'the Siloam road', x0: -3, x1: 3, z0: 20, z1: 21.4 },
    { id: 'mainE', name: 'the road to the Temple', x0: 33, x1: 34.4, z0: -3, z1: 3 },
  ];
  const places = [
    { name: 'the Upper Room', x: -47, z: 6 }, { name: 'the market', x: 0, z: 0 }, { name: 'the potters’ lane', x: -30, z: -20 },
    { name: 'the house of the Pharisees', x: 0, z: -40 }, { name: 'the Pool of Siloam', x: 2, z: 38 }, { name: 'the Siloam road', x: 22, z: 29 }, { name: 'the Temple gate', x: 47, z: 0 },
  ];
  return { walk, landmarks, houses, solid, blockers, nodes, edges, tasks, door, chokes, places, spawn: { x: -47, z: 7 }, bounds: { x0: -57, x1: 56, z0: -46, z1: 48 } };
})();
const ROBE_NAMES = [['dark red', '#7A2B25'], ['indigo', '#2C3770'], ['olive', '#59602F'], ['brown', '#664A33'], ['grey', '#5E5C57']];
const WORLD = { close: 6, taskEach: 4, workShare: 0.75, see: 12, seeDark: 5.5, darkMs: 30000, darkCool: 90000, blockMs: 40000, blockCool: 100000, spillCool: 70000, aiSpeed: 3.1, reach: 2.6, doorMs: 4000 };

/* 2-D geometry for sight lines and paths */
function segHitsBox(ax, az, bx, bz, b, pad = 0) {
  let t0 = 0, t1 = 1; const dx = bx - ax, dz = bz - az;
  for (const [p, q] of [[-dx, ax - (b.x0 - pad)], [dx, (b.x1 + pad) - ax], [-dz, az - (b.z0 - pad)], [dz, (b.z1 + pad) - az]]) {
    if (p === 0) { if (q < 0) return false; continue; }
    const t = q / p;
    if (p < 0) { if (t > t1) return false; if (t > t0) t0 = t; } else { if (t < t0) return false; if (t < t1) t1 = t; }
  }
  return true;
}
const dist2 = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

const WorldMixin = {
  worldSetup() {
    const idx = shuffle(this.players.map((_, i) => i % ROBE_NAMES.length));
    this.players.forEach((p, i) => { p.robe = idx[i]; });
  },
  robeOf(p) { return ROBE_NAMES[p.robe][0]; },
  placeNear(x, z) { return JERUSALEM.places.reduce((b, pl) => (Math.hypot(pl.x - x, pl.z - z) < Math.hypot(b.x - x, b.z - z) ? pl : b)).name; },
  canSee(o, x, z, radius) {
    const op = this.W.pos[o.id];
    if (dist2(op, { x, z }) > radius) return false;
    return !JERUSALEM.solid.some(b => segHitsBox(op.x, op.z, x, z, b, -0.15)) && !(this.W.block && segHitsBox(op.x, op.z, x, z, this.W.block, 0));
  },
  witnesses(actor, x, z) {
    const r = this.W.darkUntil > this.phaseElapsed ? WORLD.seeDark : WORLD.see;
    return this.alive().filter(o => o.id !== actor.id && this.canSee(o, x, z, r));
  },
  /* ---------- the phase ---------- */
  async jerusalem() {
    const J = JERUSALEM;
    this.setPhase('world', this.T.world);
    this.endWorldFlag = false;
    const W = this.W = { pos: {}, ai: {}, tasks: {}, work: 0, target: 0, darkUntil: -1, block: null, blockUntil: -1, cool: { dark: 0, block: 0, spill: 0 }, facts: [], learned: {}, visited: false, rewarded: false, log: [] };
    const live = this.alive();
    live.forEach((p, i) => {
      const a = (i / live.length) * Math.PI * 2;
      W.pos[p.id] = { x: J.spawn.x + Math.cos(a) * 2.6, z: J.spawn.z + Math.sin(a) * 2.2, a: -a };
      const picks = shuffle(J.tasks.slice()).slice(0, WORLD.taskEach);
      W.tasks[p.id] = picks.map(t => ({ id: t.id, done: false, fake: p.role === 'judas' }));
      W.learned[p.id] = 0;
      if (!p.human) W.ai[p.id] = { path: [], doing: null, idle: 400 + rand() * 1600, watch: p.role === 'peter' ? 0.35 : p.role === 'jesus' ? 0.15 : 0.1 * (p.temp ? p.temp.logic : 1) };
    });
    W.target = Math.ceil(live.filter(p => p.role !== 'judas').length * WORLD.taskEach * WORLD.workShare);
    const judas = this.byRole('judas');
    if (judas && !judas.out && !judas.human) W.ai[judas.id].plan = { visitAt: this.T.world * (0.22 + rand() * 0.45), darkAt: this.T.world * (0.3 + rand() * 0.4), spill: rand() < 0.6, block: rand() < 0.4 };
    this.mod(this.round === 1 ? 'Night falls on Jerusalem. Go out into the city and do your tasks before the bells call you back to the Upper Room. One of you has no work here at all.' : 'The city is dark again. Go out and do your tasks.');
    this.chron(`Round ${this.round}: the Twelve went out into Jerusalem by night.`);
    this.call('world', 'start');
    this.render();
    await this.countdown(this.phaseRemaining, { tick: dt => this.worldTick(dt), until: () => this.endWorldFlag });
    this.worldEnd();
  },
  worldTick(dt) {
    const W = this.W, el = this.phaseElapsed;
    if (W.block && el >= W.blockUntil) { W.block = null; this.call('world', 'unblock'); }
    for (const p of this.alive()) if (!p.human) this.aiWalk(p, dt);
    this.runQueue();
  },
  worldEnd() {
    const W = this.W, faithful = this.alive().filter(p => p.role !== 'judas');
    const done = faithful.reduce((n, p) => n + W.tasks[p.id].filter(t => t.done).length, 0), all = faithful.length * WORLD.taskEach;
    this.mod(`The bells call everyone back to the Upper Room. The faithful finished ${done} of ${all} tasks${W.rewarded ? ', and their work is complete' : ''}.`);
    this.chron(`In the streets the faithful finished ${done} of ${all} tasks.${W.visited ? ' Someone went to the house of the Pharisees.' : ''}`);
    this.log('world', { done, all, rewarded: W.rewarded, visited: W.visited, facts: W.facts.length, seen: W.log.filter(x => x.what === 'visit').length, sawFake: W.log.filter(x => x.what === 'fake').length });
    this.call('world', 'end');
  },
  /* ---------- what anyone can do ---------- */
  worldMove(pid, x, z, a) {
    if (this.phase !== 'world' || !this.W) return;
    const p = this.P(pid), B = JERUSALEM.bounds;
    if (!p || p.out) return;
    this.W.pos[pid] = { x: clamp(x, B.x0, B.x1), z: clamp(z, B.z0, B.z1), a: a || 0 };
  },
  worldTaskAt(pid) {
    const pos = this.W.pos[pid];
    return this.W.tasks[pid].find(t => !t.done && dist2(pos, JERUSALEM.tasks.find(k => k.id === t.id)) <= WORLD.reach);
  },
  worldDoTask(pid, tid) {
    if (this.phase !== 'world') return null;
    const p = this.P(pid), W = this.W, mine = W.tasks[pid].find(t => t.id === tid), spot = JERUSALEM.tasks.find(k => k.id === tid);
    if (!mine || mine.done || !spot || dist2(W.pos[pid], spot) > WORLD.reach + 0.6) return null;
    mine.done = true;
    if (mine.fake) {
      /* nothing really happens; anyone watching sees the work stand still */
      /* only someone standing close enough to watch the work notices it never moved */
      const ws = this.witnesses(p, spot.x, spot.z).filter(o => dist2(W.pos[o.id], spot) <= WORLD.close);
      for (const o of ws) this.saw(o, p, 'fake', spot);
      this.call('world', 'task', { pid, tid, fake: true });
      return { fake: true };
    }
    W.work++;
    const clue = this.worldClue(p);
    this.call('world', 'task', { pid, tid, work: W.work, clue });
    if (!W.rewarded && W.work >= W.target) this.worldReward();
    return { clue };
  },
  worldClue(p) {
    const W = this.W;
    const fact = W.facts[W.learned[p.id]];
    if (!fact) { if (p.human) this.tell(p.id, 'The task is done. Nothing in the streets looks out of place yet.'); return null; }
    W.learned[p.id]++;
    const robe = ROBE_NAMES[fact.robe][0];
    const text = fact.kind === 'fake' ? `Your task earned a clue: at ${fact.place}, “${fact.task}” was left undone, though someone in a ${robe} robe stood there as if working.`
      : fact.kind === 'visit' ? `Your task earned a clue: someone in a ${robe} robe went into the house of the Pharisees tonight.`
      : fact.kind === 'dark' ? `Your task earned a clue: when the lamps went out, someone in a ${robe} robe was near ${fact.place}.`
      : `Your task earned a clue: someone in a ${robe} robe was near ${fact.place} when the ${fact.what} happened.`;
    const wear = this.alive().filter(q => q.robe === fact.robe && q.id !== p.id);
    if (p.human) {
      this.tell(p.id, text, 'peter');
      wear.forEach(q => this.know(p.id, q.id, `Wears a ${robe} robe, like the figure in a clue (${fact.kind === 'visit' ? 'went to the Pharisees' : fact.kind === 'fake' ? 'faked a task' : fact.kind === 'dark' ? 'near the darkened lamps' : 'near a sabotage'})`));
    } else if (p.role !== 'judas' && fact.kind === 'visit') {
      /* the AI weighs only the strongest kind of clue: a robe seen at the Pharisees' door */
      const share = 1 / Math.max(1, wear.length);
      for (const q of wear) { p.m.susp[q.id] = clamp(p.m.susp[q.id] + (fact.kind === 'visit' ? 0.015 : 0.008) * share * 2); this.addEv(p, q.id, 0.03 * share * 2, `a clue in the streets pointed at someone in a ${robe} robe, and they wear one`); }
    }
    return text;
  },
  worldReward() {
    this.W.rewarded = true;
    this.mod('The faithful have finished their work in the city. A sign will be given at the Gathering.');
    this.chron('The faithful finished their work in the streets.');
    this.worldSign = true;
    this.call('world', 'reward');
  },
  /* someone saw something with their own eyes */
  saw(o, actor, what, spot) {
    const W = this.W, where = spot.place || this.placeNear(spot.x, spot.z);
    const text = what === 'visit' ? `You saw ${actor.name} go into the house of the Pharisees.`
      : what === 'fake' ? `You watched ${actor.name} stand at ${where} as if working, but the work did not move.`
      : what === 'spill' ? `You saw ${actor.name} tip over the finished work at ${where}.`
      : `You saw ${actor.name} drag a cart across ${where}.`;
    W.log.push({ what, by: actor.id, saw: o.id, t: this.phaseElapsed });
    if (o.human) { this.tell(o.id, text, 'judas'); this.know(o.id, actor.id, text.replace(/^You /, 'You ').replace(`${actor.name} `, '')); this.call('world', 'saw', { by: actor.id, what, text }); return; }
    if (o.role === 'judas') return;
    const w = what === 'visit' ? 0.3 : what === 'spill' ? 0.3 : what === 'fake' ? 0.06 : 0.15;
    o.m.susp[actor.id] = clamp(o.m.susp[actor.id] + w);
    this.addEv(o, actor.id, w + 0.25, what === 'visit' ? 'I saw them go into the house of the Pharisees' : what === 'fake' ? 'I watched them pretend to work while the work stood still' : what === 'spill' ? 'I saw them undo the work in the street' : 'I saw them block the lane');
  },
  /* ---------- what only Judas can do ---------- */
  worldPharisees(pid) {
    const p = this.P(pid), W = this.W;
    if (this.phase !== 'world' || p.role !== 'judas' || W.visited) return null;
    if (dist2(W.pos[pid], JERUSALEM.door) > WORLD.reach + 1) return null;
    W.visited = true;
    const ws = this.witnesses(p, JERUSALEM.door.x, JERUSALEM.door.z);
    W.facts.push({ kind: 'visit', robe: p.robe, by: pid });
    for (const o of ws) this.saw(o, p, 'visit', { x: JERUSALEM.door.x, z: JERUSALEM.door.z, place: 'the house of the Pharisees' });
    /* the Pharisees pay in knowledge: one name that is not the Shepherd */
    const cand = this.players.filter(q => q.id !== pid && q.role !== 'jesus' && !(p.m && p.m.jesus[q.id] === 0) && !(p.notJesus || []).includes(q.id));
    const x = cand.length ? pick(cand) : null;
    if (x) {
      (p.notJesus = p.notJesus || []).push(x.id);
      if (p.human) { this.tell(pid, `The Pharisees whisper: “${x.name} is not the one you seek.”`, 'judas'); this.know(pid, x.id, 'The Pharisees say they are not the Shepherd'); }
      else p.m.jesus[x.id] = 0;
    }
    this.call('world', 'visit', { pid, seen: ws.length, whisper: x ? x.name : null });
    return { seen: ws.length, whisper: x ? x.name : null };
  },
  worldSabotage(pid, kind) {
    const p = this.P(pid), W = this.W, el = this.phaseElapsed, pos = W.pos[pid];
    if (this.phase !== 'world' || p.role !== 'judas' || p.out || W.cool[kind] > el) return null;
    if (kind === 'dark') {
      W.darkUntil = el + WORLD.darkMs; W.cool.dark = el + WORLD.darkCool;
      W.facts.push({ kind: 'dark', robe: p.robe, place: this.placeNear(pos.x, pos.z) });
      this.mod('The lamps of the lower city gutter and go out.', { speak: false });
      this.call('world', 'dark', WORLD.darkMs);
      return { ok: true };
    }
    if (kind === 'block') {
      const c = JERUSALEM.chokes.reduce((b, k) => (Math.hypot((k.x0 + k.x1) / 2 - pos.x, (k.z0 + k.z1) / 2 - pos.z) < Math.hypot((b.x0 + b.x1) / 2 - pos.x, (b.z0 + b.z1) / 2 - pos.z) ? k : b));
      W.block = c; W.blockUntil = el + WORLD.blockMs; W.cool.block = el + WORLD.blockCool;
      const cx = (c.x0 + c.x1) / 2, cz = (c.z0 + c.z1) / 2;
      for (const o of this.witnesses(p, cx, cz)) if (dist2(W.pos[o.id], pos) < 8) this.saw(o, p, 'block', { x: cx, z: cz, place: c.name });
      for (const id in W.ai) W.ai[id].path = [];
      this.call('world', 'block', c);
      return { ok: true, where: c.name };
    }
    if (kind === 'spill') {
      let best = null;
      for (const q of this.alive()) for (const t of W.tasks[q.id]) if (t.done && !t.fake) {
        const s = JERUSALEM.tasks.find(k => k.id === t.id), d = dist2(pos, s);
        if (d <= WORLD.reach + 1.5 && (!best || d < best.d)) best = { d, t, s, owner: q };
      }
      if (!best) return { ok: false, why: 'There is no finished work close enough to undo.' };
      best.t.done = false; W.work = Math.max(0, W.work - 1); W.cool.spill = el + WORLD.spillCool;
      W.facts.push({ kind: 'spill', robe: p.robe, place: best.s.place, what: 'spilled work' });
      for (const o of this.witnesses(p, best.s.x, best.s.z)) this.saw(o, p, 'spill', best.s);
      if (best.owner.human) this.tell(best.owner.id, `Your finished task “${best.s.name}” has been undone. Someone spoiled it.`, 'judas');
      this.call('world', 'spill', { tid: best.t.id, owner: best.owner.id });
      return { ok: true, task: best.s.name };
    }
    return null;
  },
  worldCanEnd(pid) {
    const W = this.W; if (!W || this.phase !== 'world') return false;
    return W.rewarded || W.tasks[pid].every(t => t.done);
  },
  /* ---------- AI feet ---------- */
  pathTo(from, to) {
    const J = JERUSALEM, N = J.nodes, W = this.W;
    const blocked = (a, b) => W.block && segHitsBox(N[a][0], N[a][1], N[b][0], N[b][1], W.block, 0.3);
    const near = pt => Object.keys(N).reduce((b, k) => (Math.hypot(N[k][0] - pt.x, N[k][1] - pt.z) < Math.hypot(N[b][0] - pt.x, N[b][1] - pt.z) ? k : b));
    const s = near(from), g = near(to);
    const prev = { [s]: null }, q = [s];
    while (q.length) {
      const c = q.shift(); if (c === g) break;
      for (const [a, b] of J.edges) {
        const n = a === c ? b : b === c ? a : null;
        if (n && !(n in prev) && !blocked(c, n)) { prev[n] = c; q.push(n); }
      }
    }
    if (!(g in prev)) return null;
    const pts = []; for (let c = g; c != null; c = prev[c]) pts.unshift({ x: N[c][0], z: N[c][1] });
    pts.push({ x: to.x, z: to.z });
    return pts;
  },
  aiGoal(p, A) {
    const W = this.W, el = this.phaseElapsed, J = JERUSALEM;
    if (p.role === 'judas' && A.plan) {
      const P = A.plan;
      if (!W.visited && el >= P.visitAt) {
        const near = this.alive().filter(o => o.id !== p.id && dist2(W.pos[o.id], J.door) < 18).length;
        if (near === 0) {
          if (P.darkAt != null && W.cool.dark <= el) { P.darkAt = null; this.worldSabotage(p.id, 'dark'); }
          return { x: J.door.x, z: J.door.z + 0.8, act: 'visit' };
        }
        P.visitAt = el + 9000;   // too many eyes near the house: come back later
      }
    }
    const left = W.tasks[p.id].filter(t => !t.done);
    if (left.length && !A.rest) {
      const pos = W.pos[p.id];
      const t = left.map(t => J.tasks.find(k => k.id === t.id)).sort((a, b) => dist2(pos, a) - dist2(pos, b))[0];
      return { x: t.x + (rand() - 0.5) * 0.8, z: t.z + (rand() - 0.5) * 0.8, act: 'task', tid: t.id };
    }
    A.rest = false;
    if (rand() < A.watch) return { x: J.nodes.NS1[0] + (rand() - 0.5) * 3, z: J.nodes.NS1[1] + (rand() - 0.5) * 2, act: 'idle', ms: 6000 + rand() * 8000 };
    const pl = pick(J.places);
    return { x: pl.x + (rand() - 0.5) * 4, z: pl.z + (rand() - 0.5) * 3, act: 'idle', ms: 2500 + rand() * 5000 };
  },
  aiWalk(p, dt) {
    const W = this.W, A = W.ai[p.id], pos = W.pos[p.id], el = this.phaseElapsed;
    if (!A) return;
    if (p.role === 'judas' && A.plan) this.aiScheme(p, A);
    if (A.doing) {
      if (el < A.doing.until) return;
      const d = A.doing; A.doing = null;
      if (d.act === 'task') {
        A.rest = true;   // a breather between jobs, so the work spreads across the night
        /* the AI betrayer only pretends when nobody is close enough to watch the work */
        const mine = W.tasks[p.id].find(t => t.id === d.tid), spot = JERUSALEM.tasks.find(k => k.id === d.tid);
        if (mine && mine.fake && this.witnesses(p, spot.x, spot.z).some(o => dist2(W.pos[o.id], spot) <= WORLD.close + 1)) mine.done = true;
        else this.worldDoTask(p.id, d.tid);
      } else if (d.act === 'visit') {
        if (this.witnesses(p, JERUSALEM.door.x, JERUSALEM.door.z).length) { A.plan.visitAt = el + 12000; A.idle = 3000; }
        else this.worldPharisees(p.id);
      }
      return;
    }
    if (A.idle > 0) { A.idle -= dt; return; }
    if (!A.path.length) {
      const g = this.aiGoal(p, A);
      A.path = this.pathTo(pos, g) || [{ x: g.x, z: g.z }]; A.goal = g;
    }
    let step = WORLD.aiSpeed * dt / 1000 * (W.darkUntil > el ? 0.8 : 1);
    while (step > 0 && A.path.length) {
      const t = A.path[0], d = dist2(pos, t);
      if (d <= step) { pos.x = t.x; pos.z = t.z; step -= d; A.path.shift(); }
      else { pos.a = Math.atan2(t.x - pos.x, t.z - pos.z); pos.x += (t.x - pos.x) / d * step; pos.z += (t.z - pos.z) / d * step; step = 0; }
    }
    if (!A.path.length && A.goal) {
      const g = A.goal; A.goal = null;
      if (g.act === 'task') {
        const spot = JERUSALEM.tasks.find(k => k.id === g.tid);
        A.doing = { act: 'task', tid: g.tid, until: el + spot.ms * (p.role === 'judas' ? 0.6 + rand() * 0.5 : 1) };
      } else if (g.act === 'visit') A.doing = { act: 'visit', until: el + WORLD.doorMs };
      else A.idle = g.ms;
    }
  },
  /* the AI betrayer's quiet mischief */
  aiScheme(p, A) {
    const W = this.W, el = this.phaseElapsed, P = A.plan, pos = W.pos[p.id];
    const eyes = this.alive().filter(o => o.id !== p.id && dist2(W.pos[o.id], pos) < WORLD.see).length;
    if (P.darkAt != null && el >= P.darkAt) { P.darkAt = null; this.worldSabotage(p.id, 'dark'); }
    if (P.spill && eyes === 0 && W.cool.spill <= el) {
      const r = this.worldSabotage(p.id, 'spill');
      if (r && r.ok) P.spill = false;
    }
    if (P.block && el > this.T.world * 0.5 && eyes <= 1 && W.cool.block <= el) { P.block = false; this.worldSabotage(p.id, 'block'); }
  },
};
Object.assign(Game.prototype, WorldMixin);
