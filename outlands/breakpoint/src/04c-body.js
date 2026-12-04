// ============================================================================
// 04c-body — one continuous, skinned human body and a sculpted head.
// The body is sculpted from anatomical volumes (ribcage, abdomen, pelvis,
// glutes, chest, lats, traps, deltoids, biceps/triceps, forearms, quads,
// kneecaps, calves) blended into a single smooth skin, meshed once per body
// type and bound to the character's existing joints, so elbows, knees,
// shoulders, hips and the waist bend without seams. Clothing is painted onto
// that skin per outfit with fabric texture, hems, folds and a little
// thickness. The head is sculpted the same way (skull, jaw, chin, cheekbones,
// brow, nose, lips, eye sockets).
// ============================================================================
const AP = 0.17, LP = 0.045; // bind pose: arms and legs slightly apart so limbs never fuse to the body
const _bgCache = new Map(), _hgCache = new Map(), _regCache = new Map();
const smin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; };
const smax = (a, b, k) => -smin(-a, -b, k);
const sstep = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
function sdEll(px, py, pz, c, r) {
  const x = (px - c[0]) / r[0], y = (py - c[1]) / r[1], z = (pz - c[2]) / r[2], k0 = Math.sqrt(x * x + y * y + z * z);
  const x2 = x / r[0], y2 = y / r[1], z2 = z / r[2], k1 = Math.sqrt(x2 * x2 + y2 * y2 + z2 * z2);
  return k1 > 1e-9 ? k0 * (k0 - 1) / k1 : -Math.min(r[0], r[1], r[2]);
}
function sdRC(px, py, pz, a, b, r1, r2) { // round cone between two points
  const bax = b[0] - a[0], bay = b[1] - a[1], baz = b[2] - a[2], l2 = bax * bax + bay * bay + baz * baz, rr = r1 - r2, a2 = l2 - rr * rr, il2 = 1 / l2;
  const pax = px - a[0], pay = py - a[1], paz = pz - a[2], y = pax * bax + pay * bay + paz * baz, z = y - l2;
  const xx = pax * l2 - bax * y, xy = pay * l2 - bay * y, xz = paz * l2 - baz * y, x2 = xx * xx + xy * xy + xz * xz, y2 = y * y * l2, z2 = z * z * l2;
  const k = Math.sign(rr) * rr * rr * x2;
  if (Math.sign(z) * a2 * z2 > k) return Math.sqrt(x2 + z2) * il2 - r2;
  if (Math.sign(y) * a2 * y2 < k) return Math.sqrt(x2 + y2) * il2 - r1;
  return (Math.sqrt(x2 * a2 * il2) + y * rr) * il2 - r1;
}
function primBox(p, m = 0.07) {
  if (p.t === 0) { p.b = [p.c[0] - p.r[0] - m, p.c[0] + p.r[0] + m, p.c[1] - p.r[1] - m, p.c[1] + p.r[1] + m, p.c[2] - p.r[2] - m, p.c[2] + p.r[2] + m]; }
  else { const r = Math.max(p.r1, p.r2) + m; p.b = [Math.min(p.a[0], p.bb[0]) - r, Math.max(p.a[0], p.bb[0]) + r, Math.min(p.a[1], p.bb[1]) - r, Math.max(p.a[1], p.bb[1]) + r, Math.min(p.a[2], p.bb[2]) - r, Math.max(p.a[2], p.bb[2]) + r]; }
  return p;
}
const primD = (p, x, y, z) => p.t === 0 ? sdEll(x, y, z, p.c, p.r) : sdRC(x, y, z, p.a, p.bb, p.r1, p.r2);
const inBox = (p, x, y, z) => x >= p.b[0] && x <= p.b[1] && y >= p.b[2] && y <= p.b[3] && z >= p.b[4] && z <= p.b[5];

// ---------------------------------------------------------------------------
// Surface nets: a smooth mesh from a distance field, refined onto the surface
// ---------------------------------------------------------------------------
function surfaceNets(fn, lo, hi, h) {
  const nx = Math.ceil((hi[0] - lo[0]) / h) + 1, ny = Math.ceil((hi[1] - lo[1]) / h) + 1, nz = Math.ceil((hi[2] - lo[2]) / h) + 1;
  const F = new Float32Array(nx * ny * nz), id = (i, j, k) => i + nx * (j + ny * k);
  // narrow band: blocks far from the surface are filled from one sample at their centre
  const BS = 4, far = BS * h * 1.5;
  for (let k0 = 0; k0 < nz; k0 += BS) for (let j0 = 0; j0 < ny; j0 += BS) for (let i0 = 0; i0 < nx; i0 += BS) {
    const dc = fn(lo[0] + (i0 + (BS - 1) / 2) * h, lo[1] + (j0 + (BS - 1) / 2) * h, lo[2] + (k0 + (BS - 1) / 2) * h), skip = Math.abs(dc) > far;
    for (let k = k0; k < Math.min(nz, k0 + BS); k++) for (let j = j0; j < Math.min(ny, j0 + BS); j++) for (let i = i0; i < Math.min(nx, i0 + BS); i++) F[id(i, j, k)] = skip ? dc : fn(lo[0] + i * h, lo[1] + j * h, lo[2] + k * h);
  }
  const cx = nx - 1, cy = ny - 1, cell = new Int32Array(cx * cy * (nz - 1)).fill(-1), cid = (i, j, k) => i + cx * (j + cy * k), V = [];
  const corner = [[0, 0, 0], [1, 0, 0], [0, 1, 0], [1, 1, 0], [0, 0, 1], [1, 0, 1], [0, 1, 1], [1, 1, 1]], edges = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]], cv = new Float32Array(8);
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    let neg = 0; for (let c = 0; c < 8; c++) { const o = corner[c]; cv[c] = F[id(i + o[0], j + o[1], k + o[2])]; if (cv[c] < 0) neg++; }
    if (neg === 0 || neg === 8) continue;
    let sx = 0, sy = 0, sz = 0, n = 0;
    for (const [a, b] of edges) { const va = cv[a], vb = cv[b]; if ((va < 0) === (vb < 0)) continue; const t = va / (va - vb), A = corner[a], B = corner[b]; sx += A[0] + (B[0] - A[0]) * t; sy += A[1] + (B[1] - A[1]) * t; sz += A[2] + (B[2] - A[2]) * t; n++; }
    cell[cid(i, j, k)] = V.length / 3; V.push(lo[0] + (i + sx / n) * h, lo[1] + (j + sy / n) * h, lo[2] + (k + sz / n) * h);
  }
  const I = [];
  const quad = (a, b, c, d, flip) => { if (a < 0 || b < 0 || c < 0 || d < 0) return; if (flip) I.push(a, c, b, a, d, c); else I.push(a, b, c, a, c, d); };
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) { const s0 = F[id(i, j, k)] < 0, s1 = F[id(i + 1, j, k)] < 0; if (s0 === s1) continue; quad(cell[cid(i, j - 1, k - 1)], cell[cid(i, j, k - 1)], cell[cid(i, j, k)], cell[cid(i, j - 1, k)], s0); }
  for (let k = 1; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) { const s0 = F[id(i, j, k)] < 0, s1 = F[id(i, j + 1, k)] < 0; if (s0 === s1) continue; quad(cell[cid(i - 1, j, k - 1)], cell[cid(i - 1, j, k)], cell[cid(i, j, k)], cell[cid(i, j, k - 1)], !s0); }
  for (let k = 0; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) { const s0 = F[id(i, j, k)] < 0, s1 = F[id(i, j, k + 1)] < 0; if (s0 === s1) continue; quad(cell[cid(i - 1, j - 1, k)], cell[cid(i, j - 1, k)], cell[cid(i, j, k)], cell[cid(i - 1, j, k)], s0); }
  // project vertices onto the true surface and take normals from the field's gradient
  const P = new Float32Array(V), N = new Float32Array(V.length), e = h * 0.25;
  for (let v = 0; v < P.length; v += 3) {
    let x = P[v], y = P[v + 1], z = P[v + 2], gx = 0, gy = 0, gz = 0;
    for (let it = 0; it < 2; it++) {
      const d = fn(x, y, z); gx = fn(x + e, y, z) - fn(x - e, y, z); gy = fn(x, y + e, z) - fn(x, y - e, z); gz = fn(x, y, z + e) - fn(x, y, z - e);
      const gl = Math.hypot(gx, gy, gz) || 1; gx /= gl; gy /= gl; gz /= gl; const step = clamp(d, -h * 0.6, h * 0.6); x -= gx * step; y -= gy * step; z -= gz * step;
    }
    P[v] = x; P[v + 1] = y; P[v + 2] = z; N[v] = gx; N[v + 1] = gy; N[v + 2] = gz;
  }
  // make every triangle face outwards
  for (let t = 0; t < I.length; t += 3) {
    const a = I[t] * 3, b = I[t + 1] * 3, c = I[t + 2] * 3;
    const ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], wx = P[c] - P[a], wy = P[c + 1] - P[a + 1], wz = P[c + 2] - P[a + 2];
    const fx = uy * wz - uz * wy, fy = uz * wx - ux * wz, fz = ux * wy - uy * wx;
    if (fx * (N[a] + N[b] + N[c]) + fy * (N[a + 1] + N[b + 1] + N[c + 1]) + fz * (N[a + 2] + N[b + 2] + N[c + 2]) < 0) { const tmp = I[t + 1]; I[t + 1] = I[t + 2]; I[t + 2] = tmp; }
  }
  return { P, N, I: P.length / 3 > 65535 ? new Uint32Array(I) : new Uint16Array(I) };
}

// ---------------------------------------------------------------------------
// Body sculpt (body space: feet at y≈0, the rig's joints at their rest heights)
// labels: 0 pelvis 1 torso 2 neck 3 upper arm 4 forearm 5 thigh 6 shin
// clusters: 0 trunk, 1/2 left/right arm, 3/4 left/right leg
// ---------------------------------------------------------------------------
function rotZ(p, piv, th) { const c = Math.cos(th), s = Math.sin(th), x = p[0] - piv[0], y = p[1] - piv[1]; return [piv[0] + x * c - y * s, piv[1] + x * s + y * c, p[2]]; }
// skeleton of a build: leg and arm length, and how far the pelvis and everything above it rises or drops
function buildSkel(bt) { const legK = bt.legK ?? 1, armK = bt.armK ?? 1; return { legK, armK, d: 0.85 * (legK - 1) }; }
function bodySetup(bt) {
  const P = [], f = bt.f, ar = bt.arm, lg = bt.leg, tm = 0.72 + 0.28 * (bt.tone ?? 1); // tone: how pronounced the muscles are
  const K = buildSkel(bt), d = K.d, shY = 1.62 + d;
  const T = p => [p[0], p[1] + d, p[2]];                                  // trunk, neck and shoulders ride on the pelvis
  const Ay = y => shY - (1.62 - y) * K.armK;                              // arm landmarks along a longer or shorter arm
  const Ly = y => 0.1 + (y - 0.1) * K.legK;                               // leg landmarks along a longer or shorter leg (feet stay on the ground)
  const E = (c, r, g, cl, k = 0.03) => P.push(primBox({ t: 0, c, r, g, cl, k }));
  const C = (a, b, r1, r2, g, cl, k = 0.03) => P.push(primBox({ t: 1, a, bb: b, r1, r2, g, cl, k }));
  const cw = bt.chest * 1.06, cd = bt.chest * 0.66, ww = bt.waist * 1.08, wd = bt.waist * 0.74, hw = bt.hip * 1.0, hd = bt.hip * 0.7;
  // trunk: the female ribcage is shorter and sits a little higher, with a higher, narrower waist above a wider pelvis
  E(T([0, f ? 1.48 : 1.47, -0.012]), [cw, f ? 0.175 : 0.19, cd], 1, 0, 0.07);
  E(T([0, f ? 1.275 : 1.26, 0.0]), [ww, f ? 0.14 : 0.15, wd], 1, 0, 0.08);
  E(T([0, f ? 1.04 : 1.03, -0.01]), [hw, f ? 0.135 : 0.125, hd * (f ? 1.06 : 1)], 0, 0, 0.07);
  E(T([0, 1.33, 0.012 + (bt.belly || 0) * 0.5]), [(ww * 0.8) * tm + (bt.belly || 0) * 0.5, 0.1 + (bt.belly || 0) * 0.6, (wd * 0.62) * tm + (bt.belly || 0)], 1, 0, 0.06); // belly / abdominals
  for (const s of [-1, 1]) {
    const gl = 0.85 + bt.glute * 5;
    E(T([s * 0.074 * (f ? 1.06 : 1), 0.975, -hd * 0.5]), [0.082 * gl, 0.088 * gl, 0.07 * gl], 0, 0, 0.045);
    if (f) E(T([s * 0.08, 1.462, cd * 0.55]), [0.06 + bt.bust * 0.35, 0.058 + bt.bust * 0.3, 0.045 + bt.bust * 0.85], 1, 0, 0.035);
    else E(T([s * 0.083, 1.5, cd * 0.52]), [0.085 * (bt.sh / 0.3), 0.058, 0.03 + bt.pec * 1.1], 1, 0, 0.045);
    E(T([s * 0.1 * (bt.sh / 0.3), 1.42, -cd * 0.52]), [(f ? 0.066 : 0.075 * (bt.sh / 0.3)) * tm, 0.13, (0.035) * tm], 1, 0, 0.05); // lats & shoulder blades (a male V-taper)
    C(T([s * 0.035, 1.675, -0.025]), T([s * (bt.sh - 0.06), 1.612, -0.01]), 0.04 * (f ? 0.86 : 1) * tm * (bt.trap ?? 1), 0.044 * ar * tm, 1, 0, 0.05); // trapezius / shoulder line
    E(T([s * (f ? hw * 0.92 : cw * 0.82), f ? 1.1 : 1.11, 0.0]), [0.05, 0.06, 0.06], 0, 0, 0.05); // hip bones (iliac crest): wider set on the female pelvis
  }
  const nk = bt.neck ?? 1; C(T([0, 1.6, -0.012]), T([0, 1.9, 0.0]), (f ? 0.05 : 0.064) * nk, (f ? 0.046 : 0.058) * nk, 2, 0, 0.04); // a slimmer female neck
  // arms, sculpted hanging straight down, then opened to the bind pose
  const J = { sh: [], el: [], wr: [], aDir: [], hip: [], kn: [], an: [], lDir: [], d, K };
  for (const s of [-1, 1]) {
    const cl = s < 0 ? 1 : 2, sh = [s * bt.sh, shY, 0], R = p => rotZ(p, sh, s * (bt.ap ?? AP)), x = s * bt.sh;
    const el = R([x, Ay(1.31), 0]), wr = R([x, Ay(1.045), 0]);
    J.sh.push(sh); J.el.push(el); J.wr.push(wr); const ad = [el[0] - sh[0], el[1] - sh[1], el[2] - sh[2]], al = Math.hypot(...ad); J.aDir.push(ad.map(v => v / al));
    E(R([x + s * 0.004, Ay(1.585), 0]), [(0.056 * ar) * tm, 0.066 * ar, (0.06 * ar) * tm], 3, cl, 0.03); // deltoid
    C(R([x, Ay(1.6), 0]), el, 0.046 * ar, 0.036 * ar, 3, cl, 0.03);
    E(R([x, Ay(1.44), 0.014]), [(0.034 * ar) * tm, 0.07 * K.armK, (0.034 * ar) * tm], 3, cl, 0.035); // biceps
    E(R([x, Ay(1.47), -0.016]), [(0.036 * ar) * tm, 0.08 * K.armK, (0.036 * ar) * tm], 3, cl, 0.035); // triceps
    C(el, wr, 0.037 * ar, 0.025 * ar * (f ? 0.92 : 1), 4, cl, 0.03);
    E(R([x, Ay(1.24), 0.004]), [(0.038 * ar) * tm, 0.075 * K.armK, (0.033 * ar) * tm], 4, cl, 0.035); // forearm muscles
    E(R([x, Ay(1.05), 0]), [0.034 * ar * (f ? 0.9 : 1), 0.02, 0.022 * ar], 4, cl, 0.02); // wrist
  }
  for (const s of [-1, 1]) {
    const cl = s < 0 ? 3 : 4, hx = s * bt.hip * 0.6, hip = [hx, Ly(0.95), 0], R = p => rotZ(p, hip, s * LP * (f ? 0.8 : 1));
    const kn = R([hx, Ly(0.53), 0]), an = R([hx, Ly(0.1), 0]);
    J.hip.push(hip); J.kn.push(kn); J.an.push(an); const ld = [kn[0] - hip[0], kn[1] - hip[1], kn[2] - hip[2]], ll = Math.hypot(...ld); J.lDir.push(ld.map(v => v / ll));
    C(R([hx, Ly(0.98), -0.005]), kn, 0.094 * lg, 0.056 * lg, 5, cl, 0.035);
    E(R([hx + s * 0.006, Ly(0.76), 0.03]), [(0.068 * lg) * tm, 0.16 * K.legK, (0.058 * lg) * tm], 5, cl, 0.04); // quadriceps
    E(R([hx + s * (f ? 0.036 : 0.03), Ly(f ? 0.87 : 0.85), -0.005]), [(0.066 * lg) * tm * (f ? 1.08 : 1), 0.12 * K.legK, (0.07 * lg) * tm], 5, cl, 0.04); // outer thigh (fuller and higher on the female hip)
    E(R([hx - s * 0.02, Ly(0.8), -0.02]), [(0.055 * lg) * tm, 0.12 * K.legK, (0.06 * lg) * tm], 5, cl, 0.04); // inner thigh / hamstring
    E(R([hx, Ly(0.535), 0.028]), [0.042, 0.048, 0.03], 6, cl, 0.025); // kneecap
    C(kn, an, 0.052 * lg, 0.032 * lg * (f ? 0.92 : 1), 6, cl, 0.03);
    E(R([hx + s * 0.004, Ly(0.39), -0.03]), [(0.046 * lg) * tm, 0.105 * K.legK, (0.048 * lg) * tm], 6, cl, 0.04); // calf
    E(R([hx, Ly(0.11), 0]), [0.036 * (f ? 0.92 : 1), 0.03, 0.04], 6, cl, 0.02); // ankle
  }
  return { P, J, bt };
}
function evalBody(B, x, y, z, out) {
  const cd = [1e3, 1e3, 1e3, 1e3, 1e3]; let best = 1e3, lab = 0, bcl = 0;
  for (const p of B.P) { if (!inBox(p, x, y, z)) continue; const d = primD(p, x, y, z); if (d < best) { best = d; lab = p.g; bcl = p.cl; } cd[p.cl] = smin(cd[p.cl], d, p.k); }
  let d = cd[0];
  for (let s = 0; s < 2; s++) {
    const sh = B.J.sh[s], ds = Math.hypot(x - sh[0], y - sh[1], z - sh[2]), k = 0.06 * (1 - sstep(0.07, 0.19, ds));
    d = k > 1e-4 ? smin(d, cd[1 + s], k) : Math.min(d, cd[1 + s]);
    const hp = B.J.hip[s], dh = Math.hypot(x - hp[0], (y - hp[1]) * 0.8, z - hp[2]), k2 = 0.05 * (1 - sstep(0.07, 0.2, dh));
    d = k2 > 1e-4 ? smin(d, cd[3 + s], k2) : Math.min(d, cd[3 + s]);
  }
  if (out) { out.lab = lab; out.cl = bcl; }
  return d;
}
// bones: 0 hips 1 torso 2 neck 3 head 4 shL 5 elL 6 shR 7 elR 8 hpL 9 knL 10 hpR 11 knR
const BODY_H = [0.0155, 0.025, 0.04], HEAD_H = [0.0075, 0.013, 0.024];
// clothing labels, skin weights and fabric coordinates of one point on (or near) a build's body
function bodyVertex(B, x, y0, z, v, A) {
  const o = {}, J = B.J, D = J.d, AK = J.K.armK, LK = J.K.legK, dot3 = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], { lab, side, tp, uv, fold, sI, sW } = A;
  evalBody(B, x, y0, z, o);
  const y = y0 - D; // trunk landmarks measured from the pelvis, so every build's clothing lines up the same way
  let L = o.lab, si = o.cl === 1 || o.cl === 3 ? 0 : o.cl === 2 || o.cl === 4 ? 1 : (x < 0 ? 0 : 1);
  if (o.cl === 0 && L >= 3) L = 1; if (L === 2 && y < 1.69) L = 1; if (A.force && A.force[v] >= 0) L = A.force[v]; lab[v] = L; side[v] = si;
  const W = new Float32Array(12);
  if (L <= 2) {
    const wHip = 1 - sstep(1.04, 1.2, y), wNeck = sstep(1.64, 1.74, y), wHead = sstep(1.8, 1.88, y);
    W[0] = wHip; W[1] = (1 - wHip) * (1 - wNeck); W[2] = wNeck * (1 - wHead); W[3] = wNeck * wHead;
    for (let s = 0; s < 2; s++) { // shoulders pull the edge of the chest, hips pull the top of the thigh
      const sx = s ? 1 : -1, sh = J.sh[s], ds = Math.hypot(x - sh[0], y0 - sh[1], z - sh[2]);
      const wa = 0.3 * (1 - sstep(0.04, 0.1, ds)) * sstep(B.bt.sh * 0.5, B.bt.sh * 0.85, x * sx);
      if (wa > 0) { for (let b = 0; b < 12; b++) W[b] *= 1 - wa; W[4 + s * 2] += wa; }
      const hp = J.hip[s], dh = Math.hypot(x - hp[0], y0 - hp[1], z - hp[2]);
      const wl = 0.5 * (1 - sstep(0.05, 0.15, dh)) * (y0 < hp[1] + 0.03 ? 1 : 0.4) * sstep(0, 0.05, x * sx);
      if (wl > 0) { for (let b = 0; b < 12; b++) W[b] *= 1 - wl; W[8 + s * 2] += wl; }
    }
    uv[v * 2] = Math.atan2(x, z) * 0.16; uv[v * 2 + 1] = y; tp[v] = y;
    fold[v] = Math.max(0, 1 - Math.abs(y - 1.13) / 0.06) * 0.8;
  } else if (L <= 4) {
    const sh = J.sh[si], el = J.el[si], d = J.aDir[si], de = dot3([x - el[0], y0 - el[1], z - el[2]], d), dsh = dot3([x - sh[0], y0 - sh[1], z - sh[2]], d);
    const wF = sstep(-0.035, 0.035, de), wArm = 0.3 + 0.7 * sstep(-0.1, -0.01, dsh); // everything from the shoulder joint down moves with the arm, so the swing pivots right at the shoulder
    W[4 + si * 2] = (1 - wF) * wArm; W[5 + si * 2] = wF; W[1] = (1 - wF) * (1 - wArm);
    tp[v] = L === 3 ? dsh / (0.31 * AK) : 1 + de / (0.265 * AK); // sleeves end at the same point of any arm
    const ax = sh[0] + d[0] * dsh; uv[v * 2] = Math.atan2((x - ax) * (si ? 1 : -1), z) * 0.05; uv[v * 2 + 1] = -dsh;
    fold[v] = Math.max(0, 1 - Math.abs(de) / 0.07) * (z > 0 ? 1 : 0.5) + Math.max(0, 1 - Math.abs(dsh) / 0.05) * 0.4;
  } else {
    const hp = J.hip[si], kn = J.kn[si], d = J.lDir[si], dk = dot3([x - kn[0], y0 - kn[1], z - kn[2]], d), dh = dot3([x - hp[0], y0 - hp[1], z - hp[2]], d);
    const wS = sstep(-0.04, 0.04, dk), wLeg = 0.5 + 0.5 * sstep(-0.06, 0.07, dh); // hip joint pivots cleanly at the top of the thigh
    W[8 + si * 2] = (1 - wS) * wLeg; W[9 + si * 2] = wS; W[0] = (1 - wS) * (1 - wLeg);
    tp[v] = L === 5 ? dh / (0.42 * LK) : 1 + dk / (0.44 * LK); // shorts and socks end at the same point of any leg
    const ax = hp[0] + d[0] * dh; uv[v * 2] = Math.atan2((x - ax) * (si ? 1 : -1), z) * 0.07; uv[v * 2 + 1] = -dh;
    fold[v] = Math.max(0, 1 - Math.abs(dk) / 0.08) * (z < 0 ? 1 : 0.4) + Math.max(0, 1 - Math.abs(dh - 0.02) / 0.06) * (z > 0 ? 0.6 : 0.2);
  }
  if (A.wHook) A.wHook(W, v);
  // keep the four strongest influences
  const order = [...W.keys()].sort((a, b) => W[b] - W[a]).slice(0, 4); let sum = 0; for (const b of order) sum += W[b];
  order.forEach((b, i) => { sI[v * 4 + i] = b; sW[v * 4 + i] = sum > 0 ? W[b] / sum : (i === 0 ? 1 : 0); });
  if (sum <= 0) sI[v * 4] = 1;
}
function bodyGeo(bk, lod) {
  const key = bk + '|' + lod; if (_bgCache.has(key)) return _bgCache.get(key);
  const B = bodySetup(BUILDS[bk]), h = BODY_H[lod], o = {};
  const M = surfaceNets((x, y, z) => evalBody(B, x, y, z), [-0.56, 0.05, -0.27], [0.56, 1.94 + Math.max(0, B.J.d), 0.29], h), D = B.J.d, AK = B.J.K.armK, LK = B.J.K.legK;
  const n = M.P.length / 3, lab = new Uint8Array(n), side = new Int8Array(n), tp = new Float32Array(n), uv = new Float32Array(n * 2), fold = new Float32Array(n), sI = new Uint16Array(n * 4), sW = new Float32Array(n * 4);
  const dot3 = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], J = B.J;
  const A = { lab, side, tp, uv, fold, sI, sW };
  for (let v = 0; v < n; v++) bodyVertex(B, M.P[v * 3], M.P[v * 3 + 1], M.P[v * 3 + 2], v, A);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(M.P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(M.N, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(sI, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(sW, 4)); g.setAttribute('fold', new THREE.BufferAttribute(fold, 1));
  g.setAttribute('lab', new THREE.BufferAttribute(new Float32Array(lab), 1)); g.setAttribute('tp', new THREE.BufferAttribute(tp, 1)); g.setAttribute('yo', new THREE.BufferAttribute(new Float32Array(n).fill(D), 1));
  g.setIndex(new THREE.BufferAttribute(M.I, 1)); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 1, 0), 1.5); g.boundingBox = new THREE.Box3(new THREE.Vector3(-1, -0.2, -1), new THREE.Vector3(1, 2.4, 1));
  const res = { g, lab, side, tp, B }; _bgCache.set(key, res); return res;
}
// depth of the body surface in front of / behind a point (for chains, buttons, the backpack…)
function bodySurfaceZ(bk, x, y, front = true) { const B = bodySetup(BUILDS[bk]); for (let z = front ? 0.32 : -0.3; front ? z > -0.3 : z < 0.32; z += front ? -0.002 : 0.002) if (evalBody(B, x, y, z) < 0) return z; return 0; }

// ---------------------------------------------------------------------------
// Clothing on the skin: which parts are covered by what
// ---------------------------------------------------------------------------
function clothCfg(o) {
  const sleeveless = ['tank', 'bodysuit', 'dress'].includes(o.topType);
  const halter = sleeveless && o.topType !== 'tank';
  const sleeve = sleeveless ? 'none' : ['tee', 'jersey', 'hoops', 'stripes'].includes(o.topType) ? 'short' : 'long';
  const legs = o.pantsType === 'shorts' ? 'shorts' : o.pantsType === 'skirt' ? 'skirt' : o.pantsType === 'bare' ? 'bare' : 'long';
  const suit = o.topType === 'bodysuit' && o.pantsType === 'bare';
  return { sleeve, halter, legs, suit, socks: !!o.socks, cuff: ['band', 'coat'].includes(o.topType), mascot: o.topType === 'mascot' };
}
function bodyRegions(bk, lod) { return bodyGeo(bk, lod).g; }

// ---------------------------------------------------------------------------
// The skin/cloth material: per-region colour, fabric detail and relief from a
// fabric atlas, hems and stitching at edges, folds at the joints, sequin
// sparkle, and printed patterns (stripes, hoops, lapels, graphics…)
// ---------------------------------------------------------------------------
const FAB_TILE = { skin: 0, cotton: 1, denim: 2, leather: 3, athletic: 4, canvas: 5, knit: 6, sequin: 7, plastic: 8, metal: 9 };
const FAB_REP = [7, 15, 12, 8, 17, 12, 10, 26, 3, 4];
const FAB_LOOK = { skin: [0.55, 0, 0.35], cotton: [0.88, 0, 0.7], denim: [0.84, 0, 0.9], leather: [0.4, 0, 0.6], athletic: [0.6, 0, 0.6], canvas: [0.9, 0, 0.8], knit: [0.95, 0, 1.0], sequin: [0.26, 0.65, 1.4], plastic: [0.36, 0.05, 0.4], metal: [0.3, 0.85, 0.4] };
let _atlas = null;
function fabricAtlas() {
  if (_atlas) return _atlas;
  const mk = (which) => { const c = document.createElement('canvas'); c.width = 1024; c.height = 768; const g = c.getContext('2d'); for (const k in FAB_TILE) { const i = FAB_TILE[k], T = fabricMaps(k, true); g.drawImage(which ? T.normalMap.image : T.map.image, (i % 4) * 256, Math.floor(i / 4) * 256); } const t = new THREE.CanvasTexture(c); t.flipY = false; t.anisotropy = 4; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; return t; };
  return (_atlas = { col: mk(0), nrm: mk(1) });
}
const REG = `
float hEd = 1.0;
float EG(float v, float m, float aa) { hEd = min(hEd, abs(v) * m); return clamp(0.5 + v * m / aa, 0.0, 1.0); }
vec4 clothRegions(float lab, float t, vec3 b, float aa) {
  float y = b.y, ax = abs(b.x), z = b.z; float top = 0.0, pants = 0.0, sock = 0.0, acc = 0.0;
  if (lab > 3.5 && lab < 4.5 || lab > 5.5) t -= 1.0;
  int sl = int(uCfg.x + 0.5), lg = int(uCfg.y + 0.5), fl = int(uCfg.z + 0.5);
  bool halter = (fl & 1) != 0, suit = (fl & 2) != 0, socks = (fl & 4) != 0, cuff = (fl & 8) != 0, masc = (fl & 16) != 0;
  if (lab < 1.5) {
    float waist = EG(y - 1.13, 1.0, aa), tc = waist;
    if (sl == 0) {
      if (halter) { tc *= max(EG(1.46 - y, 1.0, aa), EG(z + 0.01, 1.0, aa) * EG(0.2 - (y - 1.46) * 0.75 - ax, 1.0, aa)); tc *= max(EG(1.38 - y, 1.0, aa), EG(z + 0.03, 1.0, aa)); }
      else { tc *= max(EG(1.5 - y, 1.0, aa), EG(0.165 - (y - 1.5) * 0.35 - ax, 1.0, aa)); tc *= 1.0 - EG(z, 1.0, aa) * EG(y - 1.6, 1.0, aa) * EG(0.085 - ax, 1.0, aa); }
    } else tc *= EG(1.675 - y + (z < 0.0 ? 0.015 : 0.0), 1.0, aa);
    top = tc; if (lg != 3) pants = 1.0 - waist; else if (suit) top = max(top, 1.0 - waist);
  } else if (lab < 2.5) { if (halter) top = EG(y - 1.655, 1.0, aa) * EG(1.7 - y, 1.0, aa); if (masc) top = 1.0; }
  else if (lab < 3.5) { if (sl == 2) top = 1.0; else if (sl == 1) { top = EG(0.42 - t, 0.31, aa); acc = top * EG(t - 0.37, 0.31, aa); top -= acc; } }
  else if (lab < 4.5) { if (sl == 2) { top = EG(0.93 - t, 0.27, aa); if (cuff) { acc = top * EG(t - 0.8, 0.27, aa); top -= acc; } } }
  else if (lab < 5.5) { if (lg == 0) pants = 1.0; else if (lg == 1) pants = EG(0.4 - t, 0.42, aa); else if (suit) top = 1.0; }
  else { if (lg == 0) pants = 1.0; else if (suit) top = 1.0; else if (socks) sock = EG(t - 0.28, 0.44, aa); }
  return vec4(top, pants, sock, acc);
}`;
const PATTERN = { stripes: 1, hoops: 2, jersey: 3, jacket: 4, coat: 4, bomber: 4, band: 10, hoodie: 5, tee: 6, tank: 7, bodysuit: 8, dress: 8, mascot: 9 };
function bodyMaterial(o) {
  const A = fabricAtlas(), topK = o.sequin || o.sparkle && ['bodysuit', 'dress'].includes(o.topType) ? 'sequin' : (TOP_FABRIC[o.topType] || 'cotton'), pantsK = o.pantsType === 'bare' && o.topType === 'bodysuit' ? topK : pantsFabric(o);
  const kinds = ['skin', topK, pantsK, 'athletic', topK === 'leather' ? 'leather' : topK === 'sequin' ? 'sequin' : 'cotton'];
  const cols = [o.skin, o.top, o.pants, o.socks || 0xffffff, o.accent].map(c => new THREE.Color(c));
  const heavy = ['jacket', 'coat', 'bomber', 'hoodie', 'band', 'armor', 'mascot'].includes(o.topType);
  const u = {
    uCol: { value: cols }, uRough: { value: kinds.map((k, i) => i === 0 && o.mannequin ? 0.22 : FAB_LOOK[k][0]) }, uMetal: { value: kinds.map(k => FAB_LOOK[k][1]) }, uNS: { value: kinds.map(k => FAB_LOOK[k][2]) },
    uFab: { value: kinds.map(k => FAB_TILE[k]) }, uRep: { value: kinds.map(k => FAB_REP[FAB_TILE[k]]) }, uPat: { value: o.openFront ? 11 : PATTERN[o.topType] || 0 }, uBand: { value: new THREE.Vector4(o.armband != null ? 1 : 0, ...new THREE.Color(o.armband ?? 0xffffff).toArray()) }, uAcc: { value: new THREE.Color(o.accent) },
    uThick: { value: new THREE.Vector3(heavy ? 0.011 : 0.005, o.pantsType === 'cargo' ? 0.01 : 0.006, 0.002) }, uBelt: { value: ['pants', 'cargo'].includes(o.pantsType) ? (o.silverBuckle ? 2 : 1) : 0 },
    uAtlasC: { value: A.col }, uAtlasN: { value: A.nrm },
  };
  const C = clothCfg(o); u.uCfg = { value: new THREE.Vector3(C.sleeve === 'none' ? 0 : C.sleeve === 'short' ? 1 : 2, ({ long: 0, shorts: 1, skirt: 2, bare: 3 })[C.legs], (C.halter ? 1 : 0) | (C.suit ? 2 : 0) | (C.socks ? 4 : 0) | (C.cuff ? 8 : 0) | (C.mascot ? 16 : 0)) };
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.7, metalness: 0, normalMap: A.nrm, envMapIntensity: 0.55 });
  m.userData.u = u; m.customProgramCacheKey = () => 'hbody7';
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, u);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float fold; attribute float lab; attribute float tp; attribute float yo; flat varying float vLab; varying float vT; varying vec3 vBody; varying vec2 vCUv; varying float vFold; uniform vec3 uThick; uniform vec3 uCfg;' + REG)
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvec3 bp = position - vec3(0.0, yo, 0.0); vLab = lab; vT = tp; vBody = bp; vCUv = uv; vFold = fold; transformed += normal * dot(clothRegions(lab, tp, bp, 1e-4).xyz, uThick);');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
flat varying float vLab; varying float vT; varying vec3 vBody; varying vec2 vCUv; varying float vFold; uniform vec3 uCfg;
uniform vec3 uCol[5]; uniform float uRough[5]; uniform float uMetal[5]; uniform float uNS[5]; uniform float uFab[5]; uniform float uRep[5];
uniform int uPat; uniform vec3 uAcc; uniform vec4 uBand; uniform float uBelt; uniform sampler2D uAtlasC; uniform sampler2D uAtlasN;
vec4 atl(sampler2D t, float tile, vec2 tuv) { vec2 o = vec2(mod(tile, 4.0), floor(tile / 4.0)); vec2 g = vec2(0.25, 1.0 / 3.0); vec2 f = fract(tuv) * 0.96 + 0.02; vec2 dx = dFdx(tuv), dy = dFdy(tuv); if (abs(dx.x) > 0.6) dx.x = 0.0; if (abs(dy.x) > 0.6) dy.x = 0.0; if (abs(dx.y) > 0.6) dx.y = 0.0; if (abs(dy.y) > 0.6) dy.y = 0.0; return textureGrad(t, (o + f) * g, dx * g * 0.96, dy * g * 0.96); }
float hh(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }` + REG)
      .replace('#include <map_fragment>', `
vec4 vReg = clothRegions(vLab, vT, vBody, max(length(fwidth(vBody)), 1e-4) * 1.2);
float wr[5]; wr[0] = 1.0 - (vReg.x + vReg.y + vReg.z + vReg.w); wr[1] = vReg.x; wr[2] = vReg.y; wr[3] = vReg.z; wr[4] = vReg.w;
int hR = 0; float hB = wr[0], hS = -1.0;
for (int i = 1; i < 5; i++) { if (wr[i] > hB) { hS = hB; hB = wr[i]; hR = i; } else hS = max(hS, wr[i]); }
vec4 sR = clothRegions(vLab, vT, vBody, 0.022); float sk = 1.0 - (sR.x + sR.y + sR.z + sR.w);
float hem = max(max(1.0 - abs(2.0 * sR.x - 1.0), 1.0 - abs(2.0 * sR.y - 1.0)), max(max(1.0 - abs(2.0 * sR.z - 1.0), 1.0 - abs(2.0 * sR.w - 1.0)), 1.0 - abs(2.0 * sk - 1.0)));
hem = smoothstep(0.35, 0.9, hem);
vec3 hc = uCol[hR]; float hRough = uRough[hR], hMetal = uMetal[hR], hTile = uFab[hR], hRep = uRep[hR], hNS = uNS[hR];
bool tz = abs(vBody.x) < 0.25 && vBody.y > 1.13 && vBody.y < 1.72;
if (hR == 1 && tz) {
  float a = 0.0, ax = abs(vBody.x), y = vBody.y;
  if (uPat == 1) a = step(fract((vBody.x + 0.021) / 0.085), 0.47);
  else if (uPat == 2) a = step(fract((y - 1.15) / 0.15), 0.45) * step(y, 1.6);
  else if (uPat == 3) a = step(0.07, vBody.x) * step(vBody.x, 0.125) * step(0.0, vBody.z) + step(1.66, y) * step(0.0, vBody.z);
  else if (uPat == 4 || uPat == 10) { a = step(0.02, vBody.z) * step(ax, max(0.0, y - 1.3) * 0.42); if (vBody.z > 0.02 && y < 1.3 && ax < 0.006) hc = vec3(0.05); if (uPat == 10 && vBody.z > 0.02 && fract((y - 1.16) / 0.08) < 0.18 && ax > 0.03 && ax < 0.1 && y < 1.45) a = 1.0; }
  else if (uPat == 5) { if (vBody.z > 0.0 && y > 1.15 && y < 1.27 && ax < 0.11) { hc *= 0.86; if (y > 1.262 || ax > 0.102) hc *= 0.6; } }
  else if (uPat == 6) a = step(0.0, vBody.z) * step(length(vBody.xy - vec2(0.0, 1.46)), 0.065);
  else if (uPat == 8) a = step(abs(y - 1.165), 0.016);
  else if (uPat == 9) a = step(0.0, vBody.z) * step(length((vBody.xy - vec2(0.0, 1.33)) * vec2(1.0, 0.8)), 0.15);
  else if (uPat == 11) a = step(0.0, vBody.z) * step(ax, 0.05 + max(0.0, y - 1.3) * 0.32); // an open jacket: the shirt shows down the whole front
  if (a > 0.5) { hc = uAcc; if (uPat == 8) { hMetal = 0.8; hRough = 0.25; } if (uPat == 11) { hTile = 1.0; hRep = 15.0; hMetal = 0.0; hRough = 0.88; hNS = 0.5; } }
}
if (hR == 2 && uBelt > 0.5 && vBody.y > 1.085 && vBody.y < 1.128) { hc = vec3(0.07, 0.055, 0.045); hRough = 0.65; hTile = 3.0; hRep = 8.0; if (abs(vBody.x) < 0.025 && vBody.z > 0.0) { hc = uBelt > 1.5 ? vec3(0.8, 0.8, 0.83) : vec3(0.75, 0.68, 0.5); hMetal = 0.9; hRough = 0.25; } }
if (uBand.x > 0.5 && hR == 1 && vLab > 2.5 && vLab < 3.5 && vT > 0.6 && vT < 0.8) { hc = uBand.yzw; hTile = 4.0; hRep = 17.0; hMetal = 0.35; hRough = 0.32; } // a band round each upper sleeve, above the elbow
if (uPat == 7 && hem > 0.05 && (hR == 1 || hS > 0.0)) hc = mix(hc, uAcc, hem);
vec2 hTuv = vCUv * hRep;
vec3 det = atl(uAtlasC, hTile, hTuv).rgb;
float stitch = hem * step(0.5, fract((vCUv.x + vCUv.y) * 160.0));
hc *= det * (1.0 - 0.42 * hem) + stitch * 0.18 * step(0.5, float(hR));
diffuseColor.rgb *= hc;`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = hRough;')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = hMetal;')
      .replace('#include <normal_fragment_maps>', `
vec3 mapN = atl(uAtlasN, hTile, hTuv).xyz * 2.0 - 1.0; mapN.xy *= hNS;
float fw = vFold * step(0.5, float(hR));
mapN.y += fw * 0.55 * sin(vCUv.y * 150.0 + sin(vCUv.x * 45.0) * 2.5); mapN.x += fw * 0.2 * sin(vCUv.x * 60.0 + vCUv.y * 30.0);
if (hTile > 6.5 && hTile < 7.5) { vec2 cellp = floor(hTuv * 8.0); mapN.xy += (vec2(hh(cellp), hh(cellp + 7.1)) - 0.5) * 1.2; }
mapN = normalize(mapN);
mat3 hTbn = getTangentFrame(-vViewPosition, normal, vCUv * 10.0);
normal = normalize(hTbn * mapN);`)
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\nif (hR == 0) totalEmissiveRadiance += uCol[0] * 0.05;');
  };
  return m;
}

// ---------------------------------------------------------------------------
// Head sculpt (head space, as the rig's head joint): skull, face, jaw, chin,
// cheekbones, brow ridge, nose, lips, eye sockets; vertex colours for lips,
// blush and soft shading
// ---------------------------------------------------------------------------
const EYE_C = { x: 0.052, y: 0.203, z: 0.123 };
function headSetup(v, fem) {
  const P = [], jaw = [1, 1.05, 0.94, 1.1, 1.0, 1.14, 0.97, 1.04][v] * (fem ? 0.88 : 1.02), chin = [1, 0.9, 1.1, 1.0, 0.85, 1.06, 0.93, 1.14][v] * (fem ? 0.92 : 1.04), nose = [1, 1.1, 0.95, 1.15, 1.05, 0.9, 1.08, 1.0][v] * (fem ? 0.86 : 1.04), cheek = [1, 1.1, 0.9, 1.05, 1.15, 0.95, 1.12, 1.0][v];
  const E = (c, r, k = 0.03, sub = false, lab = 0) => P.push(primBox({ t: 0, c, r, k, sub, g: lab }, 0.05));
  const C = (a, b, r1, r2, k = 0.03, sub = false, lab = 0) => P.push(primBox({ t: 1, a, bb: b, r1, r2, k, sub, g: lab }, 0.05));
  E([0, 0.205, -0.014], [0.146, 0.157, 0.165], 0.05);                   // cranium
  E([0, 0.158, 0.03], [0.114, 0.128, 0.128], 0.05);                      // midface
  E([0, 0.088, 0.032], [0.086 * jaw, 0.07, 0.112], 0.05);                 // jaw
  for (const s of [-1, 1]) { C([s * 0.074 * jaw, 0.105, 0.015], [s * 0.036, 0.05, 0.094], 0.02, 0.018, 0.045); E([s * 0.066, 0.168, 0.096], [0.032 * cheek, 0.022, 0.034], 0.04); } // jaw line & cheekbones
  E([0, 0.046, 0.108], [0.032 * chin, 0.035, 0.032], 0.035);             // chin
  C([-0.068, 0.236, 0.118], [0.068, 0.236, 0.118], fem ? 0.017 : 0.021, fem ? 0.017 : 0.021, 0.035); // brow ridge
  C([0, 0.07, -0.02], [0, -0.05, -0.018], 0.05, 0.044, 0.04);           // neck stub
  for (const s of [-1, 1]) E([s * EYE_C.x, EYE_C.y, 0.136], [0.026, 0.021, 0.023], 0.016, true); // eye sockets
  // nose: bridge, tip, wings, nostrils
  C([0, 0.218, 0.14], [0, 0.158, 0.172 + 0.008 * nose], 0.01 * nose, 0.014 * nose, 0.02, false, 1);
  E([0, 0.152, 0.174 + 0.01 * nose], [0.017 * nose, 0.015 * nose, 0.015 * nose], 0.016, false, 1);
  for (const s of [-1, 1]) E([s * 0.017 * nose, 0.147, 0.158 + 0.006 * nose], [0.012 * nose, 0.0105, 0.012], 0.014, false, 1);
  // lips
  const lf = fem ? 1.2 : 1;
  E([0, 0.117, 0.15], [0.03, 0.0085 * lf, 0.014 * lf], 0.012, false, 2); E([0, 0.1, 0.147], [0.027, 0.0105 * lf, 0.015 * lf], 0.012, false, 2);
  E([0, 0.109, 0.165], [0.03, 0.0011, 0.012], 0.003, true, 2);        // mouth line
  return P;
}
function evalHead(P, x, y, z, out) {
  let d = 1e3, lab = 0, best = 1e3;
  for (const p of P) { if (!inBox(p, x, y, z)) continue; const q = primD(p, x, y, z); if (p.sub) d = smax(d, -q, p.k); else { d = smin(d, q, p.k); if (q < best) { best = q; lab = p.g; } } }
  if (out) out.lab = lab; return d;
}
function headGeo(v, fem, lod = 0) {
  const key = v + '|' + fem + '|' + lod; if (_hgCache.has(key)) return _hgCache.get(key);
  const P = headSetup(v, fem), o = {}, M = surfaceNets((x, y, z) => evalHead(P, x, y, z), [-0.18, -0.08, -0.2], [0.18, 0.38, 0.22], HEAD_H[lod]);
  const n = M.P.length / 3, col = new Float32Array(n * 3), lip = new THREE.Color(fem ? 0xd0707a : 0xb87a70);
  for (let i = 0; i < n; i++) {
    const x = M.P[i * 3], y = M.P[i * 3 + 1], z = M.P[i * 3 + 2]; evalHead(P, x, y, z, o);
    let r = 1, g = 1, b = 1;
    const lipW = Math.exp(-((x / 0.03) ** 2 + ((y - 0.109) / 0.016) ** 2)) * (z > 0.13 ? 1 : 0);
    r = lerp(r, lip.r * 1.1, lipW * (fem ? 0.75 : 0.45)); g = lerp(g, lip.g, lipW * (fem ? 0.75 : 0.45)); b = lerp(b, lip.b, lipW * (fem ? 0.75 : 0.45));
    const blush = z > 0.05 ? Math.exp(-(((Math.abs(x) - 0.075) / 0.035) ** 2 + ((y - 0.15) / 0.03) ** 2)) : 0; r += 0.06 * blush; g -= 0.04 * blush; b -= 0.04 * blush;
    const sock = z > 0.06 ? Math.exp(-(((Math.abs(x) - EYE_C.x) / 0.035) ** 2 + ((y - EYE_C.y) / 0.03) ** 2)) : 0; r -= 0.13 * sock; g -= 0.15 * sock; b -= 0.12 * sock;
    const under = clamp((0.05 - y) / 0.08, 0, 1) * clamp((y + 0.03) / 0.03, 0, 1) * (z > 0 ? 1 : 0.4); r -= 0.07 * under; g -= 0.08 * under; b -= 0.08 * under;
    const nostril = Math.exp(-(((Math.abs(x) - 0.009) / 0.008) ** 2 + ((y - 0.139) / 0.006) ** 2)); r -= 0.35 * nostril; g -= 0.38 * nostril; b -= 0.36 * nostril;
    const line = z > 0.13 ? Math.exp(-((x / 0.028) ** 6 + ((y - 0.109) / 0.0035) ** 2)) : 0; r -= 0.3 * line; g -= 0.35 * line; b -= 0.33 * line;
    col[i * 3] = r; col[i * 3 + 1] = g; col[i * 3 + 2] = b;
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(M.P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(M.N, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setIndex(new THREE.BufferAttribute(M.I, 1));
  const uv = new Float32Array(n * 2); for (let i = 0; i < n; i++) { uv[i * 2] = Math.atan2(M.P[i * 3], M.P[i * 3 + 2]) * 0.16; uv[i * 2 + 1] = M.P[i * 3 + 1]; } g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  g.computeBoundingSphere(); _hgCache.set(key, g); return g;
}

// ---------------------------------------------------------------------------
// Hair cards: textured ribbons of many fine strands (alpha-tested, layered)
// ---------------------------------------------------------------------------
let _hairTex = null;
function hairTexture() {
  if (_hairTex) return _hairTex;
  const W = 128, H = 512, c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'), R = mulberry32(99);
  g.clearRect(0, 0, W, H);
  for (let i = 0; i < 150; i++) {
    const x0 = R() * W, len = H * (0.55 + R() * 0.45), start = R() * (H - len) * 0.3, w = 0.8 + R() * 1.6, l = Math.floor(185 + R() * 70);
    g.strokeStyle = `rgba(${l},${l},${l},${0.55 + R() * 0.45})`; g.lineWidth = w; g.beginPath();
    for (let y = start; y <= start + len; y += 8) { const x = x0 + Math.sin(y * 0.02 + i) * 3; if (y === start) g.moveTo(x, y); else g.lineTo(x, y); } g.stroke();
  }
  // taper: transparent towards the edges and the tip
  const img = g.getImageData(0, 0, W, H); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = (y * W + x) * 4, e = Math.min(x, W - 1 - x) / (W * 0.18), tip = 1 - Math.max(0, (y / H - 0.75) / 0.25); img.data[i + 3] *= clamp(e, 0, 1) * clamp(tip, 0, 1); }
  g.putImageData(img, 0, 0);
  _hairTex = new THREE.CanvasTexture(c); _hairTex.anisotropy = 4; return _hairTex;
}
function hairCardMat(hex) {
  const key = 'card' + hex; let m = HUMAN.mats.get(key); if (m) return m;
  m = new THREE.MeshStandardMaterial({ color: hex, map: hairTexture(), alphaTest: 0.38, side: THREE.DoubleSide, roughness: 0.55, metalness: 0, vertexColors: true, envMapIntensity: 0.25 });
  m.alphaToCoverage = !GFXQ.lowPower; HUMAN.mats.set(key, m); return m;
}
function cardGeo(strands, wMul = 3.2) {
  const P = [], N = [], C = [], U = [], ctr = new THREE.Vector3(0, 0.2, 0), tng = new THREE.Vector3(), out = new THREE.Vector3(), acr = new THREE.Vector3();
  for (const s of strands) {
    const pts = s.pts, n = pts.length; let prev = null;
    for (let i = 0; i < n; i++) {
      const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)]; tng.subVectors(b, a).normalize(); out.subVectors(pts[i], ctr).normalize();
      acr.crossVectors(tng, out); if (acr.lengthSq() < 1e-6) acr.set(1, 0, 0); acr.normalize(); const t = i / (n - 1), w = lerp(s.r0, s.r1, t) * wMul;
      const nrm = new THREE.Vector3().crossVectors(acr, tng).normalize(); if (nrm.dot(out) < 0) nrm.negate();
      const L = pts[i].clone().addScaledVector(acr, -w), Rr = pts[i].clone().addScaledVector(acr, w), c = lerp(s.c0 ?? 0.62, s.c1 ?? 1.12, t);
      const cur = { L, Rr, nrm, c, t };
      if (prev) for (const [q, side, tt] of [[prev, 0, prev.t], [cur, 0, t], [prev, 1, prev.t], [prev, 1, prev.t], [cur, 0, t], [cur, 1, t]]) { const p = side ? q.Rr : q.L; P.push(p.x, p.y, p.z); N.push(q.nrm.x, q.nrm.y, q.nrm.z); const tip = s.tip && tt > 0.8 ? s.tip : null; C.push(tip ? tip.r : q.c, tip ? tip.g : q.c, tip ? tip.b : q.c); U.push(side, 1 - tt); }
      prev = cur;
    }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.computeBoundingSphere(); return g;
}

// ---------------------------------------------------------------------------
// Eyes: wet white, fibrous iris with a dark limbal ring, glossy cornea
// ---------------------------------------------------------------------------
let _irisTex = null;
function irisTexture() {
  if (_irisTex) return _irisTex;
  const S = 128, c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d'), R = mulberry32(5), m = S / 2;
  g.fillStyle = '#c8c8c8'; g.beginPath(); g.arc(m, m, m, 0, 6.29); g.fill();
  for (let i = 0; i < 260; i++) { const a = R() * 6.283, r0 = m * (0.3 + R() * 0.15), r1 = m * (0.75 + R() * 0.22), l = Math.floor(150 + R() * 105); g.strokeStyle = `rgba(${l},${l},${l},0.55)`; g.lineWidth = 1 + R(); g.beginPath(); g.moveTo(m + Math.cos(a) * r0, m + Math.sin(a) * r0); g.lineTo(m + Math.cos(a + 0.08) * r1, m + Math.sin(a + 0.08) * r1); g.stroke(); }
  const rg = g.createRadialGradient(m, m, m * 0.72, m, m, m); rg.addColorStop(0, 'rgba(0,0,0,0)'); rg.addColorStop(1, 'rgba(0,0,0,0.85)'); g.fillStyle = rg; g.beginPath(); g.arc(m, m, m, 0, 6.29); g.fill();
  g.fillStyle = '#ffffff'; g.globalAlpha = 0.35; g.beginPath(); g.arc(m, m, m * 0.42, 0, 6.29); g.fill(); g.globalAlpha = 1;
  g.fillStyle = '#060606'; g.beginPath(); g.arc(m, m, m * 0.36, 0, 6.29); g.fill();
  _irisTex = new THREE.CanvasTexture(c); _irisTex.colorSpace = THREE.SRGBColorSpace; return _irisTex;
}
function irisMat(hex) { const k = 'iris' + hex; let m = HUMAN.mats.get(k); if (!m) { m = new THREE.MeshStandardMaterial({ color: new THREE.Color(hex).multiplyScalar(1.6), map: irisTexture(), roughness: 0.4 }); HUMAN.mats.set(k, m); } return m; }
function eyeWhiteMat() { let m = HUMAN.mats.get('eyeW'); if (!m) { m = new THREE.MeshStandardMaterial({ color: 0xece6e0, roughness: 0.18, envMapIntensity: 0.6 }); HUMAN.mats.set('eyeW', m); } return m; }
function corneaMat() { let m = HUMAN.mats.get('cornea'); if (!m) { m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.06, metalness: 0, transparent: true, opacity: 0.1, depthWrite: false, envMapIntensity: 0.5 }); HUMAN.mats.set('cornea', m); } return m; }

// sculpt every body type and head ahead of time, a piece per idle moment, so nothing stalls later
const _preQ = [];
for (const lod of [1, 2, 0]) { for (const bk of BUILD_KEYS) _preQ.push(() => bodyGeo(bk, lod)); for (let v = 0; v < FACE_VARIANTS; v++) for (const f of [false, true]) _preQ.push(() => headGeo(v, f, lod)); }
(function humanPrecompute() { const job = _preQ.shift(); if (!job) return; try { job(); } catch (e) { console.warn(e); } setTimeout(humanPrecompute, 30); })();
