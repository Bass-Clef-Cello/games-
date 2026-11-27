// ============================================================================
// 04d-guns — detailed procedural models for every gun and every heal, in the
// game's own designs. Each model is built from many parts (receivers, ribbed
// handguards, rails, optics with lenses, curved magazines, pumps, bolts, wood
// or polymer furniture, launcher tubes…) and then merged per material, so a
// gun costs only a few draw calls and its geometry is shared by everyone who
// carries the same weapon. Every weapon gets its own variant (stock, optic,
// furniture, finish) from its stats and id.
// ============================================================================
const GUN_GEO = new Map();
const GUN_MATS = { steel: [0x5a616b, { metal: 0.7, rough: 0.35 }], dark: [0x2a2e35, { metal: 0.4, rough: 0.55 }], poly: [0x3a3e45, { metal: 0.15, rough: 0.65 }], wood: [0x7a4a2a, { metal: 0, rough: 0.72 }], tan: [0xb8a27a, { metal: 0.1, rough: 0.65 }], olive: [0x5a6440, { metal: 0.1, rough: 0.65 }], brass: [0xc8a040, { metal: 0.85, rough: 0.3 }], red: [0xb83a32, { metal: 0.1, rough: 0.6 }], glass: [0x6ab8ff, { metal: 0.9, rough: 0.05, emissive: 0x1a4a8a, ei: 0.6 }], glow: [0x3af0ff, { emissive: 0x3af0ff, ei: 1.6 }] };
function gunHash(s) { let h = 2166136261; for (const c of s) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; }
class GunKit {
  constructor() { this.parts = {}; }
  add(mat, g, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) { if (rx || ry || rz) g.rotateX(rx).rotateY(ry).rotateZ(rz); g.translate(x, y, z); (this.parts[mat] = this.parts[mat] || []).push(g); return this; }
  box(mat, w, h, d, x, y, z, rx, ry, rz) { return this.add(mat, new THREE.BoxGeometry(w, h, d), x, y, z, rx, ry, rz); }
  tube(mat, r0, r1, len, x, y, z, seg = 12, rx = 0) { const g = new THREE.CylinderGeometry(r0, r1, len, seg); g.rotateX(Math.PI / 2 + rx); return this.add(mat, g, x, y, z); } // along +z
  disc(mat, r, t, x, y, z, seg = 16) { const g = new THREE.CylinderGeometry(r, r, t, seg); g.rotateX(Math.PI / 2); return this.add(mat, g, x, y, z); }
  ring(mat, r, t, x, y, z) { const g = new THREE.TorusGeometry(r, t, 6, 18); return this.add(mat, g, x, y, z); }
  rail(x, y, z0, z1) { this.box('dark', 0.03, 0.012, z1 - z0, x, y, (z0 + z1) / 2); for (let z = z0 + 0.012; z < z1; z += 0.024) this.box('steel', 0.034, 0.01, 0.01, x, y + 0.01, z); return this; }
  build(key) {
    const out = {}; for (const m in this.parts) { const geos = this.parts[m].map(g => g.index ? g : g); const mg = mergeGeometries(geos, false); geos.forEach(g => g.dispose()); if (mg) { mg.computeBoundingSphere(); out[m] = mg; } }
    GUN_GEO.set(key, out); return out;
  }
}
function scopeOn(K, y, z0, len, r = 0.03, mat = 'dark') {
  K.tube(mat, r, r, len, 0, y, z0 + len / 2, 14); K.tube(mat, r * 1.45, r, 0.05, 0, y, z0 + len - 0.025, 14); K.tube(mat, r * 1.25, r, 0.04, 0, y, z0 + 0.02, 14);
  K.disc('glass', r * 1.3, 0.004, 0, y, z0 + len + 0.002); K.disc('glass', r * 1.05, 0.004, 0, y, z0 - 0.002);
  K.tube('steel', 0.012, 0.012, 0.03, 0, y + r + 0.012, z0 + len * 0.5, 8, -Math.PI / 2); K.box('steel', 0.03, 0.022, 0.022, r + 0.012, y, z0 + len * 0.5); // turrets
  for (const zz of [z0 + len * 0.25, z0 + len * 0.72]) { K.ring('steel', r + 0.006, 0.006, 0, y, zz); K.box('steel', 0.02, y - 0.06, 0.02, 0, (y + 0.06) / 2, zz); }
}
function gunAR(K, w, v) {
  const furn = v.tan ? 'tan' : v.wood ? 'wood' : 'poly';
  K.box('poly', 0.068, 0.07, 0.26, 0, -0.005, 0.05).box('steel', 0.074, 0.068, 0.36, 0, 0.06, 0.1);          // lower + upper receiver
  K.box('dark', 0.076, 0.018, 0.08, 0.002, 0.07, 0.02).box('steel', 0.02, 0.016, 0.03, 0.04, 0.07, 0.03);    // ejection port, forward assist
  K.rail(0, 0.1, -0.06, 0.26);
  const hgL = v.long ? 0.36 : 0.28; K.tube(furn === 'poly' ? 'poly' : furn, 0.046, 0.046, hgL, 0, 0.06, 0.28 + hgL / 2, 8);            // handguard
  for (let i = 0; i < 4; i++) for (const s of [-1, 1]) K.box('dark', 0.008, 0.016, 0.04, s * 0.045, 0.06, 0.32 + i * hgL / 4.4);   // vent slots
  const bz = 0.28 + hgL; K.tube('steel', 0.016, 0.016, 0.2, 0, 0.06, bz + 0.1, 10).box('steel', 0.012, 0.07, 0.012, 0, 0.1, bz - 0.02);  // barrel + front sight post
  K.tube('steel', 0.024, 0.022, 0.07, 0, 0.06, bz + 0.22, 10); for (const s of [-1, 1]) K.box('dark', 0.01, 0.012, 0.04, s * 0.022, 0.06, bz + 0.22); // muzzle brake
  // curved magazine
  if (w.mag >= 40) { K.tube('poly', 0.075, 0.075, 0.07, 0, -0.12, 0.12, 18); K.disc('steel', 0.03, 0.074, 0, -0.12, 0.12); }
  else for (let i = 0; i < 3; i++) K.box(v.tan ? 'tan' : 'dark', 0.056, 0.075, 0.075, 0, -0.07 - i * 0.065, 0.12 + i * 0.024, -(0.15 + i * 0.16)); // curves forward
  K.box('poly', 0.05, 0.12, 0.055, 0, -0.085, -0.045, 0.32).box('steel', 0.012, 0.04, 0.05, 0, -0.06, 0.01);  // grip, trigger guard
  if (v.wood) K.box('wood', 0.055, 0.11, 0.26, 0, -0.01, -0.2, -0.05).box('wood', 0.055, 0.15, 0.05, 0, -0.03, -0.33); // wooden stock
  else { K.tube('steel', 0.02, 0.02, 0.2, 0, 0.03, -0.17, 10); K.box(furn, 0.05, 0.13, 0.11, 0, 0.0, -0.3).box('dark', 0.056, 0.14, 0.02, 0, 0, -0.355); }
  if (w.scope || v.scope) scopeOn(K, 0.15, -0.02, 0.24, 0.032);
  else if (v.carry) { K.box('steel', 0.018, 0.05, 0.16, 0, 0.13, 0.06).box('steel', 0.03, 0.02, 0.16, 0, 0.16, 0.06).box('steel', 0.02, 0.035, 0.02, 0, 0.16, -0.01); }
  else { K.box('dark', 0.04, 0.045, 0.06, 0, 0.13, 0.08).disc('glass', 0.016, 0.004, 0, 0.135, 0.111); }
  if (v.grip) K.box('poly', 0.03, 0.08, 0.03, 0, -0.005, 0.36, -0.15);
}
function gunSMG(K, w, v) {
  K.box('steel', 0.07, 0.1, 0.3, 0, 0.02, 0.08).box('dark', 0.072, 0.02, 0.24, 0, 0.075, 0.08); K.rail(0, 0.085, -0.02, 0.2);
  if (v.supp) { K.tube('dark', 0.028, 0.028, 0.2, 0, 0.03, 0.34, 14); for (let i = 0; i < 3; i++) K.ring('steel', 0.029, 0.004, 0, 0.03, 0.27 + i * 0.07); }
  else { K.tube('steel', 0.026, 0.026, 0.12, 0, 0.03, 0.29, 10); for (let i = 0; i < 4; i++) K.box('dark', 0.054, 0.012, 0.016, 0, 0.055, 0.25 + i * 0.025); K.tube('steel', 0.012, 0.012, 0.06, 0, 0.03, 0.37, 8); }
  K.box(v.tan ? 'tan' : 'dark', 0.045, 0.2, 0.05, 0, -0.12, 0.17, -0.06);                         // long straight mag
  K.box('poly', 0.045, 0.11, 0.05, 0, -0.08, -0.02, 0.3).box('steel', 0.01, 0.035, 0.05, 0, -0.05, 0.04);
  if (v.grip) K.box('poly', 0.032, 0.09, 0.032, 0, -0.06, 0.25);
  // folding wire stock
  for (const s of [-1, 1]) K.box('steel', 0.008, 0.012, 0.2, s * 0.025, 0.02, -0.17); K.box('poly', 0.06, 0.09, 0.02, 0, 0.0, -0.27);
  K.box('dark', 0.03, 0.03, 0.04, 0, 0.11, 0.06).disc('glass', 0.012, 0.004, 0, 0.11, 0.082);
}
function gunShotgun(K, w, v) {
  if (v.double) { // side-by-side double barrel with wooden furniture
    for (const s of [-1, 1]) K.tube('steel', 0.022, 0.022, 0.55, s * 0.022, 0.04, 0.35, 12); K.box('steel', 0.09, 0.012, 0.5, 0, 0.065, 0.33);
    K.box('steel', 0.08, 0.08, 0.12, 0, 0.02, 0.02).box('wood', 0.08, 0.05, 0.22, 0, 0.0, 0.2).box('wood', 0.06, 0.12, 0.3, 0, -0.04, -0.17, -0.18).box('wood', 0.065, 0.15, 0.05, 0, -0.07, -0.33);
    K.box('steel', 0.012, 0.04, 0.04, 0, -0.03, 0.0).box('steel', 0.03, 0.02, 0.02, 0, 0.07, -0.02); return;
  }
  if (v.drum) { // automatic with a drum
    K.box('dark', 0.085, 0.12, 0.34, 0, 0.02, 0.1).tube('steel', 0.026, 0.026, 0.3, 0, 0.04, 0.42, 12); for (let i = 0; i < 5; i++) K.box('steel', 0.09, 0.008, 0.03, 0, 0.085, 0.0 + i * 0.06);
    const g = new THREE.CylinderGeometry(0.085, 0.085, 0.07, 20); g.rotateZ(Math.PI / 2); K.add('poly', g, 0, -0.1, 0.12); K.disc('steel', 0.03, 0.074, 0, -0.1, 0.12);
    K.box('poly', 0.05, 0.12, 0.055, 0, -0.07, -0.06, 0.3).box('poly', 0.06, 0.12, 0.22, 0, 0.0, -0.22).box('dark', 0.065, 0.14, 0.02, 0, 0, -0.33); return;
  }
  const tac = v.tac, wood = !tac;
  K.box(tac ? 'dark' : 'steel', 0.075, 0.1, 0.24, 0, 0.02, 0.02);                              // receiver
  K.tube('steel', 0.024, 0.024, 0.56, 0, 0.05, 0.42, 12).tube('steel', 0.019, 0.019, 0.46, 0, 0.0, 0.36, 10); // barrel + tube magazine
  K.box('steel', 0.04, 0.012, 0.5, 0, 0.078, 0.4);                                                // vent rib
  for (let i = 0; i < 6; i++) K.ring(wood ? 'wood' : 'poly', 0.034, 0.008, 0, 0.0, 0.28 + i * 0.022); K.tube(wood ? 'wood' : 'poly', 0.032, 0.032, 0.15, 0, 0.0, 0.33, 12); // ribbed pump
  if (tac) { K.box('dark', 0.09, 0.07, 0.3, 0, 0.055, 0.42); for (let i = 0; i < 5; i++) for (const s of [-1, 1]) K.box('steel', 0.006, 0.03, 0.03, s * 0.046, 0.055, 0.3 + i * 0.055); // heat shield
    for (let i = 0; i < 4; i++) K.tube('red', 0.011, 0.011, 0.05, 0.045, 0.02 - (i % 2) * 0.025, -0.04 + Math.floor(i / 2) * 0.03, 8, Math.PI / 2); } // side-saddle shells
  K.box(tac ? 'poly' : 'wood', 0.05, 0.12, 0.055, 0, -0.06, -0.08, 0.35); K.box('steel', 0.012, 0.035, 0.045, 0, -0.03, -0.02);
  if (tac) { K.tube('steel', 0.018, 0.018, 0.18, 0, 0.02, -0.2, 10); K.box('poly', 0.05, 0.12, 0.1, 0, 0.0, -0.32); }
  else K.box('wood', 0.06, 0.1, 0.32, 0, -0.02, -0.25, -0.12).box('wood', 0.064, 0.14, 0.05, 0, -0.05, -0.41).box('dark', 0.066, 0.145, 0.015, 0, -0.05, -0.44);
  K.box('steel', 0.01, 0.02, 0.01, 0, 0.09, 0.66);
}
function gunSniper(K, w, v) {
  const stock = v.tan ? 'tan' : v.wood ? 'wood' : 'olive';
  K.box('steel', 0.07, 0.08, 0.3, 0, 0.03, 0.06); K.tube('steel', 0.018, 0.015, 0.62, 0, 0.04, 0.52, 12);
  for (let i = 0; i < 6; i++) for (const s of [-1, 1]) K.box('dark', 0.004, 0.006, 0.07, s * 0.016, 0.04, 0.3 + i * 0.07); // fluting
  K.box('steel', 0.04, 0.045, 0.08, 0, 0.04, 0.86); for (const s of [-1, 1]) K.box('dark', 0.042, 0.01, 0.012, 0, 0.04 + s * 0.012, 0.86); // muzzle brake
  // bolt
  K.tube('steel', 0.009, 0.009, 0.05, 0.045, 0.05, -0.02, 8, Math.PI / 2); K.add('steel', new THREE.SphereGeometry(0.016, 10, 8), 0.075, 0.05, -0.02);
  // stock with a thumbhole, cheek riser and butt pad
  K.box(stock, 0.065, 0.1, 0.38, 0, -0.01, 0.2).box(stock, 0.06, 0.05, 0.2, 0, 0.005, -0.18).box(stock, 0.06, 0.05, 0.14, 0, -0.1, -0.2, -0.35).box(stock, 0.06, 0.18, 0.06, 0, -0.05, -0.31);
  K.box(stock, 0.05, 0.03, 0.14, 0, 0.045, -0.2).box('dark', 0.064, 0.19, 0.02, 0, -0.05, -0.345).box('dark', 0.05, 0.06, 0.06, 0, -0.05, 0.08);
  scopeOn(K, 0.13, -0.08, 0.36, 0.036);
  for (const s of [-1, 1]) K.tube('steel', 0.006, 0.006, 0.18, s * 0.02, -0.06, 0.46, 6); // folded bipod
}
function gunPistol(K, w, v) {
  if (w.mag <= 6) { // revolver
    const bl = w.ammo === 'heavy' ? 0.2 : 0.14; K.box('steel', 0.045, 0.075, 0.12, 0, 0.03, 0.02);
    const c = new THREE.CylinderGeometry(0.038, 0.038, 0.07, 6); c.rotateX(Math.PI / 2); K.add('steel', c, 0, 0.025, 0.06); for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; K.box('dark', 0.006, 0.006, 0.065, Math.cos(a) * 0.036, 0.025 + Math.sin(a) * 0.036, 0.06); }
    K.tube('steel', 0.016, 0.016, bl, 0, 0.045, 0.1 + bl / 2, 6).box('steel', 0.012, 0.012, bl, 0, 0.065, 0.1 + bl / 2).box('steel', 0.006, 0.018, 0.012, 0, 0.075, 0.1 + bl - 0.01);
    K.box('steel', 0.01, 0.03, 0.02, 0, 0.075, -0.035).box(v.wood ? 'wood' : 'brass', 0.04, 0.12, 0.055, 0, -0.07, -0.04, 0.35).box('steel', 0.008, 0.03, 0.03, 0, -0.025, 0.02);
    return;
  }
  K.box('steel', 0.045, 0.048, 0.22, 0, 0.045, 0.08); for (let i = 0; i < 6; i++) for (const s of [-1, 1]) K.box('dark', 0.004, 0.035, 0.006, s * 0.023, 0.045, -0.01 + i * 0.012); // slide + serrations
  K.box('poly', 0.04, 0.03, 0.18, 0, 0.008, 0.07).box('dark', 0.04, 0.12, 0.058, 0, -0.06, -0.01, 0.28).box('dark', 0.012, 0.03, 0.04, 0, -0.025, 0.05);
  for (const s of [-1, 1]) K.box(v.wood ? 'wood' : 'poly', 0.004, 0.08, 0.04, s * 0.021, -0.06, -0.012, 0.28);
  K.box('steel', 0.008, 0.012, 0.01, 0, 0.074, 0.18).box('steel', 0.02, 0.012, 0.01, 0, 0.074, -0.02).tube('dark', 0.009, 0.009, 0.01, 0, 0.05, 0.195, 8);
  if (w.auto) K.box('dark', 0.035, 0.08, 0.045, 0, -0.14, -0.04, 0.28);   // extended mag
}
function gunSpecial(K, w, v) {
  const p = w.proj?.kind;
  if (p === 'bolt' || p === 'hexbolt' || p === 'star') { // crossbow
    K.box('poly', 0.06, 0.08, 0.6, 0, 0, 0.12).box('wood', 0.055, 0.12, 0.2, 0, -0.04, -0.26);
    for (const s of [-1, 1]) K.box('dark', 0.36, 0.03, 0.04, s * 0.19, 0.02, 0.38, 0, s * 0.25, 0); K.box('steel', 0.7, 0.004, 0.004, 0, 0.02, 0.3);
    K.tube('steel', 0.006, 0.006, 0.5, 0, 0.05, 0.2, 6); K.add('brass', new THREE.ConeGeometry(0.015, 0.04, 6).rotateX(Math.PI / 2), 0, 0.05, 0.47); scopeOn(K, 0.1, -0.05, 0.16, 0.022); return;
  }
  if (w.ammo === 'cells' && w.auto) { // energy rifle: a sleek shell with glowing coils
    K.box('poly', 0.08, 0.1, 0.5, 0, 0.02, 0.12).box('steel', 0.06, 0.03, 0.3, 0, 0.08, 0.14).tube('steel', 0.02, 0.02, 0.25, 0, 0.03, 0.48, 10);
    for (let i = 0; i < 4; i++) K.ring('glow', 0.035, 0.007, 0, 0.03, 0.42 + i * 0.04); K.box('glow', 0.082, 0.012, 0.32, 0, 0.0, 0.1).box('poly', 0.05, 0.12, 0.055, 0, -0.08, -0.04, 0.3).box('poly', 0.06, 0.1, 0.18, 0, 0.0, -0.22);
    K.box('dark', 0.03, 0.035, 0.06, 0, 0.12, 0.06).disc('glass', 0.012, 0.004, 0, 0.12, 0.092); return;
  }
  if (w.ammo === 'cells') { // heavy cannon: wide barrel, drum, cooling fins
    K.box('dark', 0.1, 0.13, 0.4, 0, 0.02, 0.08).tube('steel', 0.06, 0.07, 0.3, 0, 0.03, 0.42, 14); for (let i = 0; i < 5; i++) K.ring('steel', 0.072, 0.008, 0, 0.03, 0.32 + i * 0.045);
    K.disc('glow', 0.04, 0.01, 0, 0.03, 0.575); const g = new THREE.CylinderGeometry(0.07, 0.07, 0.08, 16); g.rotateZ(Math.PI / 2); K.add('steel', g, 0, -0.08, 0.05);
    K.box('poly', 0.05, 0.12, 0.055, 0, -0.08, -0.08, 0.3).box('poly', 0.07, 0.11, 0.16, 0, 0.0, -0.22); return;
  }
  // launcher: a tube with a venturi, sights, grips and a shoulder pad (and a warhead in the front)
  const col = v.tan ? 'tan' : 'olive';
  K.tube(col, 0.075, 0.075, 0.82, 0, 0.06, 0.18, 16).tube('steel', 0.09, 0.075, 0.08, 0, 0.06, 0.62, 16).tube('steel', 0.075, 0.095, 0.1, 0, 0.06, -0.27, 16);
  for (const zz of [0.0, 0.32]) K.ring('dark', 0.078, 0.01, 0, 0.06, zz);
  K.add('brass', new THREE.ConeGeometry(0.05, 0.14, 12).rotateX(Math.PI / 2), 0, 0.06, 0.73).tube('olive', 0.05, 0.05, 0.06, 0, 0.06, 0.65, 12);
  K.box('dark', 0.05, 0.13, 0.06, 0, -0.07, 0.05, 0.25).box('dark', 0.04, 0.1, 0.045, 0, -0.06, 0.28).box('dark', 0.03, 0.06, 0.1, -0.08, 0.12, 0.12).disc('glass', 0.018, 0.004, -0.08, 0.13, 0.172);
  K.box('poly', 0.03, 0.06, 0.12, 0, -0.03, -0.12);
}
function gunVariant(w) {
  const h = gunHash(w.id), b = n => (h >> n) & 1;
  const v = { wood: b(1) === 1 && w.cat !== 'smg', tan: b(2) === 1 && b(3) === 0, carry: b(4) === 1, scope: false, grip: b(5) === 1, supp: b(6) === 1, long: (w.range || 0) > 250 };
  if (w.cat === 'shotgun') { v.double = w.mag <= 2; v.drum = !!w.auto && !v.double; v.tac = !v.double && !v.drum && (b(7) === 1 || w.mag <= 4); }
  if (w.cat === 'ar' && v.wood && v.tan) v.tan = false;
  if (w.tint) { v.wood = false; v.tan = false; }
  return v;
}
function gunModel(w, wrap) {
  const key = 'gun:' + w.id; let geos = GUN_GEO.get(key);
  if (!geos) { const K = new GunKit(), v = gunVariant(w); ({ ar: gunAR, smg: gunSMG, shotgun: gunShotgun, sniper: gunSniper, pistol: gunPistol, special: gunSpecial })[w.cat](K, w, v); geos = K.build(key); }
  const g = new THREE.Group();
  for (const m in geos) {
    let [hex, o] = GUN_MATS[m]; o = Object.assign({}, o);
    if ((m === 'poly' || m === 'steel') && w.tint) { hex = m === 'poly' ? w.tint : new THREE.Color(w.tint).multiplyScalar(0.6).getHex(); }
    if (m === 'poly' && wrap && wrap.col != null) { hex = wrap.col; if (wrap.glow) { o.emissive = wrap.col; o.ei = wrap.glow; } }
    const mesh = new THREE.Mesh(geos[m], m === 'glass' || m === 'glow' ? new THREE.MeshBasicMaterial({ color: GUN_MATS[m][0] }) : getMat(hex, o)); mesh.castShadow = m !== 'glass' && m !== 'glow'; g.add(mesh);
  }
  return g;
}
function addRarityStrip(g, w, rarity) { // a coloured band on the receiver tells the rarity at a glance
  const rc = RARITY[rarity]?.hex ?? 0xaaaaaa, L = w.cat === 'pistol' ? 0.12 : w.cat === 'sniper' ? 0.26 : 0.2;
  for (const s of [-1, 1]) { const m = part(geo('rStrip' + w.cat, () => new THREE.BoxGeometry(0.004, 0.016, L)), rc, { emissive: rc, ei: 0.45 }); m.position.set(s * (w.cat === 'pistol' ? 0.024 : 0.039), w.cat === 'pistol' ? 0.045 : 0.06, w.cat === 'pistol' ? 0.08 : 0.08); g.add(m); }
}
const _buildWeaponModelBasic = buildWeaponModel;
buildWeaponModel = function (w, rarity, wrap) {
  if (!w || w.cat === 'melee' || !['ar', 'smg', 'shotgun', 'sniper', 'pistol', 'special'].includes(w.cat)) return _buildWeaponModelBasic(w, rarity, wrap);
  const g = gunModel(w, wrap); addRarityStrip(g, w, rarity); return dressWeaponModel(g, w, rarity);
};

// ---------------------------------------------------------------------------
// Heals — original designs: a bandage roll, a hard first-aid case, the Mini
// (a small glowing shield vial), the Shield Pot (a caged glass canister) and
// the Field Stim (an auto-injector).
// ---------------------------------------------------------------------------
const HEAL_GEO = new Map();
const HEAL_MATS = { white: [0xf2f2ee, { rough: 0.55 }], red: [0xd23a32, { rough: 0.5 }], grey: [0x8a9098, { metal: 0.6, rough: 0.35 }], dark: [0x2a2d33, { rough: 0.6 }], strap: [0xd8cfbf, { rough: 0.9 }], liquid: [0x3aa8ff, { emissive: 0x1a78ff, ei: 0.9 }], glassC: [0xcfeaff, { metal: 0.2, rough: 0.05 }], violet: [0xb85cff, { emissive: 0x8a3dff, ei: 0.8 }], amber: [0xffc23a, { emissive: 0xffa000, ei: 0.4 }] };
function healModel(hid) {
  let geos = HEAL_GEO.get(hid);
  if (!geos) {
    const K = new GunKit();
    if (hid === 'medsmall') { // a bandage roll with a red-cross wrapper and a loose tail
      const r = new THREE.CylinderGeometry(0.09, 0.09, 0.12, 20); r.rotateZ(Math.PI / 2); K.add('white', r, 0, 0.09, 0); K.add('strap', new THREE.CylinderGeometry(0.04, 0.04, 0.125, 14).rotateZ(Math.PI / 2), 0, 0.09, 0);
      K.box('red', 0.126, 0.05, 0.016, 0, 0.09, 0.086).box('white', 0.13, 0.014, 0.004, 0, 0.09, 0.095).box('white', 0.014, 0.04, 0.004, 0, 0.09, 0.095).box('white', 0.1, 0.006, 0.12, 0, 0.005, 0.12, -0.1);
    } else if (hid === 'medfull') { // a hard first-aid case: white shell, red band, black seam, latches and a carry handle
      K.box('white', 0.34, 0.2, 0.24, 0, 0.1, 0).box('red', 0.345, 0.07, 0.245, 0, 0.13, 0).box('dark', 0.35, 0.012, 0.25, 0, 0.1, 0);
      K.box('white', 0.15, 0.04, 0.006, 0, 0.15, 0.126).box('white', 0.04, 0.12, 0.006, 0, 0.13, 0.126).box('red', 0.13, 0.03, 0.004, 0, 0.13, -0.125);
      for (const s of [-1, 1]) K.box('grey', 0.04, 0.05, 0.02, s * 0.1, 0.11, 0.125); K.box('dark', 0.12, 0.02, 0.03, 0, 0.215, 0).box('dark', 0.02, 0.03, 0.03, -0.06, 0.205, 0).box('dark', 0.02, 0.03, 0.03, 0.06, 0.205, 0);
    } else if (hid === 'shieldcell') { // the Mini: a small glass capsule of glowing shield fluid with metal end caps and a grip band
      K.add('liquid', new THREE.CylinderGeometry(0.042, 0.042, 0.12, 14), 0, 0.09, 0).add('glassC', new THREE.CylinderGeometry(0.048, 0.048, 0.13, 14, 1, true), 0, 0.09, 0);
      K.add('grey', new THREE.CylinderGeometry(0.052, 0.05, 0.025, 14), 0, 0.165, 0).add('grey', new THREE.CylinderGeometry(0.05, 0.052, 0.025, 14), 0, 0.015, 0).add('dark', new THREE.CylinderGeometry(0.02, 0.02, 0.02, 10), 0, 0.185, 0);
      K.add('dark', new THREE.TorusGeometry(0.05, 0.006, 6, 18).rotateX(Math.PI / 2), 0, 0.09, 0);
    } else if (hid === 'shieldbat') { // the Shield Pot: a tall glass canister of shield fluid in a metal cage, with a valve and a carry loop
      K.add('liquid', new THREE.CylinderGeometry(0.085, 0.085, 0.24, 18), 0, 0.15, 0).add('glassC', new THREE.CylinderGeometry(0.095, 0.095, 0.26, 18, 1, true), 0, 0.15, 0);
      K.add('grey', new THREE.CylinderGeometry(0.105, 0.1, 0.035, 18), 0, 0.29, 0).add('grey', new THREE.CylinderGeometry(0.1, 0.11, 0.04, 18), 0, 0.02, 0);
      for (let i = 0; i < 4; i++) { const a = i / 4 * Math.PI * 2 + Math.PI / 4; K.box('dark', 0.014, 0.25, 0.014, Math.cos(a) * 0.1, 0.15, Math.sin(a) * 0.1); }
      K.add('dark', new THREE.TorusGeometry(0.1, 0.008, 6, 20).rotateX(Math.PI / 2), 0, 0.15, 0).add('grey', new THREE.CylinderGeometry(0.025, 0.025, 0.04, 10), 0, 0.325, 0).add('dark', new THREE.TorusGeometry(0.045, 0.007, 6, 16), 0, 0.36, 0);
    } else { // Field Stim: an auto-injector pen
      K.add('grey', new THREE.CylinderGeometry(0.022, 0.022, 0.2, 12).rotateZ(Math.PI / 2), 0, 0.05, 0).add('violet', new THREE.CylinderGeometry(0.016, 0.016, 0.08, 12).rotateZ(Math.PI / 2), 0.02, 0.05, 0);
      K.add('amber', new THREE.CylinderGeometry(0.024, 0.024, 0.03, 12).rotateZ(Math.PI / 2), -0.11, 0.05, 0).add('dark', new THREE.CylinderGeometry(0.004, 0.004, 0.03, 6).rotateZ(Math.PI / 2), 0.115, 0.05, 0);
    }
    geos = K.build('heal:' + hid); HEAL_GEO.set(hid, geos);
  }
  const g = new THREE.Group();
  for (const m in geos) { const [hex, o] = HEAL_MATS[m]; const mat = m === 'glassC' ? new THREE.MeshPhongMaterial({ color: hex, transparent: true, opacity: 0.35, shininess: 120, depthWrite: false }) : getMat(hex, o); const mesh = new THREE.Mesh(geos[m], mat); mesh.castShadow = m !== 'glassC'; if (m === 'glassC') mesh.renderOrder = 3; g.add(mesh); }
  return g;
}
