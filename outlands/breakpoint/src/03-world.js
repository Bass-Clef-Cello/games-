// ============================================================================
// 03-world — renderer, The Frontier terrain, 24 named locations, destructible
// environment, trees/rocks, collision grid and ray casting.
// ============================================================================
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
$('#gl').appendChild(renderer.domElement);
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(75, innerWidth / innerHeight, 0.1, 2400);
camera.rotation.order = 'YXZ';
const hemi = new THREE.HemisphereLight(0xcfe6ff, 0x5a6a3a, 0.9); scene.add(hemi);
const sun = new THREE.DirectionalLight(0xfff1d6, 2.2); sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -90, right: 90, top: 90, bottom: -90, near: 1, far: 500 });
sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.5; scene.add(sun, sun.target);
const SUN_DIR = new THREE.Vector3(0.45, 1, 0.3).normalize();
scene.fog = new THREE.Fog(0xa9c8e0, 120, 620);
function applyGraphics() {
  const g = SET.data.gfx;
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2) * g.renderScale);
  renderer.shadowMap.enabled = g.shadows; sun.castShadow = g.shadows;
  scene.fog.far = g.viewDist; scene.fog.near = g.viewDist * 0.22; camera.far = Math.max(g.viewDist * 2.2, 1400); camera.updateProjectionMatrix(); sky.scale.setScalar(camera.far * 0.85 / 1800);
  renderer.setSize(innerWidth, innerHeight);
}
addEventListener('resize', () => { camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); renderer.setSize(innerWidth, innerHeight); });

// Sky dome
const skyUni = { top: { value: new THREE.Color(0x3d7fd1) }, mid: { value: new THREE.Color(0xa9c8e0) }, bot: { value: new THREE.Color(0xe6eef2) } };
const sky = new THREE.Mesh(new THREE.SphereGeometry(1800, 24, 12), new THREE.ShaderMaterial({
  uniforms: skyUni, side: THREE.BackSide, depthWrite: false, fog: false,
  vertexShader: 'varying vec3 vp; void main(){ vp = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
  fragmentShader: 'uniform vec3 top,mid,bot; varying vec3 vp; void main(){ float h = vp.y; vec3 c = h>0. ? mix(mid, top, pow(h,.6)) : mix(mid, bot, min(1.,-h*4.)); gl_FragColor = vec4(c,1.); }',
}));
sky.renderOrder = -1; scene.add(sky);

// ---------------------------------------------------------------------------
// Materials (cached)
// ---------------------------------------------------------------------------
const MATS = new Map();
function getMat(hex, o = {}) {
  const key = hex + '|' + (o.emissive || 0) + '|' + (o.ei || 0) + '|' + (o.rough ?? 0.85) + '|' + (o.metal || 0) + '|' + (o.map ? o.map.uuid : '') + '|' + (o.opacity ?? 1) + '|' + (o.flat ? 1 : 0);
  let m = MATS.get(key);
  if (!m) {
    m = new THREE.MeshStandardMaterial({ color: hex, roughness: o.rough ?? 0.85, metalness: o.metal || 0, emissive: o.emissive || 0, emissiveIntensity: o.ei ?? (o.emissive ? 1 : 0), map: o.map || null, flatShading: !!o.flat, transparent: (o.opacity ?? 1) < 1, opacity: o.opacity ?? 1 });
    MATS.set(key, m);
  }
  return m;
}
const MAT_COLORS = { wood: 0xb07a45, stone: 0x9b9a92, metal: 0x8f9caa, ice: 0xbfefff, glass: 0x9fd0e8 };
function windowTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d');
  g.fillStyle = '#ffffff'; g.fillRect(0, 0, 64, 64);
  for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) { g.fillStyle = Math.random() < 0.25 ? '#ffe9a8' : '#33495c'; g.fillRect(x * 16 + 3, y * 16 + 4, 10, 9); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.magFilter = THREE.NearestFilter; return t;
}
const WIN_TEX = windowTexture();

// ---------------------------------------------------------------------------
// Terrain heightfield
// ---------------------------------------------------------------------------
const WORLD = {
  size: 1300, half: 650, islandR: 520, water: 0, res: 2.5, n: 0, hf: null,
  pieces: new Map(), props: [], doors: [], lootSpots: [], chestSpots: [], vehicleSpots: [], shrines: {}, bossSpots: {}, poiCenters: [],
  roads: [], staticRoot: new THREE.Group(), dynRoot: new THREE.Group(), decor: new THREE.Group(),
};
scene.add(WORLD.staticRoot, WORLD.dynRoot, WORLD.decor);
const _h = (n) => { n = (n << 13) ^ n; return 1 - ((n * (n * n * 15731 + 789221) + 1376312589) & 0x7fffffff) / 1073741824; };
function vnoise(x, z) {
  const xi = Math.floor(x), zi = Math.floor(z), xf = x - xi, zf = z - zi;
  const u = xf * xf * (3 - 2 * xf), v = zf * zf * (3 - 2 * zf);
  const a = _h(xi * 57 + zi * 131), b = _h((xi + 1) * 57 + zi * 131), c = _h(xi * 57 + (zi + 1) * 131), d = _h((xi + 1) * 57 + (zi + 1) * 131);
  return lerp(lerp(a, b, u), lerp(c, d, u), v);
}
const fbm = (x, z) => vnoise(x, z) * 0.55 + vnoise(x * 2.1 + 5, z * 2.1 - 3) * 0.28 + vnoise(x * 4.3 - 7, z * 4.3 + 2) * 0.12 + vnoise(x * 9 + 1, z * 9) * 0.05;
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const BUMPS = [[300, -310, 58, 85], [-120, -385, 24, 95], [100, -430, 26, 60], [440, -190, 10, 70], [-300, -285, 14, 80], [265, 385, 8, 50], [-205, 405, 10, 50]];
function rawHeight(x, z) {
  const r = Math.hypot(x, z * 1.05);
  const edge = smooth(575, 470, r + vnoise(x * 0.01, z * 0.01) * 40);
  let h = (fbm(x * 0.0045 + 10, z * 0.0045 - 4) * 16 + 7) * edge;
  for (const [bx, bz, bh, br] of BUMPS) { const d2 = dist2(x, z, bx, bz); h += bh * Math.exp(-d2 / (2 * br * br)) * edge; }
  h = h * edge - (1 - edge) * 14;
  for (const p of POIS) {
    const d = Math.hypot(x - p.x, z - p.z);
    if (d < p.r + 40) { const t = smooth(p.r + 40, p.r * 0.8, d); h = lerp(h, p.ph, t); }
  }
  return h;
}
function buildHeightfield() {
  for (const p of POIS) { // flatten level for each location
    if (p.h !== undefined) { p.ph = p.h; continue; }
    const r = Math.hypot(p.x, p.z * 1.05), edge = smooth(575, 470, r);
    let h = (fbm(p.x * 0.0045 + 10, p.z * 0.0045 - 4) * 16 + 7) * edge;
    for (const [bx, bz, bh, br] of BUMPS) h += bh * Math.exp(-dist2(p.x, p.z, bx, bz) / (2 * br * br)) * edge;
    p.ph = clamp(h, 3, 40);
  }
  const n = WORLD.n = Math.round(WORLD.size / WORLD.res) + 1;
  WORLD.hf = new Float32Array(n * n);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) WORLD.hf[j * n + i] = rawHeight(-WORLD.half + i * WORLD.res, -WORLD.half + j * WORLD.res);
}
function H(x, z) {
  const n = WORLD.n, fx = (x + WORLD.half) / WORLD.res, fz = (z + WORLD.half) / WORLD.res;
  const i = clamp(Math.floor(fx), 0, n - 2), j = clamp(Math.floor(fz), 0, n - 2), u = clamp(fx - i, 0, 1), v = clamp(fz - j, 0, 1);
  const a = WORLD.hf[j * n + i], b = WORLD.hf[j * n + i + 1], c = WORLD.hf[(j + 1) * n + i], d = WORLD.hf[(j + 1) * n + i + 1];
  return lerp(lerp(a, b, u), lerp(c, d, u), v);
}
const ZONES = {
  snow: [[-120, -385, 150], [100, -430, 100], [-40, -300, 70]],
  sand: [[155, 330, 150], [265, 385, 100]],
  ash: [[300, -310, 120]],
  forest: [[-255, -120, 120], [-185, 40, 70]],
  purple: [[-20, 310, 80]],
  quarry: [[440, -190, 70]],
};
function inZone(list, x, z) { let best = 0; for (const [zx, zz, zr] of list) { const d = Math.hypot(x - zx, z - zz); best = Math.max(best, smooth(zr, zr * 0.6, d)); } return best; }
function distToSeg(px, pz, ax, az, bx, bz) { const dx = bx - ax, dz = bz - az; const t = clamp(((px - ax) * dx + (pz - az) * dz) / (dx * dx + dz * dz), 0, 1); return Math.hypot(px - (ax + t * dx), pz - (az + t * dz)); }
function terrainColor(x, z, h, slope, out) {
  const c = out; const n = vnoise(x * 0.08, z * 0.08) * 0.08;
  c.setRGB(0.32 + n, 0.55 + n, 0.25 + n * 0.5); // grass
  const f = inZone(ZONES.forest, x, z); if (f) c.lerp(_tc.setRGB(0.2, 0.42, 0.2), f);
  const s = inZone(ZONES.sand, x, z); if (s) c.lerp(_tc.setRGB(0.86, 0.72, 0.48), s);
  const a = inZone(ZONES.ash, x, z); if (a) c.lerp(_tc.setRGB(0.28, 0.25, 0.24), a);
  const p = inZone(ZONES.purple, x, z); if (p) c.lerp(_tc.setRGB(0.42, 0.32, 0.55), p);
  const q = inZone(ZONES.quarry, x, z); if (q) c.lerp(_tc.setRGB(0.45, 0.45, 0.43), q);
  if (slope > 0.55) c.lerp(_tc.setRGB(0.46, 0.43, 0.4), smooth(0.55, 0.9, slope));
  const sn = inZone(ZONES.snow, x, z); if (sn) c.lerp(_tc.setRGB(0.93, 0.95, 0.98), sn);
  if (h < 2.2) c.lerp(_tc.setRGB(0.88, 0.8, 0.6), smooth(2.2, 0.8, h));
  if (h < -1) c.lerp(_tc.setRGB(0.55, 0.5, 0.4), 0.6);
  for (const [ax, az, bx, bz] of WORLD.roads) { if (distToSeg(x, z, ax, az, bx, bz) < 4.2 && h > 1) { c.setRGB(0.24, 0.24, 0.26); break; } }
  return c;
}
const _tc = new THREE.Color();
let terrainMesh, terrainBaseColors;
function buildTerrainMesh() {
  // roads: connect each location to its two nearest neighbours
  const main = POIS.filter(p => !p.event);
  for (const p of main) {
    const near = main.filter(q => q !== p).sort((a, b) => dist2(p.x, p.z, a.x, a.z) - dist2(p.x, p.z, b.x, b.z)).slice(0, 2);
    for (const q of near) if (!WORLD.roads.some(r => r[0] === q.x && r[1] === q.z && r[2] === p.x)) WORLD.roads.push([p.x, p.z, q.x, q.z]);
  }
  const seg = 260, g = new THREE.PlaneGeometry(WORLD.size, WORLD.size, seg, seg); g.rotateX(-Math.PI / 2);
  const pos = g.attributes.position, cols = new Float32Array(pos.count * 3), col = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i), h = H(x, z); pos.setY(i, h);
    const slope = Math.min(1, (Math.abs(H(x + 2, z) - H(x - 2, z)) + Math.abs(H(x, z + 2) - H(x, z - 2))) / 4);
    terrainColor(x, z, h, slope, col); cols[i * 3] = col.r; cols[i * 3 + 1] = col.g; cols[i * 3 + 2] = col.b;
  }
  g.setAttribute('color', new THREE.BufferAttribute(cols, 3)); g.computeVertexNormals();
  terrainBaseColors = cols.slice();
  terrainMesh = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, flatShading: true }));
  terrainMesh.receiveShadow = true; scene.add(terrainMesh);
  const water = new THREE.Mesh(new THREE.PlaneGeometry(4200, 4200), new THREE.MeshStandardMaterial({ color: 0x1f78b4, roughness: 0.15, metalness: 0.1, transparent: true, opacity: 0.82 }));
  water.rotation.x = -Math.PI / 2; water.position.y = WORLD.water; water.receiveShadow = true; scene.add(water); WORLD.waterMesh = water;
}
function tintTerrainForEvent(ev) { // snow cover for the Winterfront Festival
  const g = terrainMesh.geometry, pos = g.attributes.position, colA = g.attributes.color, base = terrainBaseColors;
  const zones = ev === 'christmas' ? [[0, 0, 140], [-150, 185, 120], [-120, -385, 160], [-40, -300, 90]] : [];
  for (let i = 0; i < pos.count; i++) {
    let r = base[i * 3], gg = base[i * 3 + 1], b = base[i * 3 + 2];
    if (zones.length) { const t = inZone(zones, pos.getX(i), pos.getZ(i)) * (pos.getY(i) > 1.5 ? 0.85 : 0); r = lerp(r, 0.94, t); gg = lerp(gg, 0.96, t); b = lerp(b, 1, t); }
    if (ev === 'halloween') { const t = inZone([[-255, -120, 130], [-385, -10, 90], [-320, 70, 60]], pos.getX(i), pos.getZ(i)) * 0.45; r = lerp(r, 0.25, t); gg = lerp(gg, 0.2, t); b = lerp(b, 0.24, t); }
    colA.setXYZ(i, r, gg, b);
  }
  colA.needsUpdate = true;
}

// ---------------------------------------------------------------------------
// Collision grid
// ---------------------------------------------------------------------------
const CG = { cell: 16, map: new Map(), stamp: 1 };
function cgKeys(x0, z0, x1, z1, fn) { const c = CG.cell; for (let i = Math.floor(x0 / c); i <= Math.floor(x1 / c); i++) for (let j = Math.floor(z0 / c); j <= Math.floor(z1 / c); j++) fn(i + ',' + j); }
function addCollider(c) {
  c.on = true; c.stamp = 0;
  cgKeys(c.x0, c.z0, c.x1, c.z1, k => { let a = CG.map.get(k); if (!a) CG.map.set(k, a = []); a.push(c); });
  return c;
}
function removeCollider(c) {
  if (!c || !c.on) return; c.on = false;
  cgKeys(c.x0, c.z0, c.x1, c.z1, k => { const a = CG.map.get(k); if (a) { const i = a.indexOf(c); if (i >= 0) a.splice(i, 1); } });
}
function queryColliders(x0, z0, x1, z1, out) {
  out.length = 0; const s = ++CG.stamp;
  cgKeys(x0, z0, x1, z1, k => { const a = CG.map.get(k); if (a) for (const c of a) if (c.on && c.stamp !== s) { c.stamp = s; out.push(c); } });
  return out;
}
function boxCollider(x0, y0, z0, x1, y1, z1, ref = null, extra = {}) { return addCollider(Object.assign({ kind: 'box', x0: Math.min(x0, x1), y0, z0: Math.min(z0, z1), x1: Math.max(x0, x1), y1, z1: Math.max(z0, z1), ref }, extra)); }
// ramp surface height (dir: 0 +x, 1 -x, 2 +z, 3 -z rising)
function rampY(c, x, z) {
  let u;
  if (c.dir === 0) u = (x - c.x0) / (c.x1 - c.x0); else if (c.dir === 1) u = (c.x1 - x) / (c.x1 - c.x0);
  else if (c.dir === 2) u = (z - c.z0) / (c.z1 - c.z0); else u = (c.z1 - z) / (c.z1 - c.z0);
  return c.y0 + clamp(u, 0, 1) * (c.y1 - c.y0);
}
// Ray casting against colliders and terrain
const _qc = [];
function rayBox(c, ox, oy, oz, dx, dy, dz, maxT) {
  if (c.kind === 'ramp') {
    const ax = c.dir < 2, sgn = (c.dir === 0 || c.dir === 2) ? 1 : -1, span = ax ? c.x1 - c.x0 : c.z1 - c.z0, slope = sgn * (c.y1 - c.y0) / span;
    const denom = dy - slope * (ax ? dx : dz); if (Math.abs(denom) < 1e-6) return -1;
    const t = (rampY(c, ox, oz) - oy) / denom;
    // rampY is clamped, so verify with the actual hit point
    if (t < 0 || t > maxT) return -1;
    const hx = ox + dx * t, hz = oz + dz * t; if (hx < c.x0 || hx > c.x1 || hz < c.z0 || hz > c.z1) return -1;
    if (Math.abs(oy + dy * t - rampY(c, hx, hz)) > 0.6) return -1; return t;
  }
  let tmin = 0, tmax = maxT;
  for (let a = 0; a < 3; a++) {
    const o = a === 0 ? ox : a === 1 ? oy : oz, d = a === 0 ? dx : a === 1 ? dy : dz;
    const lo = a === 0 ? c.x0 : a === 1 ? c.y0 : c.z0, hi = a === 0 ? c.x1 : a === 1 ? c.y1 : c.z1;
    if (Math.abs(d) < 1e-9) { if (o < lo || o > hi) return -1; continue; }
    let t1 = (lo - o) / d, t2 = (hi - o) / d; if (t1 > t2) { const t = t1; t1 = t2; t2 = t; }
    if (t1 > tmin) tmin = t1; if (t2 < tmax) tmax = t2; if (tmin > tmax) return -1;
  }
  return tmin;
}
function raycastWorld(o, d, maxT, opt = {}) {
  let best = maxT, hit = null; const s = ++CG.stamp, step = 8, cs = CG.cell;
  for (let t = 0; t <= maxT + step; t += step) {
    if (t - step * 2 > best) break;
    const px = o.x + d.x * t, pz = o.z + d.z * t;
    const key = Math.floor(px / cs) + ',' + Math.floor(pz / cs); const a = CG.map.get(key); if (!a) continue;
    for (const c of a) {
      if (!c.on || c.stamp === s) continue; c.stamp = s;
      if (opt.skip && opt.skip(c)) continue;
      const tt = rayBox(c, o.x, o.y, o.z, d.x, d.y, d.z, best); if (tt >= 0 && tt < best) { best = tt; hit = c; }
    }
  }
  if (!opt.noTerrain) { // terrain march
    const st = opt.coarse ? 4 : 2; let prevT = 0;
    for (let t = st; t <= best; t += st) {
      const y = o.y + d.y * t, x = o.x + d.x * t, z = o.z + d.z * t;
      if (y < H(x, z)) { let lo = prevT, hi = t; for (let i = 0; i < 6; i++) { const m = (lo + hi) / 2; if (o.y + d.y * m < H(o.x + d.x * m, o.z + d.z * m)) hi = m; else lo = m; } return { t: hi, c: null, terrain: true }; }
      prevT = t;
    }
  }
  return hit ? { t: best, c: hit } : null;
}

// ---------------------------------------------------------------------------
// Static (indestructible) geometry batching
// ---------------------------------------------------------------------------
const BATCH = new Map();
const _m4 = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _s = new THREE.Vector3(), _p = new THREE.Vector3();
function batchGeo(geo, matKey, mat, x, y, z, ry = 0, rx = 0, rz = 0) {
  _m4.compose(_p.set(x, y, z), _q.setFromEuler(_e.set(rx, ry, rz)), _s.set(1, 1, 1)); geo.applyMatrix4(_m4);
  if (!geo.index) geo = geo; // keep consistent
  const ck = Math.floor(x / 220) + ',' + Math.floor(z / 220) + '|' + matKey;
  let b = BATCH.get(ck); if (!b) BATCH.set(ck, b = { mat, geos: [] }); b.geos.push(geo);
}
function sbox(x, y, z, w, h, d, hex, o = {}) { // y = bottom
  const g = new THREE.BoxGeometry(w, h, d);
  if (o.win) { const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * Math.max(1, Math.round((i < 16 ? d : w) / 4)), uv.getY(i) * Math.max(1, Math.round(h / 4))); }
  const mo = Object.assign({}, o, { map: o.win ? WIN_TEX : null });
  batchGeo(g, hex + (o.win ? 'w' : '') + (o.emissive || ''), getMat(hex, mo), x, y + h / 2, z, o.ry || 0);
  if (o.collide !== false) {
    const rot = Math.abs(Math.sin(o.ry || 0)) > 0.5; const hw = rot ? d / 2 : w / 2, hd = rot ? w / 2 : d / 2;
    boxCollider(x - hw, y, z - hd, x + hw, y + h, z + hd, null, { mat: o.mat || 'stone', indestructible: true });
  }
}
function sgeo(geo, x, y, z, hex, o = {}) { batchGeo(geo, hex + 'g' + (o.emissive || ''), getMat(hex, o), x, y, z, o.ry || 0, o.rx || 0, o.rz || 0); }
function flushBatches() {
  for (const [, b] of BATCH) {
    const geos = b.geos.map(g => { const n = g.index ? g.toNonIndexed() : g; if (!n.attributes.uv) n.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(n.attributes.position.count * 2), 2)); return n; });
    const merged = mergeGeometries(geos, false); if (!merged) continue;
    const m = new THREE.Mesh(merged, b.mat); m.castShadow = true; m.receiveShadow = true; m.matrixAutoUpdate = false; m.updateMatrix(); WORLD.staticRoot.add(m);
    b.geos.forEach(g => g.dispose());
  }
  BATCH.clear();
}

// ---------------------------------------------------------------------------
// Destructible environment pieces
// ---------------------------------------------------------------------------
let PIECE_ID = 1;
const GEO_BOX = new THREE.BoxGeometry(1, 1, 1);
function envPiece(x, y, z, w, h, d, mat, hex, o = {}) { // y = bottom; axis aligned
  const piece = { id: PIECE_ID++, env: true, mat, hex, w, h, d, group: o.group || null, door: false, alive: true };
  const area = clamp((w * h + d * h) / 24, 0.6, 2.2);
  piece.maxHp = piece.hp = Math.round((o.hp || { wood: 200, stone: 340, metal: 480, glass: 60, ice: 250 }[mat]) * area);
  const mesh = new THREE.Mesh(GEO_BOX, getMat(hex, { rough: mat === 'metal' ? 0.5 : 0.85, metal: mat === 'metal' ? 0.4 : 0, opacity: mat === 'glass' ? 0.45 : 1 }));
  mesh.scale.set(w, h, d); mesh.position.set(x, y + h / 2, z); mesh.castShadow = mat !== 'glass'; mesh.receiveShadow = true;
  mesh.matrixAutoUpdate = false; mesh.updateMatrix(); WORLD.dynRoot.add(mesh); piece.mesh = mesh;
  piece.collider = boxCollider(x - w / 2, y, z - d / 2, x + w / 2, y + h, z + d / 2, piece, { mat });
  WORLD.pieces.set(piece.id, piece);
  if (piece.group) piece.group.parts.push(piece);
  return piece;
}
function door(x, y, z, alongX, hex) { // a real, openable, destructible door
  const w = 2.2, h = 3, t = 0.18;
  const pivot = new THREE.Group(); pivot.position.set(x - (alongX ? w / 2 : 0), y, z - (alongX ? 0 : w / 2));
  const mesh = new THREE.Mesh(GEO_BOX, getMat(hex)); mesh.scale.set(alongX ? w : t, h, alongX ? t : w); mesh.position.set(alongX ? w / 2 : 0, h / 2, alongX ? 0 : w / 2); mesh.castShadow = true;
  const knob = new THREE.Mesh(new THREE.SphereGeometry(0.08, 6, 4), getMat(0xd8c070, { metal: 0.6, rough: 0.4 })); knob.position.set(alongX ? w * 0.85 : 0.12, 1.4, alongX ? 0.12 : w * 0.85); pivot.add(mesh, knob);
  WORLD.dynRoot.add(pivot);
  const piece = { id: PIECE_ID++, env: true, door: true, open: false, mat: 'wood', hex, alive: true, maxHp: 150, hp: 150, mesh, pivot, alongX, pos: new THREE.Vector3(x, y + 1.5, z), anim: 0 };
  piece.collider = boxCollider(x - (alongX ? w / 2 : t), y, z - (alongX ? t : w / 2), x + (alongX ? w / 2 : t), y + h, z + (alongX ? t : w / 2), piece, { mat: 'wood' });
  WORLD.pieces.set(piece.id, piece); WORLD.doors.push(piece);
  return piece;
}
function toggleDoor(p, opener) {
  if (!p.alive) return; p.open = !p.open; p.collider.on = !p.open; // collider stays in grid; on flag toggles
  let sign = 1; if (opener) { const rel = p.alongX ? opener.pos.z - p.pos.z : opener.pos.x - p.pos.x; sign = rel > 0 ? -1 : 1; }
  p.target = p.open ? sign * Math.PI / 2 : 0; AUDIO.noise('sfx', { dur: 0.25, vol: 0.25, f: 400, type: 'bandpass', pos: p.pos });
}
// House: walls split into panels, a real door, roof that collapses if walls go
function house(x, z, w, d, h, o = {}) {
  const mat = o.mat || 'wood', hex = o.hex || MAT_COLORS[mat], y = o.y ?? (Math.min(H(x - w / 2, z - d / 2), H(x + w / 2, z - d / 2), H(x - w / 2, z + d / 2), H(x + w / 2, z + d / 2)) - 0.3);
  const grp = { parts: [], walls: 0, roof: null };
  const t = 0.4, doorSide = o.doorSide ?? Math.floor(Math.random() * 4);
  const sides = [[0, -d / 2, w, true], [0, d / 2, w, true], [-w / 2, 0, d, false], [w / 2, 0, d, false]];
  sides.forEach(([sx, sz, len, alongX], si) => {
    const n = Math.max(1, Math.round(len / 5)), pl = len / n;
    for (let i = 0; i < n; i++) {
      const off = -len / 2 + pl * (i + 0.5), px = x + sx + (alongX ? off : 0), pz = z + sz + (alongX ? 0 : off);
      if (si === doorSide && i === Math.floor(n / 2)) { // doorway panel: two jambs + lintel + door
        const jw = (pl - 2.3) / 2;
        if (jw > 0.2) for (const s of [-1, 1]) { const o2 = s * (1.15 + jw / 2); envPiece(px + (alongX ? o2 : 0), y, pz + (alongX ? 0 : o2), alongX ? jw : t, h, alongX ? t : jw, mat, hex, { group: grp }); grp.walls++; }
        envPiece(px, y + 3, pz, alongX ? 2.3 : t, h - 3, alongX ? t : 2.3, mat, hex, { group: grp });
        door(px, y, pz, alongX, o.doorHex || 0x6a4a2a);
      } else {
        if (o.windows && Math.random() < 0.5 && pl > 3) { // window: lower + upper + glass
          envPiece(px, y, pz, alongX ? pl : t, 1.2, alongX ? t : pl, mat, hex, { group: grp });
          envPiece(px, y + 1.2, pz, alongX ? pl : t * 0.5, 1.4, alongX ? t * 0.5 : pl, 'glass', MAT_COLORS.glass, { group: grp });
          envPiece(px, y + 2.6, pz, alongX ? pl : t, h - 2.6, alongX ? t : pl, mat, hex, { group: grp });
        } else envPiece(px, y, pz, alongX ? pl : t, h, alongX ? t : pl, mat, hex, { group: grp });
        grp.walls++;
      }
    }
  });
  const roof = envPiece(x, y + h, z, w + 0.6, 0.5, d + 0.6, o.roofMat || mat, o.roofHex || hex, { hp: 260 });
  roof.roofOf = grp; grp.roof = roof;
  if (o.pitch) { const g = new THREE.CylinderGeometry(0.01, Math.max(w, d) * 0.72, o.pitch, 4, 1); g.rotateY(Math.PI / 4); g.scale(w / Math.max(w, d), 1, d / Math.max(w, d)); const m = new THREE.Mesh(g, getMat(o.pitchHex || 0x8a3a2a, { flat: true })); m.position.set(x, y + h + 0.5 + o.pitch / 2, z); m.castShadow = true; WORLD.dynRoot.add(m); roof.deco = m; }
  // loot inside
  WORLD.lootSpots.push(new THREE.Vector3(x + rand(-w / 4, w / 4), y + 0.4, z + rand(-d / 4, d / 4)));
  if (Math.random() < (o.chest ?? 0.55)) WORLD.chestSpots.push(new THREE.Vector3(x + (w / 2 - 1.4) * (Math.random() < 0.5 ? -1 : 1), y + 0.3, z + (d / 2 - 1.4) * (Math.random() < 0.5 ? -1 : 1)));
  return grp;
}
function container(x, z, alongX, hex, y = null) { const b = y ?? H(x, z); return envPiece(x, b, z, alongX ? 6 : 2.6, 2.6, alongX ? 2.6 : 6, 'metal', hex, { hp: 560 }); }
function tower(x, z, w, d, h, hex, y = null) { const b = (y ?? H(x, z)) - 1; sbox(x, b, z, w, h + 1, d, hex, { win: true }); sbox(x, b + h + 1, z, w * 0.6, 2, d * 0.6, 0x5a5f66); }

// Trees & rocks (instanced, harvestable, destructible)
const PROP_KINDS = {
  pine: { trunk: [0.35, 4], top: 'cone', topCol: 0x2f6a3a, trunkCol: 0x6a4a2a, hp: 260, mat: 'wood' },
  oak: { trunk: [0.45, 3.5], top: 'ball', topCol: 0x4a8a3a, trunkCol: 0x6a4a2a, hp: 300, mat: 'wood' },
  redwood: { trunk: [0.9, 10], top: 'cone', topCol: 0x2a5a30, trunkCol: 0x7a3a22, hp: 600, mat: 'wood' },
  palm: { trunk: [0.3, 6], top: 'palm', topCol: 0x4fa040, trunkCol: 0x9a7a4a, hp: 200, mat: 'wood' },
  cactus: { trunk: [0.4, 3.2], top: 'none', topCol: 0x4a8a3a, trunkCol: 0x4a8a3a, hp: 120, mat: 'wood' },
  dead: { trunk: [0.3, 4.5], top: 'none', topCol: 0x3a3030, trunkCol: 0x3a3030, hp: 150, mat: 'wood' },
  snowpine: { trunk: [0.35, 4], top: 'cone', topCol: 0xdfeef0, trunkCol: 0x5a3a22, hp: 260, mat: 'wood' },
  rock: { rock: true, topCol: 0x8a8a84, hp: 420, mat: 'stone' },
  crystal: { rock: true, crystal: true, topCol: 0xb07aff, hp: 300, mat: 'stone' },
};
function prop(kind, x, z, s = 1) {
  const y = H(x, z); if (y < WORLD.water + 0.5) return null;
  const k = PROP_KINDS[kind], p = { kind, x, z, y, s, hp: k.hp * s, maxHp: k.hp * s, mat: k.mat, alive: true, prop: true };
  const r = k.rock ? 1.6 * s : k.trunk[0] * s + 0.15, ht = k.rock ? 2.2 * s : k.trunk[1] * s + 3 * s;
  p.collider = boxCollider(x - r, y - 0.5, z - r, x + r, y + ht, z + r, p, { mat: k.mat });
  p.pos = new THREE.Vector3(x, y + 1.2, z); WORLD.props.push(p); return p;
}
let PROP_MESHES = {};
function buildPropInstances() {
  const byKind = {}; for (const p of WORLD.props) (byKind[p.kind] = byKind[p.kind] || []).push(p);
  for (const kind in byKind) {
    const list = byKind[kind], k = PROP_KINDS[kind], parts = [];
    if (k.rock) parts.push([k.crystal ? new THREE.OctahedronGeometry(1.6, 0) : new THREE.DodecahedronGeometry(1.6, 0), getMat(k.topCol, { flat: true, emissive: k.crystal ? 0x5a2a9a : 0, ei: 0.6 }), (p) => [0, 0.9 * p.s, 0]]);
    else {
      const tg = new THREE.CylinderGeometry(k.trunk[0] * 0.7, k.trunk[0], k.trunk[1], 6); tg.translate(0, k.trunk[1] / 2, 0);
      parts.push([tg, getMat(k.trunkCol, { flat: true }), () => [0, 0, 0]]);
      if (k.top === 'cone') { const g = new THREE.ConeGeometry(2.4, 6, 7); g.translate(0, k.trunk[1] + 2.2, 0); parts.push([g, getMat(k.topCol, { flat: true }), () => [0, 0, 0]]); }
      if (k.top === 'ball') { const g = new THREE.IcosahedronGeometry(2.8, 0); g.translate(0, k.trunk[1] + 1.8, 0); parts.push([g, getMat(k.topCol, { flat: true }), () => [0, 0, 0]]); }
      if (k.top === 'palm') { const g = new THREE.ConeGeometry(3.2, 1.2, 6); g.translate(0, k.trunk[1] + 0.2, 0); parts.push([g, getMat(k.topCol, { flat: true }), () => [0, 0, 0]]); }
    }
    PROP_MESHES[kind] = parts.map(([geo, mat]) => {
      const im = new THREE.InstancedMesh(geo, mat, list.length); im.castShadow = true; im.receiveShadow = true;
      list.forEach((p, i) => { p.idx = i; _m4.compose(_p.set(p.x, p.y - 0.2, p.z), _q.setFromEuler(_e.set(0, (p.x * 13 + p.z) % 6, 0)), _s.set(p.s, p.s, p.s)); im.setMatrixAt(i, _m4); });
      im.instanceMatrix.needsUpdate = true; im.computeBoundingSphere(); scene.add(im); return im;
    });
  }
}
function hideProp(p) { for (const im of PROP_MESHES[p.kind] || []) { _m4.makeScale(0, 0, 0); im.setMatrixAt(p.idx, _m4); im.instanceMatrix.needsUpdate = true; } }
function showProp(p) { for (const im of PROP_MESHES[p.kind] || []) { _m4.compose(_p.set(p.x, p.y - 0.2, p.z), _q.setFromEuler(_e.set(0, (p.x * 13 + p.z) % 6, 0)), _s.set(p.s, p.s, p.s)); im.setMatrixAt(p.idx, _m4); im.instanceMatrix.needsUpdate = true; } }
function scatter(kind, cx, cz, r, n, smin = 0.8, smax = 1.3, avoid = 0) {
  for (let i = 0; i < n; i++) { const a = rand(0, Math.PI * 2), d = Math.sqrt(Math.random()) * r; if (d < avoid) continue; prop(kind, cx + Math.cos(a) * d, cz + Math.sin(a) * d, rand(smin, smax)); }
}

// ---------------------------------------------------------------------------
// Location generators
// ---------------------------------------------------------------------------
function ring(p, n, r, fn) { for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2 + rand(-0.2, 0.2); fn(p.x + Math.cos(a) * r, p.z + Math.sin(a) * r, a); } }
function lootAround(p, n, r) { for (let i = 0; i < n; i++) { const a = rand(0, 6.28), d = rand(4, r); const x = p.x + Math.cos(a) * d, z = p.z + Math.sin(a) * d; WORLD.lootSpots.push(new THREE.Vector3(x, H(x, z) + 0.4, z)); } }
const GEN = {
  city(p) {
    const y = p.ph;
    for (let i = -3; i <= 3; i++) for (let j = -3; j <= 3; j++) {
      const x = p.x + i * 22, z = p.z + j * 22; if (Math.abs(i) <= 1 && Math.abs(j) <= 1) continue;
      if (Math.abs(i) === 3 || Math.abs(j) === 3 || Math.random() < 0.35) tower(x, z, rand(12, 16), rand(12, 16), rand(18, 58), pick([0x8a98a8, 0x6a7a8a, 0xa8b0b8, 0x5a6a7a]), y);
      else house(x, z, rand(10, 13), rand(9, 12), 4.2, { mat: pick(['stone', 'metal']), hex: pick([0xc8b8a0, 0xa8a8b0, 0xb87a5a, 0x8aa0b0]), windows: true, y: y - 0.3 });
    }
    sbox(p.x, y - 0.4, p.z, 30, 0.6, 30, 0x9a9a9a, { collide: false }); // plaza
    sbox(p.x, y, p.z, 4, 1.2, 4, 0x8a8a8a); sgeo(new THREE.CylinderGeometry(0.6, 0.8, 7, 8), p.x, y + 4.5, p.z, 0xffb020, { metal: 0.6, rough: 0.3 });
    WORLD.vehicleSpots.push([p.x + 18, p.z + 0], [p.x - 18, p.z + 4], [p.x, p.z + 40]);
    lootAround(p, 10, 30);
  },
  docks(p) {
    const y = p.ph;
    for (let i = 0; i < 4; i++) for (let k = 0; k < 2; k++) container(p.x - 20 + i * 8, p.z - 15 + k * 3, false, pick([0xc0392b, 0x2a6ab4, 0x2f8a4a, 0xd88a2a]), y + k * 0);
    for (let i = 0; i < 3; i++) { container(p.x + 10, p.z - 10 + i * 3, true, pick([0xc0392b, 0x2a6ab4, 0xd88a2a]), y); container(p.x + 10, p.z - 10 + i * 3, true, pick([0x2f8a4a, 0x8a2a8a]), y + 2.6); }
    house(p.x - 5, p.z + 18, 24, 16, 7, { mat: 'metal', hex: 0x7a8a96, chest: 1 });
    house(p.x + 25, p.z + 22, 10, 8, 4, { mat: 'wood', hex: 0x9a6a3a });
    for (const s of [-1, 1]) { sbox(p.x + s * 12, y, p.z - 32, 1.2, 22, 1.2, 0xe0a020); sbox(p.x + s * 12, y + 22, p.z - 32, 1.2, 1.2, 20, 0xe0a020); }
    sbox(p.x, y - 0.6, p.z - 48, 40, 0.8, 16, 0x7a5a3a); // pier
    WORLD.shrineBase = WORLD.shrineBase || {}; WORLD.vehicleSpots.push([p.x + 22, p.z]);
    lootAround(p, 8, 35);
  },
  farm(p) {
    house(p.x - 18, p.z - 10, 14, 10, 4.5, { mat: 'wood', hex: 0xb03a2a, pitch: 4, pitchHex: 0x5a3a2a });
    house(p.x + 16, p.z + 8, 10, 9, 3.8, { mat: 'wood', hex: 0xe8dcc0, pitch: 3, pitchHex: 0x3a4a6a, windows: true });
    house(p.x + 20, p.z - 22, 8, 7, 3.5, { mat: 'wood', hex: 0xc8a878 });
    for (let i = 0; i < 8; i++) envPiece(p.x - 8 + (i % 4) * 3, H(p.x, p.z), p.z + 18 + Math.floor(i / 4) * 3, 2, 1.6, 2, 'wood', 0xd8c060, { hp: 80 });
    for (let i = -6; i <= 6; i++) sbox(p.x + i * 6, H(p.x + i * 6, p.z + 34), p.z + 34, 0.2, 1.1, 6, 0x8a6a4a, { collide: false });
    scatter('oak', p.x, p.z, p.r + 20, 10, 0.9, 1.3, p.r * 0.7); WORLD.vehicleSpots.push([p.x, p.z - 30]); lootAround(p, 6, 30);
  },
  volcano(p) {
    const y = p.ph;
    sgeo(new THREE.CylinderGeometry(9, 11, 1.2, 10), p.x, y + 0.3, p.z, 0x2a2220, { flat: true });
    sgeo(new THREE.CylinderGeometry(6, 6, 0.3, 16), p.x, y + 1, p.z, 0xff4a10, { emissive: 0xff3a00, ei: 1.4 });
    ring(p, 6, 13, (x, z) => sbox(x, y, z, 1.6, rand(3, 6), 1.6, 0x3a3030, { mat: 'stone' }));
    scatter('rock', p.x, p.z, p.r + 30, 18, 0.8, 2, 18); lootAround(p, 6, 30);
    WORLD.shrines.fire = [new THREE.Vector3(p.x, y + 1.4, p.z), new THREE.Vector3(p.x + 26, H(p.x + 26, p.z - 10) + 0.5, p.z - 10), new THREE.Vector3(p.x - 24, H(p.x - 24, p.z + 16) + 0.5, p.z + 16)];
  },
  neon(p) {
    const y = p.ph;
    for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) {
      const x = p.x + i * 20, z = p.z + j * 20; if (i === 0 && j === 0) continue;
      if (Math.random() < 0.45) { const h = rand(14, 36); tower(x, z, 11, 11, h, 0x2a2a3a, y); sbox(x + 5.7, y + h * 0.6, z, 0.3, 5, 6, pick([0xff3af0, 0x3af0ff, 0xffd23a]), { emissive: pick([0xff3af0, 0x3af0ff, 0xffd23a]), ei: 1.6, collide: false }); }
      else house(x, z, 10, 9, 4, { mat: 'metal', hex: pick([0x3a3a4a, 0x4a3a5a, 0x2a3a4a]), windows: true, y: y - 0.3 });
    }
    WORLD.vehicleSpots.push([p.x, p.z + 46]); lootAround(p, 8, 40);
  },
  forest(p) {
    for (let i = 0; i < 5; i++) { const a = rand(0, 6.28), d = rand(8, p.r * 0.8); house(p.x + Math.cos(a) * d, p.z + Math.sin(a) * d, 8, 7, 3.4, { mat: 'wood', hex: 0x7a5232, pitch: 2.5, pitchHex: 0x3a2a1a }); }
    scatter('pine', p.x, p.z, p.r + 50, 90, 0.9, 1.5, 6); scatter('oak', p.x, p.z, p.r + 50, 20); lootAround(p, 8, 45);
  },
  desert(p) {
    for (let i = 0; i < 7; i++) { const a = i / 7 * 6.28, d = rand(14, 34); house(p.x + Math.cos(a) * d, p.z + Math.sin(a) * d, rand(7, 11), rand(7, 10), 3.6, { mat: 'stone', hex: 0xd8b07a, roofHex: 0xc8a06a }); }
    scatter('cactus', p.x, p.z, p.r + 60, 30, 0.8, 1.3, 30); scatter('rock', p.x, p.z, p.r + 60, 12, 0.6, 1.6, 30);
    sgeo(new THREE.CylinderGeometry(3, 3.4, 1, 10), p.x, p.ph + 0.5, p.z, 0xc8a06a); WORLD.vehicleSpots.push([p.x + 40, p.z]); lootAround(p, 8, 40);
  },
  snow(p) {
    const y = p.ph;
    house(p.x - 12, p.z, 16, 10, 5, { mat: 'metal', hex: 0xc8d4dc, windows: true, chest: 1 });
    house(p.x + 14, p.z + 10, 10, 8, 4, { mat: 'metal', hex: 0xb03a2a });
    house(p.x + 12, p.z - 16, 8, 8, 4, { mat: 'wood', hex: 0x8a5a3a });
    sbox(p.x, y, p.z + 26, 1, 24, 1, 0xd8d8d8); sgeo(new THREE.CylinderGeometry(4, 4, 8, 12), p.x - 26, y + 4, p.z + 20, 0xe8e8e8);
    scatter('snowpine', p.x, p.z, p.r + 50, 40, 0.9, 1.4, p.r * 0.6); lootAround(p, 7, 30); WORLD.vehicleSpots.push([p.x, p.z - 30]);
  },
  stadium(p) {
    const y = p.ph, n = 36, R = 34;
    for (let i = 0; i < n; i++) { if (i % 9 === 0) continue; const a = i / n * Math.PI * 2, x = p.x + Math.cos(a) * R * 1.3, z = p.z + Math.sin(a) * R; const g = new THREE.BoxGeometry(7.5, 12, 5); sgeo(g, x, y + 6, z, 0xd8dde2, { ry: -a + Math.PI / 2 }); boxCollider(x - 3, y, z - 3, x + 3, y + 12, z + 3, null, { mat: 'stone', indestructible: true }); }
    sbox(p.x, y - 0.35, p.z, 60, 0.4, 38, 0x3f9a4a, { collide: false });
    for (const s of [-1, 1]) { sbox(p.x + s * 28, y, p.z - 3.5, 0.3, 2.4, 0.3, 0xffffff); sbox(p.x + s * 28, y, p.z + 3.5, 0.3, 2.4, 0.3, 0xffffff); sbox(p.x + s * 28, y + 2.4, p.z, 0.3, 0.3, 7.3, 0xffffff); }
    house(p.x, p.z + 50, 14, 8, 4, { mat: 'stone', hex: 0xd8dde2, windows: true, chest: 1 }); lootAround(p, 10, 30);
    WORLD.trainingSpot = new THREE.Vector3(p.x, y + 1, p.z);
  },
  ruins(p) {
    const y = p.ph;
    for (let i = 0; i < 18; i++) { const a = rand(0, 6.28), d = rand(6, p.r); envPiece(p.x + Math.cos(a) * d, H(p.x + Math.cos(a) * d, p.z + Math.sin(a) * d) - 0.3, p.z + Math.sin(a) * d, rand(1, 6), rand(1.5, 4.5), 0.8, 'stone', 0x9a948a); }
    ring(p, 8, 16, (x, z) => sbox(x, y, z, 1.6, rand(3, 7), 1.6, 0xb0a898, { mat: 'stone' }));
    sgeo(new THREE.CylinderGeometry(5, 6, 1.5, 8), p.x, y + 0.6, p.z, 0x7a8a6a);
    for (let i = 0; i < 3; i++) { const a = rand(0, 6.28), d = rand(20, 34); const g = house(p.x + Math.cos(a) * d, p.z + Math.sin(a) * d, 8, 8, 3, { mat: 'stone', hex: 0xa8a090 }); }
    scatter('rock', p.x, p.z, p.r + 20, 10, 0.6, 1.4, 20); lootAround(p, 8, 35);
    WORLD.shrines.earth = [new THREE.Vector3(p.x, y + 1.4, p.z), new THREE.Vector3(p.x + 22, H(p.x + 22, p.z + 18) + 0.5, p.z + 18), new THREE.Vector3(p.x - 20, H(p.x - 20, p.z - 22) + 0.5, p.z - 22)];
  },
  airport(p) {
    const y = p.ph;
    sbox(p.x, y - 0.3, p.z + 10, 110, 0.35, 14, 0x3a3a3e, { collide: false });
    house(p.x - 20, p.z - 18, 26, 14, 6, { mat: 'metal', hex: 0xd8e0e8, windows: true, chest: 1 });
    house(p.x + 22, p.z - 20, 18, 16, 8, { mat: 'metal', hex: 0x8a96a2 });
    sbox(p.x + 45, y, p.z - 10, 4, 22, 4, 0xd8d8d8); sbox(p.x + 45, y + 22, p.z - 10, 8, 4, 8, 0x5a8aaa, { win: true }); // skyspire / control tower
    sgeo(new THREE.CylinderGeometry(1.2, 1.2, 12, 10), p.x - 40, y + 0.2, p.z + 30, 0xe8e8e8, { rz: Math.PI / 2 });
    WORLD.vehicleSpots.push([p.x - 40, p.z + 0], [p.x + 10, p.z + 30]); lootAround(p, 9, 45);
    WORLD.shrines.air = [new THREE.Vector3(p.x + 45, y + 26.2, p.z - 10), new THREE.Vector3(p.x, y + 0.5, p.z + 10), new THREE.Vector3(p.x - 30, y + 0.5, p.z - 35)];
  },
  shattered(p) {
    const y = p.ph;
    for (let i = 0; i < 14; i++) { const a = rand(0, 6.28), d = rand(5, p.r); sgeo(new THREE.DodecahedronGeometry(rand(1.5, 4), 0), p.x + Math.cos(a) * d, y + rand(6, 22), p.z + Math.sin(a) * d, 0x5a4a6a, { flat: true }); }
    scatter('crystal', p.x, p.z, p.r, 22, 0.7, 1.6, 4); lootAround(p, 8, 35);
    house(p.x + 20, p.z - 22, 9, 8, 3.6, { mat: 'metal', hex: 0x5a5a6a });
  },
  airbase(p) {
    house(p.x - 16, p.z, 22, 16, 7, { mat: 'metal', hex: 0x6a7a6a, chest: 1 }); house(p.x + 16, p.z, 22, 16, 7, { mat: 'metal', hex: 0x6a7a6a });
    house(p.x, p.z + 26, 10, 8, 3, { mat: 'stone', hex: 0x7a7a72 });
    sbox(p.x, p.ph - 0.3, p.z - 30, 80, 0.35, 12, 0x3a3a3e, { collide: false });
    sgeo(new THREE.CylinderGeometry(0.5, 0.5, 10, 8), p.x + 34, p.ph + 5, p.z + 20, 0xb0b0b0); sgeo(new THREE.SphereGeometry(4, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2.5), p.x + 34, p.ph + 10, p.z + 20, 0xe0e0e0, { rx: 0.8 });
    WORLD.vehicleSpots.push([p.x, p.z - 16]); lootAround(p, 8, 40);
  },
  crossing(p) {
    sbox(p.x, p.ph, p.z, 34, 0.6, 7, 0x7a4a2a); for (const s of [-1, 1]) sbox(p.x, p.ph + 0.6, p.z + s * 3.3, 34, 1, 0.3, 0x6a3a1a);
    house(p.x - 20, p.z - 18, 9, 8, 3.6, { mat: 'wood', hex: 0x8a4a2a, pitch: 2.4 }); house(p.x + 18, p.z + 16, 9, 8, 3.6, { mat: 'wood', hex: 0x7a4a2a, pitch: 2.4 });
    scatter('redwood', p.x, p.z, p.r + 40, 18, 0.8, 1.2, 14); lootAround(p, 7, 35);
  },
  canyon(p) {
    for (let i = 0; i < 10; i++) { const a = i / 10 * 6.28, d = p.r + rand(-4, 10); const x = p.x + Math.cos(a) * d, z = p.z + Math.sin(a) * d; sbox(x, H(x, z) - 2, z, rand(8, 16), rand(10, 22), rand(8, 16), 0xb0603a, { flat: true }); }
    house(p.x, p.z, 10, 8, 3.6, { mat: 'wood', hex: 0x8a6a3a }); for (let i = 0; i < 4; i++) envPiece(p.x - 12 + i * 3, H(p.x, p.z), p.z + 10, 2, 1.4, 1.6, 'metal', 0x8a5a3a, { hp: 200 });
    scatter('rock', p.x, p.z, p.r, 10, 0.8, 1.8, 12); lootAround(p, 6, 30);
  },
  bay(p) {
    for (let i = 0; i < 5; i++) { const a = rand(0, 6.28), d = rand(8, 30); house(p.x + Math.cos(a) * d, p.z + Math.sin(a) * d, 8, 7, 3.4, { mat: 'wood', hex: pick([0x6ab0d0, 0xe8e0c8, 0xf0a090]), pitch: 2, pitchHex: 0x3a5a7a, windows: true }); }
    scatter('palm', p.x, p.z, p.r + 20, 10, 0.9, 1.2, 10); lootAround(p, 6, 30);
  },
  dam(p) {
    const y = p.ph;
    sbox(p.x, y - 6, p.z, 70, 26, 8, 0xb8b4aa, { mat: 'stone' });
    sbox(p.x, y + 20, p.z - 22, 70, 0.4, 36, 0x2a7ab0, { collide: false, opacity: 0.85 });
    house(p.x + 25, p.z + 16, 10, 8, 4, { mat: 'stone', hex: 0xa8a49a, windows: true, chest: 1 });
    sbox(p.x - 20, y + 20, p.z, 6, 4, 6, 0x8a8a8a); lootAround(p, 7, 30);
  },
  observatory(p) {
    const y = p.ph;
    sgeo(new THREE.CylinderGeometry(10, 10, 8, 20), p.x, y + 4, p.z, 0xe8e8e8); boxCollider(p.x - 8, y, p.z - 8, p.x + 8, y + 8, p.z + 8, null, { indestructible: true });
    sgeo(new THREE.SphereGeometry(10, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2), p.x, y + 8, p.z, 0xd0d8e0, { metal: 0.4, rough: 0.4 });
    house(p.x + 18, p.z + 12, 9, 7, 3.6, { mat: 'metal', hex: 0xc8d0d8, windows: true }); house(p.x - 16, p.z + 16, 8, 7, 3.6, { mat: 'metal', hex: 0xc8d0d8, chest: 1 });
    scatter('snowpine', p.x, p.z, p.r + 30, 16, 0.9, 1.3, p.r * 0.7); lootAround(p, 6, 30);
  },
  quarry(p) {
    for (let i = 0; i < 14; i++) { const a = rand(0, 6.28), d = rand(4, p.r); const x = p.x + Math.cos(a) * d, z = p.z + Math.sin(a) * d; envPiece(x, H(x, z) - 0.2, z, rand(2, 4), rand(1.5, 3), rand(2, 4), 'stone', 0x6a6a66, { hp: 300 }); }
    sbox(p.x + 20, p.ph, p.z - 10, 6, 4, 10, 0xe0b020); sbox(p.x + 20, p.ph + 4, p.z - 16, 1, 1, 14, 0xe0b020);
    house(p.x - 20, p.z + 14, 10, 8, 3.6, { mat: 'metal', hex: 0x8a8a8a, chest: 1 }); scatter('rock', p.x, p.z, p.r + 30, 18, 0.8, 2, 10); lootAround(p, 6, 30);
  },
  village(p) {
    ring(p, 7, 22, (x, z) => house(x, z, rand(7, 10), rand(7, 9), 3.4, { mat: pick(['wood', 'stone']), hex: pick([0xe8dcc0, 0xd8c8a8, 0xc8a888]), pitch: 2.6, pitchHex: pick([0x8a3a2a, 0x3a4a6a, 0x5a3a2a]), windows: true }));
    sgeo(new THREE.CylinderGeometry(1.6, 1.8, 1.2, 10), p.x, p.ph + 0.6, p.z, 0x8a8a8a); scatter('oak', p.x, p.z, p.r + 25, 10, 0.9, 1.3, 30);
    WORLD.vehicleSpots.push([p.x + 34, p.z]); lootAround(p, 6, 30);
  },
  outpost(p) {
    ring(p, 5, 16, (x, z) => house(x, z, 7, 6, 3.2, { mat: 'metal', hex: pick([0x8a6a4a, 0x7a7a6a, 0x9a5a3a]) }));
    const y = p.ph; for (const [dx, dz] of [[-1.5, -1.5], [1.5, -1.5], [-1.5, 1.5], [1.5, 1.5]]) sbox(p.x + dx, y, p.z + dz, 0.4, 9, 0.4, 0x6a4a2a);
    sbox(p.x, y + 9, p.z, 5, 0.4, 5, 0x6a4a2a); lootAround(p, 6, 25); WORLD.lootSpots.push(new THREE.Vector3(p.x, y + 9.8, p.z));
  },
  coral(p) {
    for (let i = 0; i < 5; i++) { const a = rand(0, 6.28), d = rand(8, 28); house(p.x + Math.cos(a) * d, p.z + Math.sin(a) * d, 6, 6, 3, { mat: 'wood', hex: 0xe8c890, pitch: 2.2, pitchHex: 0xc8a860 }); }
    scatter('palm', p.x, p.z, p.r + 20, 16, 0.9, 1.3, 6); lootAround(p, 6, 30);
  },
  keep(p) {
    const y = p.ph, s = 22;
    for (const [dx, dz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) sbox(p.x + dx * s, y, p.z + dz * s, 6, 14, 6, 0x8a8478, { mat: 'stone' });
    for (let i = -3; i <= 3; i++) { if (i === 0) continue; for (const side of [-1, 1]) { envPiece(p.x + i * 6, y, p.z + side * s, 6, 8, 1.6, 'stone', 0x9a9488, { hp: 420 }); envPiece(p.x + side * s, y, p.z + i * 6, 1.6, 8, 6, 'stone', 0x9a9488, { hp: 420 }); } }
    house(p.x, p.z, 14, 12, 6, { mat: 'stone', hex: 0x8a8478, chest: 1, doorSide: 1 }); lootAround(p, 8, 20);
  },
  foundry(p) {
    house(p.x, p.z, 26, 18, 8, { mat: 'metal', hex: 0x6a5a4a, chest: 1 }); house(p.x + 22, p.z + 18, 10, 8, 4, { mat: 'metal', hex: 0x7a6a5a });
    for (let i = 0; i < 3; i++) sgeo(new THREE.CylinderGeometry(1.4, 1.8, 24, 10), p.x - 8 + i * 8, p.ph + 20, p.z - 12, 0x5a4a3a);
    sgeo(new THREE.CylinderGeometry(3, 3, 0.3, 14), p.x - 20, p.ph + 0.2, p.z + 14, 0xff6a1a, { emissive: 0xff4a00, ei: 1.3 }); lootAround(p, 7, 30);
  },
  manor(p) {
    house(p.x, p.z, 18, 14, 6, { mat: 'wood', hex: 0x4a3a3a, pitch: 5, pitchHex: 0x2a2228, windows: true, chest: 1 });
    for (let i = 0; i < 10; i++) sbox(p.x - 14 + (i % 5) * 3, H(p.x, p.z + 16), p.z + 16 + Math.floor(i / 5) * 3, 1, 1.3, 0.3, 0x7a7a7a, { collide: false });
    scatter('dead', p.x, p.z, p.r + 15, 10, 0.9, 1.3, 14);
    WORLD.bossSpots.halloween = new THREE.Vector3(p.x, H(p.x, p.z + 10) + 0.2, p.z + 12);
  },
  northstar(p) {
    ring(p, 5, 16, (x, z) => house(x, z, 7, 6, 3.2, { mat: 'wood', hex: 0x8a5a3a, pitch: 2.4, pitchHex: 0xe8eef2 }));
    sgeo(new THREE.ConeGeometry(4, 10, 8), p.x, p.ph + 5.5, p.z, 0x2a6a3a, { flat: true }); boxCollider(p.x - 1.5, p.ph, p.z - 1.5, p.x + 1.5, p.ph + 8, p.z + 1.5, null, { indestructible: true });
    WORLD.bossSpots.christmas = new THREE.Vector3(p.x, p.ph + 0.2, p.z + 8);
  },
};
function generateWorld(progress) {
  const saved = Math.random; let seed = mulberry32(1776); Math.random = seed; // deterministic world
  try {
    buildHeightfield(); progress(0.25);
    buildTerrainMesh(); progress(0.45);
    for (const p of POIS) { GEN[p.theme](p); WORLD.poiCenters.push(p); }
    WORLD.shrines.water = (() => { const p = POIS[1]; return [new THREE.Vector3(p.x - 30, p.ph + 0.5, p.z - 8), new THREE.Vector3(p.x, p.ph + 0.5, p.z - 26), new THREE.Vector3(p.x + 30, p.ph + 0.5, p.z + 8)]; })();
    progress(0.6);
    // countryside
    for (let i = 0; i < 520; i++) {
      const x = rand(-480, 480), z = rand(-480, 480); if (Math.hypot(x, z) > 470) continue;
      if (POIS.some(p => Math.hypot(x - p.x, z - p.z) < p.r + 8)) continue;
      const kind = inZone(ZONES.snow, x, z) > 0.3 ? 'snowpine' : inZone(ZONES.sand, x, z) > 0.3 ? (Math.random() < 0.6 ? 'cactus' : 'rock') : inZone(ZONES.ash, x, z) > 0.3 ? 'rock' : Math.random() < 0.18 ? 'rock' : Math.random() < 0.5 ? 'pine' : 'oak';
      prop(kind, x, z, rand(0.8, 1.4));
    }
    for (let i = 0; i < 14; i++) { const a = rand(0, 6.28), d = rand(150, 430), x = Math.cos(a) * d, z = Math.sin(a) * d; if (POIS.some(p => Math.hypot(x - p.x, z - p.z) < p.r + 20) || H(x, z) < 2) continue; house(x, z, rand(7, 9), rand(6, 8), 3.4, { mat: pick(['wood', 'stone']), hex: pick([0xd8c8a8, 0xa87a5a]), pitch: 2.2 }); }
    progress(0.75);
    buildPropInstances(); flushBatches(); progress(0.9);
  } finally { Math.random = saved; }
}
function nearestPOI(x, z) { let best = null, bd = 1e9; for (const p of POIS) { const d = Math.hypot(x - p.x, z - p.z) - p.r; if (d < bd) { bd = d; best = p; } } return bd < 40 ? best : null; }

// Minimap base image
let MAP_IMG = null;
function buildMapImage() {
  const S = 512, c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d'), img = g.createImageData(S, S), col = new THREE.Color();
  for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) {
    const x = -WORLD.half + (i + 0.5) / S * WORLD.size, z = -WORLD.half + (j + 0.5) / S * WORLD.size, h = H(x, z), k = (j * S + i) * 4;
    if (h < WORLD.water) { img.data[k] = 30; img.data[k + 1] = 100 + h * 2; img.data[k + 2] = 160; img.data[k + 3] = 255; continue; }
    terrainColor(x, z, h, 0, col); const shade = 0.8 + clamp((H(x - 3, z - 3) - h) * -0.08, -0.2, 0.25);
    img.data[k] = col.r * 255 * shade; img.data[k + 1] = col.g * 255 * shade; img.data[k + 2] = col.b * 255 * shade; img.data[k + 3] = 255;
  }
  g.putImageData(img, 0, 0); MAP_IMG = c;
}
const worldToMap = (x, z, S) => [(x + WORLD.half) / WORLD.size * S, (z + WORLD.half) / WORLD.size * S];
