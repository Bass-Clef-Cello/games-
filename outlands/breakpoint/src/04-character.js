// ============================================================================
// 04-character — the stylised articulated character rig (elbows, knees,
// boots, accessories, distinctive heads), procedural animation, back
// accessories, gliders and weapon models. Every outfit uses the same rig and
// the same hitbox, so cosmetics never change gameplay.
// ============================================================================
const G = {
  cap: (r, l) => new THREE.CapsuleGeometry(r, l, 3, 8),
  box: (w, h, d) => new THREE.BoxGeometry(w, h, d),
  sph: (r, w = 10, h = 8, ps, pl, ts, tl) => new THREE.SphereGeometry(r, w, h, ps, pl, ts, tl),
  cyl: (a, b, h, s = 8) => new THREE.CylinderGeometry(a, b, h, s),
};
const GEO = {}; // shared geometry cache
function geo(key, make) { return GEO[key] || (GEO[key] = make()); }
// smooth body parts built from lathed profiles (rounded ends, muscle bulges)
function lathe(pts, seg = 14, sx = 1, sz = 1) { const g = new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(Math.max(0.0001, r), y)), seg); if (sx !== 1 || sz !== 1) g.scale(sx, 1, sz); return g; }
function limbG(rTop, rBot, len, bulge = 0, at = 0.6, seg = 12, fz = 0) {
  const r = t => lerp(rBot, rTop, t) + bulge * Math.exp(-((t - at) ** 2) / 0.04), pts = [];
  for (let i = 0; i <= 4; i++) { const a = -Math.PI / 2 + i / 4 * Math.PI / 2; pts.push([Math.cos(a) * r(0), -len + Math.sin(a) * r(0)]); }
  for (let i = 1; i < 10; i++) { const t = i / 10; pts.push([r(t), -len + t * len]); }
  for (let i = 0; i <= 4; i++) { const a = i / 4 * Math.PI / 2; pts.push([Math.cos(a) * r(1), Math.sin(a) * r(1)]); }
  const g = lathe(pts, seg); if (fz) { const pa = g.attributes.position; for (let i = 0; i < pa.count; i++) { const z = pa.getZ(i); if (z * fz > 0) pa.setZ(i, z * 1.18); } g.computeVertexNormals(); }
  return g;
}
const TORSO_P = [[0, -0.04], [0.165, -0.03], [0.195, 0.05], [0.185, 0.17], [0.175, 0.27], [0.205, 0.39], [0.228, 0.49], [0.215, 0.55], [0.14, 0.6], [0.07, 0.625], [0, 0.63]];
function part(g, hex, o = {}) { const m = new THREE.Mesh(g, getMat(hex, Object.assign({ rough: 0.7 }, o))); m.castShadow = true; return m; }

function buildCharacter(outfit, opt = {}) {
  const o = outfit, root = new THREE.Group(), R = {};
  const glow = o.glow ? { emissive: o.glow, ei: 0.35 } : {};
  const sparkle = o.sparkle ? { metal: 0.6, rough: 0.25 } : {};
  const topMat = Object.assign({}, sparkle);
  const sleeveless = ['tank', 'bodysuit', 'dress'].includes(o.topType) && !o.sparkle || o.topType === 'tank';
  const hips = new THREE.Group(); hips.position.y = 1.0; root.add(hips); R.hips = hips;
  // pelvis
  { const pv = part(geo('pelvis', () => lathe([[0, -0.13], [0.14, -0.12], [0.2, -0.04], [0.195, 0.06], [0.17, 0.12], [0, 0.13]], 14, 1.05, 0.68)), o.pantsType === 'bare' ? o.top : o.pants, topMat); pv.position.y = 0.02; hips.add(pv); }
  // torso
  const torso = new THREE.Group(); torso.position.y = 0.1; hips.add(torso); R.torso = torso;
  const chest = part(geo('chest', () => lathe(TORSO_P, 16, 1.1, 0.64)), o.top, topMat); torso.add(chest);
  if (o.topType === 'mascot') chest.scale.set(1.2, 1, 1.35);
  const acc = (g, hex, x, y, z, extra) => { const m = part(g, hex, extra); m.position.set(x, y, z); torso.add(m); return m; };
  switch (o.topType) {
    case 'jacket': case 'coat': case 'bomber': case 'band':
      acc(geo('lapL', () => G.box(0.12, 0.42, 0.02)), o.accent, -0.1, 0.32, 0.145).rotation.z = 0.25;
      acc(geo('lapL', () => G.box(0.12, 0.42, 0.02)), o.accent, 0.1, 0.32, 0.145).rotation.z = -0.25;
      if (o.topType === 'coat') acc(geo('coatTail', () => G.box(0.52, 0.42, 0.3)), o.top, 0, -0.22, 0);
      if (o.topType === 'band') for (let i = 0; i < 4; i++) acc(geo('braid', () => G.box(0.36, 0.025, 0.02)), o.accent, 0, 0.15 + i * 0.09, 0.15, { metal: 0.6, rough: 0.3 });
      if (o.topType === 'bomber') acc(geo('collar', () => G.box(0.42, 0.06, 0.3)), o.accent, 0, 0.58, 0);
      break;
    case 'jersey': case 'hoops':
      if (o.topType === 'hoops') for (let i = 0; i < 3; i++) acc(geo('hoop', () => G.box(0.51, 0.07, 0.29)), o.accent, 0, 0.1 + i * 0.17, 0);
      else acc(geo('jstripe', () => G.box(0.08, 0.55, 0.29)), o.accent, 0.12, 0.3, 0);
      acc(geo('vneck', () => G.box(0.14, 0.06, 0.02)), o.accent, 0, 0.55, 0.145); break;
    case 'stripes': for (const x of [-0.16, -0.05, 0.06, 0.17]) acc(geo('vstripe', () => G.box(0.05, 0.5, 0.3)), o.accent, x, 0.3, 0); acc(geo('vneck', () => G.box(0.14, 0.06, 0.02)), 0x111111, 0, 0.55, 0.145); break;
    case 'tank': acc(geo('trim', () => G.box(0.51, 0.04, 0.29)), o.accent, 0, 0.02, 0); acc(geo('trimN', () => G.box(0.2, 0.04, 0.02)), o.accent, 0, 0.54, 0.145); break;
    case 'hoodie': acc(geo('pocket', () => G.box(0.3, 0.14, 0.02)), o.accent, 0, 0.14, 0.145); acc(geo('hood', () => G.box(0.36, 0.22, 0.12)), o.top, 0, 0.56, -0.17); acc(geo('bolt', () => G.box(0.04, 0.18, 0.01)), o.accent, 0, 0.36, 0.145).rotation.z = 0.5; break;
    case 'tee': acc(geo('graphic', () => G.box(0.22, 0.2, 0.01)), o.accent, 0, 0.34, 0.145); break;
    case 'armor':
      acc(geo('plate', () => G.box(0.42, 0.34, 0.06)), o.accent, 0, 0.34, 0.13, Object.assign({ metal: 0.5, rough: 0.4 }, glow));
      for (const s of [-1, 1]) acc(geo('pad', () => G.box(0.2, 0.1, 0.3)), o.accent, s * 0.3, 0.55, 0, { metal: 0.4, rough: 0.4 });
      acc(geo('belt', () => G.box(0.52, 0.06, 0.3)), 0x222222, 0, 0.02, 0); break;
    case 'bodysuit': case 'dress':
      acc(geo('neckline', () => G.box(0.3, 0.05, 0.02)), o.accent, 0, 0.53, 0.145, sparkle);
      if (o.topType === 'bodysuit') acc(geo('belt2', () => G.box(0.51, 0.05, 0.29)), o.accent, 0, 0.04, 0, { metal: 0.5, rough: 0.3 });
      break;
    case 'mascot': acc(geo('belly', () => G.box(0.4, 0.4, 0.06)), o.accent, 0, 0.26, 0.17); break;
  }
  if (o.chain) { const c = acc(geo('chain', () => new THREE.TorusGeometry(0.075, 0.018, 5, 14)), o.chain, 0, 0.5, 0.16, { metal: 0.8, rough: 0.25 }); c.rotation.x = 0.2; }
  if (o.mark) acc(geo('emblem', () => G.box(0.1, 0.1, 0.01)), o.mark, 0, 0.4, 0.145, { emissive: o.mark, ei: 0.8 });
  // neck + head
  const neck = new THREE.Group(); neck.position.y = 0.6; torso.add(neck); R.neck = neck;
  { const nk = part(geo('neck', () => G.cyl(0.062, 0.075, 0.16, 10)), o.skin); nk.position.y = 0.04; neck.add(nk); }
  const head = new THREE.Group(); head.position.y = 0.11; neck.add(head); R.head = head;
  const skull = part(geo('skull', () => { const g = G.sph(0.17, 16, 12); g.scale(1, 1.1, 1.04); g.translate(0, 0.18, 0); return g; }), o.skin); head.add(skull);
  const jaw = part(geo('jaw', () => { const g = G.sph(0.13, 14, 10); g.scale(1, 0.85, 1.05); g.translate(0, 0.1, 0.03); return g; }), o.skin); head.add(jaw);
  if (!['taco', 'pumpkin', 'spacehelm', 'knighthelm', 'gasmask'].includes(o.hat) && o.topType !== 'mascot') buildFace(head, o);
  else if (o.topType === 'mascot') buildFace(head, o, true);
  buildHair(head, o); buildHeadgear(head, o);
  if (o.glasses) { const gl = part(geo('glasses', () => G.box(0.3, 0.07, 0.04)), o.glasses, { metal: 0.6, rough: 0.2 }); gl.position.set(0, 0.2, 0.15); head.add(gl); }
  if (o.band) { const b = part(geo('band', () => G.cyl(0.178, 0.178, 0.05, 12)), o.band); b.position.y = 0.26; head.add(b); }
  if (o.mark) { const m = part(geo('arrow', () => { const g = G.cyl(0, 0.05, 0.1, 3); g.rotateX(Math.PI); return g; }), o.mark, { emissive: o.mark, ei: 1 }); m.position.set(0, 0.29, 0.14); m.rotation.x = -0.5; head.add(m); }
  // arms
  const sleeveCol = sleeveless ? o.skin : o.top;
  const shortSleeve = ['tee', 'jersey', 'hoops', 'stripes'].includes(o.topType);
  R.arms = [-1, 1].map(s => {
    const sh = new THREE.Group(); sh.position.set(s * 0.32, 0.52, 0); torso.add(sh);
    const up = part(geo('uarm', () => limbG(0.088, 0.068, 0.3, 0.012, 0.62)), sleeveCol, topMat); sh.add(up);
    { const dl = part(geo('delt', () => { const g = G.sph(0.095, 12, 8); g.scale(1, 0.9, 1); return g; }), sleeveCol, topMat); dl.position.y = 0.01; sh.add(dl); }
    if (o.topType === 'armor') { const pd = part(geo('apad', () => G.sph(0.11, 8, 6)), o.accent, { metal: 0.4, rough: 0.4 }); pd.position.y = -0.02; sh.add(pd); }
    const el = new THREE.Group(); el.position.y = -0.31; sh.add(el);
    const lo = part(geo('larm', () => limbG(0.068, 0.05, 0.27, 0.01, 0.75)), shortSleeve || sleeveless ? o.skin : o.top, shortSleeve || sleeveless ? {} : topMat); el.add(lo);
    if (shortSleeve) { const cuffS = part(geo('sleeveEnd', () => G.cyl(0.082, 0.078, 0.1, 12)), o.top, topMat); cuffS.position.y = 0.0; el.add(cuffS); }
    if (o.topType === 'band' || o.topType === 'coat') { const cuff = part(geo('cuff', () => G.cyl(0.078, 0.078, 0.06)), o.accent); cuff.position.y = -0.22; el.add(cuff); }
    const hand = part(geo('palm', () => { const g = G.sph(0.06, 10, 8); g.scale(0.85, 1.25, 0.62); return g; }), o.gloves || o.skin); hand.position.y = -0.315; el.add(hand);
    const thumb = part(geo('thumb', () => { const g = G.cap(0.02, 0.05, 4, 6); return g; }), o.gloves || o.skin); thumb.position.set(-s * 0.035, -0.3, 0.035); thumb.rotation.set(0.5, 0, s * 0.5); el.add(thumb);
    const grip = new THREE.Group(); grip.position.y = -0.32; el.add(grip);
    return { sh, el, grip, side: s };
  });
  // legs
  const legCol = o.pantsType === 'bare' ? (o.topType === 'bodysuit' ? o.top : o.skin) : o.pants;
  const shorts = o.pantsType === 'shorts' || o.pantsType === 'skirt';
  if (o.pantsType === 'skirt') { const sk = part(geo('skirt', () => G.cyl(0.24, 0.34, 0.3, 10)), o.pants, sparkle); sk.position.y = -0.12; hips.add(sk); }
  R.legs = [-1, 1].map(s => {
    const hp = new THREE.Group(); hp.position.set(s * 0.12, -0.05, 0); hips.add(hp);
    const th = part(geo('thigh', () => limbG(0.112, 0.08, 0.42, 0.014, 0.68, 12, 1)), o.pantsType === 'bare' ? legCol : o.pants, o.pantsType === 'bare' ? topMat : {}); hp.add(th);
    if (o.pantsType === 'cargo') { const pk = part(geo('cargoPk', () => G.box(0.06, 0.12, 0.12)), o.pants); pk.position.set(s * 0.1, -0.22, 0); hp.add(pk); }
    const kn = new THREE.Group(); kn.position.y = -0.42; hp.add(kn);
    const shinCol = o.socks ? o.socks : shorts ? o.skin : legCol;
    const sh = part(geo('shin', () => limbG(0.082, 0.058, 0.43, 0.016, 0.72, 12, -1)), shinCol, o.pantsType === 'bare' ? topMat : {}); kn.add(sh);
    if (shorts && !o.socks) { /* bare knees */ } else if (o.pantsType !== 'bare') { const cuffL = part(geo('pantCuff', () => G.cyl(0.07, 0.074, 0.06, 12)), shorts ? o.socks : legCol); cuffL.position.y = -0.4; kn.add(cuffL); }
    const ft = new THREE.Group(); ft.position.y = -0.44; kn.add(ft);
    if (o.shoeType === 'kneeboot') { const b = part(geo('kboot', () => { const g = G.cyl(0.095, 0.09, 0.34, 8); g.translate(0, 0.14, 0); return g; }), o.shoes, sparkle); ft.add(b); }
    if (o.shoeType === 'boot') { const b = part(geo('boot', () => { const g = G.cyl(0.09, 0.09, 0.14, 8); g.translate(0, 0.04, 0); return g; }), o.shoes); ft.add(b); }
    const shoe = part(geo(o.shoeType === 'sneaker' ? 'sneaker2' : 'shoe2', () => { const g = G.sph(0.1, 12, 8); g.scale(0.78, 0.55, o.shoeType === 'sneaker' ? 1.6 : 1.45); g.translate(0, -0.035, 0.065); return g; }), o.shoes); ft.add(shoe);
    const heel = part(geo('heel', () => { const g = G.box(0.14, 0.09, 0.12); g.translate(0, -0.04, -0.03); return g; }), o.shoes); ft.add(heel);
    const sole = part(geo('sole2', () => { const g = G.box(0.16, 0.035, 0.32); g.translate(0, -0.085, 0.05); return g; }), o.shoeType === 'sneaker' ? 0xf4f4f4 : 0x2a2420); ft.add(sole);
    if (o.shoeType === 'sneaker') { const lace = part(geo('lace', () => { const g = G.box(0.07, 0.02, 0.1); g.translate(0, 0.02, 0.08); return g; }), 0xffffff); ft.add(lace); }
    return { hp, kn, ft, side: s };
  });
  if (o.primordial) { const halo = part(geo('halo', () => new THREE.TorusGeometry(0.28, 0.02, 6, 24)), 0xffe04a, { emissive: 0xffe04a, ei: 1.5 }); halo.position.y = 0.42; halo.rotation.x = Math.PI / 2; head.add(halo); R.halo = halo; }
  // back accessory and weapon holder
  R.back = new THREE.Group(); R.back.position.set(0, 0.35, -0.16); torso.add(R.back);
  if (o.back) setBack(R, { kind: o.back, col: o.backCol || o.accent });
  R.weapon = new THREE.Group(); R.arms[1].grip.add(R.weapon); R.weapon.rotation.x = Math.PI / 2;
  root.userData.rig = R; R.root = root; R.anim = { t: Math.random() * 10, emote: null, emoteT: 0 };
  root.traverse(m => { if (m.isMesh) m.castShadow = opt.shadow !== false; });
  return R;
}
function buildFace(head, o, mascot = false) {
  const add = (g, hex, x, y, z, extra) => { const m = part(g, hex, extra); m.position.set(x, y, z); m.castShadow = false; head.add(m); return m; };
  const s = mascot ? 1.25 : 1;
  for (const sx of [-1, 1]) {
    add(geo('eyeW', () => { const g = G.sph(0.034, 10, 8); g.scale(1, 1.1, 0.55); return g; }), 0xffffff, sx * 0.062 * s, 0.205, 0.148 * (mascot ? 1.1 : 1));
    add(geo('pupil', () => { const g = G.sph(0.019, 8, 6); g.scale(1, 1.15, 0.5); return g; }), 0x1e2a3a, sx * 0.06 * s, 0.203, 0.163 * (mascot ? 1.1 : 1));
    add(geo('shine', () => G.sph(0.006, 5, 4)), 0xffffff, sx * 0.056 * s, 0.212, 0.171 * (mascot ? 1.1 : 1));
    if (!mascot) { const br = add(geo('brow', () => G.box(0.058, 0.013, 0.014)), o.hairStyle === 'bald' ? new THREE.Color(o.skin).multiplyScalar(0.6).getHex() : o.hair, sx * 0.062, 0.252, 0.156); br.rotation.z = sx * -0.12; }
    if (!mascot) add(geo('ear', () => { const g = G.sph(0.038, 8, 6); g.scale(0.55, 1, 0.8); return g; }), o.skin, sx * 0.168, 0.18, 0.0);
  }
  if (!mascot) add(geo('nose', () => { const g = G.sph(0.024, 8, 6); g.scale(0.9, 1.1, 1); return g; }), new THREE.Color(o.skin).multiplyScalar(0.92).getHex(), 0, 0.165, 0.172);
  const mouth = add(geo('mouth', () => { const g = new THREE.TorusGeometry(0.03, 0.008, 4, 10, Math.PI); g.rotateZ(Math.PI); return g; }), 0x7a2a2a, 0, mascot ? 0.13 : 0.118, mascot ? 0.18 : 0.15);
}
function buildHair(head, o) {
  const c = o.hair, add = (g, x, y, z, rx = 0) => { const m = part(g, c, { rough: 0.9 }); m.position.set(x, y, z); m.rotation.x = rx; head.add(m); return m; };
  switch (o.hairStyle) {
    case 'afro': add(geo('afro', () => G.sph(0.26, 10, 8)), 0, 0.27, -0.02); break;
    case 'curls': for (let i = 0; i < 9; i++) add(geo('curl', () => G.sph(0.09, 6, 5)), Math.cos(i * 0.7) * 0.17, 0.12 + Math.sin(i * 1.3) * 0.12 + 0.12, -0.06 - (i % 3) * 0.03); add(geo('cap', () => { const g = G.sph(0.185, 10, 8, 0, 6.3, 0, 1.6); g.translate(0, 0.19, -0.01); return g; }), 0, 0, 0); break;
    case 'ponytail': add(geo('cap', () => { const g = G.sph(0.185, 10, 8); g.scale(1, 1.1, 1.05); g.translate(0, 0.2, -0.02); return g; }), 0, 0, 0); add(geo('tail', () => { const g = G.cap(0.06, 0.3); g.translate(0, -0.15, 0); return g; }), 0, 0.4, -0.12, -0.6); break;
    case 'long': add(geo('cap', () => { const g = G.sph(0.185, 10, 8); g.scale(1, 1.1, 1.05); g.translate(0, 0.2, -0.02); return g; }), 0, 0, 0); add(geo('longback', () => G.box(0.34, 0.46, 0.12)), 0, 0.02, -0.12); for (const s of [-1, 1]) add(geo('longside', () => G.box(0.06, 0.36, 0.14)), s * 0.16, 0.05, -0.02); break;
    case 'fade': add(geo('fade', () => { const g = G.sph(0.178, 10, 8, 0, 6.3, 0, 1.2); g.translate(0, 0.19, 0); return g; }), 0, 0.03, 0); add(geo('fadeTop', () => G.box(0.22, 0.08, 0.26)), 0, 0.33, 0.01); break;
    case 'buzz': add(geo('buzz', () => { const g = G.sph(0.176, 10, 8, 0, 6.3, 0, 1.3); g.translate(0, 0.18, 0); return g; }), 0, 0.01, 0); break;
    case 'short': add(geo('short', () => { const g = G.sph(0.182, 10, 8, 0, 6.3, 0, 1.5); g.translate(0, 0.19, -0.01); return g; }), 0, 0.02, 0); break;
    case 'pompadour': add(geo('short', () => { const g = G.sph(0.182, 10, 8, 0, 6.3, 0, 1.5); g.translate(0, 0.19, -0.01); return g; }), 0, 0.02, 0); add(geo('pomp', () => G.cap(0.08, 0.12)), 0, 0.36, 0.06, 1.3); break;
    case 'spiky': for (let i = 0; i < 7; i++) { const m = add(geo('spike', () => G.cyl(0, 0.06, 0.16, 4)), Math.cos(i) * 0.09, 0.36, Math.sin(i * 1.7) * 0.08 - 0.02); m.rotation.z = Math.cos(i) * 0.5; } add(geo('short', () => { const g = G.sph(0.182, 10, 8, 0, 6.3, 0, 1.5); g.translate(0, 0.19, -0.01); return g; }), 0, 0.02, 0); break;
    case 'windswept': add(geo('short', () => { const g = G.sph(0.182, 10, 8, 0, 6.3, 0, 1.5); g.translate(0, 0.19, -0.01); return g; }), 0, 0.02, 0); for (let i = 0; i < 4; i++) { const m = add(geo('sweep', () => G.box(0.06, 0.04, 0.22)), -0.1 + i * 0.07, 0.33, -0.14); m.rotation.x = 0.5; } break;
    case 'dreads': case 'locs': case 'twists': case 'braids': {
      const n = o.hairStyle === 'braids' ? 10 : 12, len = o.hairStyle === 'twists' ? 0.14 : o.hairStyle === 'braids' ? 0.36 : 0.24;
      add(geo('short', () => { const g = G.sph(0.182, 10, 8, 0, 6.3, 0, 1.5); g.translate(0, 0.19, -0.01); return g; }), 0, 0.02, 0);
      for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 1.6 - 0.8 + Math.PI; const m = part(geo('lock' + len, () => { const g = G.cap(0.03, len); g.translate(0, -len / 2, 0); return g; }), c, { rough: 0.9 }); m.position.set(Math.sin(a) * 0.16, 0.3, Math.cos(a) * 0.16); m.rotation.set(Math.cos(a) * 0.6, 0, -Math.sin(a) * 0.6); head.add(m); if (o.tips) { const t = part(geo('tip', () => G.sph(0.035, 5, 4)), o.tips); t.position.y = -len - 0.02; m.add(t); } }
      break;
    }
    case 'bun': add(geo('short', () => { const g = G.sph(0.182, 10, 8, 0, 6.3, 0, 1.5); g.translate(0, 0.19, -0.01); return g; }), 0, 0.02, 0); add(geo('bun', () => G.sph(0.09, 8, 6)), 0, 0.38, -0.08); break;
    case 'wig': add(geo('wig', () => { const g = G.sph(0.19, 10, 8); g.scale(1.05, 1.05, 1.1); g.translate(0, 0.2, -0.02); return g; }), 0, 0, 0); for (const s of [-1, 1]) add(geo('wigroll', () => { const g = G.cyl(0.05, 0.05, 0.12, 8); g.rotateX(Math.PI / 2); return g; }), s * 0.18, 0.12, -0.02); add(geo('wigtail', () => G.cap(0.035, 0.14)), 0, 0.1, -0.2); break;
    case 'beard': add(geo('buzz', () => { const g = G.sph(0.176, 10, 8, 0, 6.3, 0, 1.3); g.translate(0, 0.18, 0); return g; }), 0, 0.01, 0); add(geo('beardM', () => { const g = G.sph(0.15, 8, 6); g.scale(1, 1.2, 0.7); return g; }), 0, 0.05, 0.08); break;
    case 'bald': default: break;
  }
}
function buildHeadgear(head, o) {
  if (!o.hat) return; const c = o.hatCol || 0x333333, add = (g, x, y, z, extra) => { const m = part(g, c, extra); m.position.set(x, y, z); head.add(m); return m; };
  switch (o.hat) {
    case 'cap': add(geo('capTop', () => { const g = G.sph(0.19, 10, 6, 0, 6.3, 0, 1.4); g.translate(0, 0.2, 0); return g; }), 0, 0.02, 0); add(geo('brim', () => G.box(0.3, 0.025, 0.16)), 0, 0.27, 0.17); break;
    case 'helmet': add(geo('helm', () => { const g = G.sph(0.21, 10, 8, 0, 6.3, 0, 1.6); g.translate(0, 0.19, 0); return g; }), 0, 0.02, 0, { rough: 0.5 }); break;
    case 'beanie': add(geo('beanie', () => { const g = G.sph(0.195, 10, 8, 0, 6.3, 0, 1.45); g.translate(0, 0.21, 0); return g; }), 0, 0.01, 0); add(geo('pom', () => G.sph(0.06, 6, 5)), 0, 0.42, 0); break;
    case 'bunny': add(geo('beanie', () => { const g = G.sph(0.195, 10, 8, 0, 6.3, 0, 1.45); g.translate(0, 0.21, 0); return g; }), 0, 0.01, 0); for (const s of [-1, 1]) add(geo('ear', () => { const g = G.cap(0.04, 0.2); g.translate(0, 0.12, 0); return g; }), s * 0.08, 0.38, -0.02).rotation.z = -s * 0.2; break;
    case 'ears': for (const s of [-1, 1]) add(geo('cone', () => G.cyl(0, 0.07, 0.14, 4)), s * 0.12, 0.38, 0).rotation.z = -s * 0.3; break;
    case 'wrap': add(geo('wrapH', () => { const g = G.sph(0.2, 10, 8); g.scale(1, 0.9, 1); g.translate(0, 0.2, 0); return g; }), 0, 0, 0); break;
    case 'spacehelm': add(geo('space', () => G.sph(0.27, 14, 10)), 0, 0.17, 0, { opacity: 0.35, rough: 0.1 }); break;
    case 'knighthelm': add(geo('khelm', () => { const g = G.cyl(0.2, 0.2, 0.36, 10); g.translate(0, 0.18, 0); return g; }), 0, 0.02, 0, { metal: 0.6, rough: 0.35 }); add(geo('visor', () => G.box(0.2, 0.03, 0.02)), 0, 0.2, 0.2, { emissive: 0x111111 }); break;
    case 'taco': { const t = add(geo('tacoShell', () => { const g = G.cyl(0.32, 0.32, 0.16, 16, 1); g.rotateZ(Math.PI / 2); return g; }), 0, 0.42, 0); add(geo('lettuce', () => G.box(0.1, 0.1, 0.5)), 0, 0.55, 0, {}).material = getMat(0x5fc24a); break; }
    case 'antlers': for (const s of [-1, 1]) { const a = add(geo('antler', () => G.cyl(0.02, 0.03, 0.3, 5)), s * 0.14, 0.42, 0); a.rotation.z = -s * 0.6; const b = add(geo('antler2', () => G.cyl(0.015, 0.02, 0.14, 5)), s * 0.24, 0.5, 0.05); b.rotation.z = s * 0.4; } break;
    case 'tophat': add(geo('top', () => G.cyl(0.14, 0.14, 0.26, 12)), 0, 0.46, 0); add(geo('topBrim', () => G.cyl(0.24, 0.24, 0.02, 12)), 0, 0.34, 0); break;
    case 'pumpkin': add(geo('pumpkin', () => { const g = G.sph(0.24, 10, 8); g.scale(1.1, 0.95, 1.1); g.translate(0, 0.18, 0); return g; }), 0, 0, 0); add(geo('stem', () => G.cyl(0.02, 0.03, 0.08)), 0, 0.44, 0).material = getMat(0x3a6a2a); add(geo('pface', () => G.box(0.2, 0.08, 0.01)), 0, 0.17, 0.25, { emissive: 0xffc020, ei: 2 }); break;
    case 'gasmask': add(geo('mask', () => G.box(0.22, 0.14, 0.12)), 0, 0.12, 0.13, { rough: 0.5 }); for (const s of [-1, 1]) add(geo('filter', () => G.cyl(0.04, 0.04, 0.06, 8)), s * 0.1, 0.08, 0.2).rotation.x = Math.PI / 2; break;
    case 'crown': for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; add(geo('spikeC', () => G.cyl(0, 0.04, 0.12, 4)), Math.cos(a) * 0.15, 0.4, Math.sin(a) * 0.15, { emissive: c, ei: 0.6, metal: 0.6 }); } add(geo('crownBand', () => G.cyl(0.17, 0.17, 0.05, 12)), 0, 0.34, 0, { emissive: c, ei: 0.4, metal: 0.6 }); break;
    case 'santa': add(geo('santa', () => { const g = G.cyl(0.02, 0.19, 0.3, 10); g.translate(0, 0.15, 0); return g; }), 0, 0.3, -0.02).rotation.x = -0.3; add(geo('santaTrim', () => G.cyl(0.2, 0.2, 0.06, 12)), 0, 0.3, 0).material = getMat(0xffffff); break;
    case 'aviator': add(geo('helm', () => { const g = G.sph(0.21, 10, 8, 0, 6.3, 0, 1.6); g.translate(0, 0.19, 0); return g; }), 0, 0.02, 0); break;
    case 'hood': add(geo('hoodUp', () => { const g = G.sph(0.23, 10, 8, 0, 6.3, 0, 1.9); g.translate(0, 0.17, -0.03); return g; }), 0, 0, 0); break;
    case 'tricorn': add(geo('tri', () => G.cyl(0.26, 0.26, 0.1, 3)), 0, 0.36, 0); break;
    case 'primordial': for (let i = 0; i < 3; i++) { const a = -0.6 + i * 0.6; add(geo('pcrown', () => G.cyl(0, 0.05, 0.3, 4)), Math.sin(a) * 0.12, 0.45, -0.02, { emissive: c, ei: 1.2 }).rotation.z = -a * 0.6; } break;
  }
}
function setBack(R, b) {
  R.back.clear(); if (!b || !b.kind) return;
  const c = b.col ?? 0x6a5a3a, g = R.back, add = (geo_, x, y, z, o) => { const m = part(geo_, c, o); m.position.set(x, y, z); g.add(m); return m; };
  const glow = b.glow ? { emissive: b.glow, ei: 0.8 } : {};
  switch (b.kind) {
    case 'pack': add(geo('pack', () => G.box(0.36, 0.42, 0.18)), 0, -0.05, -0.08, glow); add(geo('packTop', () => G.box(0.3, 0.1, 0.16)), 0, 0.18, -0.08); break;
    case 'cape': { const m = add(geo('cape', () => { const g = G.box(0.5, 0.95, 0.03); g.translate(0, -0.42, 0); return g; }), 0, 0.2, -0.02); R.cape = m; break; }
    case 'wings': for (const s of [-1, 1]) { const w = add(geo('wing', () => { const g = G.box(0.6, 0.3, 0.02); g.translate(0.3, 0, 0); return g; }), s * 0.05, 0.05, -0.06, { emissive: c, ei: 0.5, opacity: 0.85 }); w.rotation.set(0, s > 0 ? -0.3 : Math.PI + 0.3, s * 0.35); } break;
    case 'jet': for (const s of [-1, 1]) add(geo('jetT', () => G.cyl(0.08, 0.06, 0.4, 8)), s * 0.1, -0.05, -0.1, { metal: 0.6, rough: 0.3 }); break;
    case 'quiver': add(geo('quiver', () => G.cyl(0.08, 0.08, 0.55, 8)), 0.08, 0.02, -0.08).rotation.z = 0.5; break;
    case 'orb': case 'orbs': { const n = b.kind === 'orbs' ? 3 : 1; for (let i = 0; i < n; i++) { const m = add(geo('orb', () => G.sph(0.1, 10, 8)), (i - (n - 1) / 2) * 0.25, 0.1 + (i % 2) * 0.12, -0.25, { emissive: c, ei: 1.6 }); m.userData.float = i; } R.orbs = g; break; }
    case 'crest': add(geo('crest', () => G.cyl(0.2, 0.2, 0.04, 6)), 0, 0, -0.06, { emissive: c, ei: 0.6, metal: 0.5 }).rotation.x = Math.PI / 2; break;
    case 'lantern': add(geo('lantern', () => G.box(0.16, 0.22, 0.16)), 0, 0.45, -0.3, { emissive: 0xff9a2a, ei: 1.5 }); break;
    case 'pumpkin': add(geo('miniP', () => { const g = G.sph(0.14, 8, 6); g.scale(1.1, 0.9, 1.1); return g; }), 0.25, 0.4, -0.3, { emissive: 0xff6a00, ei: 0.4 }); break;
    case 'globe': add(geo('globe', () => G.sph(0.2, 12, 8)), 0, 0.05, -0.14, { opacity: 0.5, rough: 0.1 }); add(geo('globeBase', () => G.cyl(0.16, 0.18, 0.08, 10)), 0, -0.17, -0.14).material = getMat(0x6a4a2a); break;
    case 'gift': add(geo('gift', () => G.box(0.34, 0.34, 0.24)), 0, -0.02, -0.1); add(geo('ribbon', () => G.box(0.36, 0.06, 0.26)), 0, -0.02, -0.1).material = getMat(0xffd24a); break;
  }
}
// Glider model
function buildGlider(item) { // canopy with a keel, struts, a hand bar and colour panels; wings flex in flight
  const g = new THREE.Group(), c = item?.col ?? 0xffb020, kind = item?.kind || 'wing', c2 = new THREE.Color(c).lerp(new THREE.Color(0xffffff), 0.55).getHex();
  const mesh = (geo_, hex, o = {}) => { const m = new THREE.Mesh(geo_, getMat(hex, o)); m.castShadow = true; return m; };
  const wing = (side, span, chord, hex, hex2) => {
    const sh = new THREE.Shape(); sh.moveTo(0, 0.4); sh.lineTo(span, -chord * 0.35); sh.lineTo(span * 0.92, -chord * 0.62); sh.lineTo(0, -chord * 0.7);
    const geo_ = new THREE.ShapeGeometry(sh); geo_.rotateX(-Math.PI / 2); const m = new THREE.Mesh(geo_, getMat(hex, { opacity: 0.98 })); m.material.side = THREE.DoubleSide; m.castShadow = true;
    const pv = new THREE.Group(); pv.add(m); const stripe = new THREE.Mesh(new THREE.ShapeGeometry((() => { const s2 = new THREE.Shape(); s2.moveTo(span * 0.35, -chord * 0.1); s2.lineTo(span * 0.55, -chord * 0.2); s2.lineTo(span * 0.55, -chord * 0.45); s2.lineTo(span * 0.35, -chord * 0.42); return s2; })()).rotateX(-Math.PI / 2).translate(0, 0.01, 0), getMat(hex2)); stripe.material.side = THREE.DoubleSide; pv.add(stripe);
    pv.scale.x = side; pv.position.set(0, 2.45, 0.2); pv.userData.wing = side; return pv;
  };
  if (kind === 'sail' || kind === 'kite') { const s = mesh(new THREE.CylinderGeometry(2.2, 2.2, 0.06, 18, 1, false, 0, Math.PI), c); s.rotation.set(0, Math.PI / 2, Math.PI / 2 - 0.25); s.position.y = 2.6; s.scale.set(1, 1, 0.45); s.material.side = THREE.DoubleSide; g.add(s); for (let i = 0; i < 3; i++) { const st = mesh(new THREE.BoxGeometry(0.06, 0.07, 1.8), i % 2 ? c2 : c); st.position.set(-1.5 + i * 1.5, 2.65 + (i === 1 ? 0.5 : 0), 0); g.add(st); } }
  else if (kind === 'bat') { g.add(wing(1, 2.4, 1.6, c, 0x8a2a6a), wing(-1, 2.4, 1.6, c, 0x8a2a6a)); for (const s of [-1, 1]) { const e = mesh(new THREE.ConeGeometry(0.15, 0.4, 4), c); e.position.set(s * 0.25, 2.75, 0.6); g.add(e); } }
  else if (kind === 'snowflake') { for (let i = 0; i < 3; i++) { const b = mesh(new THREE.BoxGeometry(4.2, 0.05, 0.32), c, { emissive: 0x9ff3ff, ei: 0.35 }); b.position.y = 2.5; b.rotation.y = i * Math.PI / 3; g.add(b); for (const s of [-1, 1]) { const tip = mesh(new THREE.OctahedronGeometry(0.22, 0), 0xffffff); tip.position.set(Math.cos(i * Math.PI / 3) * 2 * s, 2.5, -Math.sin(i * Math.PI / 3) * 2 * s); g.add(tip); } } }
  else if (kind === 'sleigh') { const body = mesh(new THREE.BoxGeometry(1.6, 0.55, 2.2), c); body.position.y = 2.6; g.add(body); const run = mesh(new THREE.TorusGeometry(1.1, 0.06, 6, 16, Math.PI), 0xffd24a); run.rotation.set(0, Math.PI / 2, Math.PI); run.position.set(0.7, 2.3, 0); g.add(run); const run2 = run.clone(); run2.position.x = -0.7; g.add(run2); }
  else g.add(wing(1, 2.3, 1.8, c, c2), wing(-1, 2.3, 1.8, c, c2));
  const keel = mesh(new THREE.BoxGeometry(0.12, 0.12, 1.9), 0x2a2d33); keel.position.set(0, 2.48, -0.25); g.add(keel);
  const bar = mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.9, 6), 0x2a2d33); bar.rotation.z = Math.PI / 2; bar.position.set(0, 2.05, 0.05); g.add(bar);
  for (const s of [-1, 1]) { const st = mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.55, 5), 0x3a3d44); st.position.set(s * 0.32, 2.27, 0.05); st.rotation.z = s * 0.45; g.add(st); }
  return g;
}
// Weapon models (shared by hands and floor pickups)
function buildWeaponModel(w, rarity, wrap) {
  const g = new THREE.Group(), body = wrap && wrap.col != null ? wrap.col : (w.tint || 0x2a2d33), rc = RARITY[rarity]?.hex || 0xaaaaaa;
  const bodyMat = { metal: 0.5, rough: 0.45, emissive: wrap && wrap.glow ? wrap.col : 0, ei: wrap?.glow || 0 };
  const m = (geo_, x, y, z, hex = body, o = bodyMat) => { const mm = part(geo_, hex, o); mm.position.set(x, y, z); g.add(mm); return mm; };
  switch (w.cat) {
    case 'ar': m(geo('wAR', () => G.box(0.08, 0.13, 0.7)), 0, 0, 0.15); m(geo('wBarrel', () => G.box(0.04, 0.04, 0.3)), 0, 0.03, 0.62); m(geo('wMag', () => G.box(0.06, 0.18, 0.08)), 0, -0.13, 0.15); m(geo('wStock', () => G.box(0.06, 0.12, 0.22)), 0, -0.02, -0.28); m(geo('wStripe', () => G.box(0.082, 0.03, 0.4)), 0, 0.05, 0.15, rc, { emissive: rc, ei: 0.3 }); if (w.scope) m(geo('wScope', () => G.cyl(0.035, 0.035, 0.22, 8)), 0, 0.11, 0.15).rotation.x = Math.PI / 2; break;
    case 'smg': m(geo('wSMG', () => G.box(0.08, 0.12, 0.45)), 0, 0, 0.12); m(geo('wBarrelS', () => G.box(0.04, 0.04, 0.16)), 0, 0.02, 0.42); m(geo('wMagS', () => G.box(0.05, 0.2, 0.06)), 0, -0.14, 0.18); m(geo('wStripeS', () => G.box(0.082, 0.03, 0.3)), 0, 0.05, 0.12, rc, { emissive: rc, ei: 0.3 }); break;
    case 'shotgun': m(geo('wSG', () => G.box(0.1, 0.12, 0.75)), 0, 0, 0.15); m(geo('wPump', () => G.box(0.11, 0.08, 0.2)), 0, -0.08, 0.35, 0x5a3a22, {}); m(geo('wStripeG', () => G.box(0.102, 0.03, 0.3)), 0, 0.05, 0, rc, { emissive: rc, ei: 0.3 }); break;
    case 'sniper': m(geo('wSN', () => G.box(0.08, 0.12, 1.0)), 0, 0, 0.2); m(geo('wSNb', () => G.box(0.04, 0.04, 0.4)), 0, 0.02, 0.85); m(geo('wScope2', () => G.cyl(0.045, 0.045, 0.34, 8)), 0, 0.13, 0.15).rotation.x = Math.PI / 2; m(geo('wStripeN', () => G.box(0.082, 0.03, 0.5)), 0, 0.05, 0.2, rc, { emissive: rc, ei: 0.3 }); break;
    case 'pistol': m(geo('wP', () => G.box(0.06, 0.1, 0.28)), 0, 0.02, 0.1); m(geo('wPg', () => G.box(0.05, 0.14, 0.07)), 0, -0.08, 0.0); m(geo('wPs', () => G.box(0.062, 0.025, 0.2)), 0, 0.06, 0.1, rc, { emissive: rc, ei: 0.3 }); break;
    case 'special': { const p = w.proj?.kind;
      if (p === 'bolt' || p === 'hexbolt' || p === 'star') { m(geo('wXB', () => G.box(0.08, 0.1, 0.6)), 0, 0, 0.15); m(geo('wXBl', () => G.box(0.7, 0.04, 0.05)), 0, 0.02, 0.4, rc, { emissive: rc, ei: 0.4 }); }
      else { m(geo('wLau', () => G.cyl(0.11, 0.11, 0.9, 10)), 0, 0.04, 0.2).rotation.x = Math.PI / 2; m(geo('wLauR', () => G.cyl(0.12, 0.12, 0.06, 10)), 0, 0.04, 0.62, rc, { emissive: rc, ei: 0.5 }).rotation.x = Math.PI / 2; }
      break; }
    case 'melee': {
      if (w.tool) { m(geo('tHandle', () => G.cyl(0.025, 0.025, 0.7)), 0, 0, 0.25, 0x6a4a2a, {}).rotation.x = Math.PI / 2; m(geo('tHead', () => G.box(0.42, 0.07, 0.07)), 0, 0, 0.58, wrap && wrap.col != null ? wrap.col : 0x8a96a2, bodyMat).rotation.y = Math.PI / 2; }
      else if (w.id === 'hammer') { m(geo('hHandle', () => G.cyl(0.03, 0.03, 0.8)), 0, 0, 0.3).rotation.x = Math.PI / 2; m(geo('hHead', () => G.box(0.18, 0.18, 0.32)), 0, 0, 0.7, rc, {}); }
      else { m(geo('blade', () => G.box(0.02, 0.06, 0.55)), 0, 0, 0.32, w.id === 'eblade' ? 0x3af0ff : 0xc8d0d8, w.id === 'eblade' ? { emissive: 0x3af0ff, ei: 1.5 } : { metal: 0.8, rough: 0.2 }); m(geo('hilt', () => G.box(0.05, 0.05, 0.14)), 0, 0, 0, 0x222222, {}); }
      break; }
  }
  return g;
}

// ---------------------------------------------------------------------------
// Procedural animation
// state: idle | run | sprint | crouch | air | glide | fall | swim | downed | drive | emote
// ---------------------------------------------------------------------------
// state: idle | run | sprint | crouch | air | glide | fall | swim | downed | drive | emote
// s: { speed, state, crouch, slide, aim, pitch, kick, swing, building, vy, turn }
function animateRig(R, s, dt) {
  const A = R.anim; A.t += dt; const t = A.t, sp = s.speed || 0, st = s.state;
  if (st === 'emote' && A.emote) return animateEmote(R, A.emote, t - A.emoteT0, dt);
  // --- locomotion phase: one stride per ~1.7 m running, 2.4 m sprinting, so feet never slide
  const grounded = st === 'idle' || st === 'run' || st === 'sprint' || st === 'crouch';
  const stride = st === 'sprint' ? 2.5 : st === 'crouch' || s.crouch ? 1.15 : sp < 4 ? 1.25 : 1.75;
  if (grounded) A.phase = (A.phase || 0) + dt * sp / stride * Math.PI;
  const walkW = smooth(0.2, 3.2, sp), runW = smooth(3.5, 7.5, sp), sprW = st === 'sprint' ? 1 : 0;
  A.spr = lerp(A.spr || 0, sprW, Math.min(1, dt * 6));
  A.cr = lerp(A.cr || 0, (s.crouch || st === 'crouch') ? 1 : 0, Math.min(1, dt * 10));
  // acceleration lean
  const acc = (sp - (A.lastSp ?? sp)) / Math.max(dt, 1e-3); A.lastSp = sp; A.accL = lerp(A.accL || 0, clamp(acc / 30, -0.4, 0.6), Math.min(1, dt * 5));
  // jump / landing detection
  const air = st === 'air';
  if (air && !A.wasAir) { A.takeT = 0.16; A.vyMin = 0; }
  if (air) A.vyMin = Math.min(A.vyMin || 0, s.vy || 0);
  if (!air && A.wasAir && grounded) { A.landT = 0.26; A.landK = clamp(-(A.vyMin || 0) / 18, 0.35, 1); }
  A.wasAir = air; if (A.takeT > 0) A.takeT -= dt; if (A.landT > 0) A.landT -= dt;
  let armL = [0.08, 0, 0.12], armR = [0.08, 0, -0.12], elL = -0.18, elR = -0.18, legL = 0, legR = 0, knL = 0.06, knR = 0.06, footL = 0, footR = 0;
  let hipY = 1.0, hipX = 0, hipYaw = 0, hipRoll = 0, torsoX = 0, torsoY = 0, torsoZ = 0, rootRot = 0, headX = 0, headY = 0, breathe = 0;
  const ph = A.phase || 0, sw = Math.sin(ph), cs = Math.cos(ph);
  if (grounded) {
    // idle: weight shifts from foot to foot, breathing, a glance around now and then
    const idleW = 1 - walkW; const shift = Math.sin(t * 0.7) * 0.5 + Math.sin(t * 0.23) * 0.5;
    hipX += shift * 0.025 * idleW; hipRoll += shift * 0.04 * idleW; torsoZ -= shift * 0.03 * idleW; legL += shift * 0.03 * idleW; legR -= shift * 0.03 * idleW;
    knL += Math.max(0, -shift) * 0.08 * idleW; knR += Math.max(0, shift) * 0.08 * idleW; breathe = Math.sin(t * 2.1) * 0.012 * idleW; headY = Math.sin(t * 0.31) * 0.18 * idleW;
    armL = [0.06 + Math.sin(t * 2.1) * 0.02 * idleW, 0, 0.12]; armR = [0.06 + Math.sin(t * 2.1 + 0.4) * 0.02 * idleW, 0, -0.12];
    // walk / run / sprint cycle
    const amp = lerp(0.42, 0.72, runW) + 0.2 * A.spr, k = walkW;
    legL += sw * amp * k; legR -= sw * amp * k;
    knL += (Math.max(0, -cs) * lerp(0.6, 1.3, runW) + Math.max(0, sw) * 0.25 + 0.06 * runW) * k;
    knR += (Math.max(0, cs) * lerp(0.6, 1.3, runW) + Math.max(0, -sw) * 0.25 + 0.06 * runW) * k;
    const armAmp = lerp(0.35, 0.85, runW) + 0.25 * A.spr;
    armL[0] -= sw * armAmp * k; armR[0] += sw * armAmp * k; elL = lerp(-0.18, -lerp(0.35, 1.25, runW) - 0.2 * A.spr, k); elR = elL;
    armL[2] += 0.06 * runW; armR[2] -= 0.06 * runW;
    hipY -= Math.abs(cs) * lerp(0.025, 0.06, runW) * k - 0.015 * runW * k; hipYaw = -sw * 0.1 * k; torsoY = sw * lerp(0.08, 0.22, runW) * k;
    torsoX = (0.03 + 0.1 * runW + 0.14 * A.spr) * k + A.accL * 0.5 * k; headX = -torsoX * 0.6;
    footL = (Math.max(0, sw) * 0.3 - Math.max(0, -cs) * 0.25) * k; footR = (Math.max(0, -sw) * 0.3 - Math.max(0, cs) * 0.25) * k;
    // crouch lowers the centre of gravity
    const c = A.cr; hipY -= 0.3 * c; legL += 0.95 * c; legR += 0.75 * c; knL += 1.55 * c; knR += 1.35 * c; torsoX += 0.32 * c;
    // landing squash (anticipation on take-off is handled in the air branch)
    if (A.landT > 0) { const q = Math.sin(A.landT / 0.26 * Math.PI) * A.landK; hipY -= 0.2 * q; knL += 0.85 * q; knR += 0.85 * q; legL += 0.45 * q; legR += 0.45 * q; torsoX += 0.25 * q; armL[2] += 0.4 * q; armR[2] -= 0.4 * q; elL -= 0.3 * q; elR -= 0.3 * q; }
  } else if (air) {
    const up = clamp((s.vy || 0) / 10, -1, 1);
    if (A.takeT > 0) { const q = A.takeT / 0.16; legL = 0.35 + 0.3 * q; legR = 0.1 + 0.3 * q; knL = 0.6 + 0.6 * q; knR = 0.3 + 0.5 * q; armL = [-0.9, 0, 0.3]; armR = [-0.9, 0, -0.3]; hipY = 1 - 0.12 * q; }
    else { legL = lerp(0.25, 0.6, up * 0.5 + 0.5); legR = lerp(-0.15, -0.3, up * 0.5 + 0.5); knL = lerp(0.35, 1.0, up * 0.5 + 0.5); knR = lerp(0.3, 0.6, up * 0.5 + 0.5);
      armL = [lerp(-0.6, -1.4, up * 0.5 + 0.5), 0, lerp(0.9, 0.4, up * 0.5 + 0.5)]; armR = [lerp(-0.6, -1.4, up * 0.5 + 0.5), 0, -lerp(0.9, 0.4, up * 0.5 + 0.5)]; }
    elL = elR = -0.55; torsoX = 0.08 - up * 0.08; footL = 0.3; footR = 0.2;
  } else if (st === 'fall') { // skydiving: belly down, spread out, steering with the arms
    const turn = clamp(s.turn || 0, -2, 2);
    rootRot = 1.25; legL = 0.25; legR = -0.05 + Math.sin(t * 9) * 0.06; knL = 0.6; knR = 0.35; armL = [-0.35, 0, 1.35 + turn * 0.15]; armR = [-0.35, 0, -1.35 + turn * 0.15]; elL = elR = -0.4; headX = -0.9; hipRoll = turn * 0.2;
  } else if (st === 'glide') { // hanging from the glider handles, legs dangling, leaning into turns
    const turn = clamp(s.turn || 0, -2, 2), g = clamp(s.glideT ?? 1, 0, 1);
    armL = [lerp(-1.8, -3.0, g), 0, 0.18]; armR = [lerp(-1.8, -3.0, g), 0, -0.18]; elL = elR = -0.15;
    legL = 0.15 + Math.sin(t * 2.2) * 0.12; legR = 0.05 - Math.sin(t * 2.2) * 0.12; knL = 0.35 + Math.sin(t * 2.2 + 1) * 0.1; knR = 0.25; torsoX = 0.1; hipRoll = -turn * 0.18; headX = 0.25;
  } else if (st === 'swim') { const sw2 = Math.sin(t * 5); rootRot = 1.15; armL = [-2.6 + sw2 * 1.1, 0, 0.3]; armR = [-2.6 - sw2 * 1.1, 0, -0.3]; elL = elR = -0.3; legL = sw2 * 0.35; legR = -sw2 * 0.35; knL = knR = 0.25; hipY = 0.6; headX = -0.7; }
  else if (st === 'downed') { rootRot = 1.4; hipY = 0.35; armL = [-2.2 + Math.sin(t * 3) * 0.3, 0, 0.2]; armR = [-2.2 - Math.sin(t * 3) * 0.3, 0, -0.2]; legL = 0.2; legR = -0.1; knL = knR = 0.4; headX = -0.9; }
  else if (st === 'drive') { legL = legR = 1.4; knL = knR = 1.4; armL = [-1.2, 0, 0.1]; armR = [-1.2, 0, -0.1]; elL = elR = -0.4; hipY = 0.7; }
  if (s.slide) { hipY = 0.45; legL = 1.3; legR = 0.6; knL = 0.2; knR = 1.4; torsoX = -0.45; armL = [-0.7, 0, 0.9]; armR = [-0.5, 0, -0.6]; footL = 0.6; }
  // upper body follows the held item (legs keep running underneath)
  if (s.aim && !['fall', 'glide', 'swim', 'downed', 'drive'].includes(st)) {
    const p = clamp(s.pitch || 0, -1.2, 1.2);
    if (s.aim === 'melee') { const w = s.swing || 0; const wind = w < 0.3 ? w / 0.3 : 1 - (w - 0.3) / 0.7; armR = [-1.3 - wind * 1.5 + p, 0.3, -0.25 + wind * 0.45]; elR = -0.5 + wind * 0.4; armL = [-0.6, 0, 0.3]; elL = -0.9; torsoY = -0.35 * wind + 0.15 * (1 - wind); }
    else if (s.aim === 'cast') { armR = [-1.57 - p, 0, -0.05]; elR = -0.05; armL = [-0.35 + sw * 0.2, 0, 0.25]; elL = -0.6; torsoY = 0.15; }
    else if (s.aim === 'heal') { armR = [-1.0, 0, -0.3]; elR = -1.45 + Math.sin(t * 8) * 0.1; armL = [-1.0, 0, 0.3]; elL = -1.45; }
    else { const kick = s.kick || 0; armR = [-1.5 - p + kick * 0.3, 0, -0.1]; elR = -0.15 - kick * 0.1; armL = [-1.35 - p + kick * 0.3, 0.6, 0.55]; elL = -0.9; torsoY = 0.14; torsoX = Math.min(torsoX, 0.12); }
    headX = -p * 0.45;
  }
  if (s.building) { armR = [-0.95, 0, -0.2]; elR = -0.8; armL = [-0.95, 0, 0.2]; elL = -0.8; }
  // smoothing: joints ease toward their targets (fast enough to stay responsive, slow enough to never snap)
  const k = 1 - Math.pow(0.00003, dt), kh = 1 - Math.pow(0.0005, dt);
  const sm = (obj, prop, v, kk = k) => { obj[prop] += (v - obj[prop]) * kk; };
  const [aL, aR] = R.arms, [lL, lR] = R.legs;
  sm(aL.sh.rotation, 'x', armL[0]); sm(aL.sh.rotation, 'y', armL[1]); sm(aL.sh.rotation, 'z', armL[2]); sm(aL.el.rotation, 'x', elL);
  sm(aR.sh.rotation, 'x', armR[0]); sm(aR.sh.rotation, 'y', armR[1]); sm(aR.sh.rotation, 'z', armR[2]); sm(aR.el.rotation, 'x', elR);
  sm(lL.hp.rotation, 'x', -legL); sm(lR.hp.rotation, 'x', -legR); sm(lL.kn.rotation, 'x', knL); sm(lR.kn.rotation, 'x', knR);
  // feet stay roughly level with the ground through the stride
  sm(lL.ft.rotation, 'x', (legL - knL) * 0.75 + footL); sm(lR.ft.rotation, 'x', (legR - knR) * 0.75 + footR);
  sm(R.hips.position, 'y', hipY, kh); sm(R.hips.position, 'x', hipX, kh); sm(R.hips.rotation, 'y', hipYaw); sm(R.hips.rotation, 'z', hipRoll, kh);
  sm(R.torso.rotation, 'x', torsoX, kh); sm(R.torso.rotation, 'y', torsoY); sm(R.torso.rotation, 'z', torsoZ, kh);
  sm(R.head.rotation, 'x', headX, kh); sm(R.head.rotation, 'y', headY - torsoY * 0.6, kh);
  sm(R.hips.rotation, 'x', rootRot, kh);
  R.torso.scale.set(1 + breathe * 0.6, 1 + breathe, 1 + breathe);
  if (R.cape) R.cape.rotation.x = 0.15 + clamp(sp / 11, 0, 1) * 0.8 + Math.sin(t * 7 + sp) * 0.06 * (0.3 + clamp(sp / 11, 0, 1)) + (st === 'fall' || st === 'glide' ? 0.9 : 0);
  if (R.orbs) R.orbs.children.forEach((o, i) => { o.position.y = 0.1 + Math.sin(t * 2 + i * 2) * 0.08 + (i % 2) * 0.12; });
  if (R.halo) R.halo.rotation.z = t;
}
function animateEmote(R, kind, et, dt) {
  const [aL, aR] = R.arms, [lL, lR] = R.legs, s = Math.sin(et * 6), c = Math.cos(et * 6);
  const set = (aLx, aLz, eL, aRx, aRz, eR, lLx, lRx, kL, kR, hy = 1, ty = 0, tx = 0) => {
    aL.sh.rotation.set(aLx, 0, aLz); aL.el.rotation.x = eL; aR.sh.rotation.set(aRx, 0, aRz); aR.el.rotation.x = eR;
    lL.hp.rotation.x = lLx; lR.hp.rotation.x = lRx; lL.kn.rotation.x = kL; lR.kn.rotation.x = kR; R.hips.position.y = hy; R.torso.rotation.set(tx, ty, 0); R.hips.rotation.x = 0;
  };
  switch (kind) {
    case 'wave': set(0.1, 0.15, -0.1, -2.6, -0.3 + s * 0.4, -0.3, 0, 0, 0.05, 0.05); break;
    case 'bounce': set(-0.5 + s * 0.5, 0.3, -1, -0.5 - s * 0.5, -0.3, -1, 0.3, 0.3, 0.6 + Math.abs(s) * 0.3, 0.6 + Math.abs(s) * 0.3, 0.95 - Math.abs(s) * 0.12, s * 0.3); break;
    case 'flex': set(-0.2, 1.4, -1.9, -0.2, -1.4, -1.9, 0, 0, 0.1, 0.1, 1, 0, -0.1); break;
    case 'spin': set(-0.3, 1.4, 0, -0.3, -1.4, 0, 0, 0, 0.1, 0.1, 1, et * 10); break;
    case 'salute': set(0.05, 0.15, -0.1, -2.2, -0.9, -2.4, 0, 0, 0.05, 0.05); break;
    case 'jacks': { const o = Math.abs(s); set(0, 0.3 + o * 2.4, 0, 0, -0.3 - o * 2.4, 0, 0, 0, 0, 0, 1 + o * 0.15); lL.hp.rotation.z = o * 0.3; lR.hp.rotation.z = -o * 0.3; break; }
    case 'groove': set(-0.8, 0.2, -1.2 + s * 0.3, -0.8, -0.2, -1.2 - s * 0.3, s * 0.3, -s * 0.3, 0.4, 0.4, 0.95, s * 0.5); break;
    case 'laugh': set(-0.4, 0.2, -1.6, -0.4, -0.2, -1.6, 0, 0, 0.1, 0.1, 1 + Math.abs(s) * 0.03, 0, -0.3 + s * 0.08); break;
    case 'sit': set(-0.3, 0.2, -0.3, -0.3, -0.2, -0.3, -1.5, -1.5, 1.5, 1.5, 0.45); break;
    case 'robot': { const st = Math.floor(et * 3) % 4; const p = [[-1.5, 0], [0, -1.5], [-1.5, -1.5], [0, 0]][st]; set(p[0], 0.1, -1.57, p[1], -0.1, -1.57, 0, 0, 0.1, 0.1, 1, (st - 1.5) * 0.3); break; }
    case 'hover': set(-0.5, 0.8, -0.3, -0.5, -0.8, -0.3, -0.2, -0.2, 0.6, 0.6, 1.25 + s * 0.15, 0, 0.1); break;
    case 'snowman': case 'firework': set(-1.2, 0.2, -0.5, -1.2, -0.2, -0.5, 0, 0, 0.1, 0.1); break;
    default: set(0, 0.1, 0, 0, -0.1, 0, 0, 0, 0, 0);
  }
}
function outfitFor(skinId) { return (COSMETICS[skinId] || COSMETICS.recruit).outfit; }
