// ============================================================================
// 03d-scale — the world is laid out at "design" scale and then doubled as one
// piece: every location, building, skyscraper, road, river, lake and the space
// between them is exactly twice the size, so nothing that fitted before can
// start overlapping or sinking. Height / water / biome lookups take world
// positions and translate them back to the design grid.
// After the doubling, things that belong to the player's scale are built in
// world units: bridges, forests (huge trees in the woods), extra chests,
// terrain meshes, storm and plane route.
// ============================================================================
let WS = 1, WS_IN = false; const WORLD_SCALE = 2, ALL_COLS = new Set();
function wsWrap(f, mode) {
  return function (...a) {
    if (WS === 1 || WS_IN) return f(...a); // design space (or a nested call that is already converted)
    WS_IN = true;
    try { if (mode === 'zone') { a[1] /= WS; a[2] /= WS; } else { a[0] /= WS; a[1] /= WS; if (mode === 'color' || mode === 'lava') a[2] /= WS; } const r = f(...a); return mode === 'h' ? r * WS : r; }
    finally { WS_IN = false; }
  };
}
H = wsWrap(H, 'h'); waterAt = wsWrap(waterAt, 'h'); biomeAt = wsWrap(biomeAt); inZone = wsWrap(inZone, 'zone'); outerMask = wsWrap(outerMask);
terrainColor = wsWrap(terrainColor, 'color'); terrainColorEv = wsWrap(terrainColorEv, 'color'); inLava = wsWrap(inLava, 'lava'); biomeWeights = wsWrap(biomeWeights);

function scaleWorld(k) {
  WORLD.poisD = POIS.map(p => Object.assign({}, p)); WORLD.roadsD = WORLD.roads.map(r => r.slice());
  // the scene groups built so far are doubled; runtime and world-space building get fresh, unscaled groups
  for (const key of ['staticRoot', 'dynRoot', 'decor']) { const g = WORLD[key]; g.scale.setScalar(k); g.updateMatrixWorld(true); WORLD['gen_' + key] = g; const n = new THREE.Group(); scene.add(n); WORLD[key] = n; }
  if (WORLD.waterMesh) WORLD.waterMesh.scale.set(k, k, 1);
  // every collider (including ones currently switched off, like closed lift doors)
  const was = new Map(); for (const c of ALL_COLS) was.set(c, c.on);
  CG.map.clear();
  for (const c of ALL_COLS) { c.x0 *= k; c.x1 *= k; c.y0 *= k; c.y1 *= k; c.z0 *= k; c.z1 *= k; c.on = false; if (was.get(c)) addCollider(c); }
  // world data
  const v3 = v => v && v.isVector3 && v.multiplyScalar(k), xz = a => { a[0] *= k; a[1] *= k; };
  for (const p of POIS) { p.x *= k; p.z *= k; p.r *= k; if (p.fr != null) p.fr *= k; if (p.ph != null) p.ph *= k; }
  WORLD.size *= k; WORLD.half *= k; WORLD.islandR *= k;
  WORLD.lootSpots.forEach(v3); WORLD.chestSpots.forEach(v3); WORLD.vehicleSpots.forEach(xz); WORLD.boatSpots.forEach(xz);
  for (const id in WORLD.shrines) WORLD.shrines[id].forEach(v3); for (const id in WORLD.bossSpots) v3(WORLD.bossSpots[id]);
  v3(WORLD.trainingSpot); v3(WORLD.spire); for (const id in WORLD.miniSpots) v3(WORLD.miniSpots[id]); WORLD.miniFires.forEach(v3); for (const w of WORLD.miniWater) for (let i = 0; i < 5; i++) w[i] *= k;
  WORLD.footprints.forEach(f => { for (let i = 0; i < 4; i++) f[i] *= k; }); WORLD.roads.forEach(r => { for (let i = 0; i < 4; i++) r[i] *= k; });
  for (const B of BRIDGES) { xz(B.a); xz(B.b); }
  for (const W of WATERFALLS) { W.x *= k; W.z *= k; W.top *= k; W.bot *= k; W.w *= k; v3(W.spray); }
  for (const d of WORLD.doors) { v3(d.pos); d.root = WORLD.gen_dynRoot; }
  for (const p of WORLD.props) { p.x *= k; p.z *= k; p.y *= k; v3(p.pos); }
  for (const p of WORLD.pieces.values()) {
    if (p.pos) { if (!p.door) v3(p.pos); } else if (p.collider) { const c = p.collider; p.pos = new THREE.Vector3((c.x0 + c.x1) / 2, (c.y0 + c.y1) / 2, (c.z0 + c.z1) / 2); }
    if (p.w) { p.w *= k; p.h *= k; p.d *= k; }
  }
  for (const T of CITY.towers) { T.x *= k; T.z *= k; T.w *= k; T.d *= k; T.b *= k; T.fh *= k; const E = T.elev; if (E) for (const f of ['x0', 'x1', 'z0', 'z1', 'dz0', 'dz1', 'y', 'top']) E[f] *= k; }
  for (const I of CITY.interiors) I.c.multiplyScalar(k);
  ZONE_R0 *= k; WATER_MAP_U.set(WORLD.half, WORLD.size);
  WS = k;
}
// --- forests: huge trees where the woods are, the usual small trees elsewhere ------------------------------------
const TREE_KINDS = ['autumn', 'jungle', 'willow', 'pine', 'oak', 'redwood', 'palm', 'snowpine', 'charred', 'dead'];
function isForest(x, z, near) { const b = biomeAt(x, z); return near >= 4 || b === 'jungle' || b === 'autumn' || inZone(ZONES.forest, x, z) > 0.3; }
function growForests() {
  const cell = 40, grid = new Map(), key = (x, z) => Math.floor(x / cell) + ',' + Math.floor(z / cell);
  for (const p of WORLD.props) { const kk = key(p.x, p.z); let a = grid.get(kk); if (!a) grid.set(kk, a = []); a.push(p); }
  const near = (x, z, r, f) => { let n = 0; for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const q of grid.get((Math.floor(x / cell) + i) + ',' + (Math.floor(z / cell) + j)) || []) if (f(q) && Math.hypot(q.x - x, q.z - z) < r) n++; return n; };
  const fpBlocked = (x, z, m) => WORLD.footprints.some(f => x > f[0] - m && x < f[2] + m && z > f[1] - m && z < f[3] + m);
  const forest = [];
  for (const p of WORLD.props) {
    const k = PROP_KINDS[p.kind]; if (k.rock) { p.s *= 1.6; continue; }
    if (isForest(p.x, p.z, near(p.x, p.z, 40, q => !PROP_KINDS[q.kind].rock))) { p.s *= 1.9 + Math.random() * 0.6; p.forest = true; forest.push(p); }
  }
  // fill the (now twice as wide) woods with more huge trees
  let added = 0;
  for (const p of forest) {
    if (added > 7000) break;
    for (let t = 0; t < 2; t++) {
      if (Math.random() < 0.35) continue; const a = Math.random() * 6.283, d = 12 + Math.random() * 14, x = p.x + Math.cos(a) * d, z = p.z + Math.sin(a) * d;
      if (H(x, z) < waterAt(x, z) + 0.8 || POIS.some(q => Math.hypot(x - q.x, z - q.z) < q.r + 10) || fpBlocked(x, z, 4) || near(x, z, 7, () => true)) continue;
      const slope = Math.abs(H(x + 3, z) - H(x - 3, z)) + Math.abs(H(x, z + 3) - H(x, z - 3)); if (slope > 4.5) continue;
      const q = prop(p.kind, x, z, (p.s / 1.0) * (0.85 + Math.random() * 0.3)); if (!q) continue; q.forest = true; added++;
      const kk = key(x, z); let arr = grid.get(kk); if (!arr) grid.set(kk, arr = []); arr.push(q);
    }
  }
  WORLD.forestAdded = added;
}
// --- twice as many chests: a second chest beside each one, on the same floor and clear of walls and furniture -----------
function moreChests() {
  const src = WORLD.chestSpots.slice(); let added = 0;
  for (const s of src) {
    for (let t = 0; t < 16; t++) {
      const a = Math.random() * 6.283, d = 2.5 + Math.random() * 5, x = s.x + Math.cos(a) * d, z = s.z + Math.sin(a) * d, g = groundAt(x, z, s.y + 1.5);
      if (Math.abs(g - s.y) > 1.4 || g < waterAt(x, z) + 0.2) continue;
      const list = queryColliders(x - 0.9, z - 0.9, x + 0.9, z + 0.9, []); if (list.some(c => c.kind !== 'ramp' && c.y1 > g + 0.25 && c.y0 < g + 1.6)) continue;
      if (WORLD.chestSpots.some(o => Math.hypot(o.x - x, o.z - z) < 1.8 && Math.abs(o.y - g) < 1)) continue;
      const v = new THREE.Vector3(x, g + 0.05, z); if (s.hidden) v.hidden = true; WORLD.chestSpots.push(v); added++; break;
    }
  }
  // the rest go on free loot spots inside buildings, well apart from other chests
  const ls = WORLD.lootSpots.slice().sort(() => Math.random() - 0.5);
  for (const l of ls) { if (added >= src.length) break; if (l.y < waterAt(l.x, l.z) + 0.3) continue; if (WORLD.chestSpots.some(o => Math.hypot(o.x - l.x, o.z - l.z) < 10)) continue; WORLD.chestSpots.push(new THREE.Vector3(l.x, groundAt(l.x, l.z, l.y + 1) + 0.05, l.z)); added++; }
  WORLD.chestsAdded = added;
}

// buildings' plots, for keeping ground cover and props out of them (a coarse grid over the footprint list)
let _FPG = null;
function onFootprint(x, z) {
  if (!_FPG || _FPG.n !== WORLD.footprints.length) { _FPG = { n: WORLD.footprints.length, m: new Map() }; for (const f of WORLD.footprints) for (let i = Math.floor(f[0] / 32); i <= Math.floor(f[2] / 32); i++) for (let j = Math.floor(f[1] / 32); j <= Math.floor(f[3] / 32); j++) { const k = i + ',' + j; let a = _FPG.m.get(k); if (!a) _FPG.m.set(k, a = []); a.push(f); } }
  const a = _FPG.m.get(Math.floor(x / 32) + ',' + Math.floor(z / 32)); if (!a) return false; for (const f of a) if (x > f[0] && x < f[2] && z > f[1] && z < f[3]) return true; return false;
}
