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
function part(g, hex, o = {}) { const m = new THREE.Mesh(g, getMat(hex, Object.assign({ rough: 0.7 }, o))); m.castShadow = true; return m; }

function buildCharacter(outfit, opt = {}) {
  const o = outfit, root = new THREE.Group(), R = {};
  const glow = o.glow ? { emissive: o.glow, ei: 0.35 } : {};
  const sparkle = o.sparkle ? { metal: 0.6, rough: 0.25 } : {};
  const topMat = Object.assign({}, sparkle);
  const sleeveless = ['tank', 'bodysuit', 'dress'].includes(o.topType) && !o.sparkle || o.topType === 'tank';
  const hips = new THREE.Group(); hips.position.y = 1.0; root.add(hips); R.hips = hips;
  // pelvis
  { const pv = part(geo('pelvis', () => G.box(0.42, 0.22, 0.26)), o.pantsType === 'bare' ? o.top : o.pants, topMat); pv.position.y = 0.02; hips.add(pv); }
  // torso
  const torso = new THREE.Group(); torso.position.y = 0.1; hips.add(torso); R.torso = torso;
  const chest = part(geo('chest', () => { const g = G.box(0.5, 0.56, 0.28); g.translate(0, 0.3, 0); return g; }), o.top, topMat); torso.add(chest);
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
  if (o.chain) { const c = acc(geo('chain', () => new THREE.TorusGeometry(0.11, 0.015, 4, 12)), o.chain, 0, 0.48, 0.15, { metal: 0.8, rough: 0.25 }); c.rotation.x = 0.2; }
  if (o.mark) acc(geo('emblem', () => G.box(0.1, 0.1, 0.01)), o.mark, 0, 0.4, 0.145, { emissive: o.mark, ei: 0.8 });
  // neck + head
  const neck = new THREE.Group(); neck.position.y = 0.6; torso.add(neck); R.neck = neck;
  { const nk = part(geo('neck', () => G.cyl(0.07, 0.08, 0.12)), o.skin); nk.position.y = 0.04; neck.add(nk); }
  const head = new THREE.Group(); head.position.y = 0.11; neck.add(head); R.head = head;
  const skull = part(geo('skull', () => { const g = G.sph(0.17, 12, 10); g.scale(1, 1.12, 1.02); g.translate(0, 0.17, 0); return g; }), o.skin); head.add(skull);
  buildHair(head, o); buildHeadgear(head, o);
  if (o.glasses) { const gl = part(geo('glasses', () => G.box(0.3, 0.07, 0.04)), o.glasses, { metal: 0.6, rough: 0.2 }); gl.position.set(0, 0.2, 0.15); head.add(gl); }
  if (o.band) { const b = part(geo('band', () => G.cyl(0.178, 0.178, 0.05, 12)), o.band); b.position.y = 0.26; head.add(b); }
  if (o.mark) { const m = part(geo('arrow', () => { const g = G.cyl(0, 0.05, 0.1, 3); g.rotateX(Math.PI); return g; }), o.mark, { emissive: o.mark, ei: 1 }); m.position.set(0, 0.29, 0.14); m.rotation.x = -0.5; head.add(m); }
  // arms
  const sleeveCol = sleeveless ? o.skin : o.top;
  const shortSleeve = ['tee', 'jersey', 'hoops'].includes(o.topType);
  R.arms = [-1, 1].map(s => {
    const sh = new THREE.Group(); sh.position.set(s * 0.32, 0.52, 0); torso.add(sh);
    const up = part(geo('uarm', () => { const g = G.cap(0.075, 0.22); g.translate(0, -0.15, 0); return g; }), sleeveCol, topMat); sh.add(up);
    if (o.topType === 'armor') { const pd = part(geo('apad', () => G.sph(0.11, 8, 6)), o.accent, { metal: 0.4, rough: 0.4 }); pd.position.y = -0.02; sh.add(pd); }
    const el = new THREE.Group(); el.position.y = -0.31; sh.add(el);
    const lo = part(geo('larm', () => { const g = G.cap(0.068, 0.2); g.translate(0, -0.13, 0); return g; }), shortSleeve || sleeveless ? o.skin : o.top, shortSleeve || sleeveless ? {} : topMat); el.add(lo);
    if (o.topType === 'band' || o.topType === 'coat') { const cuff = part(geo('cuff', () => G.cyl(0.078, 0.078, 0.06)), o.accent); cuff.position.y = -0.22; el.add(cuff); }
    const hand = part(geo('hand', () => G.sph(0.075, 8, 6)), o.gloves || o.skin); hand.position.y = -0.31; el.add(hand);
    const grip = new THREE.Group(); grip.position.y = -0.32; el.add(grip);
    return { sh, el, grip, side: s };
  });
  // legs
  const legCol = o.pantsType === 'bare' ? (o.topType === 'bodysuit' ? o.top : o.skin) : o.pants;
  const shorts = o.pantsType === 'shorts' || o.pantsType === 'skirt';
  if (o.pantsType === 'skirt') { const sk = part(geo('skirt', () => G.cyl(0.24, 0.34, 0.3, 10)), o.pants, sparkle); sk.position.y = -0.12; hips.add(sk); }
  R.legs = [-1, 1].map(s => {
    const hp = new THREE.Group(); hp.position.set(s * 0.12, -0.05, 0); hips.add(hp);
    const th = part(geo('thigh', () => { const g = G.cap(0.095, 0.26); g.translate(0, -0.2, 0); return g; }), o.pantsType === 'bare' ? legCol : o.pants, o.pantsType === 'bare' ? topMat : {}); hp.add(th);
    if (o.pantsType === 'cargo') { const pk = part(geo('cargoPk', () => G.box(0.06, 0.12, 0.12)), o.pants); pk.position.set(s * 0.1, -0.22, 0); hp.add(pk); }
    const kn = new THREE.Group(); kn.position.y = -0.42; hp.add(kn);
    const shinCol = o.socks ? o.socks : shorts ? o.skin : legCol;
    const sh = part(geo('shin', () => { const g = G.cap(0.08, 0.26); g.translate(0, -0.2, 0); return g; }), shinCol, o.pantsType === 'bare' ? topMat : {}); kn.add(sh);
    const ft = new THREE.Group(); ft.position.y = -0.44; kn.add(ft);
    if (o.shoeType === 'kneeboot') { const b = part(geo('kboot', () => { const g = G.cyl(0.095, 0.09, 0.34, 8); g.translate(0, 0.14, 0); return g; }), o.shoes, sparkle); ft.add(b); }
    if (o.shoeType === 'boot') { const b = part(geo('boot', () => { const g = G.cyl(0.09, 0.09, 0.14, 8); g.translate(0, 0.04, 0); return g; }), o.shoes); ft.add(b); }
    const shoe = part(geo(o.shoeType === 'sneaker' ? 'sneaker' : 'shoe', () => { const g = G.box(0.15, 0.1, o.shoeType === 'sneaker' ? 0.3 : 0.27); g.translate(0, -0.03, 0.05); return g; }), o.shoes); ft.add(shoe);
    if (o.shoeType === 'sneaker') { const sole = part(geo('sole', () => { const g = G.box(0.16, 0.035, 0.31); g.translate(0, -0.08, 0.05); return g; }), 0xf4f4f4); ft.add(sole); }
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
function buildGlider(item) {
  const g = new THREE.Group(), c = item?.col ?? 0xffb020, kind = item?.kind || 'wing';
  const m = (geo_, x, y, z, hex = c, o = {}) => { const mm = part(geo_, hex, o); mm.position.set(x, y, z); g.add(mm); return mm; };
  if (kind === 'sail' || kind === 'kite') { const s = m(G.box(3.2, 0.05, 1.6), 0, 2.2, 0); s.rotation.x = 0.1; if (kind === 'kite') s.rotation.y = Math.PI / 4; }
  else if (kind === 'bat') { for (const s of [-1, 1]) { const w = m(G.box(1.8, 0.05, 1.1), s * 0.9, 2.2, 0); w.rotation.z = s * 0.15; m(G.cyl(0, 0.3, 0.6, 3), s * 1.7, 2.1, 0.4, c).rotation.x = Math.PI / 2; } }
  else if (kind === 'snowflake') { for (let i = 0; i < 3; i++) { const b = m(G.box(3.4, 0.05, 0.3), 0, 2.2, 0, c, { emissive: 0x9ff3ff, ei: 0.4 }); b.rotation.y = i * Math.PI / 3; } }
  else if (kind === 'sleigh') { m(G.box(1.6, 0.5, 2.2), 0, 1.8, 0); m(G.box(1.8, 0.08, 2.6), 0, 1.5, 0, 0xffd24a); }
  else { for (const s of [-1, 1]) { const w = m(G.box(1.7, 0.06, 1.2), s * 0.85, 2.2, 0); w.rotation.z = s * 0.12; w.rotation.y = s * 0.15; } }
  for (const s of [-1, 1]) m(G.cyl(0.01, 0.01, 1.6), s * 0.6, 1.4, 0, 0x222222).rotation.z = s * 0.4;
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
function animateRig(R, s, dt) {
  const A = R.anim; A.t += dt; const t = A.t;
  const sp = s.speed || 0, st = s.state;
  let armL = [0, 0, 0], armR = [0, 0, 0], elL = 0, elR = 0, legL = 0, legR = 0, knL = 0, knR = 0, hipY = 1.0, torsoX = 0, torsoY = 0, rootY = 0, headX = 0, rootRot = 0;
  if (st === 'emote' && A.emote) return animateEmote(R, A.emote, t - A.emoteT0, dt);
  const cyc = t * (st === 'sprint' ? 11 : 8.5);
  if (st === 'run' || st === 'sprint' || st === 'crouch') {
    const amp = clamp(sp / 9, 0, 1) * (st === 'sprint' ? 0.95 : 0.7), sw = Math.sin(cyc) * amp;
    legL = sw; legR = -sw; knL = Math.max(0, -Math.cos(cyc)) * amp * 1.4 + 0.1; knR = Math.max(0, Math.cos(cyc)) * amp * 1.4 + 0.1;
    armL = [-sw * 0.8, 0, 0.08]; armR = [sw * 0.8, 0, -0.08]; elL = elR = -0.5 - amp * 0.4;
    hipY = 1.0 - Math.abs(Math.sin(cyc)) * 0.05 * amp; torsoX = st === 'sprint' ? 0.25 : 0.08;
  } else if (st === 'idle') { const b = Math.sin(t * 2) * 0.02; armL = [0.05, 0, 0.12]; armR = [0.05, 0, -0.12]; elL = elR = -0.15; torsoX = b; }
  else if (st === 'air') { legL = -0.5; legR = 0.2; knL = 0.9; knR = 0.4; armL = [-0.4, 0, 0.5]; armR = [-0.4, 0, -0.5]; elL = elR = -0.6; }
  else if (st === 'fall') { rootRot = 1.2; legL = 0.3; legR = 0.3; knL = knR = 0.5; armL = [-2.6, 0, 0.6]; armR = [-2.6, 0, -0.6]; elL = elR = -0.3; }
  else if (st === 'glide') { armL = [-3.0, 0, 0.1]; armR = [-3.0, 0, -0.1]; elL = elR = 0; legL = 0.2; legR = 0.1; knL = knR = 0.3; torsoX = 0.15; }
  else if (st === 'swim') { const sw = Math.sin(t * 6); rootRot = 1.1; armL = [-2.5 + sw, 0, 0.3]; armR = [-2.5 - sw, 0, -0.3]; legL = sw * 0.4; legR = -sw * 0.4; hipY = 0.6; }
  else if (st === 'downed') { rootRot = 1.4; hipY = 0.35; armL = [-2.2 + Math.sin(t * 3) * 0.3, 0, 0.2]; armR = [-2.2 - Math.sin(t * 3) * 0.3, 0, -0.2]; legL = 0.2; legR = -0.1; }
  else if (st === 'drive') { legL = legR = -1.4; knL = knR = 1.4; armL = [-1.2, 0, 0.1]; armR = [-1.2, 0, -0.1]; elL = elR = -0.4; hipY = 0.7; }
  if (st === 'crouch' || s.crouch) { hipY -= 0.32; legL -= 0.8; legR -= 0.8; knL += 1.3; knR += 1.3; torsoX += 0.25; }
  if (s.slide) { hipY = 0.45; legL = -1.3; legR = -0.9; knL = 0.3; knR = 1.2; torsoX = -0.4; }
  // weapon aim pose overrides arms
  if (s.aim && !['fall', 'glide', 'swim', 'downed', 'drive'].includes(st)) {
    const p = clamp(s.pitch || 0, -1.2, 1.2);
    if (s.aim === 'melee') { const sw = s.swing || 0; armR = [-1.4 - sw * 1.6 + p, 0.3, -0.2 + sw * 0.4]; elR = -0.4 + sw * 0.4; armL = [-0.6, 0, 0.3]; elL = -0.9; }
    else if (s.aim === 'cast') { armR = [-1.57 - p, 0, -0.05]; elR = 0; armL = [-0.3, 0, 0.2]; elL = -0.6; }
    else if (s.aim === 'heal') { armR = [-1.0, 0, -0.3]; elR = -1.4; armL = [-1.0, 0, 0.3]; elL = -1.4; }
    else { const kick = s.kick || 0; armR = [-1.5 - p + kick * 0.25, 0, -0.1]; elR = -0.15; armL = [-1.35 - p + kick * 0.25, 0.6, 0.55]; elL = -0.9; }
    torsoY = 0.12; headX = -p * 0.4;
  }
  if (s.building) { armR = [-0.9, 0, -0.2]; elR = -0.8; armL = [-0.9, 0, 0.2]; elL = -0.8; }
  const k = 1 - Math.pow(0.0002, dt); // smoothing
  const sm = (obj, prop, v) => { obj[prop] += (v - obj[prop]) * k; };
  const [aL, aR] = R.arms, [lL, lR] = R.legs;
  sm(aL.sh.rotation, 'x', armL[0]); sm(aL.sh.rotation, 'y', armL[1]); sm(aL.sh.rotation, 'z', armL[2]); sm(aL.el.rotation, 'x', elL);
  sm(aR.sh.rotation, 'x', armR[0]); sm(aR.sh.rotation, 'y', armR[1]); sm(aR.sh.rotation, 'z', armR[2]); sm(aR.el.rotation, 'x', elR);
  sm(lL.hp.rotation, 'x', -legL); sm(lR.hp.rotation, 'x', -legR); sm(lL.kn.rotation, 'x', knL); sm(lR.kn.rotation, 'x', knR);
  sm(lL.ft.rotation, 'x', -knL * 0.3); sm(lR.ft.rotation, 'x', -knR * 0.3);
  sm(R.hips.position, 'y', hipY); sm(R.torso.rotation, 'x', torsoX); sm(R.torso.rotation, 'y', torsoY); sm(R.head.rotation, 'x', headX);
  sm(R.hips.rotation, 'x', rootRot);
  if (R.cape) R.cape.rotation.x = 0.2 + clamp(sp / 12, 0, 1) * 0.7 + Math.sin(t * 7) * 0.05;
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
