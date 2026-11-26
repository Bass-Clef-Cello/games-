// ============================================================================
// 03c-towers — skyscrapers you can go inside. Every tower is a real building:
// a glass curtain wall over floor slabs, a lobby with doors at street level,
// a switchback stair core (ramps) running all the way to the roof, and a
// decorated interior on every floor:
//   • storage / office — white-painted brick, a checkered floor, a long
//     counter, crates and metal shelving under bare ceiling lights
//   • rustic — plank walls and floors, barrels, tables and a bar
//   • penthouse (top floor) — floor-to-ceiling glass, carpet, a white column,
//     a bed with a grey quilt, a glass desk and a sofa
// All towers in the world share a handful of merged meshes (per material and
// map region), so they cost few draw calls. Floors can still be shot out:
// the floor and everything above it collapses (a per-tower clip height hides
// it in the shader; its colliders are removed).
// ============================================================================
const CITY = { towers: [], parts: new Map(), top: new Float32Array(160).fill(1e5), mats: null, interiors: [] };
const CITY_TOP_U = { value: CITY.top };
function cityTex(kind) {
  const S = 256, c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d'), R = mulberry32(kind.length * 977);
  if (kind === 'brick') { g.fillStyle = '#d8d8d4'; g.fillRect(0, 0, S, S); for (let r = 0; r < 8; r++) for (let k = 0; k < 4; k++) { const x = (k + (r % 2) * 0.5) * 64, y = r * 32, l = 225 + R() * 25; g.fillStyle = `rgb(${l},${l},${l - 4})`; g.fillRect(x + 3, y + 3, 58, 26); if (x + 64 > S) g.fillRect(x - S + 3, y + 3, 58, 26); } }
  else if (kind === 'plank') { for (let r = 0; r < 8; r++) { const l = 0.75 + R() * 0.3; g.fillStyle = `rgb(${150 * l | 0},${102 * l | 0},${62 * l | 0})`; g.fillRect(0, r * 32, S, 32); g.fillStyle = 'rgba(40,20,5,.55)'; g.fillRect(0, r * 32, S, 3); for (let k = 0; k < 6; k++) { g.fillStyle = 'rgba(60,30,10,.18)'; g.fillRect(0, r * 32 + 6 + k * 4, S, 1); } g.fillRect((R() * S) | 0, r * 32, 3, 32); } }
  else if (kind === 'checker') { for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { g.fillStyle = (i + j) % 2 ? '#8a98b0' : '#c8d0dc'; g.fillRect(i * 64, j * 64, 64, 64); } g.strokeStyle = 'rgba(60,70,90,.5)'; g.lineWidth = 2; for (let i = 0; i <= 4; i++) { g.beginPath(); g.moveTo(i * 64, 0); g.lineTo(i * 64, S); g.stroke(); g.beginPath(); g.moveTo(0, i * 64); g.lineTo(S, i * 64); g.stroke(); } }
  else if (kind === 'carpet') { g.fillStyle = '#b8b0a4'; g.fillRect(0, 0, S, S); for (let i = 0; i < 4000; i++) { const l = 160 + R() * 50; g.fillStyle = `rgba(${l},${l - 6},${l - 14},.35)`; g.fillRect(R() * S, R() * S, 2, 2); } }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
function clipShader(sh) {
  sh.uniforms.uTop = CITY_TOP_U;
  sh.vertexShader = 'attribute float tid; varying float vTid; varying float vWY;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvTid = tid; vWY = (modelMatrix * vec4(transformed, 1.0)).y;');
  sh.fragmentShader = 'uniform float uTop[160]; varying float vTid; varying float vWY;\n' + sh.fragmentShader.replace('void main() {', 'void main() {\n  if (vWY > uTop[int(vTid + 0.5)]) discard;');
}
function cityMats() {
  if (CITY.mats) return CITY.mats; const M = {}, tile = { brick: 2.4, plank: 2.6, checker: 2.4, carpet: 3 };
  for (const k of ['plain', 'brick', 'plank', 'checker', 'carpet']) { const m = new THREE.MeshLambertMaterial({ vertexColors: true, map: k === 'plain' ? null : cityTex(k) }); if (m.map) m.map.repeat.set(1 / tile[k], 1 / tile[k]); m.onBeforeCompile = clipShader; m.customProgramCacheKey = () => 'clip' + k; M[k] = m; }
  M.ceil = new THREE.MeshBasicMaterial({ vertexColors: true }); M.ceil.onBeforeCompile = clipShader; M.ceil.customProgramCacheKey = () => 'clipC';
  M.light = new THREE.MeshBasicMaterial({ vertexColors: true }); M.light.onBeforeCompile = clipShader; M.light.customProgramCacheKey = () => 'clipL';
  M.glass = new THREE.MeshPhongMaterial({ color: 0x9ec8e8, transparent: true, opacity: 0.32, shininess: 120, specular: 0xffffff, depthWrite: false, side: THREE.DoubleSide, vertexColors: true }); M.glass.onBeforeCompile = clipShader; M.glass.customProgramCacheKey = () => 'clipG';
  M.depth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }); M.depth.onBeforeCompile = clipShader; M.depth.customProgramCacheKey = () => 'clipD';
  return (CITY.mats = M);
}
// geometry accumulation: boxes and cylinders with UVs in metres, vertex colours and the tower id
const _cc = new THREE.Color();
function cpart(mat, ck, cast) { const key = mat + (cast ? '|S' : '|i') + '|' + ck; let p = CITY.parts.get(key); if (!p) CITY.parts.set(key, p = { mat, cast, ck, P: [], N: [], U: [], C: [], T: [] }); return p; }
function cbox(T, mat, x0, y0, z0, x1, y1, z1, hex, cast = false) {
  const p = cpart(mat, T.ck, cast); _cc.set(hex); const r = _cc.r, g = _cc.g, b = _cc.b;
  const F = [[[1, 0, 0], [[x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1]], 'zy'], [[-1, 0, 0], [[x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0]], 'zy'], [[0, 1, 0], [[x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0]], 'xz'], [[0, -1, 0], [[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]], 'xz'], [[0, 0, 1], [[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]], 'xy'], [[0, 0, -1], [[x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0]], 'xy']];
  for (const [n, q, ax] of F) for (const i of [0, 1, 2, 0, 2, 3]) { const v = q[i]; p.P.push(v[0], v[1], v[2]); p.N.push(n[0], n[1], n[2]); p.U.push(ax === 'zy' ? v[2] : v[0], ax === 'xz' ? v[2] : v[1]); p.C.push(r, g, b); p.T.push(T.idx); }
}
function cgeo(T, mat, geo0, x, y, z, hex, cast = false) {
  const p = cpart(mat, T.ck, cast), q = geo0.index ? geo0.toNonIndexed() : geo0.clone(); q.translate(x, y, z); _cc.set(hex);
  const P = q.attributes.position, N = q.attributes.normal, U = q.attributes.uv; for (let i = 0; i < P.count; i++) { p.P.push(P.getX(i), P.getY(i), P.getZ(i)); p.N.push(N.getX(i), N.getY(i), N.getZ(i)); p.U.push(U ? U.getX(i) * 2 : 0, U ? U.getY(i) * 2 : 0); p.C.push(_cc.r, _cc.g, _cc.b); p.T.push(T.idx); } q.dispose();
}
function buildCityMeshes() {
  const M = cityMats();
  for (const p of CITY.parts.values()) {
    if (!p.P.length) continue; const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(p.P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(p.N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(p.U, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(p.C, 3)); g.setAttribute('tid', new THREE.Float32BufferAttribute(p.T, 1)); g.computeBoundingSphere();
    const m = new THREE.Mesh(g, M[p.mat]); m.castShadow = p.cast; m.receiveShadow = p.cast; // interiors stay bright (lit as if by the big windows) if (p.cast) m.customDepthMaterial = M.depth; if (p.mat === 'glass') m.renderOrder = 2;
    m.matrixAutoUpdate = false; m.updateMatrix(); WORLD.staticRoot.add(m);
    if (!p.cast && p.mat !== 'glass' && p.mat !== 'ceil') CITY.interiors.push({ m, c: g.boundingSphere.center.clone() });
    p.P = p.N = p.U = p.C = p.T = null;
  }
  CITY.parts.clear();
}
function updateCityLOD() { // interiors are only drawn when you're near enough to see in
  const cp = camera.position; for (const I of CITY.interiors) I.m.visible = Math.hypot(I.c.x - cp.x, I.c.z - cp.z) < 170 && cp.y - I.c.y < 200;
}

// --- the tower ---------------------------------------------------------------------
function tower(x, z, w, d, h, hex, y = null) {
  const gnd = y ?? H(x, z);
  if (footprintBlocked(x - w / 2, z - d / 2, x + w / 2, z + d / 2)) return null; claimFootprint(x - w / 2 - 0.6, z - d / 2 - 0.6, x + w / 2 + 0.6, z + d / 2 + 0.6);
  if (CITY.towers.length >= CITY.top.length) return null;
  // the tower stands on a level plinth at the highest ground under it, so hillsides never poke into the lobby
  const hs = [[x - w / 2, z - d / 2], [x + w / 2, z - d / 2], [x - w / 2, z + d / 2], [x + w / 2, z + d / 2], [x, z]].map(([u, v]) => H(u, v)), hiG = Math.max(gnd, ...hs), loG = Math.min(gnd, ...hs);
  const fh = 4.5, n = clamp(Math.round((h + 1) / fh), 3, 13), L0 = hiG + 0.05, R = mulberry32((x * 73856093) ^ (z * 19349663));
  const T = { x, z, w, d, b: L0, fh, n, hex, alive: n, floors: [], idx: CITY.towers.length, ck: Math.floor(x / 80) + ',' + Math.floor(z / 80) };
  CITY.towers.push(T); (WORLD.towers = WORLD.towers || []).push(T);
  const X0 = x - w / 2, X1 = x + w / 2, Z0 = z - d / 2, Z1 = z + d / 2, t = 0.35, dark = new THREE.Color(hex).multiplyScalar(0.45).getHex(), frame = 0x3a4048;
  const floors = []; for (let k = 0; k < n; k++) { const p = { id: PIECE_ID++, env: true, mat: 'stone', hex, alive: true, maxHp: 700, hp: 700, tower: T, idx: k, colliders: [], pos: new THREE.Vector3(x, L0 + k * fh + fh / 2, z) }; WORLD.pieces.set(p.id, p); floors.push(p); } T.floors = floors;
  const col = (k, x0, y0, z0, x1, y1, z1, o = {}) => { const c = boxCollider(Math.min(x0, x1), y0, Math.min(z0, z1), Math.max(x0, x1), y1, Math.max(z0, z1), floors[k], { mat: 'stone' }); if (o.pass) c.passRay = true; floors[k].colliders.push(c); if (!floors[k].collider) floors[k].collider = c; return c; };
  // stair core: two lanes along the low-z wall, switching back each floor
  const xa = X0 + 2.0, xb = xa + 7.0, lane = [[Z0 + t + 0.15, Z0 + t + 2.35], [Z0 + t + 2.35, Z0 + t + 4.55]];
  const themes = []; for (let k = 0; k < n; k++) themes.push(k === 0 ? 'lobby' : k === n - 1 ? 'penthouse' : R() < 0.55 ? 'office' : 'rustic');
  for (let k = 0; k < n; k++) {
    const Lk = L0 + k * fh, Lt = Lk + fh, th = themes[k], pent = th === 'penthouse', lobby = th === 'lobby';
    // floor slab (with the stairwell hole above the previous floor's ramp)
    const floorMat = th === 'rustic' ? 'plank' : pent ? 'carpet' : 'checker', slabCol = th === 'rustic' ? 0xffffff : pent ? 0xffffff : 0xffffff;
    const hole = k > 0 ? lane[(k - 1) % 2] : null;
    const rects = hole ? [[X0, Z0, X1, hole[0]], [X0, hole[1], X1, Z1], [X0, hole[0], xa, hole[1]], [xb, hole[0], X1, hole[1]]] : [[X0, Z0, X1, Z1]];
    for (const [a0, b0, a1, b1] of rects) { if (a1 - a0 < 0.05 || b1 - b0 < 0.05) continue; cbox(T, 'plain', a0, Lk - 0.05, b0, a1, Lk - 0.049, b1, 0xffffff, true); cbox(T, 'ceil', a0, Lk - 0.3, b0, a1, Lk - 0.06, b1, 0xd6d4ce); cbox(T, floorMat, a0, Lk - 0.05, b0, a1, Lk, b1, slabCol); col(k, a0, Lk - 0.3, b0, a1, Lk, b1); }
    // curtain wall: spandrel band (solid) and glass (you can see and shoot through it, but not walk through it)
    const sp = lobby ? 0.0 : pent ? 0.35 : 0.95, gl0 = Lk + sp, gl1 = Lt - 0.3;
    const doorAt = (ax, c0) => !lobby ? [] : ax === 'x' && c0 === Z1 ? [x] : ax === 'z' && c0 === X1 ? [z] : []; // lobby doors on the two faces away from the stairs
    for (const [ax, a0, a1, c0] of [['x', X0, X1, Z0], ['x', X0, X1, Z1], ['z', Z0, Z1, X0], ['z', Z0, Z1, X1]]) {
      const segs = []; let s0 = a0; for (const gx of doorAt(ax, c0)) { segs.push([s0, gx - 1.4]); s0 = gx + 1.4; } segs.push([s0, a1]);
      for (const [u0, u1] of segs) {
        const box = (y0, y1, th2, m, colr, o) => { if (ax === 'x') { cbox(T, m, u0, y0, c0 - th2 / 2, u1, y1, c0 + th2 / 2, colr, m !== 'glass'); if (o !== false) col(k, u0, y0, c0 - 0.2, u1, y1, c0 + 0.2, o || {}); } else { cbox(T, m, c0 - th2 / 2, y0, u0, c0 + th2 / 2, y1, u1, colr, m !== 'glass'); if (o !== false) col(k, c0 - 0.2, y0, u0, c0 + 0.2, y1, u1, o || {}); } };
        if (sp > 0) box(Lk - 0.3, gl0, t, 'plain', hex);
        box(gl0, gl1, 0.08, 'glass', pent ? 0xd8f0ff : 0xb8d8f0, { pass: true });
        box(gl1, Lt, t, 'plain', hex, k === n - 1 ? {} : false);
      }
      for (const gx of doorAt(ax, c0)) { if (ax === 'x') cbox(T, 'plain', gx - 1.5, Lk + 3, c0 - 0.2, gx + 1.5, Lk + 3.3, c0 + 0.2, 0x2a2f36, true); else cbox(T, 'plain', c0 - 0.2, Lk + 3, gx - 1.5, c0 + 0.2, Lk + 3.3, gx + 1.5, 0x2a2f36, true); }
    }
    // interior lights, and the furniture for this floor's theme
    const iz0 = lane[1][1] + 0.5, ix0 = X0 + t + 0.3, ix1 = X1 - t - 0.3, iz1 = Z1 - t - 0.3, cx = (ix0 + ix1) / 2, cz = (iz0 + iz1) / 2;
    for (let i = 0; i < 3; i++) cbox(T, 'light', X0 + w * (i + 1) / 4 - 0.4, Lt - 0.42, z - 0.25, X0 + w * (i + 1) / 4 + 0.4, Lt - 0.32, z + 0.25, pent ? 0xfff4e0 : 0xfff0c8);
    furnishFloor(T, k, th, { ix0, ix1, iz0, iz1, cx, cz, Lk, Lt, xb, X0, X1, Z0, Z1, R, col });
    // the ramp up to the next floor (or the roof)
    const ln = lane[k % 2], dir = k % 2 === 0 ? 0 : 1;
    const rc = addCollider({ kind: 'ramp', x0: xa, y0: Lk, z0: ln[0], x1: xb, y1: Lt, z1: ln[1], dir, ref: floors[k], mat: 'stone' }); floors[k].colliders.push(rc);
    for (let i = 0; i < 10; i++) { const s0 = xa + (xb - xa) * i / 10, s1 = xa + (xb - xa) * (i + 1) / 10, hgt = fh * (i + 1) / 10; if (dir === 0) cbox(T, 'plain', s0, Lk, ln[0], s1, Lk + hgt, ln[1], 0x8a8f96, true); else cbox(T, 'plain', xb - (s1 - xa), Lk, ln[0], xb - (s0 - xa), Lk + hgt, ln[1], 0x8a8f96, true); }
    cbox(T, 'plain', xa, Lk, ln[k % 2 ? 0 : 1] - 0.04, xb, Lk + fh * 0.5 + 1, ln[k % 2 ? 0 : 1] + 0.04, 0x30363e); // stair rail
  }
  // plinth and entrance ramps where the street is lower than the lobby
  if (L0 - loG > 0.3) { cbox(T, 'plain', X0 - 0.3, loG - 0.8, Z0 - 0.3, X1 + 0.3, L0 - 0.3, Z1 + 0.3, 0x8a8680, true); boxCollider(X0 - 0.3, loG - 0.8, Z0 - 0.3, X1 + 0.3, L0 - 0.25, Z1 + 0.3, null, { mat: 'stone' }); }
  for (const [fx2, fz2, dir] of [[x, Z1, 3], [X1, z, 1]]) {
    const ox = dir === 1 ? fx2 + 3 : fx2, oz = dir === 3 ? fz2 + 3 : fz2, g = H(ox, oz); if (L0 - g < 0.3) continue;
    const r0 = dir === 3 ? [x - 1.5, Z1 + 0.3, x + 1.5, Z1 + 3.3] : [X1 + 0.3, z - 1.5, X1 + 3.3, z + 1.5];
    addCollider({ kind: 'ramp', x0: r0[0], y0: g - 0.1, z0: r0[1], x1: r0[2], y1: L0, z1: r0[3], dir, mat: 'stone' });
    for (let i = 0; i < 6; i++) { const hgt = g - 0.1 + (L0 - g + 0.1) * (i + 1) / 6, f0 = 3 * i / 6, f1 = 3 * (i + 1) / 6; if (dir === 3) cbox(T, 'plain', r0[0], g - 0.6, r0[3] - f1, r0[2], hgt, r0[3] - f0, 0x9a968e, true); else cbox(T, 'plain', r0[2] - f1, g - 0.6, r0[1], r0[2] - f0, hgt, r0[3], 0x9a968e, true); }
  }
  // roof: slab with the last stair hole, parapet, plant room and antenna; corner columns run the full height
  const top = L0 + n * fh, lastLane = lane[(n - 1) % 2];
  for (const [a0, b0, a1, b1] of [[X0, Z0, X1, lastLane[0]], [X0, lastLane[1], X1, Z1], [X0, lastLane[0], xa, lastLane[1]], [xb, lastLane[0], X1, lastLane[1]]]) { cbox(T, 'plain', a0, top - 0.06, b0, a1, top, b1, 0x9a9a9a, true); cbox(T, 'ceil', a0, top - 0.3, b0, a1, top - 0.07, b1, 0xe2e0da); col(n - 1, a0, top - 0.3, b0, a1, top, b1); }
  for (const [a0, b0, a1, b1] of [[X0, Z0, X1, Z0 + 0.3], [X0, Z1 - 0.3, X1, Z1], [X0, Z0, X0 + 0.3, Z1], [X1 - 0.3, Z0, X1, Z1]]) { cbox(T, 'plain', a0, top, b0, a1, top + 1.1, b1, 0xe0e0e0, true); col(n - 1, a0, top, b0, a1, top + 1.1, b1); }
  cbox(T, 'plain', x + 1, top, z + 1, x + w / 2 - 1, top + 2.4, z + d / 2 - 1, 0x6a7078, true); col(n - 1, x + 1, top, z + 1, x + w / 2 - 1, top + 2.4, z + d / 2 - 1);
  cbox(T, 'plain', x - 3, top, z + 2, x - 2.85, top + 7, z + 2.15, 0xdddddd, true); cbox(T, 'light', x - 3.1, top + 7, z + 1.9, x - 2.75, top + 7.35, z + 2.25, 0xff4d5e);
  for (const [cx2, cz2] of [[X0, Z0], [X1, Z0], [X0, Z1], [X1, Z1]]) cbox(T, 'plain', cx2 - 0.35, L0 - 0.3, cz2 - 0.35, cx2 + 0.35, top + 0.4, cz2 + 0.35, dark, true);
  for (let i = 1; i < Math.round(w / 3.3); i++) { const mx = X0 + w * i / Math.round(w / 3.3); for (const zz of [Z0, Z1]) cbox(T, 'plain', mx - 0.08, L0, zz - 0.12, mx + 0.08, top, zz + 0.12, frame, true); }
  for (let i = 1; i < Math.round(d / 3.3); i++) { const mz = Z0 + d * i / Math.round(d / 3.3); for (const xx of [X0, X1]) cbox(T, 'plain', xx - 0.12, L0, mz - 0.08, xx + 0.12, top, mz + 0.08, frame, true); }
  return T;
}
const crate = (T, x, y, z, s, hex = 0x6a5038) => { cbox(T, 'plank', x - s / 2, y, z - s / 2, x + s / 2, y + s, z + s / 2, hex); cbox(T, 'plain', x - s / 2 - 0.02, y + s * 0.45, z - s / 2 - 0.02, x + s / 2 + 0.02, y + s * 0.55, z + s / 2 + 0.02, 0x2a2420); };
function furnishFloor(T, k, th, A) {
  const { ix0, ix1, iz0, iz1, cx, cz, Lk, Lt, R, col } = A, W = ix1 - ix0, D = iz1 - iz0; if (W < 4 || D < 3) return;
  const box = (m, x0, y0, z0, x1, y1, z1, hex, solid = true) => { cbox(T, m, x0, y0, z0, x1, y1, z1, hex); if (solid) col(k, x0, y0, z0, x1, y1, z1); };
  const loot = (p, x, z) => { if (R() < p) WORLD.lootSpots.push(new THREE.Vector3(x, Lk + 0.4, z)); };
  if (th === 'office') { // image 1: white brick walls, checkered floor, a counter, crates and shelving
    const wz = iz0 + D * 0.55, dx = ix0 + W * (0.25 + R() * 0.5);
    box('brick', ix0, Lk, wz - 0.15, dx - 0.8, Lt - 0.3, wz + 0.15, 0xf0f0ec); box('brick', dx + 0.8, Lk, wz - 0.15, ix1, Lt - 0.3, wz + 0.15, 0xf0f0ec); box('brick', dx - 0.8, Lk + 2.4, wz - 0.15, dx + 0.8, Lt - 0.3, wz + 0.15, 0xf0f0ec, false);
    box('plank', ix0 + 0.6, Lk, iz0 + 0.8, ix0 + W * 0.6, Lk + 1.0, iz0 + 1.4, 0x4a4038); cbox(T, 'plain', ix0 + 0.55, Lk + 1.0, iz0 + 0.75, ix0 + W * 0.6 + 0.05, Lk + 1.08, iz0 + 1.45, 0x3a3a3e);
    crate(T, ix1 - 1.2, Lk, iz0 + 1.2, 1.0); crate(T, ix1 - 1.2, Lk + 1.0, iz0 + 1.2, 0.8, 0x5a4430); col(k, ix1 - 1.7, Lk, iz0 + 0.7, ix1 - 0.7, Lk + 1.8, iz0 + 1.7);
    for (let s = 0; s < 2; s++) { const sx = ix1 - 0.8 - s * 1.7; for (let lv = 0; lv < 4; lv++) cbox(T, 'plain', sx - 0.75, Lk + 0.3 + lv * 0.6, iz1 - 0.6, sx + 0.75, Lk + 0.36 + lv * 0.6, iz1 - 0.05, 0x4a7a6a); for (const ex of [-0.72, 0.72]) for (const ez of [-0.55, -0.08]) cbox(T, 'plain', sx + ex - 0.03, Lk, iz1 + ez - 0.03, sx + ex + 0.03, Lk + 2.2, iz1 + ez + 0.03, 0x3a5a50); col(k, sx - 0.78, Lk, iz1 - 0.62, sx + 0.78, Lk + 2.2, iz1); }
    crate(T, ix0 + 1.0, Lk, iz1 - 1.0, 1.1); col(k, ix0 + 0.45, Lk, iz1 - 1.55, ix0 + 1.55, Lk + 1.1, iz1 - 0.45);
    loot(0.4, cx, iz0 + 2.2); loot(0.12, cx, iz1 - 1.6);
  } else if (th === 'rustic') { // image 2: planks, barrels, tables and a bar
    const wz = iz0 + D * 0.5, dx = ix0 + W * (0.3 + R() * 0.4);
    box('plank', ix0, Lk, wz - 0.12, dx - 0.8, Lt - 0.3, wz + 0.12, 0xc89a6a); box('plank', dx + 0.8, Lk, wz - 0.12, ix1, Lt - 0.3, wz + 0.12, 0xc89a6a); box('plank', dx - 0.8, Lk + 2.4, wz - 0.12, dx + 0.8, Lt - 0.3, wz + 0.12, 0xc89a6a, false);
    box('plank', ix0 + 0.5, Lk, iz1 - 1.2, ix0 + W * 0.55, Lk + 1.1, iz1 - 0.5, 0x8a5a32); cbox(T, 'plank', ix0 + 0.45, Lk + 1.1, iz1 - 1.25, ix0 + W * 0.55 + 0.05, Lk + 1.18, iz1 - 0.45, 0xb07a48);
    for (let b = 0; b < 4; b++) { const bx = ix1 - 0.7 - (b % 2) * 0.85, bz = iz0 + 0.8 + Math.floor(b / 2) * 0.85; cgeo(T, 'plank', geo('barrelC', () => new THREE.CylinderGeometry(0.38, 0.38, 1.0, 12)), bx, Lk + 0.5, bz, 0x9a6a3a); cgeo(T, 'plain', geo('barrelH', () => new THREE.CylinderGeometry(0.4, 0.4, 0.07, 12)), bx, Lk + 0.25, bz, 0x2a2420); cgeo(T, 'plain', geo('barrelH', () => new THREE.CylinderGeometry(0.4, 0.4, 0.07, 12)), bx, Lk + 0.75, bz, 0x2a2420); }
    col(k, ix1 - 1.95, Lk, iz0 + 0.35, ix1 - 0.25, Lk + 1, iz0 + 2.1);
    for (let tb = 0; tb < 2; tb++) { const tx = ix0 + W * (0.3 + tb * 0.35), tz = iz0 + D * 0.25; box('plank', tx - 0.7, Lk + 0.75, tz - 0.45, tx + 0.7, Lk + 0.85, tz + 0.45, 0xa8784a, false); for (const ex of [-0.6, 0.6]) for (const ez of [-0.35, 0.35]) cbox(T, 'plank', tx + ex - 0.05, Lk, tz + ez - 0.05, tx + ex + 0.05, Lk + 0.75, tz + ez + 0.05, 0x6a4a2a); col(k, tx - 0.7, Lk, tz - 0.45, tx + 0.7, Lk + 0.85, tz + 0.45); }
    crate(T, ix1 - 1.0, Lk, iz1 - 1.0, 0.9); col(k, ix1 - 1.45, Lk, iz1 - 1.45, ix1 - 0.55, Lk + 0.9, iz1 - 0.55);
    loot(0.4, cx, wz - 1.5); loot(0.12, cx, iz1 - 2);
  } else if (th === 'penthouse') { // image 3: glass all round, carpet, a column, a bed, a glass desk
    cgeo(T, 'plain', geo('phCol', () => new THREE.CylinderGeometry(0.45, 0.45, 4.2, 20)), cx, Lk + 2.1, cz, 0xf4f4f2); col(k, cx - 0.45, Lk, cz - 0.45, cx + 0.45, Lt, cz + 0.45);
    const bx = ix1 - 1.4, bz = iz1 - 1.3; box('plain', bx - 1.1, Lk, bz - 1.2, bx + 1.1, Lk + 0.45, bz + 1.2, 0xe8e6e2); cbox(T, 'carpet', bx - 1.05, Lk + 0.45, bz - 1.15, bx + 1.05, Lk + 0.7, bz + 1.15, 0xffffff); cbox(T, 'carpet', bx - 1.1, Lk + 0.7, bz - 1.2, bx + 1.1, Lk + 0.78, bz + 0.3, 0x8a8a90); cbox(T, 'plain', bx - 0.8, Lk + 0.7, bz + 0.6, bx + 0.8, Lk + 0.92, bz + 1.0, 0xffffff); cbox(T, 'plain', bx - 1.15, Lk, bz + 1.2, bx + 1.15, Lk + 1.3, bz + 1.35, 0xd8d4cc);
    const dx = ix0 + 1.6, dz = iz0 + 1.0; cbox(T, 'glass', dx - 1.1, Lk + 0.74, dz - 0.45, dx + 1.1, Lk + 0.79, dz + 0.45, 0xd8eef8); for (const ex of [-1.0, 1.0]) cbox(T, 'plain', dx + ex - 0.03, Lk, dz - 0.4, dx + ex + 0.03, Lk + 0.74, dz + 0.4, 0xc8ccd0); col(k, dx - 1.1, Lk, dz - 0.45, dx + 1.1, Lk + 0.79, dz + 0.45);
    cbox(T, 'plain', dx - 0.25, Lk + 0.45, dz + 0.7, dx + 0.25, Lk + 0.55, dz + 1.2, 0xeeeeee); cbox(T, 'plain', dx - 0.25, Lk + 0.55, dz + 1.15, dx + 0.25, Lk + 1.1, dz + 1.22, 0xeeeeee); cbox(T, 'plain', dx - 0.03, Lk, dz + 0.92, dx + 0.03, Lk + 0.45, dz + 0.98, 0x9a9ea4);
    box('plain', ix0 + 0.6, Lk, cz + 0.4, ix0 + 1.5, Lk + 0.8, cz + 2.6, 0x6a6e78); cbox(T, 'carpet', ix0 + 2.2, Lk + 0.01, cz - 1, ix0 + 4.6, Lk + 0.03, cz + 1.6, 0xd8d0c4);
    WORLD.lootSpots.push(new THREE.Vector3(cx + 1.5, Lk + 0.4, cz)); if (R() < 0.3) WORLD.chestSpots.push(new THREE.Vector3(ix0 + 1.0, Lk + 0.05, iz1 - 0.9));
  } else { // lobby: reception desk, plants and a sofa
    const dx = ix0 + 2.2; box('plain', dx, Lk, cz - 2, dx + 0.8, Lk + 1.1, cz + 2, 0xe8e4dc); cbox(T, 'plain', dx - 0.05, Lk + 1.1, cz - 2.05, dx + 0.85, Lk + 1.18, cz + 2.05, 0x3a3a3e); // reception desk facing the doors
    for (const [px, pz] of [[ix0 + 0.6, iz0 + 0.6], [ix1 - 0.6, iz1 - 0.6]]) { cgeo(T, 'plain', geo('pot', () => new THREE.CylinderGeometry(0.35, 0.28, 0.6, 12)), px, Lk + 0.3, pz, 0x6a5a4a); cgeo(T, 'plain', geo('plant', () => new THREE.SphereGeometry(0.55, 10, 8)), px, Lk + 1.1, pz, 0x3a8a3a); col(k, px - 0.35, Lk, pz - 0.35, px + 0.35, Lk + 1.5, pz + 0.35); }
    box('plain', ix0 + 0.5, Lk, iz1 - 0.95, ix0 + 3.0, Lk + 0.8, iz1 - 0.1, 0x5a6a8a); // sofa
    loot(0.4, cx, cz);
  }
}
// knock a floor out and it and everything above it come down
function towerFloorDestroyed(p) {
  const T = p.tower; if (T.busy) return; T.busy = true;
  for (const f of T.floors) if (f.idx >= p.idx) { for (const c of f.colliders) removeCollider(c); if (f !== p && f.alive) { f.alive = false; WORLD.pieces.delete(f.id); } }
  const keep = p.idx; T.alive = keep; CITY.top[T.idx] = T.b + keep * T.fh - 0.31;
  const top = T.b + T.n * T.fh, bot = T.b + keep * T.fh, q = GFXQ.q.particles;
  for (let yy = bot; yy < top; yy += 3) { FX.debris(T.x, yy, T.z, T.hex, Math.round(5 * q) + 1, 0.9); FX.burst(T.x, yy, T.z, Math.round(10 * q), { col: 0xb8b0a4, speed: 6, life: 1.4, size: 2.2, grow: 1.6, drag: 2 }); }
  FX.burst(T.x, bot + 1, T.z, Math.round(40 * q), { col: 0xc8c0b4, speed: 10, vy: 1, life: 2.2, size: 3, grow: 2, solid: true, drag: 2 }); AUDIO.boom(new THREE.Vector3(T.x, bot, T.z), 1.6);
  if (camera.position.distanceTo(p.pos) < 120) addShake(0.6);
  T.busy = false;
}
function resetTowers() { for (const T of CITY.towers) { CITY.top[T.idx] = 1e5; T.alive = T.n; for (const f of T.floors) { f.hp = f.maxHp; if (!f.alive) { f.alive = true; WORLD.pieces.set(f.id, f); } for (const c of f.colliders) { removeCollider(c); addCollider(c); } } } }
