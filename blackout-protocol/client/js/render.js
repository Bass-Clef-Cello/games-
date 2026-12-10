// Scene construction and per-frame rendering.
import * as THREE from 'three';
import { CELL, FH, WALL_T } from '/shared/constants.js';
import { C, E, DX, DZ } from '/shared/world.js';
import { THEMES } from '/shared/maps.js';
import { ITEM } from '/shared/cosmetics.js';
import { tex } from './textures.js';
import { Character, HunterArms, buildProps, Terminal, Cradle, ExitDoor, mergeGeos } from './models.js';

// ---------- geometry accumulator ----------
class Acc {
  constructor() { this.p = []; this.n = []; this.u = []; this.c = []; }
  quad(a, b, c, d, nx, ny, nz, ua, ub, uc, ud, sa = 1, sb = 1, sc = 1, sd = 1) {
    // two triangles a b c / a c d, counter-clockwise seen from the normal side
    for (const [v, uv, s] of [[a, ua, sa], [b, ub, sb], [c, uc, sc], [a, ua, sa], [c, uc, sc], [d, ud, sd]]) {
      this.p.push(v[0], v[1], v[2]); this.n.push(nx, ny, nz); this.u.push(uv[0], uv[1]); this.c.push(s, s, s);
    }
  }
  // axis aligned box; faces: bitmask px nx py ny pz nz (1,2,4,8,16,32)
  box(x0, y0, z0, x1, y1, z1, faces = 63, uvs = CELL) {
    const U = (a, b) => [a / uvs, b / uvs];
    if (faces & 1) this.quad([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], 1, 0, 0, U(z1, y0), U(z0, y0), U(z0, y1), U(z1, y1), 0.75, 0.75, 1, 1);
    if (faces & 2) this.quad([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], -1, 0, 0, U(z0, y0), U(z1, y0), U(z1, y1), U(z0, y1), 0.75, 0.75, 1, 1);
    if (faces & 4) this.quad([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], 0, 1, 0, U(x0, z1), U(x1, z1), U(x1, z0), U(x0, z0));
    if (faces & 8) this.quad([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], 0, -1, 0, U(x0, z0), U(x1, z0), U(x1, z1), U(x0, z1), 0.85, 0.85, 0.85, 0.85);
    if (faces & 16) this.quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], 0, 0, 1, U(x0, y0), U(x1, y0), U(x1, y1), U(x0, y1), 0.75, 0.75, 1, 1);
    if (faces & 32) this.quad([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], 0, 0, -1, U(x1, y0), U(x0, y0), U(x0, y1), U(x1, y1), 0.75, 0.75, 1, 1);
  }
  mesh(mat) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    g.computeBoundingSphere();
    const m = new THREE.Mesh(g, mat); m.receiveShadow = true; return m;
  }
}

export function buildWorldMesh(world) {
  const T = THEMES[world.theme];
  const A = { wall: new Acc(), floor: new Acc(), ceil: new Acc(), trim: new Acc(), duct: new Acc(), out: new Acc() };
  const { W, D, F } = world;
  const solidish = t => t === C.SOLID;
  const slabTop = t => t === C.FLOOR || t === C.OUT || t === C.DUCT;
  for (let f = 0; f < F; f++) {
    const b = f * FH;
    for (let z = 0; z < D; z++) for (let x = 0; x < W; x++) {
      const t = world.cell(f, x, z); if (t === C.SOLID) continue;
      const x0 = x * CELL, x1 = x0 + CELL, z0 = z * CELL, z1 = z0 + CELL;
      if (slabTop(t)) (t === C.OUT ? A.out : t === C.DUCT ? A.duct : A.floor).quad([x0, b, z1], [x1, b, z1], [x1, b, z0], [x0, b, z0], 0, 1, 0, [x0 / CELL, z1 / CELL], [x1 / CELL, z1 / CELL], [x1 / CELL, z0 / CELL], [x0 / CELL, z0 / CELL]);
      // ceiling
      let cy = null;
      if (t === C.DUCT) cy = b + 0.95;
      else { const ab = f + 1 < F ? world.cell(f + 1, x, z) : -1; if (ab !== C.VOID) cy = b + FH - (slabTop(ab) ? 0.25 : 0); }
      if (cy != null && t !== C.OUT) (t === C.DUCT ? A.duct : A.ceil).quad([x0, cy, z0], [x1, cy, z0], [x1, cy, z1], [x0, cy, z1], 0, -1, 0, [x0 / CELL, z0 / CELL], [x1 / CELL, z0 / CELL], [x1 / CELL, z1 / CELL], [x0 / CELL, z1 / CELL]);
      if (t === C.STAIR) {
        const i = z * W + x, k = world.step[f][i], L = world.slen[f][i], d = world.sdir[f][i];
        for (let s = 0; s < 3; s++) {
          const h = b + FH * (k + (s + 1) / 3) / L;
          const a0 = s / 3, a1 = (s + 1) / 3;
          let bx0 = x0, bx1 = x1, bz0 = z0, bz1 = z1;
          if (d === 0) { bx0 = x0 + a0 * CELL; bx1 = x0 + a1 * CELL; } if (d === 2) { bx1 = x1 - a0 * CELL; bx0 = x1 - a1 * CELL; }
          if (d === 1) { bz0 = z0 + a0 * CELL; bz1 = z0 + a1 * CELL; } if (d === 3) { bz1 = z1 - a0 * CELL; bz0 = z1 - a1 * CELL; }
          A.floor.box(bx0, b, bz0, bx1, h, bz1, 63);
        }
      }
      // faces against solid fill
      for (let d = 0; d < 4; d++) {
        const n = world.cell(f, x + DX[d], z + DZ[d]);
        if (!solidish(n)) continue;
        const top = t === C.DUCT ? b + 0.95 : b + FH;
        const acc = t === C.DUCT ? A.duct : A.wall;
        if (d === 0) acc.quad([x1, b, z0], [x1, b, z1], [x1, top, z1], [x1, top, z0], -1, 0, 0, [z0 / CELL, 0], [z1 / CELL, 0], [z1 / CELL, (top - b) / FH], [z0 / CELL, (top - b) / FH], 0.7, 0.7, 1, 1);
        if (d === 2) acc.quad([x0, b, z1], [x0, b, z0], [x0, top, z0], [x0, top, z1], 1, 0, 0, [z1 / CELL, 0], [z0 / CELL, 0], [z0 / CELL, (top - b) / FH], [z1 / CELL, (top - b) / FH], 0.7, 0.7, 1, 1);
        if (d === 1) acc.quad([x1, b, z1], [x0, b, z1], [x0, top, z1], [x1, top, z1], 0, 0, -1, [x1 / CELL, 0], [x0 / CELL, 0], [x0 / CELL, (top - b) / FH], [x1 / CELL, (top - b) / FH], 0.7, 0.7, 1, 1);
        if (d === 3) acc.quad([x0, b, z0], [x1, b, z0], [x1, top, z0], [x0, top, z0], 0, 0, 1, [x0 / CELL, 0], [x1 / CELL, 0], [x1 / CELL, (top - b) / FH], [x0 / CELL, (top - b) / FH], 0.7, 0.7, 1, 1);
      }
    }
    // thin walls on edges
    const wallBox = (axis, X, Z, y0, y1, acc = A.wall) => {
      // axis 0: plane x = X*CELL spanning cell row Z; axis 1: plane z = Z*CELL spanning column X
      if (axis === 0) acc.box(X * CELL - WALL_T, b + y0, Z * CELL + WALL_T, X * CELL + WALL_T, b + y1, (Z + 1) * CELL - WALL_T, 1 | 2 | 4 | 8);
      else acc.box(X * CELL + WALL_T, b + y0, Z * CELL - WALL_T, (X + 1) * CELL - WALL_T, b + y1, Z * CELL + WALL_T, 4 | 8 | 16 | 32);
    };
    const edgeAt = (e) => world.edges[f][e];
    for (let e = 0; e < world.edges[f].length; e++) {
      const t = edgeAt(e); if (!t) continue;
      const g = world.edgeGeom(e);
      const [ca, cb] = g.axis === 0 ? [world.cell(f, g.ax - 1, g.az), world.cell(f, g.ax, g.az)] : [world.cell(f, g.ax, g.az - 1), world.cell(f, g.ax, g.az)];
      if (ca === C.SOLID || cb === C.SOLID) continue;
      const X = g.ax, Z = g.az;
      switch (t) {
        case E.WALL: wallBox(g.axis, X, Z, 0, FH); break;
        case E.DOOR: wallBox(g.axis, X, Z, 2.75, FH); break;
        case E.WINDOW: wallBox(g.axis, X, Z, 0, 0.95); wallBox(g.axis, X, Z, 3.0, FH); wallBox(g.axis, X, Z, 0.9, 1.0, A.trim); break;
        case E.VENT: wallBox(g.axis, X, Z, 0.95, FH); wallBox(g.axis, X, Z, 0.9, 1.0, A.trim); break;
        case E.EXIT: wallBox(g.axis, X, Z, 3.3, FH); break;
        case E.RAIL: {
          if (g.axis === 0) { A.trim.box(X * CELL - 0.04, b + 1.0, Z * CELL, X * CELL + 0.04, b + 1.08, (Z + 1) * CELL); A.trim.box(X * CELL - 0.03, b + 0.5, Z * CELL, X * CELL + 0.03, b + 0.55, (Z + 1) * CELL); for (let k = 0; k <= 3; k++) A.trim.box(X * CELL - 0.03, b, Z * CELL + k, X * CELL + 0.03, b + 1.05, Z * CELL + k + 0.06); }
          else { A.trim.box(X * CELL, b + 1.0, Z * CELL - 0.04, (X + 1) * CELL, b + 1.08, Z * CELL + 0.04); A.trim.box(X * CELL, b + 0.5, Z * CELL - 0.03, (X + 1) * CELL, b + 0.55, Z * CELL + 0.03); for (let k = 0; k <= 3; k++) A.trim.box(X * CELL + k, b, Z * CELL - 0.03, X * CELL + k + 0.06, b + 1.05, Z * CELL + 0.03); }
          break;
        }
      }
    }
    // posts where walls meet
    for (let Z = 0; Z <= D; Z++) for (let X = 0; X <= W; X++) {
      let any = false, allSolid = true;
      const inc = [];
      if (Z < D) inc.push(world.edges[f][Z * (W + 1) + X]);
      if (Z > 0) inc.push(world.edges[f][(Z - 1) * (W + 1) + X]);
      if (X < W) inc.push(world.edges[f][world.nEx + Z * W + X]);
      if (X > 0) inc.push(world.edges[f][world.nEx + Z * W + X - 1]);
      for (const t of inc) if (t && t !== E.RAIL) any = true;
      if (!any) continue;
      for (const [cx, cz] of [[X - 1, Z - 1], [X, Z - 1], [X - 1, Z], [X, Z]]) if (world.cell(f, cx, cz) !== C.SOLID) allSolid = false;
      if (allSolid) continue;
      A.wall.box(X * CELL - WALL_T, b, Z * CELL - WALL_T, X * CELL + WALL_T, b + FH, Z * CELL + WALL_T, 63);
    }
  }
  const group = new THREE.Group();
  const wallTex = tex(T.wall), floorTex = tex(T.floor), ceilTex = tex(T.ceil);
  const mats = {
    wall: new THREE.MeshLambertMaterial({ map: wallTex, vertexColors: true }),
    floor: new THREE.MeshLambertMaterial({ map: floorTex, vertexColors: true }),
    ceil: new THREE.MeshLambertMaterial({ map: ceilTex, vertexColors: true }),
    trim: new THREE.MeshLambertMaterial({ color: T.trim, vertexColors: true }),
    duct: new THREE.MeshLambertMaterial({ map: tex('metal'), color: 0x707880, vertexColors: true }),
    out: new THREE.MeshLambertMaterial({ map: tex('concrete'), color: 0x445566, vertexColors: true }),
  };
  for (const k in A) if (A[k].p.length) group.add(A[k].mesh(mats[k]));
  group.add(buildProps(world));
  return group;
}

// ---------- doors, windows dressing ----------
class DoorMesh {
  constructor(d, mat, frameMat) {
    this.d = d;
    this.hinge = new THREE.Group();
    const along = CELL - 2 * WALL_T - 0.05;
    // hinge at one end of the opening
    if (d.axis === 0) { this.hinge.position.set(d.x, d.y, d.z - CELL / 2 + WALL_T); }
    else { this.hinge.position.set(d.x - CELL / 2 + WALL_T, d.y, d.z); }
    const panel = new THREE.Mesh(new THREE.BoxGeometry(d.axis === 0 ? 0.08 : along, 2.7, d.axis === 0 ? along : 0.08), mat);
    if (d.axis === 0) panel.position.set(0, 1.35, along / 2); else panel.position.set(along / 2, 1.35, 0);
    const win = new THREE.Mesh(new THREE.BoxGeometry(d.axis === 0 ? 0.1 : 0.5, 0.5, d.axis === 0 ? 0.5 : 0.1), frameMat);
    win.position.copy(panel.position); win.position.y = 1.9;
    const handle = new THREE.Mesh(new THREE.BoxGeometry(d.axis === 0 ? 0.16 : 0.18, 0.05, d.axis === 0 ? 0.18 : 0.16), frameMat);
    if (d.axis === 0) handle.position.set(0, 1.1, along - 0.2); else handle.position.set(along - 0.2, 1.1, 0);
    this.hinge.add(panel, win, handle);
    this.ang = 0; this.target = 0;
  }
  set(open) { this.target = open ? 1 : 0; }
  update(dt) { this.ang += (this.target - this.ang) * (1 - Math.exp(-9 * dt)); this.hinge.rotation.y = this.d.axis === 0 ? -this.ang * 1.5 : this.ang * 1.5; }
}

// ---------- the renderer ----------
export class Renderer {
  constructor(canvas) {
    this.r = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.r.outputColorSpace = THREE.SRGBColorSpace;
    this.r.toneMapping = THREE.ACESFilmicToneMapping; this.r.toneMappingExposure = 1.45;
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(70, 1, 0.05, 220);
    this.scene.add(this.camera);
    this.quality = 'medium'; this.setQuality('medium');
    this.hemi = new THREE.HemisphereLight(0xffffff, 0x202020, 0.6); this.scene.add(this.hemi);
    this.amb = new THREE.AmbientLight(0xffffff, 0.25); this.scene.add(this.amb);
    this.pool = [];
    for (let i = 0; i < 10; i++) { const l = new THREE.PointLight(0xffffff, 0, 19, 1.35); l.userData = { fix: -1, cur: 0 }; this.scene.add(l); this.pool.push(l); }
    // faint fill that follows the camera so nearby surfaces always read
    this.fill = new THREE.PointLight(0xd8e4ff, 2.2, 9, 1.2); this.scene.add(this.fill);
    this.chars = new Map();
    this.time = 0;
    this.worldGroup = null;
    this.fx = new THREE.Group(); this.scene.add(this.fx);
    this.initFx();
    this.resize();
    addEventListener('resize', () => this.resize());
  }
  setQuality(q) {
    this.quality = q;
    const pr = Math.min(devicePixelRatio || 1, q === 'high' ? 2 : q === 'medium' ? 1.5 : 1);
    this.r.setPixelRatio(pr);
    this.poolSize = q === 'high' ? 10 : q === 'medium' ? 7 : 4;
    this.resize();
  }
  resize() {
    const w = innerWidth, h = innerHeight;
    this.r.setSize(w, h, false); this.camera.aspect = w / h; this.camera.updateProjectionMatrix();
  }

  setWorld(world) {
    if (this.worldGroup) { this.scene.remove(this.worldGroup); this.worldGroup.traverse(o => { if (o.geometry) o.geometry.dispose(); }); }
    for (const [, c] of this.chars) this.removeChar(c);
    this.chars.clear();
    this.world = world;
    const T = THEMES[world.theme];
    this.theme = T;
    this.scene.fog = new THREE.FogExp2(T.fog, T.fogD);
    this.scene.background = new THREE.Color(T.sky);
    this.hemi.color.setHex(T.amb); this.hemi.groundColor.setHex(0x1a1a1a); this.hemi.intensity = T.ambI * 1.7;
    this.amb.color.setHex(T.amb); this.amb.intensity = T.ambI * 0.9;
    const g = new THREE.Group();
    g.add(buildWorldMesh(world));
    // doors
    const doorMat = new THREE.MeshLambertMaterial({ map: tex('metal'), color: world.theme === 'school' ? 0x8a6a4a : world.theme === 'prison' ? 0x5a6a5a : 0x8a9aa4 });
    const frameMat = new THREE.MeshLambertMaterial({ color: 0x1a2a30, transparent: true, opacity: 0.8 });
    this.doors = world.doors.map(d => { const m = new DoorMesh(d, doorMat, frameMat); g.add(m.hinge); m.set(world.doorOpen[d.id]); m.ang = m.target; return m; });
    // broken glass in windows
    const glassMat = new THREE.MeshLambertMaterial({ color: 0xaad8e8, transparent: true, opacity: 0.25, side: THREE.DoubleSide, depthWrite: false });
    for (const w of world.windows) {
      const shard = new THREE.Mesh(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(-1.4, 0, 0), new THREE.Vector3(-0.3, 0, 0), new THREE.Vector3(-1.4, 1.1, 0)]), glassMat);
      shard.geometry.computeVertexNormals();
      shard.position.set(w.x, w.y + 0.98, w.z); if (w.axis === 0) shard.rotation.y = Math.PI / 2; g.add(shard);
      const s2 = shard.clone(); s2.rotation.y += Math.PI; s2.position.y = w.y + 2.95; s2.scale.y = -0.8; g.add(s2);
    }
    // vent grilles
    const grilleMat = new THREE.MeshLambertMaterial({ color: 0x3a4248 });
    for (const v of world.vents) for (let k = 0; k < 4; k++) {
      const bar = new THREE.Mesh(new THREE.BoxGeometry(v.axis === 0 ? 0.04 : CELL - 0.3, 0.03, v.axis === 0 ? CELL - 0.3 : 0.04), grilleMat);
      bar.position.set(v.x, v.y + 0.12 + k * 0.03, v.z); if (k > 0) { bar.position.y = v.y + 0.9; bar.scale.set(1, 1, 1); } g.add(bar);
    }
    // light fixtures
    const fixGeo = new THREE.BoxGeometry(1.2, 0.06, 0.32);
    this.fixMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    const lights = world.lights;
    this.fix = new THREE.InstancedMesh(fixGeo, this.fixMat, Math.max(1, lights.length));
    const mtx = new THREE.Matrix4(), col = new THREE.Color();
    lights.forEach((L, i) => {
      mtx.makeTranslation(L.x, L.y, L.z);
      if (L.kind === 'tiny') mtx.scale(new THREE.Vector3(0.2, 1, 0.3));
      this.fix.setMatrixAt(i, mtx);
      col.setHex(L.off ? 0x1a1a1a : L.color).multiplyScalar(L.off ? 1 : 1.3); this.fix.setColorAt(i, col);
    });
    this.fix.instanceMatrix.needsUpdate = true; if (this.fix.instanceColor) this.fix.instanceColor.needsUpdate = true;
    g.add(this.fix);
    this.flickers = lights.map((L, i) => L.flicker && !L.off ? i : -1).filter(i => i >= 0);
    for (const l of this.pool) { l.userData.fix = -1; l.intensity = 0; }
    // labels for room names (lobby kiosks use these too)
    this.worldGroup = g; this.scene.add(g);
    this.terminals = new Map(); this.cradles = []; this.exitDoors = [];
    this.lockerDoors = new Map();
  }
  setupMatch(world, compIds, podTheme) {
    for (const t of this.terminals.values()) this.worldGroup.remove(t.group);
    this.terminals = new Map();
    world.comps.forEach(c => { const t = new Terminal(c); t.setActive(compIds.includes(c.id)); this.worldGroup.add(t.group); this.terminals.set(c.id, t); });
    const pd = ITEM[podTheme]?.data || ITEM.p_standard.data;
    this.cradles = world.pods.map(p => { const cr = new Cradle(p, pd.color, pd.gold); this.worldGroup.add(cr.group); return cr; });
    this.exitDoors = world.exits.map(x => { const d = new ExitDoor(x, world); this.worldGroup.add(d.group); return d; });
  }

  // ---------- characters ----------
  getChar(id, role, cos) {
    let c = this.chars.get(id);
    if (c && c.role !== role) { this.removeChar(c); c = null; }
    if (!c) {
      c = new Character(role, cos); c.id = id;
      c.shadow = new THREE.Mesh(new THREE.CircleGeometry(role === 'h' ? 0.7 : 0.45, 16), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.45, depthWrite: false }));
      c.shadow.rotation.x = -Math.PI / 2;
      this.scene.add(c.root); this.scene.add(c.shadow);
      this.chars.set(id, c); c.cosKey = JSON.stringify(cos);
    } else if (cos && JSON.stringify(cos) !== c.cosKey) { c.setCosmetics(cos); c.cosKey = JSON.stringify(cos); }
    return c;
  }
  removeChar(c) { this.scene.remove(c.root); this.scene.remove(c.shadow); if (c.tether) this.fx.remove(c.tether); this.chars.delete(c.id); }
  pruneChars(keep) { for (const [id, c] of [...this.chars]) if (!keep.has(id)) this.removeChar(c); }

  // ---------- fx ----------
  initFx() {
    // dust motes around the camera
    const n = 500, pos = new Float32Array(n * 3);
    for (let i = 0; i < n * 3; i++) pos[i] = (Math.random() - 0.5) * 24;
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    this.dust = new THREE.Points(g, new THREE.PointsMaterial({ color: 0xd8d0c0, size: 0.04, transparent: true, opacity: 0.5, depthWrite: false }));
    this.fx.add(this.dust);
    // pooled footprints and sparks
    this.prints = [];
    const pm = new THREE.MeshBasicMaterial({ color: 0xff3020, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending });
    for (let i = 0; i < 90; i++) { const m = new THREE.Mesh(new THREE.PlaneGeometry(0.16, 0.3), pm.clone()); m.rotation.x = -Math.PI / 2; m.visible = false; this.fx.add(m); this.prints.push({ m, t: 0 }); }
    this.pi = 0;
    this.sparks = [];
    for (let i = 0; i < 160; i++) { const m = new THREE.Mesh(new THREE.SphereGeometry(0.035, 4, 3), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, depthWrite: false })); m.visible = false; this.fx.add(m); this.sparks.push({ m, v: new THREE.Vector3(), t: 0 }); }
    this.si = 0;
    this.tetherMat = new THREE.MeshBasicMaterial({ color: 0xff3020, transparent: true, opacity: 0.7 });
  }
  footprint(x, y, z, yaw) {
    const p = this.prints[this.pi++ % this.prints.length];
    p.m.position.set(x, y + 0.02, z); p.m.rotation.z = yaw; p.m.visible = true; p.t = 4; p.m.material.opacity = 0.7;
  }
  burst(x, y, z, color, n = 6, kind = 'dust') {
    for (let i = 0; i < n; i++) {
      const s = this.sparks[this.si++ % this.sparks.length];
      s.m.position.set(x + (Math.random() - 0.5) * 0.2, y + 0.05, z + (Math.random() - 0.5) * 0.2);
      s.m.material.color.setHex(kind === 'glitch' ? [0xff40ff, 0x40ffff, 0xffff40][i % 3] : color);
      const up = kind === 'ember' || kind === 'spark' ? 2.2 : kind === 'frost' ? 0.3 : 0.8;
      s.v.set((Math.random() - 0.5) * 1.5, Math.random() * up + 0.2, (Math.random() - 0.5) * 1.5);
      s.t = kind === 'frost' ? 1.6 : 0.7; s.max = s.t; s.m.visible = true; s.grav = kind === 'ember' ? -0.5 : 4; s.kind = kind;
    }
  }
  tether(c, from, to) {
    if (!c.tether) { c.tether = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1, 6), this.tetherMat); this.fx.add(c.tether); }
    const d = to.clone().sub(from), L = d.length();
    c.tether.position.copy(from).addScaledVector(d, 0.5); c.tether.scale.set(1, L, 1);
    c.tether.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
    c.tether.visible = true;
  }

  // ---------- per frame ----------
  updateLights(dt, cam) {
    const W = this.world; if (!W) return;
    this.lightT = (this.lightT || 0) - dt;
    if (this.lightT <= 0) {
      this.lightT = 0.2;
      const cand = [];
      W.lights.forEach((L, i) => { if (L.off) return; const dy = L.y - cam.y; if (L.kind === 'tiny' && Math.abs(dy) > 3) return; if (dy < -1.5 || dy > 4.2) return; const d = (L.x - cam.x) ** 2 + (L.z - cam.z) ** 2; if (d < 1300) cand.push([d, i]); });
      cand.sort((a, b) => a[0] - b[0]);
      const want = new Set(cand.slice(0, this.poolSize).map(c => c[1]));
      const free = [];
      for (const l of this.pool) { if (!want.has(l.userData.fix)) free.push(l); else want.delete(l.userData.fix); }
      for (const idx of want) { const l = free.pop(); if (!l) break; const L = W.lights[idx]; l.userData.fix = idx; l.userData.cur = 0; l.position.set(L.x, L.y - 0.35, L.z); l.color.setHex(L.color); }
      for (const l of free) l.userData.fix = -1;
      this.pool.forEach((l, i) => { if (i >= this.poolSize) l.userData.fix = -1; });
    }
    const flick = new Set();
    for (const i of this.flickers) {
      const L = W.lights[i];
      const on = Math.sin(this.time * (7 + i % 5) + i) + Math.sin(this.time * 23 + i * 3) * 0.6 > -0.9 * (1 - L.flicker) - 0.4;
      flick.add(on ? i : -i - 1);
      const col = new THREE.Color(on ? L.color : 0x202020); if (on) col.multiplyScalar(1.3);
      this.fix.setColorAt(i, col);
    }
    if (this.flickers.length && this.fix.instanceColor) this.fix.instanceColor.needsUpdate = true;
    for (const l of this.pool) {
      const idx = l.userData.fix;
      let target = 0;
      if (idx >= 0) { const L = W.lights[idx]; target = (L.kind === 'tiny' ? 5 : 34) * L.power; if (flick.has(-idx - 1)) target *= 0.08; }
      l.userData.cur += (target - l.userData.cur) * (1 - Math.exp(-10 * dt));
      l.intensity = l.userData.cur;
    }
  }
  frame(dt, camPos) {
    this.time += dt;
    this.updateLights(dt, camPos);
    this.fill.position.set(camPos.x, camPos.y + 0.6, camPos.z);
    // dust follows the camera
    const p = this.dust.geometry.attributes.position;
    for (let i = 0; i < p.count; i++) {
      let x = p.getX(i) + Math.sin(this.time * 0.3 + i) * dt * 0.05, y = p.getY(i) - dt * 0.03, z = p.getZ(i);
      if (y < -3) y += 6;
      p.setXYZ(i, x, y, z);
    }
    p.needsUpdate = true;
    this.dust.position.set(camPos.x, camPos.y, camPos.z);
    for (const pr of this.prints) if (pr.t > 0) { pr.t -= dt; pr.m.material.opacity = Math.max(0, pr.t / 4) * 0.7; if (pr.t <= 0) pr.m.visible = false; }
    for (const s of this.sparks) if (s.t > 0) {
      s.t -= dt; s.v.y -= s.grav * dt; s.m.position.addScaledVector(s.v, dt);
      s.m.material.opacity = Math.max(0, s.t / s.max); if (s.t <= 0) s.m.visible = false;
    }
    if (this.doors) for (const d of this.doors) d.update(dt);
    for (const c of this.cradles || []) c.update(dt, this.time);
    for (const x of this.exitDoors || []) x.update(dt);
    for (const t of this.terminals?.values() || []) t.update(this.time, this.camera.position);
    this.r.render(this.scene, this.camera);
  }
}
