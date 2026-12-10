// Grid world: cells hold floors, stairs, ducts and solid fill; walls are thin
// edges between cells (wall, door, window, vent, exit, rail). Props are AABBs.
// The same World answers collision, ground, ceiling and line-of-sight queries
// for the server simulation, client prediction and bot navigation.
import { CELL, FH, STEP, WALL_T } from './constants.js';
import { rng } from './rng.js';

export const C = { SOLID: 0, FLOOR: 1, VOID: 2, STAIR: 3, DUCT: 4, OUT: 5 };
export const E = { NONE: 0, WALL: 1, DOOR: 2, WINDOW: 3, VENT: 4, EXIT: 5, RAIL: 6 };
export const DX = [1, 0, -1, 0], DZ = [0, 1, 0, -1];

const DOOR_LINTEL = 2.75, EXIT_LINTEL = 3.3, WIN_LO = 0.95, WIN_HI = 3.0, VENT_HI = 0.95, RAIL_H = 1.05;

export class Builder {
  constructor({ id, name, W, D, F, theme, seed }) {
    Object.assign(this, { id, name, W, D, F, theme });
    this.r = rng(seed || id);
    this.nEx = (W + 1) * D; this.nEz = W * (D + 1);
    this.cells = []; this.edges = []; this.tags = []; this.roomOf = []; this.step = []; this.sdir = []; this.slen = [];
    for (let f = 0; f < F; f++) {
      this.cells.push(new Uint8Array(W * D));
      this.edges.push(new Uint8Array(this.nEx + this.nEz));
      this.tags.push(new Uint8Array(W * D));
      this.roomOf.push(new Int16Array(W * D).fill(-1));
      this.step.push(new Int8Array(W * D).fill(-1));
      this.sdir.push(new Int8Array(W * D));
      this.slen.push(new Int8Array(W * D));
    }
    this.tagNames = ['none'];
    this.rooms = []; this.props = []; this.lockers = []; this.comps = []; this.pods = []; this.exits = [];
    this.spawnS = []; this.spawnH = null; this.lights = []; this.busy = new Set(); this.blocked = new Set();
    this.labels = []; this.explicit = new Set();
  }
  i(x, z) { return z * this.W + x; }
  inb(x, z) { return x >= 0 && z >= 0 && x < this.W && z < this.D; }
  tagId(t) { let k = this.tagNames.indexOf(t); if (k < 0) { k = this.tagNames.length; this.tagNames.push(t); } return k; }
  eid(x, z, d) {
    const W = this.W;
    if (d === 0) return z * (W + 1) + x + 1;
    if (d === 2) return z * (W + 1) + x;
    if (d === 1) return this.nEx + (z + 1) * W + x;
    return this.nEx + z * W + x;
  }
  setE(f, x, z, d, t) { this.edges[f][this.eid(x, z, d)] = t; }
  setX(f, x, z, d, t) { this.setE(f, x, z, d, t); this.explicit.add(`${f}:${this.eid(x, z, d)}`); }
  getE(f, x, z, d) { return this.edges[f][this.eid(x, z, d)]; }
  cell(f, x, z) { return this.inb(x, z) ? this.cells[f][this.i(x, z)] : C.SOLID; }

  room(f, x, z, w, d, tag, opts = {}) {
    const tid = this.tagId(tag), rid = this.rooms.length;
    this.rooms.push({ id: rid, f, x, z, w, d, tag, light: opts.light, dark: opts.dark, name: opts.name });
    for (let zz = z; zz < z + d; zz++) for (let xx = x; xx < x + w; xx++) {
      const k = this.i(xx, zz);
      this.cells[f][k] = C.FLOOR; this.tags[f][k] = tid; this.roomOf[f][k] = rid;
      for (let dd = 0; dd < 4; dd++) {
        const nx = xx + DX[dd], nz = zz + DZ[dd];
        const inside = nx >= x && nx < x + w && nz >= z && nz < z + d;
        const key = `${f}:${this.eid(xx, zz, dd)}`;
        if (inside) { this.setE(f, xx, zz, dd, E.NONE); this.explicit.delete(key); }
        else if (!opts.noWalls && !this.explicit.has(key)) this.setE(f, xx, zz, dd, E.WALL);
      }
    }
    if (opts.name) this.labels.push({ f, x: (x + w / 2) * CELL, z: (z + d / 2) * CELL, text: opts.name });
    return this.rooms[rid];
  }
  // Edge helpers. Side `d` of cell (x,z).
  open(f, x, z, d) { this.setX(f, x, z, d, E.NONE); this.markBusy(f, x, z, d); }
  door(f, x, z, d) { this.setX(f, x, z, d, E.DOOR); this.markBusy(f, x, z, d); }
  win(f, x, z, d) { this.setX(f, x, z, d, E.WINDOW); this.markBusy(f, x, z, d); }
  hole(f, x, z, d) { this.setX(f, x, z, d, E.VENT); this.markBusy(f, x, z, d); }
  wall(f, x, z, d) { this.setX(f, x, z, d, E.WALL); }
  rail(f, x, z, d) { this.setX(f, x, z, d, E.RAIL); }
  openSpan(f, x, z, d, n) { // open a run of n edges along the wall
    const ax = (d === 0 || d === 2) ? 0 : 1;
    for (let k = 0; k < n; k++) this.open(f, x + (ax ? k : 0), z + (ax ? 0 : k), d);
  }
  markBusy(f, x, z, d) {
    this.busy.add(`${f},${x},${z}`); this.busy.add(`${f},${x + DX[d]},${z + DZ[d]}`);
  }
  stairs(f, x, z, d, len = 4, opts = {}) {
    for (let k = 0; k < len; k++) {
      const cx = x + DX[d] * k, cz = z + DZ[d] * k, i = this.i(cx, cz);
      const tid = this.tags[f][i] || this.tagId('stairs');
      this.cells[f][i] = C.STAIR; this.step[f][i] = k; this.sdir[f][i] = d; this.slen[f][i] = len; this.tags[f][i] = tid;
      this.cells[f + 1][i] = C.VOID; this.tags[f + 1][i] = tid;
      this.busy.add(`${f},${cx},${cz}`); this.busy.add(`${f + 1},${cx},${cz}`);
      if (k < len - 1) { this.setX(f, cx, cz, d, E.NONE); this.setX(f + 1, cx, cz, d, E.NONE); }
      for (const s of [(d + 1) % 4, (d + 3) % 4]) {
        const nx = cx + DX[s], nz = cz + DZ[s];
        const nc0 = this.cell(f, nx, nz), nc1 = this.cell(f + 1, nx, nz);
        const isStairN = nc0 === C.STAIR && this.sdir[f][this.i(nx, nz)] === d; // wide stairs
        if (!isStairN) {
          if (!opts.openSides) this.setX(f, cx, cz, s, E.WALL);
          if (nc1 !== C.SOLID && nc1 !== C.VOID) this.setX(f + 1, cx, cz, s, E.RAIL);
        } else { this.setX(f, cx, cz, s, E.NONE); this.setX(f + 1, cx, cz, s, E.NONE); }
      }
    }
    const bx = x - DX[d], bz = z - DZ[d];
    this.setX(f, x, z, (d + 2) % 4, E.NONE); this.busy.add(`${f},${bx},${bz}`);
    const lx = x + DX[d] * (len - 1), lz = z + DZ[d] * (len - 1);
    this.setX(f, lx, lz, d, E.WALL);
    this.setX(f + 1, lx, lz, d, E.NONE);
    this.setX(f + 1, x, z, (d + 2) % 4, this.cell(f + 1, bx, bz) === C.SOLID ? E.WALL : E.RAIL);
    this.busy.add(`${f + 1},${lx + DX[d]},${lz + DZ[d]}`);
  }
  // Open well: no floor on storey f over this rect; rails along floor edges.
  atrium(f, x, z, w, d) {
    for (let zz = z; zz < z + d; zz++) for (let xx = x; xx < x + w; xx++) {
      const k = this.i(xx, zz);
      this.cells[f][k] = C.VOID; this.roomOf[f][k] = this.roomOf[f - 1][k]; this.tags[f][k] = this.tags[f - 1][k];
    }
    for (let zz = z; zz < z + d; zz++) for (let xx = x; xx < x + w; xx++) for (let dd = 0; dd < 4; dd++) {
      const nx = xx + DX[dd], nz = zz + DZ[dd];
      const inside = nx >= x && nx < x + w && nz >= z && nz < z + d;
      if (inside) this.setX(f, xx, zz, dd, E.NONE);
      else this.setX(f, xx, zz, dd, this.cell(f, nx, nz) === C.FLOOR ? E.RAIL : E.WALL);
    }
  }
  // Crawlspace between two room cells (exclusive) along a polyline of waypoints.
  duct(f, ...pts) {
    const a = pts[0], b = pts[pts.length - 1], path = [];
    let [x, z] = a;
    for (let k = 1; k < pts.length; k++) {
      const [tx, tz] = pts[k];
      while (x !== tx) { x += Math.sign(tx - x); path.push([x, z]); }
      while (z !== tz) { z += Math.sign(tz - z); path.push([x, z]); }
    }
    path.pop(); // last is b itself
    const all = [a, ...path, b];
    for (const [px, pz] of path) {
      const k = this.i(px, pz);
      if (this.cells[f][k] !== C.SOLID) throw new Error(`${this.id}: duct through non-solid cell f${f} ${px},${pz}`);
      this.cells[f][k] = C.DUCT; this.tags[f][k] = this.tagId('duct');
      for (let dd = 0; dd < 4; dd++) this.setX(f, px, pz, dd, E.WALL);
    }
    for (let n = 0; n < all.length - 1; n++) {
      const [x0, z0] = all[n], [x1, z1] = all[n + 1];
      const d = x1 > x0 ? 0 : x1 < x0 ? 2 : z1 > z0 ? 1 : 3;
      const isEnd = n === 0 || n === all.length - 2;
      this.setX(f, x0, z0, d, isEnd ? E.VENT : E.NONE);
      if (isEnd) { this.busy.add(`${f},${x0},${z0}`); this.busy.add(`${f},${x1},${z1}`); }
    }
    this.ducts = this.ducts || []; this.ducts.push({ f, path });
  }
  exit(x, z, d, name) {
    const ox = x + DX[d], oz = z + DZ[d];
    this.setX(0, x, z, d, E.EXIT);
    for (let k = 1; k <= 2; k++) {
      const cx = x + DX[d] * k, cz = z + DZ[d] * k;
      if (this.inb(cx, cz)) { this.cells[0][this.i(cx, cz)] = C.OUT; }
    }
    if (this.inb(ox, oz)) for (const s of [(d + 1) % 4, (d + 3) % 4]) this.setX(0, ox, oz, s, E.WALL);
    this.busy.add(`0,${x},${z}`);
    this.exits.push({ id: this.exits.length, f: 0, cx: x, cz: z, dir: d, name: name || `Exit ${'AB'[this.exits.length]}` });
  }
  wallPos(f, x, z, d, inset, along = 0) {
    // world position `inset` metres off the wall on side d of cell, offset `along` it
    const cx = (x + 0.5) * CELL, cz = (z + 0.5) * CELL, h = CELL / 2 - inset;
    const px = cx + DX[d] * h + (d === 1 || d === 3 ? along : 0);
    const pz = cz + DZ[d] * h + (d === 0 || d === 2 ? along : 0);
    const yaw = Math.atan2(DX[d], DZ[d]); // model -z faces away from the wall
    return { x: px, z: pz, yaw };
  }
  isPlainWall(f, x, z, d) {
    const e = this.getE(f, x, z, d), n = this.cell(f, x + DX[d], z + DZ[d]);
    return e === E.WALL || (e === E.NONE && n === C.SOLID);
  }
  addProp(kind, f, x, y, z, w, d, h, yaw = 0, opts = {}) {
    const rot = Math.abs(Math.sin(yaw)) > 0.5;
    const hw = (rot ? d : w) / 2, hd = (rot ? w : d) / 2;
    const p = { id: this.props.length, kind, f, x, y, z, w, d, h, yaw, solid: opts.solid !== false,
      x0: x - hw, x1: x + hw, z0: z - hd, z1: z + hd, y0: y + (opts.lift || 0), y1: y + h, v: opts.v, color: opts.color };
    this.props.push(p);
    return p;
  }
  wallProp(kind, f, x, z, d, w, dep, h, opts = {}) {
    const p = this.wallPos(f, x, z, d, dep / 2 + WALL_T + 0.02, opts.along || 0);
    return this.addProp(kind, f, p.x, f * FH, p.z, w, dep, h, p.yaw, opts);
  }
  // nearest free cell, moving toward side d (then sideways), whose side d is a plain wall
  snapWall(f, x, z, d, what) {
    const room = this.cell(f, x, z) === C.FLOOR ? this.roomOf[f][this.i(x, z)] : -1;
    const px = DX[(d + 1) % 4], pz = DZ[(d + 1) % 4];
    for (let k = 0; k < 9; k++) for (const off of [0, 1, -1, 2, -2, 3, -3, 4, -4]) {
      const cx = x + DX[d] * k + px * off, cz = z + DZ[d] * k + pz * off;
      if (this.cell(f, cx, cz) !== C.FLOOR || this.isBusy(f, cx, cz) || this.blocked.has(`${f},${cx},${cz}`)) continue;
      if (room >= 0 && this.roomOf[f][this.i(cx, cz)] !== room) continue;
      if (this.isPlainWall(f, cx, cz, d)) return [cx, cz];
    }
    throw new Error(`${this.id}: no wall for ${what} near f${f} ${x},${z} side ${d}`);
  }
  addLockers(f, x0, z0, d, n = 2) {
    const [x, z] = this.snapWall(f, x0, z0, d, 'lockers');
    this.busy.add(`${f},${x},${z}`);
    for (let k = 0; k < n; k++) {
      const along = (k - (n - 1) / 2) * 0.95;
      const p = this.wallProp('locker', f, x, z, d, 0.9, 0.62, 2.2, { along });
      this.lockers.push({ id: this.lockers.length, f, x: p.x, z: p.z, yaw: p.yaw, prop: p.id, cx: x, cz: z, dir: d });
    }
  }
  comp(f, x0, z0, d) {
    const [x, z] = this.snapWall(f, x0, z0, d, 'terminal');
    this.busy.add(`${f},${x},${z}`);
    const p = this.wallProp('desk', f, x, z, d, 1.7, 0.8, 0.78);
    const s = this.wallPos(f, x, z, d, 0.8 + WALL_T + 1.0);
    this.comps.push({ id: this.comps.length, f, x: p.x, z: p.z, yaw: p.yaw, hx: s.x, hz: s.z, prop: p.id, cx: x, cz: z, dir: d });
  }
  pod(f, x, z) {
    this.busy.add(`${f},${x},${z}`); this.blocked.add(`${f},${x},${z}`);
    const cx = (x + 0.5) * CELL, cz = (z + 0.5) * CELL;
    const p = this.addProp('pod', f, cx, f * FH, cz, 1.7, 1.7, 3.2);
    this.pods.push({ id: this.pods.length, f, x: cx, z: cz, prop: p.id, cx: x, cz: z });
  }
  spawn(f, x, z) { this.spawnS.push({ f, x: (x + 0.5) * CELL, z: (z + 0.5) * CELL }); this.busy.add(`${f},${x},${z}`); }
  hunter(f, x, z) { this.spawnH = { f, x: (x + 0.5) * CELL, z: (z + 0.5) * CELL }; this.busy.add(`${f},${x},${z}`); }
  light(f, x, z, opts = {}) {
    const y = f * FH + (opts.h || FH - 0.08);
    this.lights.push({ f, x: (x + 0.5) * CELL + (opts.ox || 0), y, z: (z + 0.5) * CELL + (opts.oz || 0), color: opts.color ?? 0xffffff,
      power: opts.power ?? 1, kind: opts.kind || 'panel', flicker: opts.flicker || 0, off: !!opts.off });
  }
  isBusy(f, x, z) { return this.busy.has(`${f},${x},${z}`); }

  // Interior props must never cut a room in two. Try, flood-fill, revert.
  tryCenterProp(room, x, z, make) {
    const f = room.f;
    if (this.isBusy(f, x, z) || this.blocked.has(`${f},${x},${z}`) || this.cell(f, x, z) !== C.FLOOR) return false;
    if (x <= room.x || z <= room.z || x >= room.x + room.w - 1 || z >= room.z + room.d - 1) return false;
    this.blocked.add(`${f},${x},${z}`);
    if (!this.roomConnected(room)) { this.blocked.delete(`${f},${x},${z}`); return false; }
    make((x + 0.5) * CELL, (z + 0.5) * CELL);
    return true;
  }
  roomConnected(room) {
    const f = room.f, seen = new Set(); let start = null, total = 0;
    for (let z = room.z; z < room.z + room.d; z++) for (let x = room.x; x < room.x + room.w; x++) {
      if (this.cell(f, x, z) !== C.FLOOR || this.blocked.has(`${f},${x},${z}`) || this.roomOf[f][this.i(x, z)] !== room.id) continue;
      total++; if (!start) start = [x, z];
    }
    if (!start) return true;
    const q = [start]; seen.add(start.join());
    while (q.length) {
      const [x, z] = q.pop();
      for (let d = 0; d < 4; d++) {
        const nx = x + DX[d], nz = z + DZ[d], k = `${nx},${nz}`;
        if (seen.has(k) || nx < room.x || nz < room.z || nx >= room.x + room.w || nz >= room.z + room.d) continue;
        if (this.getE(f, x, z, d) !== E.NONE) continue;
        if (this.cell(f, nx, nz) !== C.FLOOR || this.blocked.has(`${f},${nx},${nz}`) || this.roomOf[f][this.i(nx, nz)] !== room.id) continue;
        seen.add(k); q.push([nx, nz]);
      }
    }
    return seen.size === total;
  }

  build() {
    return new World(this);
  }
}

export class World {
  constructor(b) {
    for (const k of ['id', 'name', 'W', 'D', 'F', 'theme', 'nEx', 'nEz', 'cells', 'edges', 'tags', 'tagNames', 'roomOf', 'step', 'sdir', 'slen',
      'rooms', 'props', 'lockers', 'comps', 'pods', 'exits', 'spawnS', 'spawnH', 'lights', 'labels', 'ducts']) this[k] = b[k];
    this.ducts = this.ducts || [];
    this.blocked = b.blocked;
    // door, window and vent lists keyed by edge
    this.doors = []; this.windows = []; this.vents = []; this.edgeRef = new Map();
    for (let f = 0; f < this.F; f++) {
      const ed = this.edges[f];
      for (let e = 0; e < ed.length; e++) {
        const t = ed[e];
        if (t !== E.DOOR && t !== E.WINDOW && t !== E.VENT && t !== E.EXIT) continue;
        const g = this.edgeGeom(e);
        const item = { f, e, ...g, y: f * FH };
        if (t === E.DOOR) { item.id = this.doors.length; this.doors.push(item); }
        else if (t === E.WINDOW) { item.id = this.windows.length; this.windows.push(item); }
        else if (t === E.VENT) { item.id = this.vents.length; this.vents.push(item); }
        else { const ex = this.exits.find(x => this.eid(x.cx, x.cz, x.dir) === e); if (ex) Object.assign(ex, g); continue; }
        this.edgeRef.set(f * 1e6 + e, item);
      }
    }
    this.doorOpen = new Uint8Array(this.doors.length);
    this.exitOpen = new Uint8Array(this.exits.length);
    this.exitByEdge = new Map(this.exits.map(x => [this.eid(x.cx, x.cz, x.dir), x.id]));
    // props bucketed by cell for fast collision
    this.bucket = new Map();
    for (const p of this.props) {
      if (!p.solid) continue;
      const x0 = Math.floor(p.x0 / CELL), x1 = Math.floor(p.x1 / CELL), z0 = Math.floor(p.z0 / CELL), z1 = Math.floor(p.z1 / CELL);
      for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) {
        const k = z * this.W + x; if (!this.bucket.has(k)) this.bucket.set(k, []); this.bucket.get(k).push(p);
      }
    }
    this.lockerOcc = new Int32Array(this.lockers.length).fill(-1);
  }
  eid(x, z, d) {
    const W = this.W;
    if (d === 0) return z * (W + 1) + x + 1;
    if (d === 2) return z * (W + 1) + x;
    if (d === 1) return this.nEx + (z + 1) * W + x;
    return this.nEx + z * W + x;
  }
  edgeGeom(e) {
    // returns centre and axis: axis 0 = wall plane normal along x
    if (e < this.nEx) {
      const z = Math.floor(e / (this.W + 1)), x = e % (this.W + 1);
      return { axis: 0, x: x * CELL, z: (z + 0.5) * CELL, ax: x, az: z };
    }
    const k = e - this.nEx, z = Math.floor(k / this.W), x = k % this.W;
    return { axis: 1, x: (x + 0.5) * CELL, z: z * CELL, ax: x, az: z };
  }
  cell(f, x, z) { return (f < 0 || f >= this.F || x < 0 || z < 0 || x >= this.W || z >= this.D) ? C.SOLID : this.cells[f][z * this.W + x]; }
  edge(f, x, z, d) { return (x < 0 || z < 0 || x >= this.W || z >= this.D) ? E.WALL : this.edges[f][this.eid(x, z, d)]; }
  edgeAt(f, e) { return this.edges[f][e]; }

  // vertical spans (global) an edge blocks
  edgeSpans(f, e, t, out) {
    const b = f * FH;
    switch (t) {
      case E.WALL: out.push(b, b + FH); break;
      case E.DOOR: { const d = this.edgeRef.get(f * 1e6 + e); if (d && this.doorOpen[d.id]) out.push(b + DOOR_LINTEL, b + FH); else out.push(b, b + FH); break; }
      case E.WINDOW: out.push(b, b + WIN_LO, b + WIN_HI, b + FH); break;
      case E.VENT: out.push(b + VENT_HI, b + FH); break;
      case E.EXIT: { const id = this.exitByEdge.get(e); if (id !== undefined && this.exitOpen[id]) out.push(b + EXIT_LINTEL, b + FH); else out.push(b, b + FH); break; }
      case E.RAIL: out.push(b, b + RAIL_H); break;
    }
  }
  cellSpans(f, x, z, out) {
    const t = this.cell(f, x, z), b = f * FH;
    switch (t) {
      case C.SOLID: out.push(b, b + FH); break;
      case C.FLOOR: case C.OUT: if (f > 0) out.push(b - 0.25, b); break;
      case C.DUCT: if (f > 0) out.push(b - 0.25, b); out.push(b + VENT_HI, b + FH); break;
      case C.STAIR: { const i = z * this.W + x; const k = this.step[f][i], L = this.slen[f][i]; if (k > 0) out.push(b, b + FH * k / L); break; }
    }
  }
  rampHeight(f, x, z, px, pz) {
    const i = z * this.W + x, k = this.step[f][i], L = this.slen[f][i], d = this.sdir[f][i];
    let t;
    if (d === 0) t = (px - x * CELL) / CELL; else if (d === 2) t = ((x + 1) * CELL - px) / CELL;
    else if (d === 1) t = (pz - z * CELL) / CELL; else t = ((z + 1) * CELL - pz) / CELL;
    t = Math.min(1, Math.max(0, t));
    return f * FH + FH * (k + t) / L;
  }

  // Does a vertical cylinder at (px,pz) from feet+STEP (or feet if exact) to feet+h hit anything?
  collides(px, feet, pz, r, h, exact = false) {
    const lo = feet + (exact ? 0.01 : STEP), hi = feet + h;
    const x0 = Math.floor((px - r) / CELL), x1 = Math.floor((px + r) / CELL);
    const z0 = Math.floor((pz - r) / CELL), z1 = Math.floor((pz + r) / CELL);
    const sp = this._sp || (this._sp = []);
    const f0 = Math.max(0, Math.floor(lo / FH) - 1), f1 = Math.min(this.F - 1, Math.floor(hi / FH) + 1);
    for (let f = f0; f <= f1; f++) {
      for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) {
        sp.length = 0; this.cellSpans(f, x, z, sp);
        if (sp.length && overlapSpans(sp, lo, hi) && circleRect(px, pz, r, x * CELL, z * CELL, (x + 1) * CELL, (z + 1) * CELL)) return true;
      }
      // vertical edges x = X*CELL
      for (let z = z0; z <= z1; z++) for (let X = x0; X <= x1 + 1; X++) {
        if (z < 0 || z >= this.D || X < 0 || X > this.W) continue;
        const e = z * (this.W + 1) + X, t = this.edges[f][e];
        if (!t) continue;
        sp.length = 0; this.edgeSpans(f, e, t, sp);
        if (overlapSpans(sp, lo, hi) && circleRect(px, pz, r, X * CELL - WALL_T, z * CELL - WALL_T, X * CELL + WALL_T, (z + 1) * CELL + WALL_T)) return true;
      }
      for (let Z = z0; Z <= z1 + 1; Z++) for (let x = x0; x <= x1; x++) {
        if (x < 0 || x >= this.W || Z < 0 || Z > this.D) continue;
        const e = this.nEx + Z * this.W + x, t = this.edges[f][e];
        if (!t) continue;
        sp.length = 0; this.edgeSpans(f, e, t, sp);
        if (overlapSpans(sp, lo, hi) && circleRect(px, pz, r, x * CELL - WALL_T, Z * CELL - WALL_T, (x + 1) * CELL + WALL_T, Z * CELL + WALL_T)) return true;
      }
    }
    for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) {
      const list = this.bucket.get(z * this.W + x); if (!list) continue;
      for (const p of list) if (p.y1 > lo && p.y0 < hi && circleRect(px, pz, r, p.x0, p.z0, p.x1, p.z1)) return true;
    }
    return false;
  }
  // highest walkable surface at or below `top`
  groundAt(px, pz, top) {
    const x = Math.floor(px / CELL), z = Math.floor(pz / CELL);
    let best = -50;
    for (let f = 0; f < this.F; f++) {
      const t = this.cell(f, x, z), b = f * FH;
      let s = -99, s2 = -99;
      if (t === C.FLOOR || t === C.OUT) s = b;
      else if (t === C.DUCT) { s = b; s2 = b + FH; }
      else if (t === C.SOLID) s = b + FH;
      else if (t === C.STAIR) s = this.rampHeight(f, x, z, px, pz);
      if (s <= top && s > best) best = s;
      if (s2 <= top && s2 > best) best = s2;
    }
    const list = this.bucket.get(z * this.W + x);
    if (list) for (const p of list) if (px >= p.x0 && px <= p.x1 && pz >= p.z0 && pz <= p.z1 && p.y1 <= top && p.y1 > best) best = p.y1;
    return best;
  }
  ceilAt(px, pz, feet) {
    const x = Math.floor(px / CELL), z = Math.floor(pz / CELL);
    let best = this.F * FH + 2;
    for (let f = 0; f < this.F; f++) {
      const t = this.cell(f, x, z), b = f * FH;
      const cands = [];
      if ((t === C.FLOOR || t === C.OUT) && f > 0) cands.push(b - 0.25);
      else if (t === C.DUCT) { cands.push(b + VENT_HI); if (f > 0) cands.push(b - 0.25); }
      else if (t === C.SOLID) cands.push(b);
      for (const c of cands) if (c >= feet + 0.05 && c < best) best = c;
    }
    const list = this.bucket.get(z * this.W + x);
    if (list) for (const p of list) if (px >= p.x0 && px <= p.x1 && pz >= p.z0 && pz <= p.z1 && p.y0 >= feet + 0.05 && p.y0 < best) best = p.y0;
    return best;
  }
  pointBlocked(px, py, pz) { return this.collides(px, py - 0.02, pz, 0.02, 0.04, true); }
  // sampled line of sight between two points
  los(ax, ay, az, bx, by, bz, step = 0.35) {
    const dx = bx - ax, dy = by - ay, dz = bz - az, L = Math.hypot(dx, dy, dz);
    const n = Math.ceil(L / step);
    for (let i = 1; i < n; i++) {
      const t = i / n;
      if (this.pointBlocked(ax + dx * t, ay + dy * t, az + dz * t)) return false;
    }
    return true;
  }
  floorOf(y) { return Math.max(0, Math.min(this.F - 1, Math.floor((y + 0.5) / FH))); }
  cellAt(px, pz) { return [Math.floor(px / CELL), Math.floor(pz / CELL)]; }
  isOut(px, py, pz) { const [x, z] = this.cellAt(px, pz); return this.cell(0, x, z) === C.OUT && py < FH; }
  inDuct(px, py, pz) { const [x, z] = this.cellAt(px, pz); return this.cell(this.floorOf(py), x, z) === C.DUCT; }
}

function overlapSpans(sp, lo, hi) {
  for (let i = 0; i < sp.length; i += 2) if (sp[i + 1] > lo && sp[i] < hi) return true;
  return false;
}
function circleRect(px, pz, r, x0, z0, x1, z1) {
  const dx = px < x0 ? x0 - px : px > x1 ? px - x1 : 0;
  const dz = pz < z0 ? z0 - pz : pz > z1 ? pz - z1 : 0;
  return dx * dx + dz * dz < r * r;
}
