// ---------------------------------------------------------------------------
// Character design: the Quaternius "Universal Base Characters" (CC0) are the
// human bodies. Each build gets its own copy of the male or female mesh, posed
// into the game's skeleton, fitted toward that build's shape (lean, broad,
// curvy, heavyset…) and skinned to the same 12 joints as before, so animation,
// hitboxes, hands, shoes, hats and the painted-on outfits all work unchanged.
// The kit's face (eyes, brows, painted skin detail and normal map) and its
// hairstyles are used up close; far away the light procedural body stands in.
// ---------------------------------------------------------------------------
const HERO = { src: {}, cache: new Map(), heads: new Map(), hairs: new Map(), hairSrc: undefined, on: { value: 0 }, need: 0, got: 0, mats: new Map(), FIT: 0.92, HEAD_K: 0.98 };
const HERO_EMPTY = new THREE.BufferGeometry();
function glbParse(uri) {
  const bin = atob(uri.slice(uri.indexOf(',') + 1)), u8 = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
  const dv = new DataView(u8.buffer), jl = dv.getUint32(12, true), json = JSON.parse(new TextDecoder().decode(u8.subarray(20, 20 + jl))), bo = 20 + jl + 8;
  const acc = i => {
    const a = json.accessors[i], bv = json.bufferViews[a.bufferView], n = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 }[a.type], ct = a.componentType;
    const bs = { 5126: 4, 5125: 4, 5123: 2, 5121: 1 }[ct], stride = bv.byteStride || bs * n, off = bo + (bv.byteOffset || 0) + (a.byteOffset || 0);
    const rd = { 5126: o => dv.getFloat32(o, true), 5125: o => dv.getUint32(o, true), 5123: o => dv.getUint16(o, true), 5121: o => dv.getUint8(o) }[ct], nm = a.normalized ? (ct === 5121 ? 255 : 65535) : 1;
    const out = ct === 5126 || a.normalized ? new Float32Array(a.count * n) : new Uint32Array(a.count * n);
    for (let k = 0; k < a.count; k++) for (let j = 0; j < n; j++) out[k * n + j] = rd(off + k * stride + j * bs) / nm;
    return out;
  };
  const tex = (name, srgb) => {
    const i = (json.images || []).findIndex(im => im.name === name); if (i < 0) return null; const im = json.images[i], bv = json.bufferViews[im.bufferView];
    const t = new THREE.Texture(); t.flipY = false; t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.anisotropy = 4; HERO.need++;
    createImageBitmap(new Blob([u8.subarray(bo + (bv.byteOffset || 0), bo + (bv.byteOffset || 0) + bv.byteLength)], { type: im.mimeType }))
      .then(b => { t.image = b; t.needsUpdate = true; if (++HERO.got >= HERO.need) HERO.on.value = 1; }).catch(() => {});
    return t;
  };
  const meshes = {};
  for (const nd of json.nodes) if (nd.mesh != null) {
    const pr = json.meshes[nd.mesh].primitives[0], at = pr.attributes;
    meshes[nd.name] = { P: acc(at.POSITION), N: acc(at.NORMAL), UV: at.TEXCOORD_0 != null ? acc(at.TEXCOORD_0) : null, J: at.JOINTS_0 != null ? acc(at.JOINTS_0) : null, W: at.WEIGHTS_0 != null ? acc(at.WEIGHTS_0) : null, I: acc(pr.indices), mat: json.materials[pr.material || 0].name };
  }
  return { json, acc, tex, meshes };
}
// bone families of the kit's skeleton, as the game's joints see them (_l is the character's left, +x)
function heroBoneCat(n) {
  const s = /_l$/.test(n) ? 1 : /_r$/.test(n) ? 0 : -1;
  if (n === 'Head') return 'head'; if (/^neck/.test(n)) return 'neck';
  if (/^clavicle/.test(n)) return 'clav' + s; if (/^upperarm/.test(n)) return 'ua' + s; if (/^lowerarm/.test(n)) return 'la' + s;
  if (/^(hand|index|middle|ring|pinky|thumb)/.test(n)) return 'hand' + s;
  if (/^thigh/.test(n)) return 'th' + s; if (/^calf/.test(n)) return 'ca' + s; if (/^(foot|ball)/.test(n)) return 'ft' + s;
  return 'tor';
}
const HERO_CATS = ['tor', 'neck', 'head', 'clav0', 'clav1', 'ua0', 'ua1', 'la0', 'la1', 'hand0', 'hand1', 'th0', 'th1', 'ca0', 'ca1', 'ft0', 'ft1'];
function heroSource(sex) {
  if (HERO.src[sex] !== undefined) return HERO.src[sex]; HERO.src[sex] = null;
  try {
    if (typeof ASSETS === 'undefined' || !ASSETS['hero_' + sex]) return null;
    const G = glbParse(ASSETS['hero_' + sex]), sk = G.json.skins[0], names = sk.joints.map(j => G.json.nodes[j].name), ibm = G.acc(sk.inverseBindMatrices);
    const jpos = {}; names.forEach((n, i) => { jpos[n] = new THREE.Vector3().setFromMatrixPosition(new THREE.Matrix4().fromArray(ibm, i * 16).invert()); });
    const catOf = names.map(n => HERO_CATS.indexOf(heroBoneCat(n)));
    const mk = Object.keys(G.meshes), body = G.meshes[mk.find(k => /superhero/i.test(k))];
    // per-vertex weight of every bone family
    const cw = m => { const n = m.P.length / 3, w = new Float32Array(n * HERO_CATS.length); for (let v = 0; v < n; v++) for (let k = 0; k < 4; k++) w[v * HERO_CATS.length + catOf[m.J[v * 4 + k]]] += m.W[v * 4 + k]; return w; };
    body.cw = cw(body);
    const S = { sex, names, jpos, body, eyes: G.meshes.Eyes, brows: G.meshes.Eyebrows, tex: { skin: G.tex('skin', true), normal: G.tex('normal', false), eye: G.tex('eye', true), hair: G.tex('hair', true) } };
    // the kit's head: its box (head-weighted vertices) and where the eyes sit
    const NC = HERO_CATS.length, hb = new THREE.Box3(); for (let v = 0; v < body.P.length / 3; v++) if (body.cw[v * NC + 2] > 0.9) hb.expandByPoint(new THREE.Vector3(body.P[v * 3], body.P[v * 3 + 1], body.P[v * 3 + 2]));
    const eb = new THREE.Box3(); for (let v = 0; v < S.eyes.P.length / 3; v++) eb.expandByPoint(new THREE.Vector3(S.eyes.P[v * 3], S.eyes.P[v * 3 + 1], S.eyes.P[v * 3 + 2]));
    S.headBox = hb; S.eye = eb.getCenter(new THREE.Vector3());
    HERO.src[sex] = S;
  } catch (e) { console.warn('hero characters unavailable', e); }
  return HERO.src[sex];
}
// the kit's head (of either sex) into the game's head space: a realistically sized head sitting on the neck (chin at the head joint)
function heroHeadMap(sex, fem) {
  const key = sex + (fem ? 'f' : 'm'); if (HERO.heads.has(key)) return HERO.heads.get(key);
  const S = heroSource(sex); if (!S) return null;
  const g = headGeo(0, fem, 0); if (!g.boundingBox) g.computeBoundingBox(); const ob = g.boundingBox, hb = S.headBox;
  const hs = (ob.max.x - ob.min.x) / (hb.max.x - hb.min.x) * HERO.HEAD_K, hc = hb.getCenter(new THREE.Vector3()), oc = ob.getCenter(new THREE.Vector3());
  const m = new THREE.Matrix4().makeTranslation(0, 0.005, oc.z * 0.6).multiply(new THREE.Matrix4().makeScale(hs, hs, hs)).multiply(new THREE.Matrix4().makeTranslation(-hc.x, -hb.min.y, -hc.z));
  HERO.heads.set(key, m); return m;
}
// hats, hair, glasses and the far-away head were all made for the game's own (larger) head: this maps that head onto the kit's,
// top to top, so every accessory sits on the new head instead of cutting into it or floating above it
function heroAccessoryMatrix(sex, fem) {
  const key = 'acc' + sex + (fem ? 'f' : 'm'); if (HERO.heads.has(key)) return HERO.heads.get(key);
  const S = heroSource(sex), hm = heroHeadMap(sex, fem); if (!S || !hm) return null;
  const g = headGeo(0, fem, 0); if (!g.boundingBox) g.computeBoundingBox(); const ob = g.boundingBox, hb = S.headBox.clone().applyMatrix4(hm);
  const k = ((hb.max.x - hb.min.x) / (ob.max.x - ob.min.x) + (hb.max.z - hb.min.z) / (ob.max.z - ob.min.z)) * 0.5 * 1.04, oc = ob.getCenter(new THREE.Vector3()), hc = hb.getCenter(new THREE.Vector3());
  const m = new THREE.Matrix4().makeTranslation(0, hb.max.y, hc.z).multiply(new THREE.Matrix4().makeScale(k, k, k)).multiply(new THREE.Matrix4().makeTranslation(0, -ob.max.y, -oc.z));
  HERO.heads.set(key, m); return m;
}
const _hA = new THREE.Vector3(), _hB = new THREE.Vector3();
// scale by `len` along unit direction d and by `th` across it
function dirScale(d, len, th) {
  const m = new THREE.Matrix4(), k = len - th;
  m.set(th + k * d.x * d.x, k * d.x * d.y, k * d.x * d.z, 0, k * d.y * d.x, th + k * d.y * d.y, k * d.y * d.z, 0, k * d.z * d.x, k * d.z * d.y, th + k * d.z * d.z, 0, 0, 0, 0, 1); return m;
}
// average distance of a set of points from the line a→b (middle of the segment only)
function radialAvg(P, n, pick, a, b) {
  const ab = _hA.copy(b).sub(a), L2 = ab.lengthSq(); let s = 0, c = 0;
  for (let v = 0; v < n; v++) { if (!pick(v)) continue; const px = P[v * 3] - a.x, py = P[v * 3 + 1] - a.y, pz = P[v * 3 + 2] - a.z, t = (px * ab.x + py * ab.y + pz * ab.z) / L2; if (t < 0.25 || t > 0.75) continue; s += Math.hypot(px - ab.x * t, py - ab.y * t, pz - ab.z * t); c++; }
  return c ? s / c : 0;
}
function heroBody(bk, egg = false) {
  const ck = bk + (egg ? '|egg' : ''); if (HERO.cache.has(ck)) return HERO.cache.get(ck);
  HERO.cache.set(ck, null);
  const bt = BUILDS[bk], S = heroSource(bt.f ? 'f' : 'm'); if (!S) return null;
  const t0 = performance.now(), V = (a) => new THREE.Vector3(a[0], a[1], a[2]), jp = n => S.jpos[n];
  const B = bodySetup(bt), Jb = B.J, D = Jb.d, body = S.body, nV = body.P.length / 3, NC = HERO_CATS.length, cw = body.cw;
  const hipsY = 1.0 + D, neckY = 1.7 + D, headP = new THREE.Vector3(0, 1.785 + D, 0);
  // the game's own body for this build, to measure limb and trunk thickness
  const OG = bodyGeo(bk, 2), OP = OG.g.attributes.position.array, ON = OP.length / 3;
  const A = {}, M4 = THREE.Matrix4, T = (x, y, z) => new M4().makeTranslation(x, y, z);
  // trunk: pelvis to the base of the neck, widened/deepened to the build's chest
  const pel = jp('pelvis'), nk = jp('neck_01'), s3 = jp('spine_03'); let hx = 0, z0 = 1e3, z1 = -1e3;
  for (let v = 0; v < nV; v++) if (cw[v * NC] > 0.8 && Math.abs(body.P[v * 3 + 1] - s3.y) < 0.03) { hx = Math.max(hx, Math.abs(body.P[v * 3])); z0 = Math.min(z0, body.P[v * 3 + 2]); z1 = Math.max(z1, body.P[v * 3 + 2]); }
  let ox = 0, oz0 = 1e3, oz1 = -1e3; const chestY = 1.47 + D;
  for (let v = 0; v < ON; v++) if (OG.lab[v] <= 2 && Math.abs(OP[v * 3 + 1] - chestY) < 0.03) { ox = Math.max(ox, Math.abs(OP[v * 3])); oz0 = Math.min(oz0, OP[v * 3 + 2]); oz1 = Math.max(oz1, OP[v * 3 + 2]); }
  const sx = hx > 0 && ox > 0 ? ox / hx : 1.2, sz = z1 > z0 && oz1 > oz0 ? (oz1 - oz0) / (z1 - z0) : 1.2, ly = (neckY - hipsY) / (nk.y - pel.y);
  A.tor = T(0, hipsY, -(z1 + z0) / 2 * sz + (oz1 + oz0) / 2).multiply(new M4().makeScale(sx, ly, sz)).multiply(T(-pel.x, -pel.y, 0));
  // neck
  const nR = radialAvg(body.P, nV, v => cw[v * NC + 1] > 0.8, nk, jp('Head')), onR = (bt.f ? 0.05 : 0.064) * (bt.neck ?? 1) * 1.05, ns = nR > 0 ? clamp(onR / nR, 0.8, 1.6) : 1.1;
  A.neck = T(0, neckY, 0).multiply(new M4().makeScale(ns, ns, ns)).multiply(T(-nk.x, -nk.y, -nk.z));
  // head
  A.head = T(headP.x, headP.y, headP.z).multiply(heroHeadMap(S.sex, bt.f));
  // limbs: each segment rotated from the kit's pose (T-pose) to the game's bind pose, stretched to the game's length and thickness
  const limb = (a, b, oa, ob, ourPick) => {
    const hd = _hB.copy(b).sub(a), hl = hd.length(); hd.divideScalar(hl); const od = V(ob).sub(V(oa)), ol = od.length(); od.divideScalar(ol);
    const hr = radialAvg(body.P, nV, ourPick.h, a, b), orr = radialAvg(OP, ON, ourPick.o, V(oa), V(ob)), th = hr > 0 && orr > 0 ? clamp(orr / hr, 0.7, 1.8) : 1;
    const q = new THREE.Quaternion().setFromUnitVectors(hd.clone(), od);
    return T(oa[0], oa[1], oa[2]).multiply(new M4().makeRotationFromQuaternion(q)).multiply(dirScale(hd, ol / hl, th)).multiply(T(-a.x, -a.y, -a.z));
  };
  for (const i of [0, 1]) {
    const sd = i ? 'l' : 'r', ci = c => HERO_CATS.indexOf(c + i);
    A['ua' + i] = limb(jp('upperarm_' + sd), jp('lowerarm_' + sd), Jb.sh[i], Jb.el[i], { h: v => cw[v * NC + ci('ua')] > 0.9, o: v => OG.lab[v] === 3 && OG.side[v] === i });
    A['la' + i] = limb(jp('lowerarm_' + sd), jp('hand_' + sd), Jb.el[i], Jb.wr[i], { h: v => cw[v * NC + ci('la')] > 0.9, o: v => OG.lab[v] === 4 && OG.side[v] === i });
    A['hand' + i] = A['la' + i];
    A['th' + i] = limb(jp('thigh_' + sd), jp('calf_' + sd), Jb.hip[i], Jb.kn[i], { h: v => cw[v * NC + ci('th')] > 0.9, o: v => OG.lab[v] === 5 && OG.side[v] === i });
    A['ca' + i] = limb(jp('calf_' + sd), jp('foot_' + sd), Jb.kn[i], Jb.an[i], { h: v => cw[v * NC + ci('ca')] > 0.9, o: v => OG.lab[v] === 6 && OG.side[v] === i });
    A['ft' + i] = A['ca' + i];
    // collarbones ride with the trunk, shifted so the kit's shoulder joint lands on the game's
    const u = jp('upperarm_' + sd).clone().applyMatrix4(A.tor); A['clav' + i] = T(Jb.sh[i][0] - u.x, Jb.sh[i][1] - u.y, Jb.sh[i][2] - u.z).multiply(A.tor);
  }
  const AM = HERO_CATS.map(c => A[c]), NM = AM.map(m => new THREE.Matrix3().setFromMatrix4(m).invert().transpose());
  // pose every vertex (linear blend of the family transforms)
  const P = new Float32Array(nV * 3), hn = new Float32Array(nV), wN = new Float32Array(nV), wH = new Float32Array(nV), drop = new Uint8Array(nV), p = new THREE.Vector3(), q = new THREE.Vector3();
  for (let v = 0; v < nV; v++) {
    let x = 0, y = 0, z = 0; const px = body.P[v * 3], py = body.P[v * 3 + 1], pz = body.P[v * 3 + 2];
    for (let c = 0; c < NC; c++) { const w = cw[v * NC + c]; if (w < 1e-4) continue; p.set(px, py, pz).applyMatrix4(AM[c]); x += p.x * w; y += p.y * w; z += p.z * w; }
    P[v * 3] = x; P[v * 3 + 1] = y; P[v * 3 + 2] = z;
    wN[v] = cw[v * NC + 1]; wH[v] = cw[v * NC + 2]; hn[v] = wN[v] + wH[v];
    const hand = cw[v * NC + 9] + cw[v * NC + 10], foot = cw[v * NC + 15] + cw[v * NC + 16]; drop[v] = hand > 0.5 ? 1 : foot > 0.5 ? 2 : 0;
  }
  // fit the trunk and limbs part of the way onto this build's shape (its bust, hips, belly, shoulders…), keeping the kit's sculpted detail
  const e = 0.004, FIT = HERO.FIT;
  for (let v = 0; v < nV; v++) {
    const f = FIT * (1 - clamp(hn[v] * 1.6, 0, 1)); if (f <= 0.01 || drop[v]) continue;
    const x = P[v * 3], y = P[v * 3 + 1], z = P[v * 3 + 2], d = evalBody(B, x, y, z); if (Math.abs(d) > 0.2) continue;
    q.set(evalBody(B, x + e, y, z) - evalBody(B, x - e, y, z), evalBody(B, x, y + e, z) - evalBody(B, x, y - e, z), evalBody(B, x, y, z + e) - evalBody(B, x, y, z - e)); const gl = q.length(); if (gl < 1e-6) continue; q.divideScalar(gl);
    const mv = clamp(-d * f, -0.07, 0.07); P[v * 3] += q.x * mv; P[v * 3 + 1] += q.y * mv; P[v * 3 + 2] += q.z * mv;
  }
  // a display mannequin's head: one smooth egg, no face, ears or hair
  let eggN = null;
  if (egg) {
    const hb = new THREE.Box3(); for (let v = 0; v < nV; v++) if (wH[v] > 0.6) hb.expandByPoint(p.fromArray(P, v * 3));
    const c = hb.getCenter(new THREE.Vector3()), r = hb.getSize(new THREE.Vector3()).multiplyScalar(0.5); r.x *= 0.9; r.z *= 0.86; c.z -= r.z * 0.03;
    for (let v = 0; v < nV; v++) { const w = sstep(0.12, 0.55, wH[v]); if (w <= 0) continue; p.fromArray(P, v * 3).sub(c);
      const below = p.y < 0 ? 0.84 + 0.16 * Math.max(0, 1 + p.y / r.y) : 1; q.set(p.x / (r.x * below), p.y / r.y, p.z / (r.z * below)); const l = q.length() || 1;
      q.set(p.x / l, p.y / l, p.z / l).add(c); P[v * 3] = lerp(P[v * 3], q.x, w); P[v * 3 + 1] = lerp(P[v * 3 + 1], q.y, w); P[v * 3 + 2] = lerp(P[v * 3 + 2], q.z, w); }
    eggN = { c, r }; // (smooth shading comes from the egg itself, below)
  }
  // triangles: hands and feet come from the game (gripping hands, the outfit's shoes)
  const I0 = body.I, idx = []; for (let t = 0; t < I0.length; t += 3) { const a = drop[I0[t]], b = drop[I0[t + 1]], c = drop[I0[t + 2]]; if (a && b && c) continue; idx.push(I0[t], I0[t + 1], I0[t + 2]); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setIndex(idx); g.computeVertexNormals();
  { // smooth across UV seams (split vertices share one normal)
    const Nn = g.attributes.normal.array, map = new Map(), key = v => Math.round(P[v * 3] * 2e4) + ',' + Math.round(P[v * 3 + 1] * 2e4) + ',' + Math.round(P[v * 3 + 2] * 2e4);
    for (let v = 0; v < nV; v++) { const k = key(v); let s = map.get(k); if (!s) map.set(k, s = [0, 0, 0]); s[0] += Nn[v * 3]; s[1] += Nn[v * 3 + 1]; s[2] += Nn[v * 3 + 2]; }
    for (let v = 0; v < nV; v++) { const s = map.get(key(v)), l = Math.hypot(s[0], s[1], s[2]) || 1; Nn[v * 3] = s[0] / l; Nn[v * 3 + 1] = s[1] / l; Nn[v * 3 + 2] = s[2] / l; }
    if (eggN) for (let v = 0; v < nV; v++) { const w = sstep(0.12, 0.55, wH[v]); if (w <= 0) continue; const { c, r } = eggN, x = (P[v * 3] - c.x) / (r.x * r.x), y = (P[v * 3 + 1] - c.y) / (r.y * r.y), z = (P[v * 3 + 2] - c.z) / (r.z * r.z), l = Math.hypot(x, y, z) || 1;
      const nx = lerp(Nn[v * 3], x / l, w), ny = lerp(Nn[v * 3 + 1], y / l, w), nz = lerp(Nn[v * 3 + 2], z / l, w), nl = Math.hypot(nx, ny, nz) || 1; Nn[v * 3] = nx / nl; Nn[v * 3 + 1] = ny / nl; Nn[v * 3 + 2] = nz / nl; }
  }
  // the game's clothing labels, fabric coordinates and skin weights; head and neck follow the kit's own weights
  const lab = new Uint8Array(nV), side = new Int8Array(nV), tp = new Float32Array(nV), uv = new Float32Array(nV * 2), fold = new Float32Array(nV), sI = new Uint16Array(nV * 4), sW = new Float32Array(nV * 4), force = new Int8Array(nV).fill(-1);
  for (let v = 0; v < nV; v++) if (hn[v] > 0.5) force[v] = 2;
  const AT = { lab, side, tp, uv, fold, sI, sW, force, wHook: (W, v) => { const h = hn[v]; if (h <= 0) return; for (let b = 0; b < 12; b++) W[b] *= 1 - h; W[2] += wN[v]; W[3] += wH[v]; } };
  for (let v = 0; v < nV; v++) bodyVertex(B, P[v * 3], P[v * 3 + 1], P[v * 3 + 2], v, AT);
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setAttribute('huv', new THREE.BufferAttribute(body.UV, 2));
  g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(sI, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(sW, 4)); g.setAttribute('fold', new THREE.BufferAttribute(fold, 1));
  g.setAttribute('lab', new THREE.BufferAttribute(new Float32Array(lab), 1)); g.setAttribute('tp', new THREE.BufferAttribute(tp, 1)); g.setAttribute('yo', new THREE.BufferAttribute(new Float32Array(nV).fill(D), 1));
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 1, 0), 1.5); g.boundingBox = new THREE.Box3(new THREE.Vector3(-1, -0.2, -1), new THREE.Vector3(1, 2.4, 1));
  // eyes and brows, in head space
  const toHead = new M4().makeTranslation(-headP.x, -headP.y, -headP.z).multiply(A.head), part = m => heroStatic(m, toHead);
  const res = { g, S, eyes: part(S.eyes), brows: part(S.brows), ms: performance.now() - t0 };
  HERO.cache.set(ck, res); return res;
}
// a plain (unskinned) mesh of the kit moved by one matrix
function heroStatic(m, mat) {
  const n = m.P.length / 3, P = new Float32Array(n * 3), N = new Float32Array(n * 3), nm = new THREE.Matrix3().setFromMatrix4(mat).invert().transpose(), v3 = new THREE.Vector3();
  for (let v = 0; v < n; v++) { v3.fromArray(m.P, v * 3).applyMatrix4(mat).toArray(P, v * 3); v3.fromArray(m.N, v * 3).applyMatrix3(nm).normalize().toArray(N, v * 3); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3));
  if (m.UV) g.setAttribute('uv', new THREE.BufferAttribute(m.UV, 2)); g.setIndex(Array.from(m.I)); g.computeBoundingSphere(); return g;
}
// the skin/cloth material, with the kit's painted skin (lips, shading, muscle tone) and normal map wherever skin shows
function heroBodyMaterial(o, S) {
  const m = bodyMaterial(o), base = m.onBeforeCompile;
  m.customProgramCacheKey = () => 'hbody7hero';
  m.onBeforeCompile = sh => {
    base(sh); Object.assign(sh.uniforms, { uHeroC: { value: S.tex.skin }, uHeroN: { value: S.tex.normal }, uHeroOn: o.mannequin ? { value: 0 } : HERO.on });
    sh.vertexShader = sh.vertexShader.replace('attribute float fold;', 'attribute vec2 huv; varying vec2 vHUv; attribute float fold;').replace('vCUv = uv;', 'vCUv = uv; vHUv = huv;');
    sh.fragmentShader = sh.fragmentShader.replace('flat varying float vLab;', 'varying vec2 vHUv; uniform sampler2D uHeroC; uniform sampler2D uHeroN; uniform float uHeroOn;\nflat varying float vLab;')
      .replace('diffuseColor.rgb *= hc;', `if (hR == 0 && uHeroOn > 0.5) { vec3 hx = texture2D(uHeroC, vHUv).rgb; float sat = max(hx.r, max(hx.g, hx.b)) - min(hx.r, min(hx.g, hx.b));
  hc *= mix(vec3(1.0), clamp(hx / vec3(0.39, 0.19, 0.097), 0.3, 1.7), smoothstep(0.05, 0.12, sat)); }
diffuseColor.rgb *= hc;`)
      .replace('normal = normalize(hTbn * mapN);', `if (hR == 0 && uHeroOn > 0.5) { mapN = texture2D(uHeroN, vHUv).xyz * 2.0 - 1.0; hTbn = getTangentFrame(-vViewPosition, normal, vHUv); }
normal = normalize(hTbn * mapN);`);
  };
  return m;
}
function heroMat(key, make) { let m = HERO.mats.get(key); if (!m) HERO.mats.set(key, m = make()); return m; }
// hair: the kit's styles where one matches the outfit's, tinted to its hair colour (others keep the game's own hair)
const HERO_HAIR = { buzz: 'Buzzed', fade: 'Buzzed', short: 'SimpleParted', pompadour: 'SimpleParted', windswept: 'SimpleParted', beard: 'SimpleParted', long: 'Long', wig: 'Long', bun: 'Buns' };
const HERO_HAIR_SEX = { Buzzed: 'm', BuzzedFemale: 'f', SimpleParted: 'm', Beard: 'm', Long: 'f', Buns: 'f' };
function heroHairSource() {
  if (HERO.hairSrc !== undefined) return HERO.hairSrc; HERO.hairSrc = null;
  try { if (ASSETS.hero_hair) { const G = glbParse(ASSETS.hero_hair); HERO.hairSrc = { meshes: G.meshes, tex: { hair1: G.tex('hair1', true), hair2: G.tex('hair2', true) } }; } } catch (e) { console.warn('hero hair', e); }
  return HERO.hairSrc;
}
function heroHairGeo(style, fem) {
  const key = style + (fem ? 'f' : 'm'); if (HERO.hairs.has(key)) return HERO.hairs.get(key);
  const H = heroHairSource(), m = H && H.meshes['Hair_' + style], hm = m && heroHeadMap(HERO_HAIR_SEX[style], fem);
  const r = hm ? { g: heroStatic(m, hm), tex: H.tex[m.mat] || H.tex.hair1 } : null; HERO.hairs.set(key, r); return r;
}
function heroHair(head, o, R) {
  const fem = BUILDS[bodyFor(o)].f, hatted = !!o.hat && !['crown', 'ears', 'bunny', 'antlers', 'primordial', 'band'].includes(o.hat);
  let st = HERO_HAIR[o.hairStyle]; if (!st || (hatted && st !== 'Buzzed')) return false; if (st === 'Buzzed' && fem) st = 'BuzzedFemale';
  const parts = [heroHairGeo(st, fem)]; if (o.hairStyle === 'beard') parts.push(heroHairGeo('Beard', fem)); if (!parts[0]) return false;
  const c = new THREE.Color(o.hair), mat = heroMat('hair' + c.getHexString() + parts[0].tex.uuid, () => new THREE.MeshStandardMaterial({ map: parts[0].tex, color: c.clone().multiplyScalar(2.6), roughness: 0.62, metalness: 0, side: THREE.DoubleSide, envMapIntensity: 0.5 }));
  if (R.hairHi) { for (const ch of [...R.hairHi.children]) R.hairHi.remove(ch); } else { R.hairHi = new THREE.Group(); head.add(R.hairHi); }
  R.hairPivot = null;
  for (const P of parts) if (P) { const mesh = new THREE.Mesh(P.g, P.tex === parts[0].tex ? mat : heroMat('hairB' + c.getHexString(), () => new THREE.MeshStandardMaterial({ map: P.tex, color: c.clone().multiplyScalar(2.6), roughness: 0.62, side: THREE.DoubleSide }))); mesh.castShadow = true; R.hairHi.add(mesh); }
  R.hairHi.userData.heroOwn = true;
  return true;
}
// swap the near detail levels of a character to the kit's body, face and hair
function applyHero(R, o, HB, head) {
  const hm = heroBodyMaterial(o, HB.S);
  for (let l = 0; l < 2; l++) { R.bodies[l].geometry = HB.g; R.bodies[l].material = hm; R.heads[l].geometry = HERO_EMPTY; }
  const eyeM = heroMat('eye', () => new THREE.MeshStandardMaterial({ map: HB.S.tex.eye, roughness: 0.18, metalness: 0, envMapIntensity: 0.8 }));
  const c = new THREE.Color(o.hairStyle === 'bald' ? new THREE.Color(o.skin).multiplyScalar(0.5) : o.hair), browM = heroMat('brow' + c.getHexString(), () => new THREE.MeshStandardMaterial({ map: HB.S.tex.hair, color: c.clone().multiplyScalar(2.2), roughness: 0.7 }));
  if (o.mannequin) return;
  for (const [g, m] of [[HB.eyes, eyeM], [HB.brows, browM]]) { const mesh = new THREE.Mesh(g, m); mesh.userData.hi = true; mesh.userData.heroOwn = true; mesh.castShadow = false; head.add(mesh); }
}
// after the character is built: everything on the head made for the game's own head moves onto the kit's head
function fitHeadAccessories(R, head, fem) {
  const S = heroSource(fem ? 'f' : 'm'), m = S && heroAccessoryMatrix(S.sex, fem); if (!m) return;
  const g = new THREE.Group(); m.decompose(g.position, g.quaternion, g.scale);
  for (const c of [...head.children]) if (!c.userData.heroOwn) { head.remove(c); g.add(c); }
  head.add(g); R.headAcc = g;
}
