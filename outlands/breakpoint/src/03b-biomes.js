// ============================================================================
// 03b-biomes — the expanded world. The original island sits in the middle,
// unchanged, ringed by an inner sea that holds its four islets. Beyond it lie
// four large new landmasses split by straits and joined by bridges and
// wadeable sandbars. Each landmass carries two biomes: snow, volcanic,
// grassland, desert, tropical, jungle, swamp and autumn. Rivers run from the
// high ground to the sea, dropping over waterfalls; there are lakes (one
// frozen), swamp ponds, a lava crater and cave grottos.
// ============================================================================
const deg = d => d * Math.PI / 180;
const polar = (a, r) => [Math.round(Math.cos(deg(a)) * r), Math.round(Math.sin(deg(a)) * r)];
const OUTER = { inner: 662, outer: 1010, straits: [-112, -22, 67, 157].map(deg) };
function angDist(a, b) { let d = Math.abs(a - b) % (Math.PI * 2); return d > Math.PI ? Math.PI * 2 - d : d; }

// --- biomes ------------------------------------------------------------------
const BIOMES = {
  grass:    { name: 'Grassland', ang: 0,    ground: [0.42, 0.66, 0.3],  ground2: [0.5, 0.7, 0.32], trees: [['oak', 0.5], ['pine', 0.3], ['rock', 0.2]], density: 0.8 },
  snow:     { name: 'Snowfields', ang: -90, ground: [0.92, 0.95, 0.98], ground2: [0.82, 0.88, 0.95], trees: [['snowpine', 0.82], ['rock', 0.18]], density: 0.9 },
  volcanic: { name: 'Volcanic Wastes', ang: -45, ground: [0.17, 0.155, 0.15], ground2: [0.26, 0.2, 0.18], trees: [['charred', 0.5], ['rock', 0.5]], density: 0.45 },
  desert:   { name: 'Desert', ang: 45,      ground: [0.93, 0.77, 0.5],  ground2: [0.86, 0.62, 0.38], trees: [['cactus', 0.55], ['rock', 0.3], ['dead', 0.15]], density: 0.35 },
  tropical: { name: 'Tropics', ang: 90,     ground: [0.36, 0.72, 0.3],  ground2: [0.46, 0.78, 0.34], trees: [['palm', 0.65], ['oak', 0.2], ['rock', 0.15]], density: 0.9 },
  jungle:   { name: 'Jungle', ang: 135,     ground: [0.2, 0.44, 0.16],  ground2: [0.27, 0.36, 0.14], trees: [['jungle', 0.55], ['palm', 0.25], ['oak', 0.2]], density: 1.6 },
  swamp:    { name: 'Swamp', ang: 180,      ground: [0.32, 0.36, 0.2],  ground2: [0.27, 0.24, 0.15], trees: [['willow', 0.5], ['dead', 0.4], ['rock', 0.1]], density: 0.9 },
  autumn:   { name: 'Autumn Woods', ang: -135, ground: [0.6, 0.56, 0.26], ground2: [0.74, 0.46, 0.2], trees: [['autumn', 0.75], ['pine', 0.15], ['rock', 0.1]], density: 1.1 },
};
const BIOME_IDS = Object.keys(BIOMES);
const _bw = {};
function outerness(x, z) { return smooth(600, 700, Math.hypot(x, z)); }
function biomeWeights(x, z) { // weights of the outer biomes by bearing (jittered so borders wander)
  const a = Math.atan2(z, x) + vnoise(x * 0.004 + 17, z * 0.004 - 5) * 0.18; let s = 0;
  for (const id of BIOME_IDS) { const w = Math.max(0, 1 - angDist(a, deg(BIOMES[id].ang)) / deg(40)); _bw[id] = w * w * (3 - 2 * w); s += _bw[id]; }
  for (const id of BIOME_IDS) _bw[id] = s > 0 ? _bw[id] / s : (id === 'grass' ? 1 : 0);
  return _bw;
}
function biomeAt(x, z) { // the dominant biome, for weather, props, sound
  if (Math.hypot(x, z) < 640) {
    if (inZone(ZONES.snow, x, z) > 0.4) return 'snow'; if (inZone(ZONES.sand, x, z) > 0.4) return 'desert'; if (inZone(ZONES.ash, x, z) > 0.4) return 'volcanic';
    return 'grass';
  }
  const w = biomeWeights(x, z); let best = 'grass', bv = -1; for (const id of BIOME_IDS) if (w[id] > bv) { bv = w[id]; best = id; } return best;
}
function outerMask(x, z, wide = 0) { // land mask of the outer lands; `wide` gives a broad version used to ramp heights up from the shore
  const R = Math.hypot(x, z), r = R + vnoise(x * 0.004 + 31, z * 0.004 - 7) * 70 + vnoise(x * 0.012 - 5, z * 0.012 + 9) * 30, a = Math.atan2(z, x);
  const ri = OUTER.inner + vnoise(x * 0.006 + 3, z * 0.006) * 25, ro = OUTER.outer - Math.max(0, vnoise(x * 0.005 - 11, z * 0.005 + 4)) * 60;
  let m = wide ? smooth(ri - 20, ri + 170, r) * smooth(ro + 30, ro - 200, r) : smooth(ri - 35, ri + 30, r) * smooth(ro + 45, ro - 55, r);
  for (const s of OUTER.straits) { const lat = angDist(a, s) * R + vnoise(x * 0.02, z * 0.02) * 12; m *= wide ? smooth(40, 170, lat) : smooth(28, 64, lat); }
  return m;
}
const MESAS = [polar(36, 860), polar(44, 720), polar(52, 960), polar(30, 760)];
const VOLCANO = polar(-42, 870), PLATEAU = polar(82, 900);
function outerHeight(x, z) {
  const w = biomeWeights(x, z), f = fbm(x * 0.004 + 3, z * 0.004 - 9), R = Math.hypot(x, z), inland = smooth(OUTER.inner + 20, 880, R), hills = fbm(x * 0.011 - 4, z * 0.011 + 7);
  let h = 0;
  if (w.grass) h += w.grass * (6 + f * 18 + hills * 12 + inland * 8);
  if (w.snow) { const rid = 1 - Math.abs(vnoise(x * 0.007 + 2, z * 0.007 - 8)), rid2 = 1 - Math.abs(vnoise(x * 0.017 - 6, z * 0.017 + 3)); h += w.snow * (8 + inland * (rid * rid * rid * 120 + rid2 * rid2 * 30 + f * 20)); }
  if (w.volcanic) { const dv = Math.hypot(x - VOLCANO[0], z - VOLCANO[1]); h += w.volcanic * (10 + f * 14 + 150 * Math.exp(-dv * dv / (2 * 140 * 140)) - 48 * Math.exp(-dv * dv / (2 * 26 * 26)) + Math.abs(vnoise(x * 0.03, z * 0.03)) * 4); }
  if (w.desert) { let d = 6 + f * 6 + Math.sin(x * 0.045 + vnoise(x * 0.01, z * 0.01) * 3) * Math.sin(z * 0.03 + x * 0.01) * 4.5; for (const [mx, mz] of MESAS) d += 26 * smooth(56, 32, Math.hypot(x - mx, z - mz) + vnoise(x * 0.05, z * 0.05) * 6); h += w.desert * d; }
  if (w.tropical) { const dp = Math.hypot(x - PLATEAU[0], z - PLATEAU[1]); h += w.tropical * (4 + f * 8 + 40 * smooth(150, 125, dp + vnoise(x * 0.03, z * 0.03) * 8)); }
  if (w.jungle) h += w.jungle * (6 + f * 22 + hills * 22 + inland * 14);
  if (w.swamp) h += w.swamp * (1.25 + f * 1.4);
  if (w.autumn) h += w.autumn * (6 + f * 20 + hills * 20 + inland * 14);
  return h;
}
// sandbars: shallow, wadeable crossings over the inner sea
const SANDBARS = [[polar(-150, 540), polar(-150, 690)], [polar(30, 545), polar(30, 690)], [polar(118, 540), polar(118, 690)]];
function baseHeight(x, z) {
  const r = Math.hypot(x, z * 1.05);
  const edge = smooth(575, 470, r + vnoise(x * 0.01, z * 0.01) * 40);
  let h = (fbm(x * 0.0045 + 10, z * 0.0045 - 4) * 16 + 7) * edge;
  for (const [bx, bz, bh, br] of BUMPS) { const d2 = dist2(x, z, bx, bz); h += bh * Math.exp(-d2 / (2 * br * br)) * edge; }
  h = h * edge - (1 - edge) * 14;
  const om = outerMask(x, z); if (om > 0) { const ow = outerMask(x, z, 1); h = Math.max(h, (1.8 + (outerHeight(x, z) - 1.8) * ow) * om - (1 - om) * 14); }
  for (const [[ax, az], [bx, bz]] of SANDBARS) { const d = distToSeg(x, z, ax, az, bx, bz); if (d < 14) h = Math.max(h, lerp(-0.75, -14, smooth(5, 14, d))); }
  return h;
}

// --- rivers, lakes, ponds, lava ------------------------------------------------
const RIVERS = [
  { w: 9, pts: [polar(-92, 935), polar(-90, 890), polar(-86, 810), polar(-88, 700), polar(-88, 600)] },  // snowmelt
  { w: 10, pts: [polar(-16, 935), polar(-17, 870), polar(-13, 790), polar(-15, 690), polar(-15, 600)] }, // grassland
  { w: 7, pts: [polar(49, 930), polar(47, 880), polar(48, 760), polar(48, 610)] },                       // desert oasis creek
  { w: 12, pts: [polar(84, 940), polar(83, 905), polar(81, 845), polar(79, 740), polar(80, 690), polar(80, 600)] }, // the big tropical falls
  { w: 11, pts: [polar(124, 935), polar(122, 900), polar(126, 800), polar(123, 700), polar(123, 600)] }, // jungle
  { w: 9, pts: [polar(170, 930), polar(174, 905), polar(168, 820), polar(172, 720), polar(170, 610)] },   // bayou
  { w: 9, pts: [polar(215, 935), polar(212, 885), polar(216, 790), polar(214, 690), polar(214, 600)] },   // autumn
  { w: 7, pts: [[-150, -170], [-192, -60], [-185, 40], [-250, 130], [-330, 168], [-440, 150]] },          // the old island's own stream
];
const LAKES = [
  { name: 'Mirror Lake', pos: polar(-82, 742), r: 36, frozen: true },
  { name: 'Amber Lake', pos: polar(235, 742), r: 32 },
  { name: 'Emerald Lagoon', pos: polar(134, 705), r: 36 },
  { name: 'Magma Crater', pos: VOLCANO, r: 20, lava: true },
];
const WATERFALLS = [], LAVA = [];
function catmull(pts, step) { // smooth path through control points, sampled every `step` metres
  const out = [], P = pts.map(p => new THREE.Vector2(p[0], p[1]));
  for (let i = 0; i < P.length - 1; i++) {
    const p0 = P[Math.max(0, i - 1)], p1 = P[i], p2 = P[i + 1], p3 = P[Math.min(P.length - 1, i + 2)], n = Math.max(2, Math.ceil(p1.distanceTo(p2) / step));
    for (let k = 0; k < n; k++) { const t = k / n, t2 = t * t, t3 = t2 * t; out.push(new THREE.Vector2(0.5 * (2 * p1.x + (-p0.x + p2.x) * t + (2 * p0.x - 5 * p1.x + 4 * p2.x - p3.x) * t2 + (-p0.x + 3 * p1.x - 3 * p2.x + p3.x) * t3), 0.5 * (2 * p1.y + (-p0.y + p2.y) * t + (2 * p0.y - 5 * p1.y + 4 * p2.y - p3.y) * t2 + (-p0.y + 3 * p1.y - 3 * p2.y + p3.y) * t3))); }
  }
  out.push(P[P.length - 1].clone()); return out;
}
function hfIndex(x, z) { const n = WORLD.n; return [Math.round((x + WORLD.gh) / WORLD.res), Math.round((z + WORLD.gh) / WORLD.res), n]; }
function stampDisc(x, z, rad, fn) { // run fn(i, j, wx, wz) over heightfield cells within rad
  const n = WORLD.n, r = WORLD.res, i0 = Math.max(0, Math.floor((x - rad + WORLD.gh) / r)), i1 = Math.min(n - 1, Math.ceil((x + rad + WORLD.gh) / r)), j0 = Math.max(0, Math.floor((z - rad + WORLD.gh) / r)), j1 = Math.min(n - 1, Math.ceil((z + rad + WORLD.gh) / r));
  for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) fn(j * n + i, -WORLD.gh + i * r, -WORLD.gh + j * r);
}
function carveWater() {
  const n = WORLD.n, hf = WORLD.hf, wf = WORLD.wf = new Float32Array(n * n).fill(-1e4);
  WORLD.rivers = []; WATERFALLS.length = 0; LAVA.length = 0;
  for (const R of RIVERS) {
    const path = catmull(R.pts, 4); const s = []; { let best = 0, bh = -1e9; for (let i = 0; i < path.length * 0.6; i++) { const g = H(path[i].x, path[i].y); if (g > bh) { bh = g; best = i; } } path.splice(0, best); } // start at the high ground
    let prev = Infinity;
    for (let i = 0; i < path.length; i++) { const p = path[i], g = H(p.x, p.y); let sv = Math.min(prev - 0.03, g - 1.3); if (i === 0) sv = g - 1.6; sv = Math.max(WORLD.water, sv); s.push(sv); prev = sv; if (sv <= WORLD.water + 0.01 && g < WORLD.water - 1) { path.length = i + 1; break; } }
    const riv = { w: R.w, path, s }; WORLD.rivers.push(riv);
    for (let i = 1; i < path.length; i++) if (s[i - 1] - s[i] > 2.6) WATERFALLS.push({ x: path[i].x, z: path[i].y, top: s[i - 1], bot: s[i], dx: path[i].x - path[i - 1].x, dz: path[i].y - path[i - 1].y, w: R.w });
    for (let i = 0; i < path.length - 1; i++) {
      const a = path[i], b = path[i + 1], wid = R.w * (0.85 + 0.3 * Math.sin(i * 0.21)), deep = Math.max(0, Math.max(H(a.x, a.y), H(b.x, b.y)) - s[i]), reach = wid * 2.3 + deep * 1.6;
      stampDisc((a.x + b.x) / 2, (a.y + b.y) / 2, reach + 4, (k, x, z) => {
        const dx = b.x - a.x, dz = b.y - a.y, t = clamp(((x - a.x) * dx + (z - a.y) * dz) / (dx * dx + dz * dz), 0, 1), d = Math.hypot(x - (a.x + dx * t), z - (a.y + dz * t));
        if (d > reach) return; const sv = lerp(s[i], s[i + 1], t);
        const bed = d < wid ? sv - 2.8 * (1 - (d / wid) ** 2) - 0.2 : sv - 0.2 + (d - wid) * 0.55 + ((d - wid) / Math.max(1, reach - wid)) ** 2 * 2;
        if (bed < hf[k]) hf[k] = bed;
        if (d < wid * 1.08) wf[k] = Math.max(wf[k], sv);
      });
    }
  }
  for (const L of LAKES) {
    const [x, z] = L.pos; let rim = Infinity; for (let a = 0; a < 6.28; a += 0.3) rim = Math.min(rim, H(x + Math.cos(a) * L.r * 1.2, z + Math.sin(a) * L.r * 1.2));
    L.level = Math.max(WORLD.water + 0.5, rim - 1.2);
    stampDisc(x, z, L.r * 1.6, (k, wx, wz) => {
      const d = Math.hypot(wx - x, wz - z) + vnoise(wx * 0.08, wz * 0.08) * 3;
      if (L.frozen || L.lava) { if (d < L.r) hf[k] = L.level - (L.lava ? 0.4 : 0); else if (d < L.r * 1.6) hf[k] = Math.min(hf[k], L.level + (d - L.r) / (L.r * 0.6) * 4); return; }
      const bed = d < L.r ? L.level - 4.5 * (1 - (d / L.r) ** 2) - 0.3 : L.level + (d - L.r) / (L.r * 0.6) * 3 - 0.3;
      if (bed < hf[k]) hf[k] = bed; if (d < L.r * 1.05) wf[k] = Math.max(wf[k], L.level);
    });
    if (L.lava) LAVA.push({ x, z, r: L.r, y: L.level });
  }
  // swamp ponds (shallow enough to wade) and bog pools
  const R = mulberry32(31);
  for (let i = 0; i < 46; i++) {
    const [x, z] = polar(162 + R() * 44, 690 + R() * 290), r = 7 + R() * 14; if (outerMask(x, z) < 0.6 || POIS.some(p => Math.hypot(x - p.x, z - p.z) < p.r + r + 4)) continue;
    const lv = H(x, z) - 0.15; if (lv < 0.6) continue;
    stampDisc(x, z, r * 1.5, (k, wx, wz) => { const d = Math.hypot(wx - x, wz - z) + vnoise(wx * 0.1, wz * 0.1) * 2.5; const bed = d < r ? lv - 1.1 * (1 - (d / r) ** 2) : lv + (d - r) / (r * 0.5) * 0.6; if (bed < hf[k]) hf[k] = bed; if (d < r * 1.05) wf[k] = Math.max(wf[k], lv); });
  }
}
function waterAt(x, z) { // water surface height at a point (sea, river, lake or pond)
  const wf = WORLD.wf; if (!wf) return WORLD.water; const n = WORLD.n, fx = (x + WORLD.gh) / WORLD.res, fz = (z + WORLD.gh) / WORLD.res, i = clamp(Math.floor(fx), 0, n - 2), j = clamp(Math.floor(fz), 0, n - 2);
  return Math.max(WORLD.water, wf[j * n + i], wf[j * n + i + 1], wf[(j + 1) * n + i], wf[(j + 1) * n + i + 1]);
}
function inLava(x, z, y) { for (const L of LAVA) if (Math.hypot(x - L.x, z - L.z) < L.r && y < L.y + 0.8) return true; return false; }

// river ribbons, lake discs, waterfalls and lava: one flowing-water material
let _riverMat = null;
function riverMaterial() {
  if (_riverMat) return _riverMat;
  const m = new THREE.MeshPhongMaterial({ color: 0x2f8fa8, transparent: true, opacity: 0.86, shininess: 120, specular: 0xd8f0ff, depthWrite: false });
  m.onBeforeCompile = sh => {
    sh.uniforms.uTime = ART.uTime;
    sh.vertexShader = 'attribute float flow; varying float vFlow; varying vec2 vRU; varying vec3 vRW;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvFlow = flow; vRU = uv; vRW = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    sh.fragmentShader = 'uniform float uTime; varying float vFlow; varying vec2 vRU; varying vec3 vRW;\n' + sh.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
      float spd = 0.6 + vFlow * 4.0; float v = vRU.y * 0.25 - uTime * spd;
      float rip = sin(v * 9.0 + sin(vRU.x * 6.0 + v * 2.0) * 1.5) * 0.5 + 0.5;
      float edge = smoothstep(0.38, 0.5, abs(vRU.x - 0.5));
      float foam = max(edge * (0.55 + 0.45 * rip), smoothstep(0.15, 0.6, vFlow) * smoothstep(0.55, 0.95, rip));
      diffuseColor.rgb = mix(diffuseColor.rgb * (0.9 + rip * 0.15), vec3(0.95, 0.99, 1.0), clamp(foam, 0.0, 1.0) * 0.75);
      diffuseColor.a = mix(0.78, 0.97, foam);`)
      .replace('#include <normal_fragment_begin>', `#include <normal_fragment_begin>
      { float t = uTime * (0.6 + vFlow * 4.0); vec3 n2 = vec3(sin(vRU.y * 1.7 - t * 2.0 + vRU.x * 3.0) * 0.18, 1.0, cos(vRU.y * 2.3 - t * 2.4 + vRW.x * 0.2) * 0.18); normal = normalize(mix(normal, (viewMatrix * vec4(normalize(n2), 0.0)).xyz, 0.6)); }`);
  };
  return (_riverMat = m);
}
let _lavaMat = null;
function lavaMaterial() {
  if (_lavaMat) return _lavaMat;
  const m = new THREE.MeshBasicMaterial({ color: 0xff5a10 });
  m.onBeforeCompile = sh => { sh.uniforms.uTime = ART.uTime; sh.vertexShader = 'varying vec3 vLW;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvLW = (modelMatrix * vec4(transformed, 1.0)).xyz;'); sh.fragmentShader = 'uniform float uTime; varying vec3 vLW;\n' + sh.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
    float c = sin(vLW.x * 0.35 + uTime * 0.6) * sin(vLW.z * 0.3 - uTime * 0.45) + sin((vLW.x + vLW.z) * 0.9 + uTime * 1.3) * 0.5;
    diffuseColor.rgb = mix(vec3(0.35, 0.04, 0.0), vec3(1.0, 0.75, 0.2), smoothstep(-0.6, 1.2, c));`); };
  return (_lavaMat = m);
}
function buildWaterBodies(root) {
  for (const R of WORLD.rivers) {
    const P = [], U = [], F = [], I = []; let len = 0;
    for (let i = 0; i < R.path.length; i++) {
      const a = R.path[Math.max(0, i - 1)], b = R.path[Math.min(R.path.length - 1, i + 1)], tx = b.x - a.x, tz = b.y - a.y, tl = Math.hypot(tx, tz) || 1, nx = -tz / tl, nz = tx / tl, wid = R.w * (0.85 + 0.3 * Math.sin(i * 0.21)) * 1.12, p = R.path[i];
      if (i) len += p.distanceTo(R.path[i - 1]); const slope = clamp(((R.s[Math.max(0, i - 1)] - R.s[Math.min(R.s.length - 1, i + 1)]) / (tl || 1)) * 4, 0, 1);
      P.push(p.x + nx * wid, R.s[i] + 0.02, p.y + nz * wid, p.x - nx * wid, R.s[i] + 0.02, p.y - nz * wid); U.push(0, len, 1, len); F.push(slope, slope);
      if (i) { const k = (i - 1) * 2; I.push(k, k + 2, k + 1, k + 1, k + 2, k + 3); }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setAttribute('flow', new THREE.Float32BufferAttribute(F, 1)); g.setIndex(I); g.computeVertexNormals();
    const m = new THREE.Mesh(g, riverMaterial()); m.renderOrder = 1; root.add(m);
  }
  for (const L of LAKES) {
    const [x, z] = L.pos, g = new THREE.CircleGeometry(L.r * 1.06, 40); g.rotateX(-Math.PI / 2);
    if (L.lava) { const m = new THREE.Mesh(g, lavaMaterial()); m.position.set(x, L.level - 0.25, z); root.add(m); const l = new THREE.PointLight(0xff6a20, 60, 70, 1.6); l.position.set(x, L.level + 6, z); root.add(l); continue; }
    if (L.frozen) { const m = new THREE.Mesh(g, new THREE.MeshPhongMaterial({ color: 0xcfeefa, shininess: 160, specular: 0xffffff, transparent: true, opacity: 0.92 })); m.position.set(x, L.level + 0.05, z); root.add(m); continue; }
    const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, 0.5, uv.getY(i) * L.r * 2);
    g.setAttribute('flow', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count), 1));
    const m = new THREE.Mesh(g, riverMaterial()); m.position.set(x, L.level + 0.02, z); m.renderOrder = 1; root.add(m);
  }
  // swamp ponds: one shared plane per pond, at its own level
  const seen = new Set(), n = WORLD.n;
  for (let j = 0; j < n; j += 6) for (let i = 0; i < n; i += 6) { const k = j * n + i, lv = WORLD.wf[k]; if (lv < 0.3) continue; const x = -WORLD.gh + i * WORLD.res, z = -WORLD.gh + j * WORLD.res; if (Math.hypot(x, z) < 640 || biomeAt(x, z) !== 'swamp') continue; const key = Math.round(x / 40) + ',' + Math.round(z / 40) + ',' + lv.toFixed(1); if (seen.has(key)) continue; seen.add(key); const g = new THREE.CircleGeometry(22, 20); g.rotateX(-Math.PI / 2); g.setAttribute('flow', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count), 1)); const m = new THREE.Mesh(g, swampPondMat()); m.position.set(x, lv + 0.01, z); root.add(m); }
  // waterfalls: a curtain of falling water with foam and spray
  for (const W of WATERFALLS) {
    const len = Math.hypot(W.dx, W.dz) || 1, dx = W.dx / len, dz = W.dz / len, hgt = W.top - W.bot, wid = W.w * 1.8;
    const g = new THREE.PlaneGeometry(wid, hgt + 1, 1, 8); const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const t = (p.getY(i) + (hgt + 1) / 2) / (hgt + 1); p.setZ(i, (1 - t) * (1 - t) * 2.5); }
    g.setAttribute('flow', new THREE.Float32BufferAttribute(new Float32Array(p.count).fill(1), 1)); const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setY(i, -uv.getY(i) * hgt);
    g.computeVertexNormals(); const m = new THREE.Mesh(g, riverMaterial()); m.position.set(W.x - dx * 1.5, (W.top + W.bot) / 2, W.z - dz * 1.5); m.rotation.y = Math.atan2(dx, dz) + Math.PI; m.material.side = THREE.DoubleSide; root.add(m);
    W.spray = new THREE.Vector3(W.x + dx * 3, W.bot + 0.5, W.z + dz * 3);
  }
}
let _pondMat = null;
function swampPondMat() { if (!_pondMat) { _pondMat = new THREE.MeshPhongMaterial({ color: 0x4a5a32, transparent: true, opacity: 0.88, shininess: 60, specular: 0x9aa880, depthWrite: false }); } return _pondMat; }
// waterfalls spray mist near the camera; lava bubbles and glows
function updateWaterBodies(dt) {
  if (!MATCH && !window.__forceWorldFx) return; const cam = camera.position, q = GFXQ.q.particles;
  for (const W of WATERFALLS) { if (!W.spray || W.spray.distanceToSquared(cam) > 160 * 160) continue; if (Math.random() < dt * 30 * q) FX.emit(W.spray.x + rand(-W.w, W.w) * 0.8, W.spray.y + rand(0, 2), W.spray.z + rand(-3, 3), { col: 0xf2fbff, speed: 3, vy: rand(2, 5), life: 1.4, size: rand(0.6, 1.4), grav: 2, solid: false }); }
  for (const L of LAVA) { if (Math.hypot(L.x - cam.x, L.z - cam.z) > 220) continue; if (Math.random() < dt * 8 * q) { const a = rand(0, 6.28), d = rand(0, L.r * 0.9); FX.emit(L.x + Math.cos(a) * d, L.y + 0.2, L.z + Math.sin(a) * d, { col: pick([0xff7a20, 0xffc040, 0xff4010]), speed: 1.5, vy: rand(3, 7), life: 1.2, size: rand(0.25, 0.6), grav: 9, solid: false }); } }
}

// --- chunked terrain with three detail levels ------------------------------------
const TERRAIN = { chunk: 400, chunks: [], ev: null, mat: null, segs: [64, 24, 10], dist: [260, 700] };
const TERRAIN_DIST = { performance: [170, 480], balanced: [250, 680], high: [330, 900] }; // detail distances follow the graphics preset
function terrainColorEv(x, z, h, slope, out) {
  terrainColor(x, z, h, slope, out); const ev = TERRAIN.ev;
  if (ev === 'christmas') { const t = inZone([[0, 0, 140], [-150, 185, 120], [-120, -385, 160], [-40, -300, 90]], x, z) * (h > 1.5 ? 0.85 : 0); out.r = lerp(out.r, 0.94, t); out.g = lerp(out.g, 0.96, t); out.b = lerp(out.b, 1, t); }
  if (ev === 'halloween') { const t = inZone([[-255, -120, 130], [-385, -10, 90], [-320, 70, 60]], x, z) * 0.45; out.r = lerp(out.r, 0.25, t); out.g = lerp(out.g, 0.2, t); out.b = lerp(out.b, 0.24, t); }
  return out;
}
function chunkGeo(cx, cz, segs) {
  const S = TERRAIN.chunk, x0 = -WORLD.half + cx * S, z0 = -WORLD.half + cz * S, n = segs + 1, P = [], C = [], I = [], col = new THREE.Color();
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const x = x0 + i / segs * S, z = z0 + j / segs * S, h = H(x, z), slope = Math.min(1, (Math.abs(H(x + 3, z) - H(x - 3, z)) + Math.abs(H(x, z + 3) - H(x, z - 3))) / 6);
    terrainColorEv(x, z, h, slope, col); P.push(x, h, z); C.push(col.r, col.g, col.b);
  }
  for (let j = 0; j < segs; j++) for (let i = 0; i < segs; i++) { const a = j * n + i; I.push(a, a + n, a + 1, a + 1, a + n, a + n + 1); }
  // skirts hide cracks where neighbouring chunks use different detail
  const edge = []; for (let i = 0; i < n; i++) edge.push(i); for (let j = 1; j < n; j++) edge.push(j * n + segs); for (let i = segs - 1; i >= 0; i--) edge.push(segs * n + i); for (let j = segs - 1; j > 0; j--) edge.push(j * n);
  const base = P.length / 3; edge.forEach((v, k) => { P.push(P[v * 3], P[v * 3 + 1] - 4, P[v * 3 + 2]); C.push(C[v * 3], C[v * 3 + 1], C[v * 3 + 2]); });
  for (let k = 0; k < edge.length; k++) { const a = edge[k], b = edge[(k + 1) % edge.length], a2 = base + k, b2 = base + (k + 1) % edge.length; I.push(a, b, a2, b, b2, a2, a, a2, b, b, a2, b2); }
  // normals straight from the heightfield, so neighbouring chunks light identically (no seams at their edges)
  const N = new Float32Array(P.length); for (let v = 0; v < P.length / 3; v++) { const x = P[v * 3], z = P[v * 3 + 2], e = 1.25, nx = H(x - e, z) - H(x + e, z), nz = H(x, z - e) - H(x, z + e), l = Math.hypot(nx, 2 * e, nz); N[v * 3] = nx / l; N[v * 3 + 1] = 2 * e / l; N[v * 3 + 2] = nz / l; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setIndex(I); g.computeBoundingSphere(); return g;
}
function buildTerrainChunks() {
  TERRAIN.mat = new THREE.MeshLambertMaterial({ vertexColors: true }); const N = Math.ceil(WORLD.size / TERRAIN.chunk), S = TERRAIN.chunk;
  for (let cz = 0; cz < N; cz++) for (let cx = 0; cx < N; cx++) {
    const x0 = -WORLD.half + cx * S, z0 = -WORLD.half + cz * S; let hmax = -99; for (let j = 0; j <= 10; j++) for (let i = 0; i <= 10; i++) hmax = Math.max(hmax, H(x0 + i / 10 * S, z0 + j / 10 * S));
    if (hmax < WORLD.water - 3) continue; // open sea: the sea floor plane covers it
    const c = { cx, cz, x: x0 + S / 2, z: z0 + S / 2, lod: -1, meshes: [null, null, null] };
    for (const L of [1, 2]) { const m = new THREE.Mesh(chunkGeo(cx, cz, TERRAIN.segs[L]), TERRAIN.mat); m.receiveShadow = true; m.visible = false; scene.add(m); c.meshes[L] = m; }
    TERRAIN.chunks.push(c);
  }
  TERRAIN.queue = [];
}
function updateTerrain() { // pick each chunk's detail by distance; the finest level is built on demand, one chunk per frame
  const cp = camera.position; let built = false; TERRAIN.dist = TERRAIN_DIST[SET.data.gfx.preset] || TERRAIN_DIST.balanced;
  for (const c of TERRAIN.chunks) {
    const d = Math.hypot(c.x - cp.x, c.z - cp.z) - TERRAIN.chunk * 0.7; let L = d < TERRAIN.dist[0] ? 0 : d < TERRAIN.dist[1] ? 1 : 2;
    if (L === 0 && !c.meshes[0]) { if (built) L = 1; else { const m = new THREE.Mesh(chunkGeo(c.cx, c.cz, TERRAIN.segs[0]), TERRAIN.mat); m.receiveShadow = true; m.visible = false; scene.add(m); c.meshes[0] = m; built = true; } }
    if (c.lod !== L) { c.meshes.forEach((m, i) => { if (m) m.visible = i === L; }); c.lod = L; }
  }
}
function recolorTerrain() { for (const c of TERRAIN.chunks) c.meshes.forEach((m, L) => { if (!m) return; const g = chunkGeo(c.cx, c.cz, TERRAIN.segs[L]); m.geometry.dispose(); m.geometry = g; }); }

// --- bridges ---------------------------------------------------------------------
const BRIDGES = [ // axis-aligned so their decks are solid, walkable boxes; each finds the shores on either side by itself
  { a: [540, 40], b: [720, 40] }, { a: [-540, -60], b: [-720, -60] }, { a: [60, -540], b: [60, -720] }, { a: [40, 540], b: [40, 720] },
  { a: [742, -380], b: [742, -220] }, { a: [230, 736], b: [400, 736] }, { a: [-736, 230], b: [-736, 400] }, { a: [-380, -742], b: [-220, -742] },
];
// Steel bridges: a 32 m four-lane deck on steel box girders and piers, guardrails that keep cars on,
// lamp posts, and either a through-truss (shorter spans) or a suspension span with twin towers (long ones).
// The ring bridges find their own shores; every island that isn't joined to a landmass gets one too.
const BRIDGE_W = 32;
function bridgeShores(B) { // slide each end along the axis to the shore, then a little onto land
  const alongX = B.a[1] === B.b[1], c = alongX ? B.a[1] : B.a[0], at = v => alongX ? H(v, c) - waterAt(v, c) : H(c, v) - waterAt(c, v);
  const v0 = alongX ? Math.min(B.a[0], B.b[0]) : Math.min(B.a[1], B.b[1]), v1 = alongX ? Math.max(B.a[0], B.b[0]) : Math.max(B.a[1], B.b[1]); let lo = null, hi = null;
  for (let v = v0; v <= v1; v += 1) if (at(v) < 0.8) { if (lo === null) lo = v; hi = v; } if (lo === null) return false;
  while (at(lo) < 1.2 && lo > v0 - 160) lo -= 1; while (at(hi) < 1.2 && hi < v1 + 160) hi += 1; lo -= 10; hi += 10;
  B.a = alongX ? [lo, c] : [c, lo]; B.b = alongX ? [hi, c] : [c, hi]; return true;
}
function findIslandBridges() { // flood-fill the land on an 8 m grid; join every island to the nearest landmass by the shortest straight crossing
  const S = 8, N = Math.ceil(WORLD.size / S), comp = new Int32Array(N * N).fill(-1), land = new Uint8Array(N * N), cx = i => -WORLD.half + (i + 0.5) * S;
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) if (H(cx(i), cx(j)) > waterAt(cx(i), cx(j)) + 0.3) land[j * N + i] = 1;
  const info = []; let C = 0;
  for (let k = 0; k < N * N; k++) { if (!land[k] || comp[k] >= 0) continue; const q = [k]; comp[k] = C; let n = 0, si = 0, sj = 0;
    while (q.length) { const c = q.pop(), i = c % N, j = (c / N) | 0; n++; si += i; sj += j; for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const a2 = i + di, b2 = j + dj; if (a2 < 0 || b2 < 0 || a2 >= N || b2 >= N) continue; const kk = b2 * N + a2; if (land[kk] && comp[kk] < 0) { comp[kk] = C; q.push(kk); } } }
    info.push({ c: C, area: n * S * S, i: Math.round(si / n), j: Math.round(sj / n) }); C++; }
  const big = new Set(info.filter(o => o.area > 100000 * WS * WS).map(o => o.c)), out = [];
  for (const o of info) {
    if (big.has(o.c) || o.area < 900 * WS * WS) continue; let best = null;
    for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { // march out of the island, across the water, onto a landmass
      let i = o.i, j = o.j, state = 0, last = null, gap = 0;
      for (let step = 0; step < 90 * WS; step++) { i += di; j += dj; if (i < 0 || j < 0 || i >= N || j >= N) break; const k = j * N + i;
        if (state === 0) { if (!land[k]) { state = 1; last = [i - di, j - dj]; gap = 1; } else if (comp[k] !== o.c) break; }
        else if (land[k]) { if (big.has(comp[k])) { if (!best || gap < best.gap) best = { gap, a: last, b: [i, j], di, dj }; } break; } else gap++; }
    }
    if (best) { const ext = 1; /* the island end starts at its shore, clear of whatever stands in the middle */ out.push({ a: [cx(best.a[0] - best.di * ext), cx(best.a[1] - best.dj * ext)], b: [cx(best.b[0] + best.di * ext), cx(best.b[1] + best.dj * ext)], island: true }); }
  }
  return out;
}
function bridge(B) {
  if (!B.island && !bridgeShores(B)) return;
  const [ax, az] = B.a, [bx, bz] = B.b, alongX = az === bz || Math.abs(az - bz) < 0.01, L = alongX ? Math.abs(bx - ax) : Math.abs(bz - az), ux = alongX ? Math.sign(bx - ax) : 0, uz = alongX ? 0 : Math.sign(bz - az);
  if (L < 10) return; B.L = L;
  const R = Math.atan2(-uz, ux), nx = Math.sin(R), nz = Math.cos(R), W = BRIDGE_W, hw = W / 2, wl = WORLD.water;
  const P = (t, s) => [ax + ux * t + nx * s, az + uz * t + nz * s];
  const hA = Math.max(H(ax, az), wl + 0.6) + 0.25, hB = Math.max(H(bx, bz), wl + 0.6) + 0.25, ramp = Math.min(L * 0.38, 120);
  const top = Math.max(hA, hB, Math.min(wl + 16, hA + 0.12 * ramp, hB + 0.12 * ramp)), rA = Math.max(8, (top - hA) / 0.12), rB = Math.max(8, (top - hB) / 0.12);
  const ease = x => x * x * (3 - 2 * x), Y = t => t < rA ? lerp(hA, top, ease(clamp(t / rA, 0, 1))) : t > L - rB ? lerp(hB, top, ease(clamp((L - t) / rB, 0, 1))) : top;
  B.Y = Y; B.top = top;
  { const xs = [P(0, -hw - 6), P(0, hw + 6), P(L, -hw - 6), P(L, hw + 6)]; claimFootprint(Math.min(...xs.map(p => p[0])), Math.min(...xs.map(p => p[1])), Math.max(...xs.map(p => p[0])), Math.max(...xs.map(p => p[1]))); }
  const steel = 0x8fa3b8, dark = 0x6e7f90, asphalt = 0x4a4e55, white = 0xe8eaec, yellow = 0xf2c23a;
  const member = (t, s, y, lenU, h, w, tilt, hex, o = {}) => { const g = new THREE.BoxGeometry(lenU, h, w); if (tilt) g.rotateZ(tilt); g.rotateY(R); const [x, z] = P(t, s); sgeo(g, x, y, z, hex, Object.assign({ metal: 0.35, rough: 0.5 }, o)); };
  const colBox = (t0, t1, s0, s1, y0, y1) => { const p0 = P(t0, s0), p1 = P(t1, s1); boxCollider(Math.min(p0[0], p1[0]), y0, Math.min(p0[1], p1[1]), Math.max(p0[0], p1[0]), y1, Math.max(p0[1], p1[1]), null, { mat: 'metal', indestructible: true }); };
  // deck: collision every 2 m (tiny steps, so feet and wheels roll up the slope), visuals every 4 m as tilted slabs
  for (let t = 0; t < L; t += 2) { const t1 = Math.min(L, t + 2), y = Y((t + t1) / 2); colBox(t, t1 + 0.02, -hw, hw, y - 1.2, y); colBox(t, t1 + 0.02, -hw - 0.6, -hw + 0.1, y, y + 1.6); colBox(t, t1 + 0.02, hw - 0.1, hw + 0.6, y, y + 1.6); }
  for (let t = 0; t < L; t += 4) {
    const t1 = Math.min(L, t + 4), y0 = Y(t), y1 = Y(t1), tm = (t + t1) / 2, ym = (y0 + y1) / 2, len = Math.hypot(t1 - t, y1 - y0) + 0.04, tilt = Math.atan2(y1 - y0, t1 - t);
    member(tm, 0, ym - 0.15, len, 0.3, W, tilt, asphalt, { metal: 0, rough: 0.95 });
    member(tm, 0, ym - 1.25, len, 1.9, W * 0.86, tilt, dark);                                   // steel box girder
    for (const s of [-hw + 0.9, hw - 0.9]) member(tm, s, ym + 0.02, len, 0.04, 0.25, tilt, white, { metal: 0, rough: 0.8 }); // edge lines
    for (const s of [-0.25, 0.25]) member(tm, s, ym + 0.02, len, 0.04, 0.18, tilt, yellow, { metal: 0, rough: 0.8 });   // double centre line
    if ((t / 4) % 2 === 0) for (const s of [-hw / 2, hw / 2]) member(tm, s, ym + 0.02, len * 0.55, 0.04, 0.18, tilt, white, { metal: 0, rough: 0.8 }); // dashed lane lines
    for (const s of [-hw - 0.25, hw + 0.25]) { member(tm, s, ym + 1.05, len, 0.28, 0.18, tilt, steel); member(tm, s, ym + 0.55, len, 0.28, 0.18, tilt, steel); } // guardrails
    for (const s of [-hw - 0.25, hw + 0.25]) member(t, s, y0 + 0.65, 0.2, 1.3, 0.2, 0, dark);
  }
  // lamp posts
  for (let t = 12; t < L - 6; t += 24) for (const s of [-hw - 0.9, hw + 0.9]) { const y = Y(t); member(t, s, y + 4.5, 0.3, 9, 0.3, 0, dark); member(t, s - Math.sign(s) * 1.2, y + 9, 0.3, 0.2, 2.6, 0, dark); member(t, s - Math.sign(s) * 2.2, y + 8.85, 0.9, 0.18, 0.6, 0, 0xfff2c8, { emissive: 0xfff0c0, ei: 1.2 }); }
  // piers wherever there is water below
  for (let t = 18; t < L - 10; t += 36) { const y = Y(t); for (const s of [-hw * 0.55, hw * 0.55]) { const [x, z] = P(t, s), g = H(x, z); if (g > y - 4) continue; const bot = Math.min(g, wl) - 3, h = y - 2.2 - bot; member(t, s, bot + h / 2, 3.2, h, 3.2, 0, 0x8a8f96, { metal: 0.1, rough: 0.9 }); colBox(t - 1.6, t + 1.6, s - 1.6, s + 1.6, bot, y - 2.2); }
    if (H(...P(t, 0)) < y - 6) member(t, 0, y - 2.6, 3, 1.2, W * 0.85, 0, dark); }
  // superstructure
  const span0 = Math.min(rA, L * 0.3), span1 = Math.max(L - rB, L * 0.7);
  if (L > 170) { // suspension span: two towers, main cables, hangers
    const T0 = L * 0.24, T1 = L * 0.76, th = 46;
    for (const tt of [T0, T1]) { const y = Y(tt); for (const s of [-hw - 2.2, hw + 2.2]) { member(tt, s, y + th / 2 - 6, 3.2, th + 12, 3.2, 0, steel); colBox(tt - 1.6, tt + 1.6, s - 1.6, s + 1.6, y - 6, y + th); }
      for (const hh of [th * 0.55, th - 2]) member(tt, 0, y + hh, 2.6, 2.4, W + 7.6, 0, steel);
      member(tt, 0, y + th + 0.6, 1.2, 1.2, 1.2, 0, 0xff3a3a, { emissive: 0xff3a3a, ei: 2 }); }
    const yT = Y(T0) + th - 1, sag = Y(L / 2) + 4, cable = (t) => { if (t <= T0) return lerp(Y(0) + 1.5, yT, t / T0); if (t >= T1) return lerp(yT, Y(L) + 1.5, (t - T1) / (L - T1)); const u = (t - T0) / (T1 - T0) * 2 - 1; return sag + (yT - sag) * u * u; };
    for (const s of [-hw - 2.2, hw + 2.2]) for (let t = 0; t < L; t += 6) { const t1 = Math.min(L, t + 6), c0 = cable(t), c1 = cable(t1); member((t + t1) / 2, s, (c0 + c1) / 2, Math.hypot(6, c1 - c0) + 0.1, 0.7, 0.7, Math.atan2(c1 - c0, t1 - t), 0x56606c);
      if (t > 4 && t < L - 4 && Math.abs(t - T0) > 3 && Math.abs(t - T1) > 3) { const yd = Y(t), hh = c0 - yd - 1; if (hh > 1.5) member(t, s, yd + 1 + hh / 2, 0.18, hh, 0.18, 0, 0x56606c); } }
  } else if (L > 50) { // through-truss over the water: posts, top chords, X-bracing and portal beams
    const th = 10, step = 8;
    for (let t = span0; t < span1 - 0.1; t += step) { const t1 = Math.min(span1, t + step), y0 = Y(t), y1 = Y(t1);
      for (const s of [-hw - 1.2, hw + 1.2]) { member(t, s, y0 + th / 2, 0.6, th, 0.6, 0, steel); member((t + t1) / 2, s, (y0 + y1) / 2 + th, Math.hypot(t1 - t, y1 - y0), 0.7, 0.7, Math.atan2(y1 - y0, t1 - t), steel);
        const dl = Math.hypot(t1 - t, th), a1 = Math.atan2(th, t1 - t); member((t + t1) / 2, s, (y0 + y1) / 2 + th / 2, dl, 0.35, 0.35, a1, steel); member((t + t1) / 2, s, (y0 + y1) / 2 + th / 2, dl, 0.35, 0.35, -a1, steel); colBox(t - 0.3, t + 0.3, s - 0.3, s + 0.3, y0, y0 + th); }
      member(t, 0, y0 + th, 0.5, 0.5, W + 2.4, 0, steel); }
    for (const s of [-hw - 1.2, hw + 1.2]) member(span1, s, Y(span1) + th / 2, 0.6, th, 0.6, 0, steel);
  }
}
// --- the new locations' generators ------------------------------------------------
Object.assign(GEN, {
  resort(p) { // beach huts on stilts, sun shades, a pier
    for (let i = 0; i < 8; i++) { const a = i / 8 * 6.28 + 0.3, d = rand(14, p.r * 0.8); house(p.x + Math.cos(a) * d, p.z + Math.sin(a) * d, 7, 6, 3.2, { mat: 'wood', hex: pick([0xf2d8a8, 0x9fd8e8, 0xf0b8a0, 0xf4f0e0]), pitch: 2.4, pitchHex: pick([0xc8a860, 0x3a8ab8, 0xd85a3a]), windows: true }); }
    ring(p, 6, p.r * 0.45, (x, z) => { sbox(x, H(x, z), z, 0.15, 2.6, 0.15, 0xe8e0d0, { collide: false }); sgeo(new THREE.ConeGeometry(1.8, 0.7, 10), x, H(x, z) + 2.8, z, pick([0xff6a5a, 0x3ab8e8, 0xffd84a])); });
    scatter('palm', p.x, p.z, p.r + 30, 28, 0.9, 1.4, 6); lootAround(p, 8, 40); WORLD.vehicleSpots.push([p.x + 30, p.z - 30]); WORLD.boatSpots.push([p.x, p.z + p.r + 30]);
  },
  falls(p) { // a camp above the big waterfall
    for (let i = 0; i < 4; i++) { const a = rand(0, 6.28), d = rand(10, 26); house(p.x + Math.cos(a) * d, p.z + Math.sin(a) * d, 7, 6, 3.2, { mat: 'wood', hex: 0xa87a4a, pitch: 2.2, pitchHex: 0x4a7a3a }); }
    scatter('palm', p.x, p.z, p.r + 40, 20, 0.9, 1.4, 12); scatter('jungle', p.x, p.z, p.r + 50, 8, 0.8, 1.1, 25); lootAround(p, 7, 30);
  },
  stilts(p) { // a village raised on poles over swampy ground, joined by boardwalks
    const y = p.ph;
    ring(p, 7, p.r * 0.55, (x, z) => { for (const [dx, dz] of [[-3, -3], [3, -3], [-3, 3], [3, 3]]) sbox(x + dx, y - 1.5, z + dz, 0.3, 4.2, 0.3, 0x4a3a2a, { collide: false }); house(x, z, 7, 7, 3.2, { mat: 'wood', hex: pick([0x6a5a42, 0x7a6448, 0x5a4a3a]), pitch: 2.2, pitchHex: 0x3a3a2a, y: y + 2.4 }); envPiece(x - 1.5, y + 2.1, z + 3.5, 3, 0.3, 6, 'wood', 0x7a6040, { hp: 200 }); });
    scatter(biomeAt(p.x, p.z) === 'jungle' ? 'jungle' : 'willow', p.x, p.z, p.r + 40, 22, 0.8, 1.3, p.r * 0.7); scatter('dead', p.x, p.z, p.r + 30, 8, 0.8, 1.2, 10); lootAround(p, 8, 35);
    for (let i = 0; i < 7; i++) { const a = i / 7 * 6.28 + 0.4, d = p.r * 0.55; WORLD.lootSpots.push(new THREE.Vector3(p.x + Math.cos(a) * d, y + 2.8, p.z + Math.sin(a) * d)); }
    WORLD.boatSpots.push([p.x + p.r + 20, p.z]);
  },
  lava(p) { // basalt pillars and an obsidian shrine around the crater lake
    const y = p.ph; ring(p, 9, p.r * 0.8, (x, z) => sbox(x, H(x, z) - 0.5, z, rand(1.4, 2.4), rand(4, 9), rand(1.4, 2.4), 0x1e1a1a, { mat: 'stone' }));
    scatter('charred', p.x, p.z, p.r + 50, 14, 0.8, 1.2, p.r); scatter('rock', p.x, p.z, p.r + 60, 16, 0.8, 2.2, p.r); lootAround(p, 7, p.r + 10);
    WORLD.chestSpots && WORLD.chestSpots.push(new THREE.Vector3(p.x + p.r * 0.9, H(p.x + p.r * 0.9, p.z) + 0.2, p.z));
  },
  grotto(p) { // a cave cut into the hillside: rock walls and roof, a hidden chest and glowing crystals inside
    const y = p.ph, L = 26, W = 7, Hh = 5.5, ax = Math.random() < 0.5;
    for (let i = -L / 2; i < L / 2; i += 4) for (const s of [-1, 1]) { if (ax) envPiece(p.x + i, y - 0.5, p.z + s * W / 2 - (s < 0 ? 2.5 : 0), 4, Hh + 1, 2.5, 'stone', 0x6a625a, { hp: 1e6 }); else envPiece(p.x + s * W / 2 - (s < 0 ? 2.5 : 0), y - 0.5, p.z + i, 2.5, Hh + 1, 4, 'stone', 0x6a625a, { hp: 1e6 }); }
    if (ax) envPiece(p.x - L / 2, y + Hh, p.z - W / 2 - 3, L, 3, W + 6, 'stone', 0x5a524a, { hp: 1e6 }); else envPiece(p.x - W / 2 - 3, y + Hh, p.z - L / 2, W + 6, 3, L, 'stone', 0x5a524a, { hp: 1e6 });
    if (ax) envPiece(p.x + L / 2, y - 0.5, p.z - W / 2, 2.5, Hh + 1, W, 'stone', 0x5a524a, { hp: 1e6 }); else envPiece(p.x - W / 2, y - 0.5, p.z + L / 2, W, Hh + 1, 2.5, 'stone', 0x5a524a, { hp: 1e6 });
    for (let k = 0; k < 10; k++) { const a = rand(0, 6.28), d = rand(10, 22); sgeo(new THREE.DodecahedronGeometry(rand(3, 6), 0), p.x + Math.cos(a) * d, y + rand(1, 6), p.z + Math.sin(a) * d, 0x6a625a); }
    for (let k = 0; k < 5; k++) { const t = rand(-L / 2 + 3, L / 2 - 3), o = rand(-2, 2); prop('crystal', ax ? p.x + t : p.x + o, ax ? p.z + o : p.z + t, rand(0.5, 0.8)); }
    const cx = ax ? p.x + L / 2 - 4 : p.x, cz = ax ? p.z : p.z + L / 2 - 4; WORLD.chestSpots && WORLD.chestSpots.push(Object.assign(new THREE.Vector3(cx, y + 0.2, cz), { hidden: true })); WORLD.chestSpots.push(Object.assign(new THREE.Vector3(ax ? p.x - 2 : p.x + 1.5, y + 0.2, ax ? p.z + 1.5 : p.z - 2), { hidden: true })); WORLD.lootSpots.push(new THREE.Vector3(ax ? p.x : p.x, y + 0.4, ax ? p.z : p.z), new THREE.Vector3(cx, y + 0.4, cz + 1.5));
    scatter('rock', p.x, p.z, p.r + 30, 12, 1.2, 2.6, 20);
  },
  lakeside(p) {
    const L = LAKES.find(l => Math.hypot(l.pos[0] - p.x, l.pos[1] - p.z) < 10), r = (L ? L.r : 20) + 16, frozen = L && L.frozen;
    ring(p, 6, r + 6, (x, z) => house(x, z, 7, 6, 3.3, { mat: 'wood', hex: frozen ? 0x8a5a3a : pick([0xb87a4a, 0x9a5a3a, 0xc89a6a]), pitch: 2.4, pitchHex: frozen ? 0xe8eef2 : 0x6a3a2a, windows: true }));
    scatter(frozen ? 'snowpine' : 'autumn', p.x, p.z, r + 50, 26, 0.9, 1.4, r + 4); lootAround(p, 7, r + 10); if (L && !frozen) WORLD.boatSpots.push([p.x + L.r * 0.4, p.z]);
  },
  spire(p) { // Thunder Ridge: a copper lightning spire on a hill, crackling during storms
    const y = p.ph; sgeo(new THREE.CylinderGeometry(0.6, 2.4, 26, 8), p.x, y + 13, p.z, 0xb8743a, { metal: 0.7, rough: 0.35 }); sgeo(new THREE.SphereGeometry(1.6, 12, 8), p.x, y + 27, p.z, 0x9fd8ff, { emissive: 0x6ab8ff, ei: 1.6 });
    ring(p, 4, 12, (x, z) => sbox(x, y, z, 1.4, 6, 1.4, 0x7a7a82, { mat: 'metal' })); house(p.x + 20, p.z - 10, 9, 7, 3.6, { mat: 'metal', hex: 0x6a7a8a, windows: true, chest: 1 });
    scatter('rock', p.x, p.z, p.r + 30, 10, 0.8, 1.8, 16); scatter('oak', p.x, p.z, p.r + 40, 8, 0.9, 1.3, 25); lootAround(p, 6, 28);
    WORLD.shrines.lightning = [new THREE.Vector3(p.x, y + 0.6, p.z + 6), new THREE.Vector3(p.x + 20, y + 0.5, p.z - 2), new THREE.Vector3(p.x - 14, H(p.x - 14, p.z + 12) + 0.5, p.z + 12)]; WORLD.spire = new THREE.Vector3(p.x, y + 27, p.z);
  },
});

// --- the outer lands' countryside ----------------------------------------------------
function scatterOuterLands() {
  for (let i = 0; i < 9000; i++) {
    const a = rand(0, 6.28), r = Math.sqrt(rand(0.38, 1)) * 1060, x = Math.cos(a) * r, z = Math.sin(a) * r;
    if (outerMask(x, z) < 0.7 || POIS.some(p => Math.hypot(x - p.x, z - p.z) < p.r + 8) || waterAt(x, z) > H(x, z) - 0.6) continue;
    const B = BIOMES[biomeAt(x, z)]; if (Math.random() > B.density / 1.6) continue;
    let u = Math.random(), kind = B.trees[0][0]; for (const [k, w] of B.trees) { if ((u -= w) <= 0) { kind = k; break; } }
    prop(kind, x, z, kind === 'jungle' ? rand(0.9, 1.4) : rand(0.8, 1.4));
  }
  for (let i = 0; i < 40; i++) { const a = rand(0, 6.28), r = rand(720, 960), x = Math.cos(a) * r, z = Math.sin(a) * r; if (outerMask(x, z) < 0.85 || POIS.some(p => Math.hypot(x - p.x, z - p.z) < p.r + 20) || waterAt(x, z) > H(x, z) - 1) continue; const b = biomeAt(x, z); house(x, z, rand(7, 9), rand(6, 8), 3.4, { mat: b === 'desert' || b === 'volcanic' ? 'stone' : 'wood', hex: b === 'desert' ? 0xd8b07a : pick([0xd8c8a8, 0xb88a5a, 0xc8b8a0]), pitch: b === 'desert' ? 0 : 2.4, pitchHex: 0x5a3a2a }); lootAround({ x, z }, 2, 8); }
}
function buildWorldBridges() { // world space (after scaleWorld): the ring bridges, then one for every island
  BRIDGES.push(...findIslandBridges()); for (const B of BRIDGES) bridge(B);
  for (let i = BRIDGES.length - 1; i >= 0; i--) if (!BRIDGES[i].L) BRIDGES.splice(i, 1);
}
