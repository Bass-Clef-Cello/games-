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
    case 'fedora': { // black felt fedora: teardrop crown pinched at the front with a centre crease, snap brim, satin band and side bow
      const lathe = pts => new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), 40);
      const crown = geo('fedoraCrown', () => { const g = lathe([[0.001, 0.138], [0.05, 0.148], [0.1, 0.162], [0.14, 0.15], [0.158, 0.115], [0.165, 0.055], [0.166, 0.0]]); g.scale(1, 1, 1.16);
        const p = g.attributes.position; for (let i = 0; i < p.count; i++) { let x = p.getX(i), y = p.getY(i), z = p.getZ(i); const up = clamp((y - 0.05) / 0.09, 0, 1);
          if (z > 0) x *= 1 - 0.16 * up * (z / 0.19); y -= 0.026 * Math.exp(-x * x / 0.0016) * clamp((y - 0.1) / 0.05, 0, 1) * (1 - 0.4 * clamp(-z / 0.19, 0, 1)); p.setXYZ(i, x, y, z); } g.computeVertexNormals(); return g; });
      const brim = geo('fedoraBrim', () => { const g = lathe([[0.158, -0.004], [0.24, -0.006], [0.25, -0.001], [0.24, 0.005], [0.158, 0.005]]); g.scale(1, 1, 1.12);
        const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), r = Math.hypot(x, z), out = clamp((r - 0.17) / 0.09, 0, 1); p.setY(i, p.getY(i) + out * (0.03 * (x * x) / (r * r + 1e-6) - 0.022 * Math.max(0, z / (r + 1e-6)) ** 2)); } g.computeVertexNormals(); return g; });
      const band = geo('fedoraBand', () => { const g = lathe([[0.1675, 0.0], [0.1665, 0.04]]); g.scale(1, 1, 1.16); return g; });
      const H = new THREE.Group(); H.position.set(0, 0.296, -0.005); H.rotation.x = 0.06; head.add(H);
      const felt = { rough: 0.85 }, satin = { rough: 0.32 };
      H.add(part(crown, c, felt)); const b = part(brim, c, felt); H.add(b); const bd = part(band, 0x050505, satin); bd.position.y = 0.006; H.add(bd);
      const bow = part(geo('fedoraBow', () => { const g = new THREE.BoxGeometry(0.012, 0.03, 0.05); return g; }), 0x050505, satin); bow.position.set(-0.168, 0.025, -0.02); H.add(bow);
      for (const ch of H.children) ch.castShadow = true; break;
    }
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
      else if (w.id === 'frostcleaver') { m(geo('fcHandle', () => G.cyl(0.03, 0.035, 1.1)), 0, 0, 0.35, 0x4a3420, {}).rotation.x = Math.PI / 2; for (const s of [-1, 1]) { const h = m(geo('fcHead', () => { const g = new THREE.CylinderGeometry(0.26, 0.26, 0.03, 12, 1, false, -0.9, 1.8); g.rotateX(Math.PI / 2); g.rotateY(Math.PI / 2); return g; }), s * 0.02, 0, 0.82, 0xb8c4cc, { metal: 0.85, rough: 0.25 }); h.rotation.z = s > 0 ? 0 : Math.PI; } m(geo('fcEdge', () => G.box(0.012, 0.5, 0.04)), 0, 0, 0.82, 0x9fe8ff, { emissive: 0x6ad8ff, ei: 1.2 }); m(geo('fcCap', () => G.box(0.07, 0.07, 0.07)), 0, 0, 0.92, 0x6a6e74, {}); }
      else if (w.id === 'hammer') { m(geo('hHandle', () => G.cyl(0.03, 0.03, 0.8)), 0, 0, 0.3).rotation.x = Math.PI / 2; m(geo('hHead', () => G.box(0.18, 0.18, 0.32)), 0, 0, 0.7, rc, {}); }
      else { m(geo('blade', () => G.box(0.02, 0.06, 0.55)), 0, 0, 0.32, w.id === 'eblade' ? 0x3af0ff : 0xc8d0d8, w.id === 'eblade' ? { emissive: 0x3af0ff, ei: 1.5 } : { metal: 0.8, rough: 0.2 }); m(geo('hilt', () => G.box(0.05, 0.05, 0.14)), 0, 0, 0, 0x222222, {}); }
      break; }
  }
  return dressWeaponModel(g, w, rarity);
}

// ---------------------------------------------------------------------------
// Procedural animation
// state: idle | run | sprint | crouch | air | glide | fall | swim | downed | drive | emote
// ---------------------------------------------------------------------------
// state: idle | run | sprint | crouch | air | glide | fall | swim | downed | drive | emote
// s: { speed, state, crouch, slide, aim, pitch, kick, swing, building, vy, turn }
// melee keyframes: [right arm (x,y,z), right elbow, left arm (x,y,z), left elbow, chest turn, lean, step]
const MELEE_POSES = {
  guard: [[-0.9, 0, 0.15], -1.0, [-0.6, 0, 0.35], -1.1, 0, 0.05, 0],
  0: { w: [[-2.3, 0.4, 1.0], -1.3, [-0.5, 0, 0.2], -1.0, 0.55, -0.05, 0], s: [[-0.7, -0.5, -0.75], -0.25, [-0.3, 0, -0.3], -0.8, -0.6, 0.2, 0.35] },   // forehand
  1: { w: [[-1.4, -0.4, -0.9], -1.6, [-0.5, 0, 0.3], -1.0, -0.55, 0, 0], s: [[-1.3, 0.5, 1.2], -0.15, [-0.4, 0, 0.5], -0.9, 0.55, 0.15, 0.3] },      // backhand
  2: { w: [[-3.0, 0, 0.15], -1.7, [-2.9, 0, 0.15], -1.5, 0.1, -0.25, 0], s: [[-0.55, 0, 0.05], -0.1, [-0.6, 0, 0.25], -0.3, 0, 0.45, 0.4] },        // overhead
};
function animateRig(R, s, dt) {
  const A = R.anim; A.t += dt; const t = A.t, sp = s.speed || 0, st = s.state;
  if (st === 'emote' && A.emote) { animateEmote(R, A.emote, t - A.emoteT0, dt); humanPost(R, s, dt); return; }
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
    armL = [0.06 + Math.sin(t * 2.1) * 0.02 * idleW, 0, 0.09]; armR = [0.06 + Math.sin(t * 2.1 + 0.4) * 0.02 * idleW, 0, -0.09];
    // walk / run / sprint cycle
    const amp = lerp(0.42, 0.72, runW) + 0.2 * A.spr, k = walkW;
    // legs: the hip swings the thigh; the knee folds as the leg swings through (most just after it passes under the body),
    // stays nearly straight in stance with a small give as the heel lands; the ankle lifts the toe for the heel strike and pushes off behind
    legL += sw * amp * k; legR -= sw * amp * k;
    const swingK = lerp(0.85, 1.55, runW) + 0.2 * A.spr, loadK = lerp(0.12, 0.3, runW);
    const kneeCurve = (c, s2) => Math.max(0, Math.sin(Math.atan2(s2, c) + 0.5)) ** 1.5; // peaks early in the swing
    knL += (kneeCurve(cs, -sw) * swingK + Math.max(0, sw) * Math.max(0, -cs) * loadK + 0.05 * runW) * k;
    knR += (kneeCurve(-cs, sw) * swingK + Math.max(0, -sw) * Math.max(0, cs) * loadK + 0.05 * runW) * k;
    // arms: the opposite arm swings with each leg, from the shoulder; the elbow bends more on the forward swing and lags a little behind
    const armAmp = lerp(0.55, 1.0, runW) + 0.25 * A.spr, armPh = Math.sin(ph - 0.15); // the whole arm swings from the shoulder
    armL[0] += armPh * armAmp * k; armR[0] -= armPh * armAmp * k;
    const elBase = lerp(0.12, lerp(0.15, 0.75, runW) + 0.15 * A.spr, k), elSwing = lerp(0.08, 0.2, runW) * k; // elbows stay fairly relaxed: the swing is at the shoulder
    elL = -(elBase + Math.max(0, -armPh) * elSwing); elR = -(elBase + Math.max(0, armPh) * elSwing);
    A.wrL = 0.12 + Math.sin(ph - 0.9) * 0.25 * k; A.wrR = 0.12 - Math.sin(ph - 0.9) * 0.25 * k;
    // the pelvis drops toward the swinging leg and the chest counters it
    hipRoll += cs * lerp(0.05, 0.03, runW) * k; torsoZ -= cs * 0.03 * k;
    armL[2] += 0.06 * runW; armR[2] -= 0.06 * runW;
    hipY -= Math.abs(cs) * lerp(0.025, 0.06, runW) * k - 0.015 * runW * k; hipYaw = -sw * 0.1 * k; torsoY = sw * lerp(0.08, 0.22, runW) * k;
    torsoX = (0.03 + 0.1 * runW + 0.14 * A.spr) * k + A.accL * 0.5 * k; headX = -torsoX * 0.6;
    footL = (Math.max(0, sw) * Math.max(0, -cs) * 0.35 - Math.max(0, -sw) * Math.max(0, cs) * 0.55) * k; footR = (Math.max(0, -sw) * Math.max(0, cs) * 0.35 - Math.max(0, sw) * Math.max(0, -cs) * 0.55) * k;
    // directional movement: legs point where the body travels, chest keeps facing the aim
    const fw = s.fwd ?? 1, sd = s.side ?? 0; let dYaw = 0;
    if (k > 0.05) { const back = fw < -0.25; dYaw = back ? Math.atan2(-sd, -fw) : Math.atan2(sd, Math.max(fw, 0.05)); dYaw = clamp(dYaw, -1.05, 1.05); if (back) { torsoX -= (0.12 + 0.1 * runW) * k; legL *= 0.8; legR *= 0.8; } }
    A.dYaw = lerp(A.dYaw || 0, dYaw, Math.min(1, dt * 8)); hipYaw += A.dYaw * k; torsoY -= A.dYaw * k * 0.85; hipRoll += -A.dYaw * 0.06 * runW * k;
    // turning on the spot: little shuffle steps
    const stepW = smooth(1.2, 4, Math.abs(s.turn || 0)) * (1 - k); if (stepW > 0) { const q = Math.sin(t * 10); legL += q * 0.2 * stepW; legR -= q * 0.2 * stepW; knL += Math.max(0, q) * 0.35 * stepW; knR += Math.max(0, -q) * 0.35 * stepW; hipYaw += clamp(-(s.turn || 0) * 0.05, -0.2, 0.2) * stepW; }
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
    const dv = clamp(s.dive || 0, 0, 1); // diving: head down, arms swept back along the body, legs together
    rootRot = 1.25 + dv * 0.85; legL = lerp(0.25, 0.04, dv); legR = lerp(-0.05, 0.0, dv) + Math.sin(t * 9) * 0.06 * (1 - dv * 0.6); knL = lerp(0.6, 0.12, dv); knR = lerp(0.35, 0.1, dv);
    armL = [lerp(-0.35, 0.35, dv), 0, lerp(1.35, 0.3, dv) + turn * 0.15]; armR = [lerp(-0.35, 0.35, dv), 0, -lerp(1.35, 0.3, dv) + turn * 0.15]; elL = elR = lerp(-0.4, -0.1, dv); headX = lerp(-0.9, -0.5, dv); hipRoll = turn * 0.2;
  } else if (st === 'glide') { // hanging from the glider handles, legs dangling, leaning into turns
    const turn = clamp(s.turn || 0, -2, 2), g = clamp(s.glideT ?? 1, 0, 1);
    armL = [lerp(-1.8, -3.0, g), 0, 0.18]; armR = [lerp(-1.8, -3.0, g), 0, -0.18]; elL = elR = -0.15;
    legL = 0.15 + Math.sin(t * 2.2) * 0.12; legR = 0.05 - Math.sin(t * 2.2) * 0.12; knL = 0.35 + Math.sin(t * 2.2 + 1) * 0.1; knR = 0.25; torsoX = 0.1; hipRoll = -turn * 0.18; headX = 0.25;
  } else if (st === 'swim') { const sw2 = Math.sin(t * 5); rootRot = 1.15; armL = [-2.6 + sw2 * 1.1, 0, 0.3]; armR = [-2.6 - sw2 * 1.1, 0, -0.3]; elL = elR = -0.3; legL = sw2 * 0.35; legR = -sw2 * 0.35; knL = knR = 0.25; hipY = 0.6; headX = -0.7; }
  else if (st === 'downed') { rootRot = 1.4; hipY = 0.35; armL = [-2.2 + Math.sin(t * 3) * 0.3, 0, 0.2]; armR = [-2.2 - Math.sin(t * 3) * 0.3, 0, -0.2]; legL = 0.2; legR = -0.1; knL = knR = 0.4; headX = -0.9; }
  else if (st === 'drive') { legL = legR = 1.4; knL = knR = 1.4; armL = [-1.2, 0, 0.1]; armR = [-1.2, 0, -0.1]; elL = elR = -0.4; hipY = 0.7; }
  if (s.slide) { hipY = 0.45; legL = 1.3; legR = 0.6; knL = 0.2; knR = 1.4; torsoX = -0.45; armL = [-0.7, 0, 0.9]; armR = [-0.5, 0, -0.6]; footL = 0.6; }
  // arm spread (z) values above are written as 'outwards positive' for the left arm; the rig's z axis is the other way round
  armL[2] = -armL[2]; armR[2] = -armR[2];
  // upper body follows the held item (legs keep running underneath)
  if (s.aim && !['fall', 'glide', 'swim', 'downed', 'drive'].includes(st)) {
    const p = clamp(s.pitch || 0, -1.2, 1.2);
    if (s.aim === 'melee') { // wind-up -> strike -> follow-through -> back to guard; the body turns and steps into it
      const f = s.swing || 0, M = MELEE_POSES[s.swingDir || 0], G = MELEE_POSES.guard, heavy = !!s.heavy;
      const ez = t2 => t2 * t2 * (3 - 2 * t2), mixP = (A2, B2, k2) => A2.map((v, i) => Array.isArray(v) ? v.map((q, j) => lerp(q, B2[i][j], k2)) : lerp(v, B2[i], k2));
      let P = f < 0.3 ? mixP(G, M.w, ez(f / 0.3)) : f < 0.55 ? mixP(M.w, M.s, ez((f - 0.3) / 0.25)) : f < 0.75 ? M.s : mixP(M.s, G, ez((f - 0.75) / 0.25));
      armR = [P[0][0] + p * 0.5, P[0][1], P[0][2]]; elR = P[1]; armL = heavy || s.swingDir === 2 ? [P[2][0] + p * 0.5, P[2][1], P[2][2]] : [-0.6, 0, 0.35]; elL = heavy || s.swingDir === 2 ? P[3] : -1.1;
      torsoY = P[4]; torsoX = Math.max(torsoX, 0) * 0.3 + P[5]; legL += P[6]; knL += P[6] * 0.6; knR += P[6] * 0.5; hipYaw += P[4] * 0.3;
    }
    else if (s.aim === 'cast') { armR = [-1.57 - p, 0, -0.05]; elR = -0.05; armL = [-0.35 + sw * 0.2, 0, 0.25]; elL = -0.6; torsoY = 0.15; }
    else if (s.aim === 'heal') { armR = [-1.0, 0, -0.3]; elR = -1.45 + Math.sin(t * 8) * 0.1; armL = [-1.0, 0, 0.3]; elL = -1.45; }
    else { const kick = s.kick || 0; armR = [-1.5 - p + kick * 0.3, 0, -0.1]; elR = -0.15 - kick * 0.1; armL = [-1.35 - p + kick * 0.3, 0.6, 0.55]; elL = -0.9; torsoY = 0.14; torsoX = Math.min(torsoX, 0.12); }
    headX = -p * 0.45;
  }
  if (s.building) { armR = [-0.95, 0, -0.2]; elR = -0.8; armL = [-0.95, 0, 0.2]; elL = -0.8; }
  // casting: the whole body commits to the power (pushing palms, raised arms, a guarding cross, a lunge, a pointed finger)
  if (s.castT > 0 && !['fall', 'glide', 'swim', 'downed', 'drive'].includes(st)) {
    const q = s.castKind === 'point' ? 1 : Math.sin(clamp(s.castT / 0.45, 0, 1) * Math.PI) * 1.3, P = { push: [[-1.5, 0, 0.2], -0.1, [-1.5, 0, -0.2], -0.1, 0.12], raise: [[-2.8, 0, -0.35], -0.2, [-2.8, 0, 0.35], -0.2, -0.12], cross: [[-1.3, 0, 0.6], -1.3, [-1.3, 0, -0.6], -1.3, 0.05], lunge: [[0.7, 0, -0.25], -0.3, [0.7, 0, 0.25], -0.3, 0.4], point: [armL, elL, [-1.55 - (s.pitch || 0), 0, -0.05], -0.05, torsoX] }[s.castKind] || null;
    if (P) { const k = clamp(q, 0, 1), mix3 = (A, B) => [lerp(A[0], B[0], k), lerp(A[1], B[1], k), lerp(A[2], B[2], k)]; armL = mix3(armL, P[0]); elL = lerp(elL, P[1], k); armR = mix3(armR, P[2]); elR = lerp(elR, P[3], k); torsoX = lerp(torsoX, P[4], k); }
  }
  if (s.interact) { armR = [-1.1, 0, -0.1]; elR = -0.35; }
  // flinch when hit
  if (s.hurt > 0) { const q = Math.sin(clamp(s.hurt, 0, 0.35) / 0.35 * Math.PI); torsoX -= 0.22 * q; headX -= 0.25 * q; torsoZ += 0.08 * q; }
  // smoothing: joints ease toward their targets (fast enough to stay responsive, slow enough to never snap)
  const fastP = s.aim === 'melee', k = 1 - Math.pow(fastP ? 1e-12 : 0.00003, dt), kh = 1 - Math.pow(fastP ? 1e-9 : 0.0005, dt); // melee poses snap fast so the swing reads crisply
  const sm = (obj, prop, v, kk = k) => { obj[prop] += (v - obj[prop]) * kk; };
  const [aL, aR] = R.arms, [lL, lR] = R.legs;
  sm(aL.sh.rotation, 'x', armL[0]); sm(aL.sh.rotation, 'y', armL[1]); sm(aL.sh.rotation, 'z', armL[2]); sm(aL.el.rotation, 'x', elL);
  sm(aR.sh.rotation, 'x', armR[0]); sm(aR.sh.rotation, 'y', armR[1]); sm(aR.sh.rotation, 'z', armR[2]); sm(aR.el.rotation, 'x', elR);
  sm(lL.hp.rotation, 'x', -legL); sm(lR.hp.rotation, 'x', -legR); sm(lL.kn.rotation, 'x', knL); sm(lR.kn.rotation, 'x', knR);
  // feet stay roughly level with the ground through the stride
  sm(lL.ft.rotation, 'x', (legL - knL) * 0.75 + footL); sm(lR.ft.rotation, 'x', (legR - knR) * 0.75 + footR);
  sm(R.hips.position, 'y', hipY + (R.hipOff || 0), kh); // each build's pelvis height sm(R.hips.position, 'x', hipX, kh); sm(R.hips.rotation, 'y', hipYaw); sm(R.hips.rotation, 'z', hipRoll, kh);
  sm(R.torso.rotation, 'x', torsoX, kh); sm(R.torso.rotation, 'y', torsoY); sm(R.torso.rotation, 'z', torsoZ, kh);
  sm(R.head.rotation, 'x', headX, kh); sm(R.head.rotation, 'y', headY - torsoY * 0.6, kh);
  sm(R.hips.rotation, 'x', rootRot, kh);
  R.torso.scale.set(1 + breathe * 0.6, 1 + breathe, 1 + breathe);
  // the shoulder girdle moves with the arm: the shoulder rolls forward as the arm reaches forward, back as it swings behind, and lifts as the arm raises
  for (const Ar of R.arms) if (Ar.shBase) { const rx = -Ar.sh.rotation.x; Ar.sh.position.z = Ar.shBase.z + clamp(rx, -0.9, 2.6) * 0.04; Ar.sh.position.y = Ar.shBase.y + clamp(rx - 1.1, 0, 1.8) * 0.028 + Math.abs(Ar.sh.rotation.z) * 0.015; }
  // wrists follow through a beat behind the swing (and hold steady when gripping)
  R.arms.forEach((Ar, i) => { if (!Ar.wr) return; const w = Ar.gripping || st !== 'run' && st !== 'sprint' && st !== 'crouch' ? 0 : (i ? A.wrR : A.wrL) || 0; Ar.wr.rotation.x += (w - Ar.wr.rotation.x) * Math.min(1, dt * 12); });
  if (R.cape) R.cape.rotation.x = 0.15 + clamp(sp / 11, 0, 1) * 0.8 + Math.sin(t * 7 + sp) * 0.06 * (0.3 + clamp(sp / 11, 0, 1)) + (st === 'fall' || st === 'glide' ? 0.9 : 0);
  if (R.orbs) R.orbs.children.forEach((o, i) => { o.position.y = 0.1 + Math.sin(t * 2 + i * 2) * 0.08 + (i % 2) * 0.12; });
  if (R.halo) R.halo.rotation.z = t;
  humanPost(R, s, dt);
}
function animateEmote(R, kind, et, dt) {
  const [aL, aR] = R.arms, [lL, lR] = R.legs, s = Math.sin(et * 6), c = Math.cos(et * 6);
  const set = (aLx, aLz, eL, aRx, aRz, eR, lLx, lRx, kL, kR, hy = 1, ty = 0, tx = 0) => {
    aL.sh.rotation.set(aLx, 0, -aLz); aL.el.rotation.x = eL; aR.sh.rotation.set(aRx, 0, -aRz); aR.el.rotation.x = eR;
    lL.hp.rotation.x = lLx; lR.hp.rotation.x = lRx; lL.kn.rotation.x = kL; lR.kn.rotation.x = kR; R.hips.position.y = hy + (R.hipOff || 0); R.torso.rotation.set(tx, ty, 0); R.hips.rotation.x = 0;
  };
  switch (kind) {
    case 'wave': set(0.1, 0.15, -0.1, -2.6, -0.3 + s * 0.4, -0.3, 0, 0, 0.05, 0.05); break;
    case 'bounce': set(-0.5 + s * 0.5, 0.3, -1, -0.5 - s * 0.5, -0.3, -1, 0.3, 0.3, 0.6 + Math.abs(s) * 0.3, 0.6 + Math.abs(s) * 0.3, 0.95 - Math.abs(s) * 0.12, s * 0.3); break;
    case 'flex': set(-0.2, 1.4, -1.9, -0.2, -1.4, -1.9, 0, 0, 0.1, 0.1, 1, 0, -0.1); break;
    case 'spin': set(-0.3, 1.4, 0, -0.3, -1.4, 0, 0, 0, 0.1, 0.1, 1, et * 10); break;
    case 'salute': set(0.05, 0.15, -0.1, -2.2, -0.9, -2.4, 0, 0, 0.05, 0.05); break;
    case 'jacks': { const o = Math.abs(s); set(0, 0.3 + o * 2.4, 0, 0, -0.3 - o * 2.4, 0, 0, 0, 0, 0, 1 + o * 0.15); lL.hp.rotation.z = -o * 0.3; lR.hp.rotation.z = o * 0.3; break; }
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
