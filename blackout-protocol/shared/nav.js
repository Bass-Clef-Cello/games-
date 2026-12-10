// Cell graph for bots: A* over walkable cells across storeys.
import { CELL, FH } from './constants.js';
import { C, E, DX, DZ } from './world.js';

export class Nav {
  constructor(world) {
    this.w = world;
    const { W, D, F } = world;
    this.N = W * D * F;
    this.adj = Array.from({ length: this.N }, () => []);
    const id = (f, x, z) => (f * D + z) * W + x;
    this.id = id;
    const walk = (f, x, z) => {
      const t = world.cell(f, x, z);
      return (t === C.FLOOR || t === C.STAIR || t === C.DUCT || t === C.OUT) && !world.blocked.has(`${f},${x},${z}`);
    };
    this.walk = walk;
    for (let f = 0; f < F; f++) for (let z = 0; z < D; z++) for (let x = 0; x < W; x++) {
      if (!walk(f, x, z)) continue;
      const a = id(f, x, z), ta = world.cell(f, x, z);
      for (let d = 0; d < 4; d++) {
        const nx = x + DX[d], nz = z + DZ[d];
        if (!walk(f, nx, nz)) continue;
        const tb = world.cell(f, nx, nz);
        // stairs only connect along their own axis
        if (ta === C.STAIR || tb === C.STAIR) {
          const sd = ta === C.STAIR ? world.sdir[f][z * W + x] : world.sdir[f][nz * W + nx];
          if (d % 2 !== sd % 2) continue;
          if (ta === C.STAIR && tb === C.STAIR) { /* ok */ }
          else if (ta === C.STAIR) { if (world.step[f][z * W + x] !== 0 || d !== (sd + 2) % 4) continue; }
          else if (world.step[f][nz * W + nx] !== 0 || d !== sd) continue;
        }
        const e = world.edge(f, x, z, d);
        let kind = null, cost = 1, ref = null;
        if (e === E.NONE) kind = 'walk';
        else if (e === E.DOOR) { kind = 'door'; cost = 1.4; ref = world.edgeRef.get(f * 1e6 + world.eid(x, z, d)); }
        else if (e === E.WINDOW) { kind = 'window'; cost = 2.2; ref = world.edgeRef.get(f * 1e6 + world.eid(x, z, d)); }
        else if (e === E.VENT) { kind = 'vent'; cost = 1.6; }
        else if (e === E.EXIT) { kind = 'exit'; ref = world.exitByEdge.get(world.eid(x, z, d)); }
        else continue;
        if (ta === C.DUCT || tb === C.DUCT) { if (kind === 'walk') kind = 'duct'; cost *= 1.8; }
        this.adj[a].push({ to: id(f, nx, nz), kind, cost, ref });
      }
      // top of a ramp joins the landing one storey up
      if (ta === C.STAIR) {
        const i = z * W + x, k = world.step[f][i], L = world.slen[f][i], d = world.sdir[f][i];
        if (k === L - 1) {
          const lx = x + DX[d], lz = z + DZ[d];
          if (walk(f + 1, lx, lz)) {
            this.adj[a].push({ to: id(f + 1, lx, lz), kind: 'walk', cost: 1 });
            this.adj[id(f + 1, lx, lz)].push({ to: a, kind: 'walk', cost: 1 });
          }
        }
      }
    }
  }
  nodeOf(px, py, pz) {
    const w = this.w, f = w.floorOf(py), x = Math.floor(px / CELL), z = Math.floor(pz / CELL);
    // a body on a ramp counts as on the ramp's storey
    for (const ff of [f, f - 1, f + 1]) if (ff >= 0 && ff < w.F && this.walk(ff, x, z) && w.cell(ff, x, z) !== C.VOID) {
      if (ff === f || w.cell(ff, x, z) === C.STAIR) return this.id(ff, x, z);
    }
    if (this.walk(f, x, z)) return this.id(f, x, z);
    // nearest walkable neighbour
    for (let d = 0; d < 4; d++) if (this.walk(f, x + DX[d], z + DZ[d])) return this.id(f, x + DX[d], z + DZ[d]);
    return -1;
  }
  pos(n) {
    const W = this.w.W, D = this.w.D, f = Math.floor(n / (W * D)), r = n % (W * D), z = Math.floor(r / W), x = r % W;
    const px = (x + 0.5) * CELL, pz = (z + 0.5) * CELL;
    return { f, x: px, z: pz, y: this.w.groundAt(px, pz, f * FH + 0.5 + (this.w.cell(f, x, z) === C.STAIR ? FH : 0)), cx: x, cz: z };
  }
  // role 's' may crawl vents; hunters may not. exitsOpen: array of booleans
  path(from, to, role, opts = {}) {
    if (from < 0 || to < 0) return null;
    if (from === to) return [{ n: to, kind: 'walk' }];
    const W = this.w.W, D = this.w.D;
    const h = n => { const f = Math.floor(n / (W * D)), r = n % (W * D), z = Math.floor(r / W), x = r % W; return [f, x, z]; };
    const [tf, tx, tz] = h(to);
    const g = new Map([[from, 0]]), came = new Map(), open = [[0, from]];
    const avoid = opts.avoid; // {x,z,r} region to penalise
    let iter = 0;
    while (open.length && iter++ < 6000) {
      // small graph: linear-scan priority queue is fine
      let bi = 0; for (let i = 1; i < open.length; i++) if (open[i][0] < open[bi][0]) bi = i;
      const [, cur] = open[bi]; open[bi] = open[open.length - 1]; open.pop();
      if (cur === to) break;
      const gc = g.get(cur);
      for (const e of this.adj[cur]) {
        if (e.kind === 'vent' || e.kind === 'duct') { if (role !== 's') continue; }
        if (e.kind === 'exit' && !(opts.exitsOpen && opts.exitsOpen[e.ref])) continue;
        let c = e.cost;
        if (role === 'h' && e.kind === 'window') c += 2.5;
        if (avoid) { const p = this.pos(e.to); const dd = Math.hypot(p.x - avoid.x, p.z - avoid.z); if (dd < avoid.r) c += (avoid.r - dd) * 2.5; }
        const ng = gc + c;
        if (ng < (g.get(e.to) ?? Infinity)) {
          g.set(e.to, ng); came.set(e.to, { from: cur, e });
          const [f, x, z] = h(e.to);
          open.push([ng + Math.abs(x - tx) + Math.abs(z - tz) + Math.abs(f - tf) * 3, e.to]);
        }
      }
    }
    if (!came.has(to)) return null;
    const out = []; let n = to;
    while (n !== from) { const c = came.get(n); out.push({ n, kind: c.e.kind, ref: c.e.ref }); n = c.from; }
    return out.reverse();
  }
  // Dijkstra cost (in cells) from one node to every node, binary heap.
  distances(from, role) {
    const N = this.adj.length, dist = new Float32Array(N).fill(Infinity);
    if (from < 0) return dist;
    const hn = [], hd = [];
    const push = (n, d) => { hn.push(n); hd.push(d); let i = hn.length - 1; while (i > 0) { const p = (i - 1) >> 1; if (hd[p] <= hd[i]) break; [hn[p], hn[i]] = [hn[i], hn[p]]; [hd[p], hd[i]] = [hd[i], hd[p]]; i = p; } };
    const pop = () => { const n = hn[0], d = hd[0], ln = hn.pop(), ld = hd.pop(); if (hn.length) { hn[0] = ln; hd[0] = ld; let i = 0; for (;;) { const l = 2 * i + 1, r = l + 1; let m = i; if (l < hn.length && hd[l] < hd[m]) m = l; if (r < hn.length && hd[r] < hd[m]) m = r; if (m === i) break; [hn[m], hn[i]] = [hn[i], hn[m]]; [hd[m], hd[i]] = [hd[i], hd[m]]; i = m; } } return [n, d]; };
    dist[from] = 0; push(from, 0);
    while (hn.length) {
      const [c, d] = pop(); if (d > dist[c]) continue;
      for (const e of this.adj[c]) {
        if ((e.kind === 'vent' || e.kind === 'duct') && role !== 's') continue;
        if (e.kind === 'exit') continue;
        const nd = d + e.cost;
        if (nd < dist[e.to]) { dist[e.to] = nd; push(e.to, nd); }
      }
    }
    return dist;
  }
  reachable(from, role) {
    const seen = new Set([from]), q = [from];
    while (q.length) {
      const c = q.pop();
      for (const e of this.adj[c]) {
        if ((e.kind === 'vent' || e.kind === 'duct') && role !== 's') continue;
        if (e.kind === 'exit') continue;
        if (!seen.has(e.to)) { seen.add(e.to); q.push(e.to); }
      }
    }
    return seen;
  }
}
