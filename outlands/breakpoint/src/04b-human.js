// ============================================================================
// 04b-human — humanised characters. Every outfit in the game (players, bots,
// NPCs, bosses, dummies, lobby and locker) is built here on the same rig and
// hitbox, so cosmetics never change gameplay.
//   • sculpted anatomy with body types, jointed fingers, kneecaps, ankles
//   • faces: carved skull & jaw, nose, lips, ears, eyes with irises, pupils,
//     highlights and blinking lids, brows; expressions and eye movement
//   • hair built from strands, curls, braids and locs, with swing physics
//   • physically based fabric/leather/denim/metal materials with stitching,
//     weave and fold detail (procedural maps), reflections from an
//     environment map, soft contact shadow
//   • detail levels: close characters get faces/fingers/strand hair; far ones
//     drop to simple shapes
// ============================================================================
const HUMAN = { tex: {}, mats: new Map(), skins: new Map() };
const _hv = new THREE.Vector3(), _hm = new THREE.Matrix4(), _hq = new THREE.Quaternion(), _hs = new THREE.Vector3(1, 1, 1);
function hHash(str) { let h = 2166136261; for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }

// ---------------------------------------------------------------------------
// Procedural material maps: colour detail + normal map (+ stitched seams)
// ---------------------------------------------------------------------------
function fabricMaps(kind) {
  if (HUMAN.tex[kind]) return HUMAN.tex[kind];
  const S = 256, h = new Float32Array(S * S), R = mulberry32(hHash(kind));
  const noise = (f, o = 0) => { const g = new Float32Array((f + 1) * (f + 1)); for (let i = 0; i < g.length; i++) g[i] = R(); return (x, y) => { const fx = x / S * f, fy = y / S * f, ix = Math.floor(fx) % f, iy = Math.floor(fy) % f, u = fx - Math.floor(fx), v = fy - Math.floor(fy), a = g[iy * (f + 1) + ix], b = g[iy * (f + 1) + ix + 1], c = g[(iy + 1) * (f + 1) + ix], d = g[(iy + 1) * (f + 1) + ix + 1], uu = u * u * (3 - 2 * u), vv = v * v * (3 - 2 * v); return a + (b - a) * uu + (c - a) * vv + (a - b - c + d) * uu * vv; }; };
  const n8 = noise(8), n32 = noise(32), n64 = noise(64);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    let v = 0;
    switch (kind) {
      case 'cotton': v = 0.5 + 0.25 * Math.sin(x * Math.PI / 2) * Math.sin(y * Math.PI / 2) + 0.25 * n64(x, y); break;
      case 'denim': v = 0.45 + 0.35 * (((x + y) % 6) < 3 ? 1 : 0) + 0.2 * n64(x, y); break;
      case 'leather': v = 0.5 + 0.35 * Math.abs(n32(x, y) - 0.5) * 2 + 0.15 * n64(x, y) - 0.25 * Math.max(0, n8(x, y) - 0.7); break;
      case 'athletic': { const gx = x % 6, gy = y % 6; v = 0.75 - ((gx - 3) ** 2 + (gy - 3) ** 2 < 3 ? 0.5 : 0) + 0.1 * n64(x, y); break; }
      case 'canvas': v = 0.5 + 0.3 * Math.sin(x * Math.PI / 3) * Math.sin(y * Math.PI / 3) + 0.2 * n32(x, y); break;
      case 'knit': v = 0.5 + 0.4 * Math.abs(Math.sin(x * Math.PI / 5)) * (0.8 + 0.2 * Math.sin(y * Math.PI / 3)) + 0.1 * n64(x, y); break;
      case 'sequin': { const gy = Math.floor(y / 8), gx = (x + (gy % 2) * 4) % 8; v = 0.4 + 0.6 * Math.max(0, 1 - (((gx - 4) ** 2 + ((y % 8) - 4) ** 2) / 14)); break; }
      case 'plastic': v = 0.6 + 0.08 * n8(x, y) - ((x % 128 < 2 || y % 128 < 2) ? 0.45 : 0); break;
      case 'metal': v = 0.55 + 0.2 * n64(x * 0.25, y * 8 % S) + 0.1 * n8(x, y) - ((x % 128 < 2) ? 0.4 : 0); break;
      case 'skin': v = 0.55 + 0.25 * n64(x, y) + 0.2 * n8(x, y) - 0.1 * (n64(x * 2 % S, y * 2 % S) > 0.8 ? 1 : 0); break;
      case 'hair': v = 0.5 + 0.5 * Math.sin(x * 0.9 + n8(x, y) * 4) * 0.6 + 0.2 * n64(x, y); break;
    }
    // fabric folds: soft waves around the middle of each part (elbows, knees, waist)
    if (['cotton', 'denim', 'canvas', 'knit', 'athletic'].includes(kind)) v -= 0.22 * Math.exp(-((y / S - 0.5) ** 2) / 0.01) * (0.5 + 0.5 * Math.sin(y * 0.35 + n8(x, y) * 3));
    // seams & stitching at the part edges
    if (['cotton', 'denim', 'canvas', 'leather', 'knit', 'athletic'].includes(kind)) { const seam = x < 3 || x > S - 4 || y < 3 || y > S - 4; const stitch = (x >= 7 && x <= 8 || x >= S - 9 && x <= S - 8 || y >= 7 && y <= 8 || y >= S - 9 && y <= S - 8) && ((x + y) % 8 < 4); if (seam) v -= 0.35; if (stitch) v += 0.35; }
    h[y * S + x] = clamp(v, 0, 1);
  }
  const mk = (fn) => { const c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d'), img = g.createImageData(S, S); for (let i = 0; i < S * S; i++) { const [r, gg, b] = fn(i); img.data[i * 4] = r; img.data[i * 4 + 1] = gg; img.data[i * 4 + 2] = b; img.data[i * 4 + 3] = 255; } g.putImageData(img, 0, 0); const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; return t; };
  const contrast = { cotton: 0.18, denim: 0.28, leather: 0.16, athletic: 0.2, canvas: 0.22, knit: 0.24, sequin: 0.35, plastic: 0.12, metal: 0.18, skin: 0.07, hair: 0.3 }[kind];
  const map = mk(i => { const g = 255 * (1 - contrast + contrast * h[i]); const tint = kind === 'denim' ? [0.92, 0.96, 1.05] : [1, 1, 1]; return [g * tint[0], g * tint[1], Math.min(255, g * tint[2])]; });
  map.colorSpace = THREE.SRGBColorSpace;
  const strength = { cotton: 2.5, denim: 3, leather: 2, athletic: 2.5, canvas: 3, knit: 3.5, sequin: 4, plastic: 1.5, metal: 1.5, skin: 1.2, hair: 3 }[kind];
  const normalMap = mk(i => { const x = i % S, y = (i / S) | 0, l = h[y * S + ((x - 1 + S) % S)], r = h[y * S + ((x + 1) % S)], u = h[((y - 1 + S) % S) * S + x], d = h[((y + 1) % S) * S + x]; const nx = (l - r) * strength, ny = (u - d) * strength, len = Math.hypot(nx, ny, 1); return [(nx / len * 0.5 + 0.5) * 255, (ny / len * 0.5 + 0.5) * 255, (1 / len * 0.5 + 0.5) * 255]; });
  const rep = { cotton: [3, 3], denim: [3, 3], leather: [2, 2], athletic: [4, 4], canvas: [3, 3], knit: [3, 2], sequin: [6, 6], plastic: [1, 1], metal: [2, 2], skin: [2, 2], hair: [1, 4] }[kind];
  for (const t of [map, normalMap]) t.repeat.set(rep[0], rep[1]);
  return (HUMAN.tex[kind] = { map, normalMap });
}
const FABRIC = {
  cotton: { rough: 0.88, metal: 0, n: 0.5 }, denim: { rough: 0.85, metal: 0, n: 0.7 }, leather: { rough: 0.42, metal: 0, n: 0.6 }, athletic: { rough: 0.6, metal: 0, n: 0.45 },
  canvas: { rough: 0.9, metal: 0, n: 0.7 }, knit: { rough: 0.95, metal: 0, n: 0.8 }, sequin: { rough: 0.28, metal: 0.6, n: 0.9 }, plastic: { rough: 0.38, metal: 0.05, n: 0.5 },
  metal: { rough: 0.32, metal: 0.85, n: 0.4 }, hair: { rough: 0.48, metal: 0, n: 0.6 },
};
function clothMat(kind, hex, o = {}) {
  const key = kind + '|' + hex + '|' + (o.emissive || 0) + '|' + (o.vc ? 1 : 0) + '|' + (o.opacity ?? 1);
  let m = HUMAN.mats.get(key); if (m) return m;
  const F = FABRIC[kind] || FABRIC.cotton, T = fabricMaps(kind);
  m = new THREE.MeshStandardMaterial({ color: hex, map: T.map, normalMap: T.normalMap, normalScale: new THREE.Vector2(F.n, F.n), roughness: F.rough, metalness: F.metal, emissive: o.emissive || 0, emissiveIntensity: o.emissive ? 0.45 : 0, vertexColors: !!o.vc, envMapIntensity: 0.7, transparent: (o.opacity ?? 1) < 1, opacity: o.opacity ?? 1 });
  HUMAN.mats.set(key, m); return m;
}
// skin: fine pore detail, soft sheen, a little warmth bleeding into the shadows (cheap subsurface look)
function skinMat(hex, vc = false) {
  const key = hex + '|' + vc; let m = HUMAN.skins.get(key); if (m) return m; const T = fabricMaps('skin');
  m = new THREE.MeshStandardMaterial({ color: hex, map: T.map, normalMap: T.normalMap, normalScale: new THREE.Vector2(0.25, 0.25), roughness: 0.58, metalness: 0, vertexColors: vc, emissive: new THREE.Color(hex).multiplyScalar(0.06).lerp(new THREE.Color(0x401010), 0.3), envMapIntensity: 0.45 });
  HUMAN.skins.set(key, m); return m;
}
// soft studio reflections for the physically based character materials (the world itself uses its own lighting)
let _envMap = null;
function humanEnvMap() { if (_envMap) return _envMap; try { const pm = new THREE.PMREMGenerator(renderer); _envMap = pm.fromScene(new RoomEnvironment(), 0.04).texture; pm.dispose(); } catch (e) { _envMap = null; } return _envMap; }
function plainStd(hex, rough = 0.5, metal = 0, o = {}) { return clothMat(o.kind || 'plastic', hex, o); }

// ---------------------------------------------------------------------------
// Geometry helpers
// ---------------------------------------------------------------------------
function latheP(pts, seg = 20) { return new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(Math.max(0.0001, r), y)), seg); }
function deform(g, fn) { const p = g.attributes.position; for (let i = 0; i < p.count; i++) { _hv.set(p.getX(i), p.getY(i), p.getZ(i)); fn(_hv); p.setXYZ(i, _hv.x, _hv.y, _hv.z); } g.computeVertexNormals(); return g; }
const gauss = (d2, w) => Math.exp(-d2 / w);
// limb from a joint (y=0) down to y=-len: radius rTop→rBot, front/back muscle bulges
function muscleLimb(rTop, rBot, len, front = [0, 0.6], back = [0, 0.4], seg = 12) {
  const r = t => lerp(rBot, rTop, t), pts = [];
  for (let i = 0; i <= 3; i++) { const a = -Math.PI / 2 + i / 3 * Math.PI / 2; pts.push([Math.cos(a) * r(0), -len + Math.sin(a) * r(0)]); }
  for (let i = 1; i < 10; i++) { const t = i / 10; pts.push([r(t), -len + t * len]); }
  for (let i = 0; i <= 3; i++) { const a = i / 3 * Math.PI / 2; pts.push([Math.cos(a) * r(1), Math.sin(a) * r(1)]); }
  const g = latheP(pts, seg);
  return deform(g, v => { const t = clamp((v.y + len) / len, 0, 1); if (v.z > 0) v.z *= 1 + front[0] * gauss((t - front[1]) ** 2, 0.03) / Math.max(r(t), 0.02); else v.z *= 1 + back[0] * gauss((t - back[1]) ** 2, 0.03) / Math.max(r(t), 0.02); });
}
function mergeList(list) { // [[geometry, matrix?], ...] -> one non-indexed geometry with uv
  const gs = list.map(([g, m]) => { let q = g.index ? g.toNonIndexed() : g.clone(); if (m) q.applyMatrix4(m); if (!q.attributes.uv) q.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(q.attributes.position.count * 2), 2)); if (q.attributes.color) q.deleteAttribute('color'); return q; });
  const out = mergeGeometries(gs, false); gs.forEach(g => g.dispose()); return out;
}
// tapered strands (hair, locs, laces): each strand is a list of points; vertex colours darken at the root
function strandGeo(strands, sides = 4) {
  const P = [], N = [], C = [], U = [], up = new THREE.Vector3(0, 1, 0), t1 = new THREE.Vector3(), t2 = new THREE.Vector3(), dir = new THREE.Vector3();
  for (const s of strands) {
    const pts = s.pts, n = pts.length, rings = [];
    for (let i = 0; i < n; i++) {
      const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)]; dir.subVectors(b, a).normalize();
      t1.crossVectors(dir, Math.abs(dir.y) > 0.9 ? new THREE.Vector3(1, 0, 0) : up).normalize(); t2.crossVectors(dir, t1).normalize();
      const r = lerp(s.r0, s.r1, i / (n - 1)), ring = [];
      for (let k = 0; k < sides; k++) { const ang = k / sides * Math.PI * 2, nx = t1.x * Math.cos(ang) + t2.x * Math.sin(ang), ny = t1.y * Math.cos(ang) + t2.y * Math.sin(ang), nz = t1.z * Math.cos(ang) + t2.z * Math.sin(ang); ring.push([pts[i].x + nx * r, pts[i].y + ny * r, pts[i].z + nz * r, nx, ny, nz]); }
      rings.push(ring);
    }
    for (let i = 0; i < n - 1; i++) for (let k = 0; k < sides; k++) {
      const a = rings[i][k], b = rings[i][(k + 1) % sides], c = rings[i + 1][k], d = rings[i + 1][(k + 1) % sides], c0 = lerp(s.c0 ?? 0.6, s.c1 ?? 1.15, i / (n - 1)), c1 = lerp(s.c0 ?? 0.6, s.c1 ?? 1.15, (i + 1) / (n - 1));
      for (const [v, cc, uu, vv] of [[a, c0, k / sides, i / n], [c, c1, k / sides, (i + 1) / n], [b, c0, (k + 1) / sides, i / n], [b, c0, (k + 1) / sides, i / n], [c, c1, k / sides, (i + 1) / n], [d, c1, (k + 1) / sides, (i + 1) / n]]) { P.push(v[0], v[1], v[2]); N.push(v[3], v[4], v[5]); const tip = s.tip && cc > (s.c1 ?? 1.15) * 0.92 ? s.tip : null; C.push(tip ? tip.r : cc, tip ? tip.g : cc, tip ? tip.b : cc); U.push(uu, vv); }
    }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.computeBoundingSphere(); return g;
}

// ---------------------------------------------------------------------------
// Body types & per-character variety
// ---------------------------------------------------------------------------
const BUILDS = {
  slim: { sh: 0.3, chest: 0.19, waist: 0.155, hip: 0.18, arm: 0.92, leg: 0.95, bust: 0, pec: 0.012, glute: 0.02, h: 1.0, f: false },
  athletic: { sh: 0.325, chest: 0.208, waist: 0.168, hip: 0.185, arm: 1.02, leg: 1.0, bust: 0, pec: 0.022, glute: 0.022, h: 1.02, f: false },
  broad: { sh: 0.345, chest: 0.228, waist: 0.198, hip: 0.2, arm: 1.12, leg: 1.08, bust: 0, pec: 0.026, glute: 0.024, h: 1.04, f: false },
  fslim: { sh: 0.282, chest: 0.183, waist: 0.142, hip: 0.198, arm: 0.84, leg: 0.95, bust: 0.034, pec: 0, glute: 0.03, h: 0.96, f: true },
  fathletic: { sh: 0.296, chest: 0.193, waist: 0.152, hip: 0.203, arm: 0.92, leg: 1.0, bust: 0.036, pec: 0, glute: 0.032, h: 0.98, f: true },
  fcurvy: { sh: 0.29, chest: 0.192, waist: 0.15, hip: 0.218, arm: 0.9, leg: 1.04, bust: 0.044, pec: 0, glute: 0.04, h: 0.97, f: true },
};
const FEM_HAIR = ['long', 'ponytail', 'bun', 'braids', 'curls'];
function bodyFor(o) {
  if (o.body && BUILDS[o.body]) return o.body;
  const h = hHash(JSON.stringify(o)); if (o.topType === 'mascot') return 'broad';
  const fem = FEM_HAIR.includes(o.hairStyle) && o.hairStyle !== 'curls' || ['dress', 'bodysuit'].includes(o.topType) || o.pantsType === 'skirt' || (o.hairStyle === 'curls' && o.topType !== 'jacket');
  return fem ? ['fslim', 'fathletic', 'fcurvy'][h % 3] : ['slim', 'athletic', 'athletic', 'broad'][h % 4];
}
const EYE_COLS = [0x5a3a22, 0x6b4a2a, 0x3a2a1a, 0x4a7a4a, 0x3a6a9a, 0x7a6a3a];

// ---------------------------------------------------------------------------
// Head: carved skull and jaw, five variants; vertex colours add blush & shading
// ---------------------------------------------------------------------------
function headGeo(variant, fem) {
  return geo('headH' + variant + fem, () => {
    const g = new THREE.SphereGeometry(0.165, 28, 20), jaw = [0.8, 0.85, 0.77, 0.88, 0.82][variant] - (fem ? 0.05 : 0), chin = [0.016, 0.012, 0.02, 0.014, 0.01][variant], cheek = [0.012, 0.016, 0.008, 0.014, 0.018][variant];
    deform(g, v => {
      v.x *= 0.92; v.y *= 1.05; v.z *= 1.04;
      const ny = v.y / 0.18; // -1 bottom .. 1 top
      if (ny < 0.1) { const t = clamp((0.1 - ny) / 1.0, 0, 1); v.x *= lerp(1, jaw, t); if (v.z > 0) v.z += chin * t * t * Math.max(0, 1 - Math.abs(v.x) / 0.1); if (ny < -0.6) v.y = -0.6 * 0.18 + (v.y + 0.6 * 0.18) * 0.75; }
      if (v.z > 0.05 && Math.abs(ny) < 0.3) v.x *= 1 + cheek / 0.15 * gauss((ny + 0.05) ** 2, 0.02) * (Math.abs(v.x) / 0.15);
      if (v.z > 0.08) { const ex = Math.abs(v.x) - 0.058, ey = v.y - 0.02; v.z -= 0.012 * gauss(ex * ex + ey * ey, 0.0006); v.z += 0.008 * gauss((v.y - 0.055) ** 2, 0.0005) * (Math.abs(v.x) < 0.09 ? 1 : 0.3); }
      if (v.z < 0 && ny > 0) v.z *= 1.08; if (ny > 0.6) v.x *= 0.97;
    });
    g.translate(0, 0.18, 0);
    const p = g.attributes.position, col = new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i) - 0.18, z = p.getZ(i); let r = 1, gg = 1, b = 1;
      const blush = z > 0.05 ? gauss((Math.abs(x) - 0.075) ** 2 + (y + 0.01) ** 2, 0.0012) : 0; r += 0.08 * blush; gg -= 0.05 * blush; b -= 0.05 * blush;
      const under = clamp((-y - 0.08) / 0.1, 0, 1) * (z > -0.02 ? 1 : 0.5); r -= 0.1 * under; gg -= 0.12 * under; b -= 0.12 * under;
      const sock = z > 0.08 ? gauss((Math.abs(x) - 0.058) ** 2 + (y - 0.02) ** 2, 0.0009) : 0; r -= 0.1 * sock; gg -= 0.12 * sock; b -= 0.1 * sock;
      col[i * 3] = r; col[i * 3 + 1] = gg; col[i * 3 + 2] = b; }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3)); return g;
  });
}
const _faceZ = new Map(), _ray = new THREE.Raycaster();
function faceZ(v, fem, x, y) { // depth of the head surface at (x, y), so features sit on the skin
  const key = v + '|' + fem + '|' + x.toFixed(3) + '|' + y.toFixed(3); let z = _faceZ.get(key); if (z != null) return z;
  const m = new THREE.Mesh(headGeo(v, fem), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide })); _ray.set(new THREE.Vector3(x, y, 0.5), new THREE.Vector3(0, 0, -1)); const h = _ray.intersectObject(m)[0]; z = h ? h.point.z : 0.15; _faceZ.set(key, z); return z;
}
function buildHumanFace(head, o, R, v, fem) {
  const face = new THREE.Group(); head.add(face); face.userData.hi = true; R.face = { eyes: [], lids: [], brows: [], blinkT: rand(1, 4), lookT: 0, lx: 0, ly: 0, expr: 0, mouthOpen: 0 };
  const skin = o.skin, lip = new THREE.Color(skin).lerp(new THREE.Color(fem ? 0xb03a4a : 0x9a4a44), fem ? 0.4 : 0.2).multiplyScalar(0.92).getHex();
  const eyeCol = o.eyes ?? EYE_COLS[hHash(JSON.stringify(o)) % EYE_COLS.length];
  const add = (g, m, x, y, z, parent = face) => { const mesh = new THREE.Mesh(g, m); mesh.position.set(x, y, z); mesh.castShadow = false; parent.add(mesh); return mesh; };
  for (const sx of [-1, 1]) {
    const eg = new THREE.Group(); eg.position.set(sx * 0.056, 0.205, faceZ(v, fem, sx * 0.056, 0.205) - 0.014); face.add(eg);
    add(geo('eyeball', () => new THREE.SphereGeometry(0.026, 16, 12)), clothMat('plastic', 0xf6f2ee), 0, 0, 0, eg);
    const iris = add(geo('iris', () => { const q = new THREE.CircleGeometry(0.0125, 18); return q; }), clothMat('plastic', eyeCol), 0, 0, 0.0262, eg);
    add(geo('pupil', () => new THREE.CircleGeometry(0.0058, 14)), clothMat('plastic', 0x0a0a0c), 0, 0, 0.0266, eg);
    add(geo('glint', () => new THREE.CircleGeometry(0.0025, 8)), new THREE.MeshBasicMaterial({ color: 0xffffff }), 0.004, 0.005, 0.0272, eg);
    R.face.eyes.push(eg);
    // eyelids: upper shell that closes over the eye
    const lidP = new THREE.Group(); lidP.position.copy(eg.position); face.add(lidP);
    const lid = add(geo('lid', () => new THREE.SphereGeometry(0.0285, 16, 8, 0, Math.PI * 2, 0, Math.PI * 0.5)), skinMat(new THREE.Color(skin).multiplyScalar(0.95).getHex()), 0, 0, 0, lidP); lid.rotation.x = -0.55; R.face.lids.push(lid);
    const low = add(geo('lidLo', () => new THREE.SphereGeometry(0.0282, 16, 6, 0, Math.PI * 2, Math.PI * 0.72, Math.PI * 0.28)), skinMat(skin), 0, 0, 0, lidP); low.rotation.x = 0.35;
    if (fem) { const lash = add(geo('lash', () => { const q = new THREE.TorusGeometry(0.027, 0.0028, 4, 16, Math.PI * 0.9); q.rotateZ(Math.PI * 0.05); return q; }), clothMat('hair', 0x121212), 0, 0, 0, lid); lash.rotation.set(Math.PI / 2, 0, 0); }
    // brow: a curved tapering arc of hair
    const browC = o.hairStyle === 'bald' ? new THREE.Color(skin).multiplyScalar(0.55).getHex() : o.hair;
    const bg = geo('brow' + (fem ? 'f' : 'm') + sx + v, () => { const pts = []; for (let i = 0; i <= 6; i++) { const t = i / 6, bx = sx * (0.026 + t * 0.054), by = 0.245 + Math.sin(t * Math.PI) * (fem ? 0.012 : 0.006) - t * 0.004; pts.push(new THREE.Vector3(bx, by, faceZ(v, fem, bx, by) + 0.003)); } return strandGeo([{ pts, r0: fem ? 0.0045 : 0.0065, r1: 0.0025, c0: 1, c1: 1 }], 4); });
    const brow = new THREE.Mesh(bg, clothMat('hair', browC, { vc: true })); face.add(brow); R.face.brows.push(brow);
  }
  // nose: bridge, tip, wings and nostrils
  const nose = new THREE.Group(); nose.position.set(0, 0.162, faceZ(v, fem, 0, 0.162) - 0.002); face.add(nose); const ns = [1, 1.1, 0.95, 1.15, 1.05][v] * (fem ? 0.88 : 1);
  add(geo('nbridge' + v + fem, () => { const q = new THREE.CylinderGeometry(0.008 * ns, 0.013 * ns, 0.05, 8); q.rotateX(-0.42); q.translate(0, 0.018, -0.004); return q; }), skinMat(skin), 0, 0, 0, nose);
  add(geo('ntip' + v + fem, () => new THREE.SphereGeometry(0.0145 * ns, 12, 10)), skinMat(skin), 0, -0.004, 0.006, nose);
  for (const sx of [-1, 1]) { add(geo('nwing' + v + fem, () => { const q = new THREE.SphereGeometry(0.0105 * ns, 10, 8); q.scale(1, 0.8, 0.9); return q; }), skinMat(skin), sx * 0.013 * ns, -0.008, -0.002, nose); add(geo('nostril', () => new THREE.SphereGeometry(0.0045, 6, 5)), skinMat(new THREE.Color(skin).multiplyScalar(0.45).getHex()), sx * 0.007, -0.014, 0.004, nose); }
  // mouth: upper & lower lip, corners that lift into a smile, a dark interior and teeth that show when it opens
  const mouth = new THREE.Group(); mouth.position.set(0, 0.112, faceZ(v, fem, 0, 0.112) - 0.003); face.add(mouth); R.face.mouth = mouth;
  const lipW = fem ? 0.024 : 0.026;
  add(geo('lipU' + fem, () => { const q = new THREE.CapsuleGeometry(fem ? 0.0058 : 0.0042, lipW * 1.5, 4, 10); q.rotateZ(Math.PI / 2); q.scale(1, 0.75, 0.5); deform(q, v => { v.y += 0.0035 * gauss(v.x * v.x, 0.00006) - 0.002 * gauss(v.x * v.x, 0.0003) * 0; v.z -= 0.004 * (v.x / 0.03) ** 2; }); return q; }), skinMat(lip), 0, 0.0035, 0.004, mouth);
  const low = add(geo('lipL' + fem, () => { const q = new THREE.CapsuleGeometry(fem ? 0.0068 : 0.0052, lipW * 1.3, 4, 10); q.rotateZ(Math.PI / 2); q.scale(1, 0.8, 0.55); deform(q, v => { v.z -= 0.005 * (v.x / 0.03) ** 2; }); return q; }), skinMat(lip), 0, -0.0035, 0.004, mouth); R.face.lipLo = low;
  add(geo('mouthIn', () => { const q = new THREE.SphereGeometry(0.02, 10, 8); q.scale(1.2, 0.5, 0.4); return q; }), clothMat('plastic', 0x3a1416), 0, -0.002, -0.004, mouth);
  add(geo('teeth', () => new THREE.BoxGeometry(0.03, 0.007, 0.006)), clothMat('plastic', 0xf2eee6), 0, 0.001, -0.004, mouth);
  R.face.corners = [-1, 1].map(sx => add(geo('lipC', () => { const q = new THREE.SphereGeometry(0.0032, 8, 6); q.scale(1.2, 0.8, 0.6); return q; }), skinMat(lip), sx * (lipW + 0.0015), 0, -0.001, mouth));
  // ears with an inner fold
  for (const sx of [-1, 1]) { const ear = new THREE.Group(); ear.position.set(sx * 0.148, 0.185, -0.01); ear.rotation.y = sx * 0.3; ear.userData.hi = true; head.add(ear);
    add(geo('earO', () => { const q = new THREE.SphereGeometry(0.034, 12, 10); q.scale(0.38, 1, 0.72); return q; }), skinMat(skin), 0, 0, 0, ear);
    add(geo('earI', () => { const q = new THREE.SphereGeometry(0.022, 10, 8); q.scale(0.3, 0.9, 0.6); return q; }), skinMat(new THREE.Color(skin).multiplyScalar(0.82).getHex()), sx * 0.006, -0.002, 0.002, ear); }
  if (o.hairStyle === 'beard') buildBeard(head, o);
  return face;
}
function buildMascotFace(head, o, R) { // costume heads keep big friendly eyes
  const face = new THREE.Group(); head.add(face); R.face = { eyes: [], lids: [], brows: [], blinkT: 3, lookT: 0, lx: 0, ly: 0, expr: 0, mouthOpen: 0, corners: [] };
  for (const sx of [-1, 1]) { const eg = new THREE.Group(); eg.position.set(sx * 0.075, 0.21, 0.155); face.add(eg); const w = new THREE.Mesh(geo('mEye', () => { const q = new THREE.SphereGeometry(0.042, 14, 10); q.scale(1, 1.1, 0.55); return q; }), clothMat('plastic', 0xffffff)); eg.add(w); const p = new THREE.Mesh(geo('mPup', () => new THREE.CircleGeometry(0.022, 14)), clothMat('plastic', 0x101418)); p.position.z = 0.024; eg.add(p); R.face.eyes.push(eg); }
  const m = new THREE.Mesh(geo('mMouth', () => { const q = new THREE.TorusGeometry(0.04, 0.009, 5, 12, Math.PI); q.rotateZ(Math.PI); return q; }), clothMat('plastic', 0x5a1a1a)); m.position.set(0, 0.12, 0.17); face.add(m);
}
function buildBeard(head, o) {
  const strands = [], R = mulberry32(7);
  for (let i = 0; i < 180; i++) { const a = -1.25 + R() * 2.5, yy = 0.02 + R() * 0.12, x = Math.sin(a) * 0.13 * (0.75 + yy), z = Math.cos(a) * 0.12 * (0.8 + yy * 0.5); if (yy > 0.11 && Math.abs(a) < 0.35) continue; const base = new THREE.Vector3(x, yy + 0.01, z + 0.012); const tip = base.clone().add(new THREE.Vector3(x * 0.15, -0.03 - R() * 0.025, 0.01)); strands.push({ pts: [base, base.clone().lerp(tip, 0.5), tip], r0: 0.004, r1: 0.0015 }); }
  for (let i = 0; i < 26; i++) { const x = -0.03 + i / 25 * 0.06, base = new THREE.Vector3(x, 0.135, 0.165); strands.push({ pts: [base, base.clone().add(new THREE.Vector3(x * 0.6, -0.008, 0.004)), base.clone().add(new THREE.Vector3(x * 1.3, -0.02, 0.002))], r0: 0.004, r1: 0.002 }); }
  const m = new THREE.Mesh(geo('beardS', () => strandGeo(strands, 3)), clothMat('hair', o.hair, { vc: true })); m.userData.hi = true; head.add(m);
}

// ---------------------------------------------------------------------------
// Hair from strands — scalp sampling and a style per hairstyle id
// ---------------------------------------------------------------------------
const SCALP_C = new THREE.Vector3(0, 0.195, -0.005);
function scalpPoints(n, seed, minY = 0.24, backMinY = 0.1, frontLine = 0.27) {
  const R = mulberry32(seed), out = [];
  for (let i = 0; out.length < n && i < n * 20; i++) {
    const u = R() * 2 - 1, th = R() * Math.PI * 2, r = Math.sqrt(1 - u * u), d = new THREE.Vector3(r * Math.cos(th), u, r * Math.sin(th));
    const p = d.clone().multiplyScalar(0.176).multiply(new THREE.Vector3(0.93, 1.1, 1.05)).add(SCALP_C);
    const lim = d.z > 0.3 ? frontLine : d.z < -0.3 ? backMinY : lerp(minY - 0.08, minY, Math.abs(d.x) < 0.6 ? 1 : 0); // hairline: high at the forehead, low at the nape
    if (p.y < lim || (d.z > 0.35 && p.y < frontLine + 0.02)) continue;
    out.push({ p, d });
  }
  return out;
}
function hairStyleGeo(style, seed, hatted, tip = null) {
  return geo('hairS' + style + seed + (hatted ? 'h' : '') + (tip ? tip.getHexString() : ''), () => {
    const R = mulberry32(seed), strands = [], dang = [];
    const keepRoot = (p) => !hatted || p.y < 0.24;
    const ES = new THREE.Vector3(0.93, 1.1, 1.05), hug = (q, r) => { const v = q.clone().sub(SCALP_C).divide(ES); v.setLength(r); return v.multiply(ES).add(SCALP_C); };
    const capStrands = (n, len, lift = 0.25, back = 0.5, frontLine = 0.27) => { for (const { p, d } of scalpPoints(n, seed + 1, 0.22, 0.1, frontLine)) { if (!keepRoot(p)) continue; const tgt = new THREE.Vector3(R() * 0.4 - 0.2 + d.x * 0.6, -0.35 - lift * 0.3, -back - 0.2), dirT = tgt.sub(d.clone().multiplyScalar(tgt.dot(d))).normalize(); const pts = []; for (let k = 0; k <= 4; k++) { const t = k / 4; pts.push(hug(p.clone().addScaledVector(dirT, len * t), 0.18 + 0.004 + t * 0.004 + lift * 0.01 * Math.sin(t * Math.PI))); } strands.push({ pts, r0: 0.009, r1: 0.004, c0: 0.7, c1: 1.1 }); } };
    switch (style) {
      case 'short': case 'buzz': case 'fade': case 'beard':
        capStrands(style === 'buzz' ? 260 : 220, style === 'buzz' ? 0.012 : style === 'fade' ? 0.022 : 0.035, 0.6, 0.4, style === 'fade' ? 0.28 : 0.27);
        if (style === 'fade') for (let i = 0; i < 40; i++) { const x = -0.06 + R() * 0.12, p = new THREE.Vector3(x, 0.355, 0.03 + R() * 0.06); strands.push({ pts: [p, p.clone().add(new THREE.Vector3(0, 0.03, -0.02)), p.clone().add(new THREE.Vector3(0, 0.04, -0.05))], r0: 0.009, r1: 0.004 }); }
        break;
      case 'spiky': capStrands(120, 0.03); for (let i = 0; i < 26; i++) { const { p, d } = scalpPoints(1, seed + 50 + i, 0.3)[0] || {}; if (!p || !keepRoot(p)) continue; const tip = p.clone().addScaledVector(d, 0.11).add(new THREE.Vector3(0, 0.05, -0.02)); strands.push({ pts: [p, p.clone().lerp(tip, 0.5), tip], r0: 0.018, r1: 0.002 }); } break;
      case 'pompadour': capStrands(160, 0.03); for (let i = 0; i < 60; i++) { const x = -0.07 + R() * 0.14, p = new THREE.Vector3(x, 0.33, 0.1); const pts = [p, new THREE.Vector3(x * 1.05, 0.4, 0.1), new THREE.Vector3(x, 0.42, 0.0), new THREE.Vector3(x * 0.9, 0.38, -0.08)]; strands.push({ pts, r0: 0.012, r1: 0.005 }); } break;
      case 'windswept': capStrands(150, 0.04); for (let i = 0; i < 50; i++) { const x = -0.08 + R() * 0.16, p = new THREE.Vector3(x, 0.34, 0.06); strands.push({ pts: [p, new THREE.Vector3(x + 0.03, 0.37, -0.02), new THREE.Vector3(x + 0.07, 0.36, -0.1), new THREE.Vector3(x + 0.12, 0.32, -0.16)], r0: 0.01, r1: 0.003 }); } break;
      case 'afro': { const C = new THREE.Vector3(0, 0.27, -0.02); for (let i = 0; i < 520; i++) { const u = R() * 2 - 1, th = R() * 6.28, r = Math.sqrt(1 - u * u), d = new THREE.Vector3(r * Math.cos(th), u, r * Math.sin(th)); if (d.z > 0.55 && d.y < 0.25) continue; const base = C.clone().add(d.clone().multiply(new THREE.Vector3(0.24, 0.22, 0.23)).multiplyScalar(0.8 + R() * 0.22)); const pts = []; for (let k = 0; k < 5; k++) { const a = k * 1.6 + R() * 6; pts.push(base.clone().add(new THREE.Vector3(Math.cos(a) * 0.014, Math.sin(a) * 0.014, (k - 2) * 0.006)).addScaledVector(d, k * 0.008)); } strands.push({ pts, r0: 0.012, r1: 0.008, c0: 0.8, c1: 1.05 }); } break; }
      case 'curls': capStrands(140, 0.03); for (const { p, d } of scalpPoints(110, seed + 9, 0.18, 0.06)) { if (!keepRoot(p)) continue; const len = 0.14 + R() * 0.08, ph = R() * 6.28, pts = []; for (let k = 0; k <= 22; k++) { const t = k / 22, a = t * 15 + ph; pts.push(p.clone().addScaledVector(d, 0.02 + t * 0.03).add(new THREE.Vector3(Math.cos(a) * 0.014 + d.x * t * 0.03, -t * len, Math.sin(a) * 0.014 + d.z * t * 0.02))); } (p.y < 0.26 ? dang : strands).push({ pts, r0: 0.0085, r1: 0.006 }); } break;
      case 'long': case 'wig':
        capStrands(200, 0.07, 0.1, 0.4);
        for (const { p, d } of scalpPoints(190, seed + 3, 0.2, 0.05)) { if (d.z > 0.55 && Math.abs(d.x) < 0.45) continue; if (!keepRoot(p) && p.y > 0.3) continue; const len = style === 'wig' ? 0.12 : 0.4 + R() * 0.12, wave = 0.012 + R() * 0.01, pts = [p.clone()]; const out = new THREE.Vector3(d.x, 0, Math.min(d.z, 0.2)).normalize().multiplyScalar(0.035);
          for (let k = 1; k <= 8; k++) { const t = k / 8; pts.push(p.clone().add(out.clone().multiplyScalar(Math.min(1, t * 3))).add(new THREE.Vector3(Math.sin(t * 9 + R()) * wave, -t * len, -t * 0.05 + Math.cos(t * 7) * wave * 0.5))); }
          dang.push({ pts, r0: 0.0135, r1: 0.005 }); }
        if (style === 'wig') { for (const sx of [-1, 1]) for (let i = 0; i < 2; i++) { const c = new THREE.Vector3(sx * 0.165, 0.15 + i * 0.05, -0.02), pts = []; for (let k = 0; k <= 12; k++) { const a = k / 12 * Math.PI * 2; pts.push(c.clone().add(new THREE.Vector3(0, Math.sin(a) * 0.025, Math.cos(a) * 0.025))); } strands.push({ pts, r0: 0.012, r1: 0.012 }); } }
        break;
      case 'ponytail': { capStrands(240, 0.045, 0.1, 0.9, 0.28); const tie = new THREE.Vector3(0, 0.3, -0.17);
        for (let i = 0; i < 90; i++) { const a = R() * 6.28, r0 = R() * 0.02, base = tie.clone().add(new THREE.Vector3(Math.cos(a) * r0, Math.sin(a) * r0, 0)); const len = 0.3 + R() * 0.1, pts = [base]; for (let k = 1; k <= 7; k++) { const t = k / 7; pts.push(base.clone().add(new THREE.Vector3(Math.cos(a) * r0 * (1 + t) + Math.sin(t * 6 + a) * 0.008, -t * len, -0.03 - t * 0.04 + Math.sin(t * 3) * 0.02))); } dang.push({ pts, r0: 0.008, r1: 0.003 }); }
        const tieG = []; for (let k = 0; k <= 12; k++) { const a = k / 12 * 6.28; tieG.push(tie.clone().add(new THREE.Vector3(Math.cos(a) * 0.03, Math.sin(a) * 0.03, -0.005))); } strands.push({ pts: tieG, r0: 0.008, r1: 0.008, c0: 0.3, c1: 0.3 }); break; }
      case 'bun': { capStrands(240, 0.045, 0.1, 0.8); const C = new THREE.Vector3(0, 0.38, -0.08); for (let r = 0; r < 4; r++) { const pts = []; for (let k = 0; k <= 30; k++) { const a = k / 30 * Math.PI * 2 * 1.1, rr = 0.03 + r * 0.012; pts.push(C.clone().add(new THREE.Vector3(Math.cos(a) * rr, Math.sin(k * 0.7) * 0.012 + (2 - r) * 0.012, Math.sin(a) * rr))); } strands.push({ pts, r0: 0.014, r1: 0.012 }); } break; }
      case 'braids': case 'dreads': case 'locs': case 'twists': {
        capStrands(160, 0.03, 0.4, 0.4);
        const n = style === 'braids' ? 26 : 30, len = style === 'twists' ? 0.16 : style === 'braids' ? 0.42 : style === 'locs' ? 0.22 : 0.3, rr = style === 'twists' ? 0.014 : style === 'braids' ? 0.013 : 0.017;
        for (const { p, d } of scalpPoints(n, seed + 21, 0.2, 0.08)) { if (d.z > 0.5 && Math.abs(d.x) < 0.4) continue; if (!keepRoot(p) && p.y > 0.3) continue; const pts = [p.clone()]; const out = new THREE.Vector3(d.x, Math.max(0, d.y) * 0.6, d.z).normalize();
          for (let k = 1; k <= 10; k++) { const t = k / 10; pts.push(p.clone().addScaledVector(out, 0.05 * Math.min(1, t * 2.5) + Math.sin(t * 5 + d.x * 9) * 0.006).add(new THREE.Vector3(0, -t * len * (d.y > 0.5 ? 0.85 : 1), -t * 0.02))); }
          const s = { pts, r0: rr, r1: rr * 0.8, tip };
          if (style === 'braids') { // a braid: two interleaved twisting strands
            for (const ph of [0, Math.PI]) { const bp = pts.map((q, i) => q.clone().add(new THREE.Vector3(Math.cos(i * 2.2 + ph) * 0.006, 0, Math.sin(i * 2.2 + ph) * 0.006))); dang.push({ pts: bp, r0: rr * 0.7, r1: rr * 0.55 }); }
          } else dang.push(s);
        }
        break;
      }
      default: break;
    }
    return { cap: strands.length ? strandGeo(strands, 4) : null, hang: dang.length ? strandGeo(dang, ['dreads', 'locs', 'twists'].includes(style) ? 6 : 4) : null };
  });
}
function buildHumanHair(head, o, R) {
  const style = o.hairStyle; if (!style || style === 'bald') return;
  const hatted = !!o.hat && !['crown', 'ears', 'bunny', 'antlers', 'primordial', 'band'].includes(o.hat);
  const tipRatio = o.tips ? (() => { const h = new THREE.Color(o.hair), t = new THREE.Color(o.tips); return new THREE.Color(clamp(t.r / Math.max(h.r, 0.01), 0, 1.6), clamp(t.g / Math.max(h.g, 0.01), 0, 1.6), clamp(t.b / Math.max(h.b, 0.01), 0, 1.6)); })() : null;
  const seed = hHash(style) % 997, G2 = hairStyleGeo(style, seed, hatted, tipRatio), mat = clothMat('hair', o.hair, { vc: true });
  const hi = new THREE.Group(); head.add(hi); R.hairHi = hi;
  if (style !== 'afro') { // scalp shell in the hair colour, hairline high at the forehead and low at the nape
    const shell = new THREE.Mesh(geo('hairShell' + (hatted ? 'h' : '') + (['buzz', 'fade'].includes(style) ? 'b' : ''), () => { const q = new THREE.SphereGeometry(0.173, 28, 18, 0, Math.PI * 2, 0, Math.PI * (hatted ? 0.62 : 0.56)); q.rotateX(-0.42); q.scale(0.95, 1.1, 1.07); q.translate(0, 0.198, -0.012); return deform(q, v => { const top = clamp((v.y - 0.3) / 0.08, 0, 1); if (hatted && top > 0) v.multiplyScalar(0.97); }); }), clothMat('hair', new THREE.Color(o.hair).multiplyScalar(['buzz', 'fade'].includes(style) ? 0.85 : 0.75).getHex()));
    shell.castShadow = true; hi.add(shell);
  }
  if (G2.cap) { const m = new THREE.Mesh(G2.cap, mat); m.castShadow = true; hi.add(m); }
  if (G2.hang) { // swinging part pivots near the crown
    const piv = new THREE.Group(); piv.position.set(0, 0.3, -0.05); hi.add(piv); const m = new THREE.Mesh(G2.hang, mat); m.position.set(0, -0.3, 0.05); m.castShadow = true; piv.add(m); R.hairPivot = piv; R.hairState = { x: 0, z: 0, vx: 0, vz: 0 };
  }
  // far-away stand-in: one smooth shell in the hair colour
  const lo = new THREE.Mesh(geo('hairLo' + (['long', 'curls', 'braids', 'dreads', 'locs'].includes(style) ? 'L' : style === 'afro' ? 'A' : style === 'ponytail' ? 'P' : 'S'), () => { const q = new THREE.SphereGeometry(style === 'afro' ? 0.24 : 0.186, 12, 8, 0, Math.PI * 2, 0, style === 'afro' ? Math.PI : Math.PI * 0.6); q.scale(0.95, 1.08, 1.06); q.translate(0, style === 'afro' ? 0.27 : 0.2, -0.01); return q; }), clothMat('hair', o.hair)); head.add(lo); lo.visible = false; R.hairLo = lo;
}

// ---------------------------------------------------------------------------
// Hands with jointed fingers (relaxed and gripping poses) and footwear
// ---------------------------------------------------------------------------
function handGeo(side, pose, fem) {
  return geo('hand' + side + pose + fem, () => {
    const parts = [], w = fem ? 0.9 : 1;
    const palm = new THREE.SphereGeometry(0.042 * w, 14, 10); palm.scale(0.92, 1.15, 0.5); parts.push([palm, new THREE.Matrix4().makeTranslation(0, -0.045, 0)]);
    const curls = pose === 'grip' ? [1.35, 1.45, 1.1] : [0.28, 0.38, 0.3];
    const fingers = [[-0.024, 0.028, 0.9], [-0.008, 0.032, 1], [0.009, 0.03, 0.97], [0.024, 0.024, 0.82]];
    for (const [fx, len, k] of fingers) {
      let m = new THREE.Matrix4().makeTranslation(fx * side * w, -0.088, 0); const segs = [len * k, len * 0.75 * k, len * 0.6 * k];
      segs.forEach((L, i) => { m = m.clone().multiply(new THREE.Matrix4().makeRotationX(-curls[i] * (pose === 'grip' ? 1 : 0.9) * -1)); const g = new THREE.CapsuleGeometry(0.0078 * w * (1 - i * 0.1), L, 3, 7); g.translate(0, -L / 2, 0); parts.push([g, m.clone()]); m = m.clone().multiply(new THREE.Matrix4().makeTranslation(0, -L, 0)); });
    }
    // thumb from the palm's inner edge, opposing the fingers
    let tm = new THREE.Matrix4().makeTranslation(-0.03 * side * w, -0.035, 0.012).multiply(new THREE.Matrix4().makeRotationZ(side * (pose === 'grip' ? 0.9 : 0.55))).multiply(new THREE.Matrix4().makeRotationX(pose === 'grip' ? 0.9 : 0.4));
    for (const L of [0.026, 0.022]) { const g = new THREE.CapsuleGeometry(0.0092 * w, L, 3, 7); g.translate(0, -L / 2, 0); parts.push([g, tm.clone()]); tm = tm.clone().multiply(new THREE.Matrix4().makeTranslation(0, -L, 0)).multiply(new THREE.Matrix4().makeRotationX(0.35)); }
    const out = mergeList(parts); out.computeVertexNormals(); return out;
  });
}
function mittenGeo() { return geo('mitten', () => { const g = new THREE.SphereGeometry(0.05, 8, 6); g.scale(0.9, 1.5, 0.6); g.translate(0, -0.06, 0); return g; }); }
function shoeGeos(type) {
  return geo('shoeH' + type, () => {
    const parts = [];
    if (type === 'sneaker' || type === 'shoe' || type === 'dress') {
      const upper = new THREE.SphereGeometry(0.1, 18, 12); upper.scale(0.78, 0.6, 1.62); deform(upper, v => { if (v.y < -0.02) v.y = -0.02 + (v.y + 0.02) * 0.3; }); upper.translate(0, -0.03, 0.06); parts.push(['upper', upper]);
      const heel = new THREE.SphereGeometry(0.075, 14, 10); heel.scale(1, 0.95, 1.1); heel.translate(0, -0.03, -0.035); parts.push(['upper', heel]);
      const sh = new THREE.Shape(); sh.moveTo(-0.07, -0.07); sh.quadraticCurveTo(-0.085, 0.1, -0.05, 0.21); sh.quadraticCurveTo(0, 0.25, 0.05, 0.21); sh.quadraticCurveTo(0.085, 0.1, 0.07, -0.07); sh.quadraticCurveTo(0, -0.12, -0.07, -0.07);
      const sole = new THREE.ExtrudeGeometry(sh, { depth: type === 'sneaker' ? 0.035 : 0.022, bevelEnabled: true, bevelSize: 0.008, bevelThickness: 0.008, bevelSegments: 2 }); sole.rotateX(Math.PI / 2); sole.translate(0, -0.06, -0.0); parts.push(['sole', sole]);
      if (type === 'sneaker') { for (let i = 0; i < 4; i++) { const l = new THREE.BoxGeometry(0.06, 0.008, 0.012); l.translate(0, 0.02 - i * 0.004, 0.06 + i * 0.03); l.rotateX(0.35); parts.push(['lace', l]); } const st = new THREE.BoxGeometry(0.162, 0.03, 0.12); st.translate(0, -0.035, 0.03); parts.push(['accent', st]); }
    } else if (type === 'boot' || type === 'kneeboot') {
      const shaftH = type === 'kneeboot' ? 0.38 : 0.16; const shaft = new THREE.CylinderGeometry(0.088, 0.082, shaftH, 16); shaft.translate(0, shaftH / 2 - 0.04, -0.005); parts.push(['upper', shaft]);
      const toe = new THREE.SphereGeometry(0.1, 16, 12); toe.scale(0.8, 0.62, 1.5); deform(toe, v => { if (v.y < -0.02) v.y = -0.02 + (v.y + 0.02) * 0.3; }); toe.translate(0, -0.03, 0.06); parts.push(['upper', toe]);
      const sole = new THREE.BoxGeometry(0.17, 0.035, 0.31); sole.translate(0, -0.075, 0.05); parts.push(['sole', sole]);
      if (type === 'kneeboot') { const hb = new THREE.BoxGeometry(0.05, 0.06, 0.05); hb.translate(0, -0.08, -0.07); parts.push(['sole', hb]); const cuff = new THREE.TorusGeometry(0.09, 0.012, 6, 18); cuff.rotateX(Math.PI / 2); cuff.translate(0, shaftH - 0.04, -0.005); parts.push(['accent', cuff]); }
      else { for (let i = 0; i < 3; i++) { const l = new THREE.BoxGeometry(0.07, 0.008, 0.01); l.translate(0, 0.0 + i * 0.035, 0.085); parts.push(['lace', l]); } }
    }
    const byK = {}; for (const [k, g] of parts) (byK[k] = byK[k] || []).push([g, null]);
    const out = {}; for (const k in byK) { out[k] = mergeList(byK[k]); out[k].computeVertexNormals(); } return out;
  });
}

// ---------------------------------------------------------------------------
// The character
// ---------------------------------------------------------------------------
const TOP_FABRIC = { jacket: 'leather', bomber: 'leather', band: 'cotton', coat: 'canvas', jersey: 'athletic', hoops: 'athletic', stripes: 'athletic', tank: 'athletic', hoodie: 'knit', tee: 'cotton', armor: 'plastic', bodysuit: 'athletic', dress: 'cotton', mascot: 'knit' };
function pantsFabric(o) { if (o.pantsType === 'cargo') return 'canvas'; if (o.pantsType === 'shorts') return 'athletic'; if (o.pantsType === 'skirt') return o.sparkle ? 'sequin' : 'cotton'; const c = new THREE.Color(o.pants); return c.b > c.r * 1.2 && c.b > 0.08 ? 'denim' : 'cotton'; }
function buildCharacter(outfit, opt = {}) {
  if (!scene.environment) { scene.environment = humanEnvMap(); scene.environmentIntensity = 0.55; }
  const o = outfit, root = new THREE.Group(), R = { parts: [] }, bt = BUILDS[bodyFor(o)], fem = bt.f;
  const variant = hHash(JSON.stringify(o) + 'v') % 5;
  const topK = o.sparkle && ['bodysuit', 'dress'].includes(o.topType) ? 'sequin' : (TOP_FABRIC[o.topType] || 'cotton');
  const topMat = clothMat(topK, o.top, { emissive: o.glow && o.topType === 'armor' ? 0 : 0 });
  const accMat = (hex) => clothMat(o.topType === 'armor' ? 'metal' : topK === 'leather' ? 'leather' : 'cotton', hex);
  const pantsMat = clothMat(pantsFabric(o), o.pants), skin = skinMat(o.skin);
  const sleeveless = ['tank', 'bodysuit', 'dress'].includes(o.topType) && !o.sparkle || o.topType === 'tank';
  const M = (g, m, x = 0, y = 0, z = 0, parent) => { const mesh = new THREE.Mesh(g, m); mesh.position.set(x, y, z); mesh.castShadow = true; mesh.receiveShadow = true; if (parent) parent.add(mesh); return mesh; };
  const bk = bodyFor(o);
  // --- hips & pelvis with glutes
  const hips = new THREE.Group(); hips.position.y = 1.0; root.add(hips); R.hips = hips;
  M(geo('pelvisH' + bk, () => { const g = latheP([[0, -0.14], [bt.hip * 0.6, -0.135], [bt.hip * 0.98, -0.08], [bt.hip, -0.01], [bt.waist * 1.04, 0.08], [bt.waist * 0.9, 0.13], [0, 0.135]], 22); g.scale(1.0, 1, 0.7); return deform(g, v => { if (v.z < 0) v.z *= 1 + bt.glute / 0.05 * gauss((v.y + 0.06) ** 2, 0.003) * gauss((Math.abs(v.x) - 0.09) ** 2, 0.006); }); }), o.pantsType === 'bare' ? (o.topType === 'bodysuit' ? topMat : skin) : pantsMat, 0, 0.02, 0, hips);
  if (o.pantsType !== 'bare' && o.pantsType !== 'skirt') M(geo('beltH' + bk, () => { const g = new THREE.TorusGeometry(bt.waist * 1.08, 0.016, 6, 28); g.rotateX(Math.PI / 2); g.scale(1.06, 1, 0.72); return g; }), clothMat('leather', 0x2a2420), 0, 0.12, 0, hips);
  // --- torso: chest, waist, shoulders, bust/pecs, spine and shoulder blades
  const torso = new THREE.Group(); torso.position.y = 0.1; hips.add(torso); R.torso = torso;
  const chestG = geo('torsoH' + bk, () => {
    const g = latheP([[0, -0.05], [bt.hip * 0.82, -0.04], [bt.waist * 1.04, 0.05], [bt.waist, 0.16], [bt.waist * 1.03, 0.25], [bt.chest * 0.95, 0.35], [bt.chest, 0.45], [bt.chest * 0.96, 0.52], [bt.sh * 0.62, 0.575], [0.09, 0.615], [0.06, 0.635], [0, 0.64]], 28); g.scale(1.12, 1, 0.64);
    return deform(g, v => {
      if (v.z > 0) { v.z += bt.pec * gauss((v.y - 0.44) ** 2, 0.004) * gauss(v.x * v.x, 0.02); for (const sx of [-1, 1]) v.z += bt.bust * gauss((v.x - sx * 0.085) ** 2 + (v.y - 0.405) ** 2, 0.0035); }
      else { v.z *= 1 - 0.07 * gauss(v.x * v.x, 0.0015); for (const sx of [-1, 1]) v.z -= 0.012 * gauss((v.x - sx * 0.09) ** 2 + (v.y - 0.47) ** 2, 0.003); }
      v.x *= 1 + 0.06 * gauss((v.y - 0.56) ** 2, 0.002); // shoulder line
    });
  });
  const chest = M(chestG, topMat, 0, 0, 0, torso);
  for (const sx of [-1, 1]) M(geo('trapH' + bk, () => { const g = new THREE.SphereGeometry(0.085, 12, 8); g.scale(1.3, 0.6, 0.85); return g; }), sleeveless && o.topType !== 'bodysuit' ? skin : topMat, sx * (bt.sh - 0.09), 0.53, 0, torso).rotation.z = sx * 0.32; if (o.topType === 'mascot') chest.scale.set(1.2, 1, 1.35);
  const acc = (g, hex, x, y, z, extra = {}) => { const m = M(g, extra.metal ? clothMat('metal', hex) : extra.glowC ? clothMat('plastic', hex, { emissive: extra.glowC }) : accMat(hex), x, y, z, torso); return m; };
  const cz = bt.chest * 0.64 + bt.pec + bt.bust * 0.6;
  switch (o.topType) {
    case 'jacket': case 'coat': case 'bomber': case 'band':
      for (const sx of [-1, 1]) { const lp = acc(geo('lapH', () => new THREE.BoxGeometry(0.075, 0.3, 0.012)), o.accent, sx * 0.07, 0.42, cz + 0.004); lp.rotation.z = -sx * 0.3; lp.rotation.y = sx * 0.25; }
      acc(geo('zip', () => new THREE.BoxGeometry(0.012, 0.42, 0.008)), 0x2a2a2a, 0, 0.25, cz - 0.004, { metal: true });
      if (o.topType === 'coat') { const tail = new THREE.Group(); tail.position.y = -0.02; torso.add(tail); M(geo('coatTailH' + bk, () => { const g = latheP([[bt.hip * 1.0, 0], [bt.hip * 1.12, -0.22], [bt.hip * 1.25, -0.42]], 22); g.scale(1.08, 1, 0.75); return g; }), topMat, 0, 0, 0, tail).material.side = THREE.DoubleSide; R.skirt = tail; }
      if (o.topType === 'band') for (let i = 0; i < 4; i++) for (const sx of [-1, 1]) acc(geo('btnH', () => new THREE.SphereGeometry(0.011, 8, 6)), o.accent, sx * 0.05, 0.16 + i * 0.08, cz, { metal: true });
      if (o.topType === 'bomber') acc(geo('collarH', () => { const g = new THREE.TorusGeometry(0.11, 0.022, 8, 20); g.rotateX(Math.PI / 2); g.scale(1, 1, 0.75); return g; }), o.accent, 0, 0.58, 0);
      break;
    case 'jersey': case 'hoops': case 'stripes': case 'tank':
      if (o.topType === 'hoops') for (let i = 0; i < 3; i++) acc(geo('hoopH' + bk + i, () => { const g = latheP([[bt.waist * 1.07, 0], [bt.waist * 1.08 + i * 0.012, 0.07]], 28); g.scale(1.12, 1, 0.66); return g; }), o.accent, 0, 0.12 + i * 0.15, 0);
      if (o.topType === 'stripes') for (const x of [-0.13, -0.045, 0.045, 0.13]) acc(geo('vstripeH', () => new THREE.BoxGeometry(0.04, 0.44, 0.012)), o.accent, x, 0.28, cz - 0.008 - Math.abs(x) * 0.25);
      if (o.topType === 'jersey') acc(geo('jstripeH', () => new THREE.BoxGeometry(0.06, 0.48, 0.012)), o.accent, 0.11, 0.28, cz - 0.03);
      acc(geo('neckTrim', () => { const g = new THREE.TorusGeometry(0.07, 0.012, 6, 18, Math.PI); g.rotateZ(Math.PI); return g; }), o.topType === 'tank' ? o.accent : o.accent, 0, 0.6, 0.055);
      break;
    case 'hoodie':
      acc(geo('pocketH', () => new THREE.BoxGeometry(0.22, 0.1, 0.014)), o.top, 0, 0.13, bt.waist * 0.68 + 0.012);
      acc(geo('hoodH', () => { const g = new THREE.SphereGeometry(0.14, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.6); g.scale(1.05, 0.7, 0.85); g.rotateX(-0.6); return g; }), o.top, 0, 0.6, -0.11);
      for (const sx of [-1, 1]) acc(geo('stringH', () => new THREE.CylinderGeometry(0.004, 0.004, 0.14, 4)), 0xeeeeee, sx * 0.03, 0.5, cz - 0.01);
      break;
    case 'tee': acc(geo('graphicH', () => new THREE.CircleGeometry(0.07, 20)), o.accent, 0, 0.38, cz + 0.002); acc(geo('neckTrim', () => { const g = new THREE.TorusGeometry(0.07, 0.012, 6, 18, Math.PI); g.rotateZ(Math.PI); return g; }), o.top, 0, 0.6, 0.055); break;
    case 'armor':
      acc(geo('plateH' + bk, () => { const g = new THREE.SphereGeometry(0.2, 16, 12, -0.9, 1.8, 0.9, 0.9); g.scale(1.1, 1.05, 0.7); return g; }), o.accent, 0, 0.42, 0.0, { metal: true });
      for (const sx of [-1, 1]) { const pd = acc(geo('padH', () => { const g = new THREE.SphereGeometry(0.1, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.55); g.scale(1, 0.7, 1.1); return g; }), o.accent, sx * bt.sh, 0.56, 0, { metal: true }); pd.rotation.z = -sx * 0.4; }
      if (o.glow) acc(geo('coreH', () => new THREE.CircleGeometry(0.025, 16)), o.glow, 0, 0.42, cz + 0.02, { glowC: o.glow });
      break;
    case 'bodysuit': case 'dress':
      acc(geo('necklineH', () => { const g = new THREE.TorusGeometry(0.09, 0.01, 6, 20, Math.PI); g.rotateZ(Math.PI); return g; }), o.accent, 0, 0.6, 0.06, { metal: !!o.sparkle });
      if (o.topType === 'bodysuit') acc(geo('belt2H' + bk, () => { const g = new THREE.TorusGeometry(bt.waist * 1.08, 0.014, 6, 28); g.rotateX(Math.PI / 2); g.scale(1.12, 1, 0.7); return g; }), o.accent, 0, 0.06, 0, { metal: true });
      break;
    case 'mascot': acc(geo('bellyH', () => new THREE.CircleGeometry(0.16, 24)), o.accent, 0, 0.26, bt.waist * 0.64 * 1.35 + 0.02); break;
  }
  if (o.chain) { const c = acc(geo('chainH', () => { const pts = []; for (let i = 0; i <= 24; i++) { const a = Math.PI * 0.15 + i / 24 * Math.PI * 0.7; pts.push(new THREE.Vector3(Math.cos(a) * 0.09, 0.6 - Math.sin(a) * 0.12, 0)); } return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 24, 0.006, 5); }), o.chain, 0, 0, cz - 0.03, { metal: true }); c.rotation.x = -0.25; }
  if (o.mark) acc(geo('emblemH', () => new THREE.CircleGeometry(0.03, 3)), o.mark, 0, 0.42, cz + 0.004, { glowC: o.mark });
  // --- neck & head
  const neck = new THREE.Group(); neck.position.y = 0.6; torso.add(neck); R.neck = neck;
  M(geo('neckH' + fem, () => { const g = latheP([[fem ? 0.072 : 0.085, -0.02], [fem ? 0.06 : 0.07, 0.06], [fem ? 0.062 : 0.072, 0.13], [fem ? 0.07 : 0.08, 0.17], [0.03, 0.2]], 16); g.scale(1, 1, 0.92); return g; }), skin, 0, 0, 0, neck);
  const head = new THREE.Group(); head.position.y = 0.085; neck.add(head); R.head = head;
  M(headGeo(variant, fem), skinMat(o.skin, true), 0, 0, 0, head);
  const coverFace = ['taco', 'pumpkin', 'knighthelm'].includes(o.hat);
  if (o.topType === 'mascot') buildMascotFace(head, o, R); else if (!coverFace) buildHumanFace(head, o, R, variant, fem);
  buildHumanHair(head, o, R); buildHeadgear(head, o);
  if (o.glasses) { const gl = new THREE.Group(); gl.position.set(0, 0.205, 0.158); head.add(gl); for (const sx of [-1, 1]) { const lens = M(geo('lensH', () => { const g = new THREE.SphereGeometry(0.03, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.35); g.rotateX(Math.PI / 2); g.scale(1.15, 0.85, 0.5); return g; }), clothMat('metal', o.glasses, { opacity: 0.92 }), sx * 0.05, 0, 0, gl); lens.castShadow = false; } M(geo('bridgeH', () => new THREE.BoxGeometry(0.03, 0.006, 0.006)), clothMat('metal', 0x2a2a2a), 0, 0.006, 0.004, gl); for (const sx of [-1, 1]) { const arm = M(geo('templeH', () => new THREE.BoxGeometry(0.005, 0.005, 0.15)), clothMat('metal', 0x2a2a2a), sx * 0.083, 0.006, -0.07, gl); arm.rotation.y = sx * 0.12; } }
  if (o.band) M(geo('bandH', () => { const g = new THREE.TorusGeometry(0.168, 0.014, 6, 30); g.rotateX(Math.PI / 2); g.scale(0.93, 1, 1.05); return g; }), clothMat('athletic', o.band), 0, 0.27, -0.01, head);
  if (o.mark) { const m = M(geo('arrowH', () => { const g = new THREE.ConeGeometry(0.035, 0.08, 3); g.rotateX(Math.PI); return g; }), clothMat('plastic', o.mark, { emissive: o.mark }), 0, 0.29, 0.14, head); m.rotation.x = -0.5; }
  // --- arms
  const sleeveMat = sleeveless ? skin : topMat, shortSleeve = ['tee', 'jersey', 'hoops', 'stripes'].includes(o.topType);
  R.arms = [-1, 1].map(s => {
    const sh = new THREE.Group(); sh.position.set(s * bt.sh, 0.52, 0); torso.add(sh);
    M(geo('uarmH' + bk, () => muscleLimb(0.082 * bt.arm, 0.06 * bt.arm, 0.3, [0.016 * bt.arm, 0.55], [0.012 * bt.arm, 0.62])), shortSleeve ? topMat : sleeveMat, 0, 0, 0, sh);
    M(geo('deltH' + bk, () => { const g = new THREE.SphereGeometry(0.083 * bt.arm, 12, 8); g.scale(1.0, 0.95, 0.98); return g; }), sleeveMat === skin && !shortSleeve ? skin : topMat, s * 0.008, 0.005, 0, sh);
    if (shortSleeve) { const cuff = M(geo('sleeveH' + bk, () => { const g = new THREE.CylinderGeometry(0.083 * bt.arm, 0.088 * bt.arm, 0.14, 16, 1, true); g.translate(0, -0.06, 0); return g; }), topMat, 0, 0, 0, sh); cuff.material.side = THREE.DoubleSide; }
    if (o.topType === 'armor') M(geo('apadH', () => { const g = new THREE.SphereGeometry(0.105, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.5); return g; }), clothMat('metal', o.accent), 0, 0.01, 0, sh);
    const el = new THREE.Group(); el.position.y = -0.31; sh.add(el);
    M(geo('elbH' + bk, () => new THREE.SphereGeometry(0.06 * bt.arm, 10, 6)), shortSleeve || sleeveless ? skin : topMat, 0, 0, 0, el);
    const foreSkin = shortSleeve || sleeveless || o.topType === 'tank';
    M(geo('larmH' + bk, () => muscleLimb(0.064 * bt.arm, 0.04 * bt.arm, 0.27, [0.012 * bt.arm, 0.8], [0.01 * bt.arm, 0.75])), foreSkin ? skin : topMat, 0, 0, 0, el);
    if (!foreSkin) M(geo('cuffH', () => { const g = new THREE.TorusGeometry(0.044, 0.01, 6, 14); g.rotateX(Math.PI / 2); return g; }), (o.topType === 'band' || o.topType === 'coat') ? accMat(o.accent) : topMat, 0, -0.245, 0, el);
    const handM = o.gloves ? clothMat('leather', o.gloves) : skin;
    const wrist = new THREE.Group(); wrist.position.y = -0.27; el.add(wrist);
    const hRelax = M(handGeo(s, 'relax', fem), handM, 0, 0, 0, wrist), hGrip = M(handGeo(s, 'grip', fem), handM, 0, 0, 0, wrist); hGrip.visible = false;
    const hLo = M(mittenGeo(), handM, 0, 0, 0, wrist); hLo.visible = false;
    const grip = new THREE.Group(); grip.position.y = -0.32; el.add(grip);
    return { sh, el, grip, side: s, hRelax, hGrip, hLo };
  });
  // --- legs: thighs with quads, kneecaps, calves, ankles, shoes
  const legMat = o.pantsType === 'bare' ? (o.topType === 'bodysuit' ? topMat : skin) : pantsMat;
  const shorts = o.pantsType === 'shorts' || o.pantsType === 'skirt';
  if (o.pantsType === 'skirt') { const sk = new THREE.Group(); sk.position.y = -0.02; hips.add(sk); const m = M(geo('skirtH' + bk, () => { const g = latheP([[bt.waist * 1.08, 0.06], [bt.hip * 1.18, -0.05], [bt.hip * 1.42, -0.26]], 26); g.scale(1.1, 1, 0.82); return g; }), clothMat(pantsFabric(o), o.pants), 0, 0, 0, sk); m.material.side = THREE.DoubleSide; R.skirt = sk; }
  R.legs = [-1, 1].map(s => {
    const hp = new THREE.Group(); hp.position.set(s * (bt.hip * 0.6), -0.05, 0); hips.add(hp);
    M(geo('thighH' + bk + shorts, () => muscleLimb(0.112 * bt.leg, 0.074 * bt.leg, 0.42, [0.02 * bt.leg, 0.62], [0.012 * bt.leg, 0.5])), shorts && o.pantsType !== 'skirt' ? pantsMat : (o.pantsType === 'skirt' ? skin : legMat), 0, 0, 0, hp);
    if (o.pantsType === 'shorts') { const hem = M(geo('shortHem', () => { const g = new THREE.CylinderGeometry(0.098, 0.105, 0.24, 16, 1, true); g.translate(0, -0.14, 0); return g; }), pantsMat, 0, 0, 0, hp); hem.material.side = THREE.DoubleSide; }
    if (o.pantsType === 'cargo') { M(geo('cargoPkH', () => { const g = new THREE.BoxGeometry(0.035, 0.11, 0.1); return g; }), pantsMat, s * 0.088, -0.24, 0, hp); }
    const kn = new THREE.Group(); kn.position.y = -0.42; hp.add(kn);
    const shinSkin = (shorts && !o.socks), shinM = o.socks ? clothMat('athletic', o.socks) : shinSkin ? skin : legMat;
    M(geo('kcapH', () => { const g = new THREE.SphereGeometry(0.068, 10, 7); g.scale(1, 1.05, 0.9); return g; }), shorts ? skin : legMat, 0, 0, 0.012, kn);
    M(geo('shinH' + bk, () => muscleLimb(0.074 * bt.leg, 0.048 * bt.leg, 0.43, [0.006, 0.6], [0.022 * bt.leg, 0.72])), shinM, 0, 0, 0, kn);
    if (shorts && o.socks) M(geo('sockTop', () => { const g = new THREE.TorusGeometry(0.056, 0.01, 6, 14); g.rotateX(Math.PI / 2); return g; }), clothMat('athletic', o.socks), 0, -0.15, 0, kn);
    const ft = new THREE.Group(); ft.position.y = -0.44; kn.add(ft);
    const st = o.shoeType === 'dress' ? 'dress' : o.shoeType === 'kneeboot' ? 'kneeboot' : o.shoeType === 'boot' ? 'boot' : 'sneaker', SG = shoeGeos(st);
    const shoeM = clothMat(st === 'sneaker' ? 'athletic' : 'leather', o.shoes);
    if (SG.upper) M(SG.upper, o.sparkle && st === 'kneeboot' ? clothMat('sequin', o.shoes) : shoeM, 0, 0, 0, ft);
    if (SG.sole) M(SG.sole, clothMat('plastic', st === 'sneaker' ? 0xf4f4f4 : 0x2a2420), 0, 0, 0, ft);
    if (SG.lace) M(SG.lace, clothMat('cotton', st === 'sneaker' ? 0xffffff : 0x3a2a1a), 0, 0, 0, ft);
    if (SG.accent) M(SG.accent, clothMat('leather', st === 'sneaker' ? new THREE.Color(o.shoes).lerp(new THREE.Color(0xffffff), 0.6).getHex() : o.shoes), 0, 0, 0, ft);
    return { hp, kn, ft, side: s };
  });
  if (o.primordial) { const halo = M(geo('haloH', () => new THREE.TorusGeometry(0.28, 0.02, 6, 24)), clothMat('metal', 0xffe04a, { emissive: 0xffe04a }), 0, 0.42, 0, head); halo.rotation.x = Math.PI / 2; R.halo = halo; }
  // --- back accessory and weapon holder
  R.back = new THREE.Group(); R.back.position.set(0, 0.35, -(bt.chest * 0.64 + 0.03)); torso.add(R.back);
  if (o.back) setBack(R, { kind: o.back, col: o.backCol || o.accent });
  R.weapon = new THREE.Group(); R.arms[1].grip.add(R.weapon); R.weapon.rotation.x = Math.PI / 2;
  // soft contact shadow (ambient occlusion where the feet meet the ground)
  const blob = new THREE.Mesh(geo('blobG', () => { const g = new THREE.PlaneGeometry(1.1, 1.1); g.rotateX(-Math.PI / 2); return g; }), BLOB_MAT()); blob.position.y = 0.025; blob.renderOrder = 2; root.add(blob); R.blob = blob;
  root.scale.setScalar(bt.h * (o.topType === 'mascot' ? 1.02 : 1));
  root.userData.rig = R; R.root = root; R.anim = { t: Math.random() * 10, emote: null, emoteT: 0 }; R.build = bk; R.fem = fem;
  mergeStaticParts(R); setCharLOD(R, true);
  root.traverse(m => { if (m.isMesh && m !== blob) m.castShadow = opt.shadow !== false; });
  return R;
}
let _blobMat = null;
function BLOB_MAT() { if (_blobMat) return _blobMat; const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(0,0,0,.55)'); gr.addColorStop(0.5, 'rgba(0,0,0,.25)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); _blobMat = new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }); return _blobMat; }
// merge the static meshes on each bone that share a material, so a character costs few draw calls
function mergeStaticParts(R) {
  const bones = [R.hips, R.torso, R.neck, ...R.arms.flatMap(a => [a.sh, a.el]), ...R.legs.flatMap(l => [l.hp, l.kn, l.ft])];
  for (const b of bones) {
    const groups = new Map();
    for (const c of [...b.children]) { if (!c.isMesh || c.userData.keep || c.material.vertexColors) continue; const k = c.material.uuid + (c.material.side); let L = groups.get(k); if (!L) groups.set(k, L = []); L.push(c); }
    for (const [, L] of groups) { if (L.length < 2) continue; for (const c of L) c.updateMatrix(); const g = mergeList(L.map(c => [c.geometry, c.matrix])); const m = new THREE.Mesh(g, L[0].material); m.castShadow = true; m.receiveShadow = true; for (const c of L) b.remove(c); b.add(m); }
  }
}
function setCharLOD(R, hi) {
  if (R.lodHi === hi) return; R.lodHi = hi;
  if (R.hairHi) R.hairHi.visible = hi; if (R.hairLo) R.hairLo.visible = !hi;
  for (const a of R.arms) { a.hLo.visible = !hi; if (!hi) { a.hRelax.visible = a.hGrip.visible = false; } else { a.hRelax.visible = !a.gripping; a.hGrip.visible = !!a.gripping; } }
  if (R.face) for (const k of ['eyes', 'brows']) for (const e of R.face[k] || []) e.visible = hi;
  for (const c of R.head.children) if (c.userData.hi) c.visible = hi;
}

// ---------------------------------------------------------------------------
// Faces, hair and clothing come alive: blinking, glances, expressions,
// hair & skirt swing; hand pose follows what the character is holding
// ---------------------------------------------------------------------------
function humanPost(R, s, dt) {
  const A = R.anim, F = R.face, t = A.t;
  // hands grip when holding something
  const grip = !!s.aim || s.state === 'glide' || s.state === 'drive' || s.building;
  for (const a of R.arms) { const g = a.side > 0 ? grip : (s.aim === 'gun' || s.state === 'glide' || s.state === 'drive'); if (a.gripping !== g) { a.gripping = g; if (R.lodHi !== false) { a.hGrip.visible = g; a.hRelax.visible = !g; } } }
  if (F) {
    // blinking
    F.blinkT -= dt; let lid = 0; if (F.blinkT < 0.13) { lid = Math.sin(Math.max(0, F.blinkT) / 0.13 * Math.PI); if (F.blinkT <= 0) F.blinkT = rand(2, 5.5); }
    // expressions: 0 neutral, effort when sprinting, wince after a hit, smile when emoting or celebrating, squint while aiming
    const target = s.hurt > 0 ? 'hurt' : s.state === 'emote' || s.happy ? 'happy' : s.state === 'sprint' || s.state === 'air' ? 'effort' : s.aim === 'gun' ? 'focus' : 'neutral';
    const tg = { neutral: [0, 0, 0, 0], effort: [0.35, 0.1, -0.06, 0], hurt: [0.55, 0.55, 0.12, -0.6], happy: [0.15, 0, 0.05, 1], focus: [0.0, 0.25, -0.05, 0] }[target];
    F.open = lerp(F.open || 0, tg[0], Math.min(1, dt * 10)); F.squint = lerp(F.squint || 0, tg[1], Math.min(1, dt * 10)); F.browY = lerp(F.browY || 0, tg[2], Math.min(1, dt * 10)); F.smile = lerp(F.smile || 0, tg[3], Math.min(1, dt * 6));
    for (const l of F.lids) l.rotation.x = lerp(-0.55 + F.squint * 0.45, 0.6, lid);
    F.brows.forEach((b, i) => { b.position.y = F.browY * 0.012; b.rotation.z = (i ? 1 : -1) * F.browY * 0.4; });
    if (F.lipLo) F.lipLo.position.y = -0.0035 - F.open * 0.014;
    if (F.corners) F.corners.forEach(c => { c.position.y = F.smile * 0.006; });
    // eyes glance around, and look where the character aims
    F.lookT -= dt; if (F.lookT <= 0) { F.lookT = rand(0.6, 2.6); F.lx = rand(-0.25, 0.25); F.ly = rand(-0.12, 0.12); }
    const ly = s.aim ? -clamp(s.pitch || 0, -0.4, 0.4) * 0.6 : F.ly;
    for (const e of F.eyes) { e.rotation.y = lerp(e.rotation.y, s.aim ? 0 : F.lx, Math.min(1, dt * 15)); e.rotation.x = lerp(e.rotation.x, ly, Math.min(1, dt * 15)); }
  }
  // hair: a damped spring driven by the body's motion and turning
  if (R.hairPivot && R.lodHi !== false) {
    const H2 = R.hairState, sp = s.speed || 0, vy = s.vy || 0;
    const tx = clamp(sp * 0.035 + (s.state === 'air' ? -vy * 0.02 : 0) + (s.state === 'glide' || s.state === 'fall' ? 0.6 : 0), -0.3, 0.8) + Math.sin(t * 7) * 0.02 * clamp(sp / 8, 0, 1);
    const tz = clamp(-(s.turn || 0) * 0.08, -0.4, 0.4);
    H2.vx += ((tx - H2.x) * 60 - H2.vx * 8) * dt; H2.x += H2.vx * dt; H2.vz += ((tz - H2.z) * 50 - H2.vz * 7) * dt; H2.z += H2.vz * dt;
    R.hairPivot.rotation.x = H2.x; R.hairPivot.rotation.z = H2.z;
  }
  // skirts and coat tails flare with speed and jumps
  if (R.skirt) { const f = clamp((s.speed || 0) / 10, 0, 1) * 0.12 + (s.state === 'air' ? 0.1 : 0) + (s.state === 'glide' || s.state === 'fall' ? 0.25 : 0); R.skirt.scale.set(1 + f, 1 - f * 0.4, 1 + f * 1.2); R.skirt.rotation.x = -f * 0.6 + Math.sin(t * 8) * 0.02 * clamp((s.speed || 0) / 7, 0, 1); }
  if (R.blob) R.blob.visible = s.state !== 'fall' && s.state !== 'glide' && s.state !== 'air' && s.state !== 'swim';
}
