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
const CITY = { towers: [], parts: new Map(), top: new Float32Array(160).fill(1e5), mats: null, interiors: [], panes: [], curPane: -1 };
const PANE_TEX = new THREE.DataTexture(new Uint8Array(256 * 256 * 4), 256, 256, THREE.RGBAFormat); PANE_TEX.needsUpdate = true; const PANE_U = { value: PANE_TEX };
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
  sh.uniforms.uTop = CITY_TOP_U; sh.uniforms.uPanes = PANE_U;
  sh.vertexShader = 'attribute float tid; varying float vTid; varying float vFid; varying float vWY;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvTid = mod(tid, 256.0); vFid = floor(tid / 256.0 + 0.001) - 1.0; vWY = (modelMatrix * vec4(transformed, 1.0)).y;');
  sh.fragmentShader = 'uniform float uTop[160]; uniform sampler2D uPanes; varying float vTid; varying float vFid; varying float vWY;\n' + sh.fragmentShader.replace('void main() {', 'void main() {\n  if (vWY > uTop[int(vTid + 0.5)]) discard;\n  if (vFid > -0.5) { vec2 pu = (vec2(mod(vFid, 256.0), floor(vFid / 256.0)) + 0.5) / 256.0; if (texture2D(uPanes, pu).r > 0.5) discard; }');
}
function cityMats() {
  if (CITY.mats) return CITY.mats; const M = {}, tile = { brick: 2.4, plank: 2.6, checker: 2.4, carpet: 3 };
  for (const k of ['plain', 'brick', 'plank', 'checker', 'carpet']) { const m = new THREE.MeshLambertMaterial({ vertexColors: true, map: k === 'plain' ? null : cityTex(k) });
    if (k === 'checker' && typeof ASSETS !== 'undefined' && ASSETS.tex_floortiles) new THREE.TextureLoader().load(ASSETS.tex_floortiles, t => { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.repeat.set(1 / 2.8, 1 / 2.8); m.map = t; m.needsUpdate = true; }); /* lobbies and offices: the photo floor tiles */ if (m.map) m.map.repeat.set(1 / tile[k], 1 / tile[k]); m.onBeforeCompile = clipShader; m.customProgramCacheKey = () => 'clip' + k; M[k] = m; }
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
  for (const [n, q, ax] of F) for (const i of [0, 1, 2, 0, 2, 3]) { const v = q[i]; p.P.push(v[0], v[1], v[2]); p.N.push(n[0], n[1], n[2]); p.U.push(ax === 'zy' ? v[2] : v[0], ax === 'xz' ? v[2] : v[1]); p.C.push(r, g, b); p.T.push(T.idx + (CITY.curPane + 1) * 256); }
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
  const cp = camera.position; for (const I of CITY.interiors) I.m.visible = Math.hypot(I.c.x - cp.x, I.c.z - cp.z) < 170 * Math.sqrt(WS) && cp.y - I.c.y < 200 * WS;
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
  const floors = []; for (let k = 0; k < n; k++) { const p = { id: PIECE_ID++, env: true, mat: 'stone', hex, alive: true, maxHp: 2400, hp: 2400, tower: T, idx: k, colliders: [], pos: new THREE.Vector3(x, L0 + k * fh + fh / 2, z) }; WORLD.pieces.set(p.id, p); floors.push(p); } T.floors = floors;
  // only slabs and stairs are structure (they hold the floor up); walls, glass frames and furniture are scenery
  const col = (k, x0, y0, z0, x1, y1, z1, o = {}) => { const c = boxCollider(Math.min(x0, x1), y0, Math.min(z0, z1), Math.max(x0, x1), y1, Math.max(z0, z1), o.struct ? floors[k] : null, { mat: 'stone' }); if (o.pass) c.passRay = true; floors[k].colliders.push(c); if (!floors[k].collider) floors[k].collider = c; return c; };
  // stair core: two lanes along the low-z wall, switching back each floor
  const xa = X0 + 2.0, xb = xa + 7.0, lane = [[Z0 + t + 0.15, Z0 + t + 2.35], [Z0 + t + 2.35, Z0 + t + 4.55]];
  // lift shaft in the corner opposite the stairs (north-west); the car runs from the lobby to the top floor
  const E = T.elev = { x0: X0 + t + 0.1, x1: X0 + 2.7, z0: Z1 - 2.75, z1: Z1 - t - 0.1, fl: 0, y: L0, target: -1, door: 1, doorT: 0, idle: 0, doorCols: [], stop: [] };
  E.dz0 = E.z0 + 0.45; E.dz1 = E.z1 - 0.35; // doorway along the +x face of the shaft
  const themes = []; for (let k = 0; k < n; k++) themes.push(k === 0 ? 'lobby' : k === n - 1 ? 'penthouse' : R() < 0.55 ? 'office' : 'rustic');
  for (let k = 0; k < n; k++) {
    const Lk = L0 + k * fh, Lt = Lk + fh, th = themes[k], pent = th === 'penthouse', lobby = th === 'lobby';
    // floor slab (with the stairwell hole above the previous floor's ramp)
    const floorMat = th === 'rustic' ? 'plank' : pent ? 'carpet' : 'checker', slabCol = th === 'rustic' ? 0xffffff : pent ? 0xffffff : 0xffffff;
    const hole = k > 0 ? lane[(k - 1) % 2] : null; let rects = [[X0, Z0, X1, Z1]];
    if (hole) rects = subRects(rects, [xa, hole[0], xb, hole[1]]);
    if (k > 0) rects = subRects(rects, [E.x0 - 0.1, E.z0 - 0.1, E.x1 + 0.1, E.z1 + 0.1]); // the lift shaft runs through every floor
    for (const [a0, b0, a1, b1] of rects) { if (a1 - a0 < 0.05 || b1 - b0 < 0.05) continue; cbox(T, 'plain', a0, Lk - 0.05, b0, a1, Lk - 0.049, b1, 0xffffff, true); cbox(T, 'ceil', a0, Lk - 0.3, b0, a1, Lk - 0.06, b1, 0xd6d4ce); cbox(T, floorMat, a0, Lk - 0.05, b0, a1, Lk, b1, slabCol); col(k, a0, Lk - 0.3, b0, a1, Lk, b1, { struct: true }); }
    // curtain wall: spandrel band (solid) and glass (you can see and shoot through it, but not walk through it)
    const sp = lobby ? 0.0 : pent ? 0.35 : 0.95, gl0 = Lk + sp, gl1 = Lt - 0.3;
    const doorAt = (ax, c0) => !lobby ? [] : ax === 'x' && c0 === Z1 ? [x] : ax === 'z' && c0 === X1 ? [z] : []; // lobby doors on the two faces away from the stairs
    for (const [ax, a0, a1, c0] of [['x', X0, X1, Z0], ['x', X0, X1, Z1], ['z', Z0, Z1, X0], ['z', Z0, Z1, X1]]) {
      const segs = []; let s0 = a0; for (const gx of doorAt(ax, c0)) { segs.push([s0, gx - 1.4]); s0 = gx + 1.4; } segs.push([s0, a1]);
      for (const [u0, u1] of segs) {
        const box = (y0, y1, th2, m, colr, o) => { if (ax === 'x') { cbox(T, m, u0, y0, c0 - th2 / 2, u1, y1, c0 + th2 / 2, colr, m !== 'glass'); if (o !== false) col(k, u0, y0, c0 - 0.2, u1, y1, c0 + 0.2, o || {}); } else { cbox(T, m, c0 - th2 / 2, y0, u0, c0 + th2 / 2, y1, u1, colr, m !== 'glass'); if (o !== false) col(k, c0 - 0.2, y0, u0, c0 + 0.2, y1, u1, o || {}); } };
        if (sp > 0) box(Lk - 0.3, gl0, t, 'plain', hex);
        { const nb = Math.max(1, Math.round((u1 - u0) / 3.3)); for (let q = 0; q < nb; q++) { const v0 = u0 + (u1 - u0) * q / nb, v1 = u0 + (u1 - u0) * (q + 1) / nb; paneAt(T, k, ax, c0, v0, v1, gl0, gl1, pent ? 0xd8f0ff : 0xb8d8f0, floors); } } // each window bay is its own breakable pane
        box(gl1, Lt, t, 'plain', hex, k === n - 1 ? {} : false);
      }
      for (const gx of doorAt(ax, c0)) { if (ax === 'x') cbox(T, 'plain', gx - 1.5, Lk + 3, c0 - 0.2, gx + 1.5, Lk + 3.3, c0 + 0.2, 0x2a2f36, true); else cbox(T, 'plain', c0 - 0.2, Lk + 3, gx - 1.5, c0 + 0.2, Lk + 3.3, gx + 1.5, 0x2a2f36, true); }
    }
    // interior lights, and the furniture for this floor's theme
    const iz0 = lane[1][1] + 0.5, ix0 = X0 + t + 0.3, ix1 = X1 - t - 0.3, iz1 = Z1 - t - 0.3, cx = (ix0 + ix1) / 2, cz = (iz0 + iz1) / 2;
    for (let i = 0; i < 3; i++) cbox(T, 'light', X0 + w * (i + 1) / 4 - 0.4, Lt - 0.42, z - 0.25, X0 + w * (i + 1) / 4 + 0.4, Lt - 0.32, z + 0.25, pent ? 0xfff4e0 : 0xfff0c8);
    furnishFloor(T, k, th, { ix0, ix1, iz0, iz1, cx, cz, Lk, Lt, xb, X0, X1, Z0, Z1, R, col, jx0: E.x1 + 0.45 });
    // lift shaft walls on this floor: solid sides, a framed doorway facing into the floor, and a call panel
    const sx = E.x1, sh = 0x9aa2ac, fr2 = 0x5a6068;
    cbox(T, 'plain', E.x0 - 0.05, Lk - 0.3, E.z0 - 0.12, E.x1 + 0.12, Lt, E.z0, sh, true); col(k, E.x0 - 0.05, Lk, E.z0 - 0.12, E.x1 + 0.12, Lt, E.z0);
    cbox(T, 'plain', E.x0 - 0.12, Lk - 0.3, E.z0, E.x0, Lt, E.z1 + 0.1, sh, true); cbox(T, 'plain', E.x0, Lk - 0.3, E.z1, E.x1, Lt, E.z1 + 0.12, sh, true); col(k, E.x0 - 0.12, Lk, E.z1, E.x1, Lt, E.z1 + 0.12);
    cbox(T, 'plain', sx, Lk - 0.3, E.z0, sx + 0.12, Lt, E.dz0, sh, true); cbox(T, 'plain', sx, Lk - 0.3, E.dz1, sx + 0.12, Lt, E.z1 + 0.1, sh, true); cbox(T, 'plain', sx, Lk + 2.35, E.dz0, sx + 0.12, Lt, E.dz1, sh, true);
    col(k, sx, Lk, E.z0, sx + 0.12, Lt, E.dz0); col(k, sx, Lk, E.dz1, sx + 0.12, Lt, E.z1 + 0.1); col(k, sx, Lk + 2.35, E.dz0, sx + 0.12, Lt, E.dz1);
    cbox(T, 'plain', sx + 0.1, Lk, E.dz0 - 0.1, sx + 0.18, Lk + 2.45, E.dz0, fr2, true); cbox(T, 'plain', sx + 0.1, Lk, E.dz1, sx + 0.18, Lk + 2.45, E.dz1 + 0.1, fr2, true); cbox(T, 'plain', sx + 0.1, Lk + 2.35, E.dz0 - 0.1, sx + 0.18, Lk + 2.45, E.dz1 + 0.1, fr2, true);
    cbox(T, 'plain', sx + 0.12, Lk + 1.0, E.dz0 - 0.42, sx + 0.16, Lk + 1.45, E.dz0 - 0.2, 0x2a2e34); cbox(T, 'light', sx + 0.16, Lk + 1.15, E.dz0 - 0.36, sx + 0.18, Lk + 1.3, E.dz0 - 0.26, 0xffb84a);
    cbox(T, 'light', sx + 0.12, Lk + 2.5, E.dz0 + 0.3, sx + 0.16, Lk + 2.7, E.dz1 - 0.3, 0x9ad8ff); // floor indicator
    const dc = col(k, sx - 0.05, Lk, E.dz0, sx + 0.08, Lk + 2.35, E.dz1); E.doorCols[k] = dc; if (k === 0) removeCollider(dc); // landing doors (open on the floor the car waits at)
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
  E.top = L0 + (n - 1) * fh; cbox(T, 'plain', E.x0 - 0.12, L0 + n * fh - 0.3, E.z0 - 0.12, E.x1 + 0.12, L0 + n * fh + 1.6, E.z1 + 0.12, 0x6a7078, true); // lift motor room on the roof
  E.car = addCollider({ kind: 'box', x0: E.x0, y0: L0 - 0.3, z0: E.z0, x1: E.x1, y1: L0 + 0.02, z1: E.z1, mat: 'metal' }); E.y = L0;
  // roof: slab with the last stair hole, parapet, plant room and antenna; corner columns run the full height
  const top = L0 + n * fh, lastLane = lane[(n - 1) % 2];
  for (const [a0, b0, a1, b1] of subRects([[X0, Z0, X1, Z1]], [xa, lastLane[0], xb, lastLane[1]])) { cbox(T, 'plain', a0, top - 0.06, b0, a1, top, b1, 0x9a9a9a, true); cbox(T, 'ceil', a0, top - 0.3, b0, a1, top - 0.07, b1, 0xe2e0da); col(n - 1, a0, top - 0.3, b0, a1, top, b1, { struct: true }); }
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
  const { ix0, ix1, iz0, iz1, cx, cz, Lk, Lt, R, col, jx0 } = A, W = ix1 - ix0, D = iz1 - iz0; if (W < 4 || D < 3) return;
  const box = (m, x0, y0, z0, x1, y1, z1, hex, solid = true) => { cbox(T, m, x0, y0, z0, x1, y1, z1, hex); if (solid) col(k, x0, y0, z0, x1, y1, z1); };
  const loot = (p, x, z) => { if (R() < p) WORLD.lootSpots.push(new THREE.Vector3(x, Lk + 0.4, z)); };
  if (th === 'office') { // image 1: white brick walls, checkered floor, a counter, crates and shelving
    const wz = iz0 + D * 0.55, dx = ix0 + W * (0.25 + R() * 0.5);
    box('brick', ix0, Lk, wz - 0.15, dx - 0.8, Lt - 0.3, wz + 0.15, 0xf0f0ec); box('brick', dx + 0.8, Lk, wz - 0.15, ix1, Lt - 0.3, wz + 0.15, 0xf0f0ec); box('brick', dx - 0.8, Lk + 2.4, wz - 0.15, dx + 0.8, Lt - 0.3, wz + 0.15, 0xf0f0ec, false);
    box('plank', ix0 + 0.6, Lk, iz0 + 0.8, ix0 + W * 0.6, Lk + 1.0, iz0 + 1.4, 0x4a4038); cbox(T, 'plain', ix0 + 0.55, Lk + 1.0, iz0 + 0.75, ix0 + W * 0.6 + 0.05, Lk + 1.08, iz0 + 1.45, 0x3a3a3e);
    crate(T, ix1 - 1.2, Lk, iz0 + 1.2, 1.0); crate(T, ix1 - 1.2, Lk + 1.0, iz0 + 1.2, 0.8, 0x5a4430); col(k, ix1 - 1.7, Lk, iz0 + 0.7, ix1 - 0.7, Lk + 1.8, iz0 + 1.7);
    for (let s = 0; s < 2; s++) { const sx = ix1 - 0.8 - s * 1.7; for (let lv = 0; lv < 4; lv++) cbox(T, 'plain', sx - 0.75, Lk + 0.3 + lv * 0.6, iz1 - 0.6, sx + 0.75, Lk + 0.36 + lv * 0.6, iz1 - 0.05, 0x4a7a6a); for (const ex of [-0.72, 0.72]) for (const ez of [-0.55, -0.08]) cbox(T, 'plain', sx + ex - 0.03, Lk, iz1 + ez - 0.03, sx + ex + 0.03, Lk + 2.2, iz1 + ez + 0.03, 0x3a5a50); col(k, sx - 0.78, Lk, iz1 - 0.62, sx + 0.78, Lk + 2.2, iz1); }
    crate(T, jx0 + 1.6, Lk, iz1 - 1.0, 1.1); col(k, jx0 + 1.05, Lk, iz1 - 1.55, jx0 + 2.15, Lk + 1.1, iz1 - 0.45);
    loot(0.4, cx, iz0 + 2.2); loot(0.12, cx, iz1 - 1.6);
  } else if (th === 'rustic') { // image 2: planks, barrels, tables and a bar
    const wz = iz0 + D * 0.5, dx = ix0 + W * (0.3 + R() * 0.4);
    box('plank', ix0, Lk, wz - 0.12, dx - 0.8, Lt - 0.3, wz + 0.12, 0xc89a6a); box('plank', dx + 0.8, Lk, wz - 0.12, ix1, Lt - 0.3, wz + 0.12, 0xc89a6a); box('plank', dx - 0.8, Lk + 2.4, wz - 0.12, dx + 0.8, Lt - 0.3, wz + 0.12, 0xc89a6a, false);
    box('plank', jx0 + 1.3, Lk, iz1 - 1.2, jx0 + 1.3 + W * 0.4, Lk + 1.1, iz1 - 0.5, 0x8a5a32); cbox(T, 'plank', jx0 + 1.25, Lk + 1.1, iz1 - 1.25, jx0 + 1.35 + W * 0.4, Lk + 1.18, iz1 - 0.45, 0xb07a48);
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
    box('plain', ix0 + 0.6, Lk, cz - 2.6, ix0 + 1.5, Lk + 0.8, cz - 0.4, 0x6a6e78); cbox(T, 'carpet', ix0 + 2.2, Lk + 0.01, cz - 1, ix0 + 4.6, Lk + 0.03, cz + 1.6, 0xd8d0c4);
    WORLD.lootSpots.push(new THREE.Vector3(cx + 1.5, Lk + 0.4, cz)); if (R() < 0.3) WORLD.chestSpots.push(new THREE.Vector3(jx0 + 2.0, Lk + 0.05, iz1 - 0.9));
  } else { // lobby: reception desk, plants and a sofa
    const dx = ix0 + 2.2; box('plain', dx, Lk, cz - 2.8, dx + 0.8, Lk + 1.1, cz + 0.6, 0xe8e4dc); cbox(T, 'plain', dx - 0.05, Lk + 1.1, cz - 2.85, dx + 0.85, Lk + 1.18, cz + 0.65, 0x3a3a3e); // reception desk facing the doors
    for (const [px, pz] of [[ix0 + 0.6, iz0 + 0.6], [ix1 - 0.6, iz1 - 0.6]]) { cgeo(T, 'plain', geo('pot', () => new THREE.CylinderGeometry(0.35, 0.28, 0.6, 12)), px, Lk + 0.3, pz, 0x6a5a4a); cgeo(T, 'plain', geo('plant', () => new THREE.SphereGeometry(0.55, 10, 8)), px, Lk + 1.1, pz, 0x3a8a3a); col(k, px - 0.35, Lk, pz - 0.35, px + 0.35, Lk + 1.5, pz + 0.35); }
    box('plain', jx0 + 1.4, Lk, iz1 - 0.95, jx0 + 3.9, Lk + 0.8, iz1 - 0.1, 0x5a6a8a); // sofa
    loot(0.4, cx, cz);
  }
}
function subRects(rects, h) { // cut rectangle h out of each [x0, z0, x1, z1]
  const out = []; for (const r of rects) { const [a0, b0, a1, b1] = r; if (h[0] >= a1 || h[2] <= a0 || h[1] >= b1 || h[3] <= b0) { out.push(r); continue; }
    if (h[1] > b0) out.push([a0, b0, a1, h[1]]); if (h[3] < b1) out.push([a0, h[3], a1, b1]); const m0 = Math.max(b0, h[1]), m1 = Math.min(b1, h[3]); if (h[0] > a0) out.push([a0, m0, h[0], m1]); if (h[2] < a1) out.push([h[2], m0, a1, m1]); }
  return out;
}
// windows: every bay of glass is its own piece. Bullets pass through and shatter it; it blocks movement while whole
function paneAt(T, k, ax, c0, u0, u1, y0, y1, hex, floors) {
  const fid = CITY.panes.length; if (fid >= 256 * 256 - 1) { CITY.curPane = -1; if (ax === 'x') cbox(T, 'glass', u0, y0, c0 - 0.04, u1, y1, c0 + 0.04, hex); else cbox(T, 'glass', c0 - 0.04, y0, u0, c0 + 0.04, y1, u1, hex); return; }
  CITY.curPane = fid; if (ax === 'x') cbox(T, 'glass', u0, y0, c0 - 0.04, u1, y1, c0 + 0.04, hex); else cbox(T, 'glass', c0 - 0.04, y0, u0, c0 + 0.04, y1, u1, hex); CITY.curPane = -1;
  const p = { id: PIECE_ID++, env: true, pane: true, mat: 'glass', hex: 0xcfe8ff, tower: T, idx: k, fid, hp: 30, maxHp: 30, alive: true, pos: new THREE.Vector3(ax === 'x' ? (u0 + u1) / 2 : c0, (y0 + y1) / 2, ax === 'x' ? c0 : (u0 + u1) / 2) };
  const c = ax === 'x' ? boxCollider(u0, y0, c0 - 0.2, u1, y1, c0 + 0.2, p, { mat: 'glass' }) : boxCollider(c0 - 0.2, y0, u0, c0 + 0.2, y1, u1, p, { mat: 'glass' }); c.passRay = true; p.collider = c; p.colliders = [c];
  floors[k].colliders.push(c); WORLD.pieces.set(p.id, p); CITY.panes.push(p); (T.panes = T.panes || []).push(p);
}
function paneBroken(p) {
  const i = p.fid * 4; PANE_TEX.image.data[i] = 255; PANE_TEX.needsUpdate = true; removeCollider(p.collider); WORLD.pieces.delete(p.id);
  const q = GFXQ.q.particles; FX.burst(p.pos.x, p.pos.y, p.pos.z, Math.round(26 * q) + 4, { col: 0xd8f0ff, speed: 5, vy: 0.5, life: 0.9, size: 0.18, solid: true, grav: 14 });
  AUDIO.noise('sfx', { dur: 0.35, vol: 0.3, f: 5200, fEnd: 2400, type: 'highpass', pos: p.pos });
}
function shatterPanes(list, maxT, src) { for (const [c, t] of list) if (t <= maxT && c.ref && c.ref.pane && c.ref.alive) { c.ref.alive = false; c.ref.hp = 0; paneBroken(c.ref); } }
// knock a floor out and it and everything above it come down
function towerFloorDestroyed(p) {
  const T = p.tower; if (T.busy) return; T.busy = true;
  for (const f of T.floors) if (f.idx >= p.idx) { for (const c of f.colliders) removeCollider(c); if (f !== p && f.alive) { f.alive = false; WORLD.pieces.delete(f.id); } }
  for (const g of T.panes || []) if (g.idx >= p.idx && g.alive) { g.alive = false; WORLD.pieces.delete(g.id); }
  const keep = p.idx; T.alive = keep; CITY.top[T.idx] = T.b + keep * T.fh - 0.31 * WS; if (typeof ELEV !== 'undefined') ELEV.active.add(T); /* the lift drops to the highest floor still standing */
  const top = T.b + T.n * T.fh, bot = T.b + keep * T.fh, q = GFXQ.q.particles;
  for (let yy = bot; yy < top; yy += 3) { FX.debris(T.x, yy, T.z, T.hex, Math.round(5 * q) + 1, 0.9); FX.burst(T.x, yy, T.z, Math.round(10 * q), { col: 0xb8b0a4, speed: 6, life: 1.4, size: 2.2, grow: 1.6, drag: 2 }); }
  FX.burst(T.x, bot + 1, T.z, Math.round(40 * q), { col: 0xc8c0b4, speed: 10, vy: 1, life: 2.2, size: 3, grow: 2, solid: true, drag: 2 }); AUDIO.boom(new THREE.Vector3(T.x, bot, T.z), 1.6);
  if (camera.position.distanceTo(p.pos) < 120) addShake(0.6);
  T.busy = false;
}
function resetTowers() { PANE_TEX.image.data.fill(0); PANE_TEX.needsUpdate = true; for (const g of CITY.panes) { g.hp = g.maxHp; if (!g.alive) { g.alive = true; WORLD.pieces.set(g.id, g); } } for (const T of CITY.towers) { CITY.top[T.idx] = 1e5; T.alive = T.n; for (const f of T.floors) { f.hp = f.maxHp; if (!f.alive) { f.alive = true; WORLD.pieces.set(f.id, f); } for (const c of f.colliders) { removeCollider(c); addCollider(c); } } } }

// ---------------------------------------------------------------------------------
// Elevators. Each tower's car is simulated only while it is moving or someone is near;
// one shared car model and one pair of landing doors are drawn at the tower you're in.
// ---------------------------------------------------------------------------------
const ELEV = { active: new Set(), mesh: null, doors: null, T: null, panelT: null, speed: 7 };
function elevMeshes() {
  if (ELEV.mesh) return; const g = new THREE.Group(), m = (w, h, d, x, y, z, c, basic) => { const q = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), basic ? new THREE.MeshBasicMaterial({ color: c }) : getMat(c, { metal: 0.7, rough: 0.35 })); q.position.set(x, y, z); g.add(q); return q; };
  // car built around its floor centre, open on +x; sized for the shaft at build time (scaled per tower)
  m(1, 0.06, 1, 0, 0.03, 0, 0x5a5e66); m(1, 0.05, 1, 0, 2.45, 0, 0xd8dce2); m(0.5, 0.02, 0.5, 0, 2.42, 0, 0xfff4dc, true);
  m(0.04, 2.4, 1, -0.5, 1.2, 0, 0xb8c0c8); m(1, 2.4, 0.04, 0, 1.2, -0.5, 0xb8c0c8); m(1, 2.4, 0.04, 0, 1.2, 0.5, 0xb8c0c8);
  m(0.02, 0.9, 0.5, -0.48, 1.4, 0, 0xcfe6f4); m(0.9, 0.04, 0.04, 0, 0.95, -0.47, 0x7a808a); m(0.9, 0.04, 0.04, 0, 0.95, 0.47, 0x7a808a);
  g.userData.panel = m(0.03, 0.5, 0.18, 0.46, 1.25, 0.4, 0x2a2e34); g.visible = false; scene.add(g); ELEV.mesh = g;
  const dg = new THREE.Group(), dm = getMat(0xc4ccd4, { metal: 0.8, rough: 0.3 }); for (let i = 0; i < 2; i++) { const p = new THREE.Mesh(new THREE.BoxGeometry(0.05, 2.35, 1), dm); dg.add(p); } dg.visible = false; scene.add(dg); ELEV.doors = dg;
}
function towerAt(x, z, pad = 0) { for (const T of CITY.towers) if (Math.abs(x - T.x) < T.w / 2 + pad && Math.abs(z - T.z) < T.d / 2 + pad) return T; return null; }
const inCar = (E, p, y) => p.x > E.x0 && p.x < E.x1 && p.z > E.z0 && p.z < E.z1 && p.y > y - 0.6 * WS && p.y < y + 2.4 * WS;
function elevFloors(T) { return Math.max(0, T.alive); } // floors the car can still reach
function elevCall(T, fl) {
  const E = T.elev; fl = clamp(fl, 0, elevFloors(T) - 1); if (fl < 0) return false;
  if (E.target === fl || (E.target < 0 && E.fl === fl && E.door > 0.5)) { E.idle = 0; return true; }
  E.target = fl; E.idle = 0; ELEV.active.add(T); AUDIO.tone('ui', { f: 880, dur: 0.06, vol: 0.12 }); return true;
}
function setLandingDoor(T, k, open) { const c = T.elev.doorCols[k]; if (!c) return; if (open) removeCollider(c); else if (T.floors[k] && T.floors[k].alive && !c.on) addCollider(c); }
function updateElevators(dt) {
  if (!CITY.towers.length) return; elevMeshes();
  const P = PLAYER && PLAYER.alive ? PLAYER : null, near = P ? towerAt(P.pos.x, P.pos.z, 4) : null;
  if (near) ELEV.active.add(near);
  for (const T of ELEV.active) {
    const E = T.elev; if (elevFloors(T) <= 0) { ELEV.active.delete(T); continue; }
    if (E.fl >= elevFloors(T)) { E.target = elevFloors(T) - 1; }
    const prevY = E.y;
    if (E.target >= 0 && E.target !== E.fl) { // close the doors, then travel
      if (E.door > 0) { E.door = Math.max(0, E.door - dt / 0.55); if (E.door <= 0) setLandingDoor(T, E.fl, false); }
      else { const ty = T.b + E.target * T.fh, dy = ty - E.y, v = Math.min(ELEV.speed * WS, Math.abs(dy) * 2.2 + 0.6) * dt; E.y += Math.sign(dy) * Math.min(Math.abs(dy), v); E.moving = true; if (Math.abs(ty - E.y) < 0.005) { E.y = ty; E.fl = E.target; E.target = -1; E.moving = false; AUDIO.tone('ui', { f: 1320, dur: 0.12, vol: 0.14 }); setLandingDoor(T, E.fl, true); } }
    } else { if (E.target === E.fl) E.target = -1; if (E.door < 1) { if (E.door <= 0) setLandingDoor(T, E.fl, true); E.door = Math.min(1, E.door + dt / 0.55); } E.idle += dt; }
    const dy = E.y - prevY; E.car.y0 = E.y - 0.3; E.car.y1 = E.y + 0.02;
    if (dy) for (const a of ACTORS) if (a.alive && inCar(E, a.pos, prevY)) { a.pos.y = Math.max(a.pos.y + dy, E.y + 0.02); if (a.vel.y < 0) a.vel.y = 0; a.onGround = true; a.fallVy = 0; }
    if (T !== near && E.target < 0 && E.door >= 1) ELEV.active.delete(T);
  }
  // draw the car and the landing doors in the tower you're in
  const T = near, show = !!(T && elevFloors(T) > 0); ELEV.mesh.visible = ELEV.doors.visible = show; ELEV.T = T;
  if (show) {
    const E = T.elev, cw = E.x1 - E.x0, cd = E.z1 - E.z0; ELEV.mesh.position.set((E.x0 + E.x1) / 2, E.y, (E.z0 + E.z1) / 2); ELEV.mesh.scale.set(cw, WS, cd); ELEV.doors.scale.y = WS;
    const k = clamp(Math.round((P.pos.y - T.b) / T.fh), 0, T.n - 1), Lk = T.b + k * T.fh, open = E.fl === k && E.target < 0 ? E.door : (E.fl === k ? E.door : 0), half = (E.dz1 - E.dz0) / 2;
    ELEV.doors.visible = k < elevFloors(T); ELEV.doors.position.set(E.x1 + 0.03 * WS, Lk + 1.175 * WS, (E.dz0 + E.dz1) / 2);
    ELEV.doors.children[0].scale.z = ELEV.doors.children[1].scale.z = half; ELEV.doors.children[0].position.z = -half / 2 - open * half * 0.95; ELEV.doors.children[1].position.z = half / 2 + open * half * 0.95;
  }
  if (ELEV.panelT && (ELEV.panelT !== T || !inCar(ELEV.panelT.elev, P ? P.pos : _v0, ELEV.panelT.elev.y))) elevPanel(null);
}
const _v0 = new THREE.Vector3(0, -999, 0);
function elevInteract(a) { // what the elevator offers the player right now (for the prompt)
  const T = towerAt(a.pos.x, a.pos.z); if (!T || elevFloors(T) <= 0) return null; const E = T.elev;
  if (inCar(E, a.pos, E.y)) return { elev: T, inside: true, pos: new THREE.Vector3((E.x0 + E.x1) / 2, E.y, (E.z0 + E.z1) / 2) };
  const k = clamp(Math.round((a.pos.y - T.b) / T.fh), 0, T.n - 1); if (k >= elevFloors(T)) return null;
  return { elev: T, inside: false, floor: k, pos: new THREE.Vector3(E.x1 + 0.6, T.b + k * T.fh, (E.dz0 + E.dz1) / 2) };
}
function floorName(T, k) { return k === 0 ? 'Lobby' : k === T.n - 1 ? 'Penthouse' : 'Floor ' + (k + 1); }
function elevPanel(T) {
  let el = $('#elevPanel'); if (!el) { el = document.createElement('div'); el.id = 'elevPanel'; el.className = 'hidden'; document.body.appendChild(el); }
  ELEV.panelT = T; if (!T) { if (!el.classList.contains('hidden')) { el.classList.add('hidden'); if (MATCH && !MATCH.paused && MATCH.phase !== 'ended' && !anyPanelOpen()) renderer.domElement.requestPointerLock(); } return; }
  const E = T.elev, n = elevFloors(T), btns = []; for (let k = n - 1; k >= 0; k--) btns.push(`<button class="ef ${k === E.fl ? 'on' : ''}" data-ef="${k}"><b>${k === 0 ? 'L' : k + 1}</b><small>${floorName(T, k)}</small></button>`);
  el.innerHTML = `<div class="ep-h">ELEVATOR <span class="muted">choose a floor</span></div><div class="ep-g">${btns.join('')}</div><button class="btn small" data-ef="x">Close</button>`;
  el.classList.remove('hidden'); if (document.pointerLockElement) document.exitPointerLock();
  el.querySelectorAll('[data-ef]').forEach(b => b.onclick = () => { if (b.dataset.ef !== 'x') { elevCall(T, +b.dataset.ef); toast(`Going to ${floorName(T, +b.dataset.ef)}`); } elevPanel(null); });
  UINAV.focusFirst(el);
}
function resetElevators() { for (const T of CITY.towers) { const E = T.elev; if (!E) continue; E.fl = 0; E.y = T.b; E.target = -1; E.door = 1; E.car.y0 = T.b - 0.3; E.car.y1 = T.b + 0.02; T.elev.doorCols.forEach((c, k) => setLandingDoor(T, k, k === 0)); } ELEV.active.clear(); }
