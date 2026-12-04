// ============================================================================
// 09b-voltar — VOLTAR, THE MECHANICAL ENFORCER. A world boss that crashes
// into the middle of Meridian City in a giant lightning blast as soon as the
// first storm circle has closed (and on demand in the Playground).
// He is an ordinary actor driven by the normal bot brain (line of sight,
// reaction time, per-shot accuracy, magazines and reloads), with his own
// level ('voltar': 65% accuracy, 0.7 s reactions, never builds) plus three
// abilities, cover-seeking and a second phase.
//   Phase 1 "Mechanical Guardian" -> Phase 2 "Overclocked" at 500 or less
//   health + shield: brighter, faster aura and shorter cooldowns only.
// Rewards: Exotic GEARSTORM-9, 350 Credits, one high-rarity weapon and two
// Shield Pots.
// ============================================================================
const VOLTAR = { list: [], pending: [], tex: null };
const VOLTAR_CFG = { hp: 500, shield: 500, size: 1.5, phase2At: 500, guardR: 150,
  cd: { gear: 6, servo: 12, over: 18 }, phase2Cd: 0.6, servoTime: 4, servoCut: 0.5,
  gear: { dmg: 30, aoe: 3.5, speed: 46, windup: 0.35 }, over: { speed: 26, time: 0.42, dmg: 25, r: 4.5 }, credits: 350 };
const VC = { black: 0x0d0e10, black2: 0x1a1c20, purple: 0x3b1860, purple2: 0x5a2a8a, g1: 0x0e3a22, g2: 0x1f8a4a, g3: 0x3aff8a, g4: 0xa8ffcf };

// --- the model ---------------------------------------------------------------------------------------------
function gearGeo(r, teeth, thick, key) {
  return geo('vgear' + key, () => {
    const parts = [new THREE.CylinderGeometry(r * 0.8, r * 0.8, thick, 24)];
    for (let i = 0; i < teeth; i++) { const a = i / teeth * Math.PI * 2, b = new THREE.BoxGeometry(r * 0.32, thick, r * 0.28); b.translate(r * 0.88, 0, 0); b.rotateY(a); parts.push(b); }
    const hub = new THREE.CylinderGeometry(r * 0.28, r * 0.28, thick * 1.6, 12); parts.push(hub);
    const g = mergeGeometries(parts.map(p => p.toNonIndexed()), false); parts.forEach(p => p.dispose()); g.computeVertexNormals(); return g;
  });
}
function voltarHoloTex() {
  if (VOLTAR.tex) return VOLTAR.tex;
  const c = document.createElement('canvas'); c.width = 512; c.height = 64; const x = c.getContext('2d');
  x.clearRect(0, 0, 512, 64); x.lineWidth = 3;
  for (let i = 0; i < 16; i++) {
    const cx = i * 32 + 16, col = i % 3 === 1 ? '#b07aff' : '#3aff8a'; x.strokeStyle = col; x.fillStyle = col;
    if (i % 4 === 0) { x.beginPath(); for (let k = 0; k < 6; k++) { const a = k / 6 * Math.PI * 2; x.lineTo(cx + Math.cos(a) * 11, 32 + Math.sin(a) * 11); } x.closePath(); x.stroke(); x.fillRect(cx - 3, 29, 6, 6); }
    else if (i % 4 === 1) { x.strokeRect(cx - 10, 22, 20, 20); x.beginPath(); x.moveTo(cx - 10, 32); x.lineTo(cx + 10, 32); x.stroke(); }
    else if (i % 4 === 2) { x.beginPath(); x.arc(cx, 32, 10, 0, Math.PI * 2); x.stroke(); x.beginPath(); x.arc(cx, 32, 4, 0, Math.PI * 2); x.fill(); }
    else { x.beginPath(); x.moveTo(cx - 10, 42); x.lineTo(cx, 22); x.lineTo(cx + 10, 42); x.stroke(); }
  }
  x.fillStyle = '#3aff8a'; x.fillRect(0, 6, 512, 2); x.fillRect(0, 56, 512, 2);
  VOLTAR.tex = new THREE.CanvasTexture(c); VOLTAR.tex.wrapS = THREE.RepeatWrapping; return VOLTAR.tex;
}
function buildVoltarModel(a) {
  const rig = buildCharacter(O(0x222428, VC.black, 'armor', VC.purple, VC.black2, 'pants', VC.black, 'boot', 0x111111, 'bald', { hat: 'knighthelm', hatCol: VC.black, glow: VC.g3, gloves: VC.black2, body: 'mbroad' }));
  const V = { spin: [], orbit: [], panels: [], glow: [], holo: [], vents: [], rig };
  const armor = new THREE.MeshStandardMaterial({ color: VC.black, metalness: 0.75, roughness: 0.62 });
  const armor2 = new THREE.MeshStandardMaterial({ color: VC.black2, metalness: 0.8, roughness: 0.4 });
  const purple = new THREE.MeshStandardMaterial({ color: VC.purple, metalness: 0.55, roughness: 0.38, emissive: 0x1a0830, emissiveIntensity: 0.6 });
  const gMid = new THREE.MeshStandardMaterial({ color: VC.g2, metalness: 0.6, roughness: 0.35 });
  const gDark = new THREE.MeshStandardMaterial({ color: VC.g1, metalness: 0.7, roughness: 0.45 });
  const steel = new THREE.MeshStandardMaterial({ color: 0x8a9096, metalness: 0.95, roughness: 0.22 });
  const glow = new THREE.MeshBasicMaterial({ color: VC.g3 }); V.glow.push(glow);
  const M = (g, m, p, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.castShadow = true; p.add(o); return o; };
  const box = (w, h, d, k) => geo('vbox' + k, () => new THREE.BoxGeometry(w, h, d));
  const cyl = (r0, r1, h, k, n = 12) => geo('vcyl' + k, () => new THREE.CylinderGeometry(r0, r1, h, n));
  const R = rig, T = R.torso;
  // robotic helmet with a glowing optical visor
  const helm = M(geo('vhelm', () => { const g = new THREE.SphereGeometry(0.235, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.62); g.scale(1, 1.08, 1.1); return g; }), armor, R.head, 0, 0.2, 0);
  M(geo('vjaw', () => { const g = new THREE.CylinderGeometry(0.2, 0.17, 0.16, 16, 1, false, -1.3, 2.6); return g; }), armor2, R.head, 0, 0.07, 0.02);
  M(geo('vvisor', () => { const g = new THREE.CylinderGeometry(0.242, 0.242, 0.065, 20, 1, true, -0.95, 1.9); return g; }), glow, R.head, 0, 0.2, 0.012);
  M(box(0.035, 0.09, 0.3, 'crest'), purple, R.head, 0, 0.44, -0.03);
  for (const s of [-1, 1]) { const e = M(cyl(0.055, 0.055, 0.06, 'ear'), gDark, R.head, s * 0.235, 0.2, 0); e.rotation.z = Math.PI / 2; M(cyl(0.022, 0.022, 0.07, 'earL'), glow, R.head, s * 0.27, 0.2, 0).rotation.z = Math.PI / 2; M(cyl(0.008, 0.008, 0.22, 'ant'), steel, R.head, s * 0.2, 0.36, -0.1).rotation.z = -s * 0.25; }
  // chest: purple panels, green core, vents
  M(box(0.36, 0.26, 0.06, 'chest'), armor, T, 0, 0.38, 0.135);
  for (const s of [-1, 1]) { M(box(0.13, 0.17, 0.03, 'chestP'), purple, T, s * 0.09, 0.4, 0.17); M(box(0.012, 0.15, 0.012, 'chestG'), glow, T, s * 0.165, 0.4, 0.17); }
  M(geo('vcore', () => new THREE.CylinderGeometry(0.045, 0.045, 0.03, 6)), glow, T, 0, 0.33, 0.175).rotation.x = Math.PI / 2;
  for (let i = 0; i < 3; i++) M(box(0.2, 0.014, 0.02, 'vent'), gDark, T, 0, 0.18 + i * 0.03, 0.15);
  M(cyl(0.2, 0.21, 0.09, 'belt', 16), armor2, T, 0, 0.03, 0); M(box(0.08, 0.06, 0.02, 'buckle'), gMid, T, 0, 0.03, 0.205);
  // back: power pack with two exposed turning gears and exhaust stacks (steam)
  M(box(0.34, 0.36, 0.14, 'pack'), armor, T, 0, 0.36, -0.2); M(box(0.3, 0.08, 0.02, 'packP'), purple, T, 0, 0.47, -0.275);
  for (const s of [-1, 1]) { const gq = M(gearGeo(0.075, 10, 0.03, 'b'), gMid, T, s * 0.08, 0.3, -0.28); gq.rotation.x = Math.PI / 2; V.spin.push({ m: gq, ax: 'y', v: s * 3 }); const st = M(cyl(0.03, 0.035, 0.18, 'stack'), steel, T, s * 0.13, 0.6, -0.22); V.vents.push(st); }
  // shoulders: reinforced pauldrons, joint gears, pistons down the arms
  for (const A of R.arms) {
    const s = A.side, pd = M(geo('vpaul', () => { const g = new THREE.SphereGeometry(0.15, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.55); g.scale(1.15, 0.85, 1.15); return g; }), armor, A.sh, s * 0.03, 0.03, 0);
    M(box(0.2, 0.03, 0.22, 'paulT'), purple, A.sh, s * 0.05, 0.1, 0).rotation.z = -s * 0.35; M(box(0.2, 0.012, 0.012, 'paulG'), glow, A.sh, s * 0.05, 0.075, 0.115).rotation.z = -s * 0.35;
    M(box(0.08, 0.05, 0.24, 'paulR'), gDark, A.sh, s * 0.16, 0.0, 0);
    const jg = M(gearGeo(0.06, 8, 0.025, 's'), gMid, A.sh, s * 0.15, -0.06, 0); jg.rotation.z = Math.PI / 2; V.spin.push({ m: jg, ax: 'y', v: 2.2 * s });
    M(cyl(0.055, 0.05, 0.22, 'upper'), armor2, A.sh, 0, -0.16, 0);
    const eg = M(gearGeo(0.05, 8, 0.02, 'e'), steel, A.el, s * 0.06, 0, 0); eg.rotation.z = Math.PI / 2; V.spin.push({ m: eg, ax: 'y', v: -2.6 * s });
    M(cyl(0.06, 0.05, 0.2, 'fore'), armor, A.el, 0, -0.13, 0); M(box(0.035, 0.16, 0.05, 'foreP'), purple, A.el, s * 0.05, -0.13, 0);
    M(cyl(0.016, 0.016, 0.2, 'pist'), steel, A.el, 0, -0.1, -0.065); M(cyl(0.026, 0.026, 0.11, 'pistS'), gDark, A.el, 0, -0.03, -0.065);
  }
  // legs: thigh pistons, knee gears, shin plates
  for (const L of R.legs) {
    const s = L.side; M(box(0.14, 0.26, 0.16, 'thigh'), armor, L.hp, 0, -0.2, 0.01); M(box(0.012, 0.2, 0.012, 'thighG'), glow, L.hp, s * 0.072, -0.2, 0.05);
    M(cyl(0.018, 0.018, 0.3, 'tp'), steel, L.hp, s * 0.085, -0.22, -0.04); M(cyl(0.03, 0.03, 0.14, 'tpS'), gDark, L.hp, s * 0.085, -0.12, -0.04);
    const kg = M(gearGeo(0.06, 9, 0.03, 'k'), gMid, L.kn, 0, 0, 0.07); kg.rotation.x = Math.PI / 2; V.spin.push({ m: kg, ax: 'y', v: 2.8 * s });
    M(box(0.13, 0.3, 0.06, 'shin'), armor, L.kn, 0, -0.2, 0.06); M(box(0.07, 0.2, 0.02, 'shinP'), purple, L.kn, 0, -0.2, 0.095);
    V.vents.push(M(cyl(0.02, 0.02, 0.05, 'kvent'), steel, L.kn, s * 0.07, -0.05, -0.05));
  }
  // --- the mechanical aura (child of the model so it scales and follows; never electrical)
  const aura = new THREE.Group(); rig.root.add(aura); V.aura = aura;
  const ringMat = new THREE.MeshBasicMaterial({ color: VC.g3, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false });
  const ringMat2 = new THREE.MeshBasicMaterial({ color: 0xb07aff, transparent: true, opacity: 0.45, blending: THREE.AdditiveBlending, depthWrite: false });
  V.ringMats = [ringMat, ringMat2];
  const ring1 = new THREE.Group(); ring1.position.y = 1.0; aura.add(ring1);
  ring1.add(new THREE.Mesh(geo('vring1', () => new THREE.TorusGeometry(0.95, 0.012, 6, 64)), ringMat));
  for (let i = 0; i < 24; i++) { const t = new THREE.Mesh(box(0.05, 0.02, 0.09, 'tick'), ringMat); const an = i / 24 * Math.PI * 2; t.position.set(Math.cos(an) * 0.95, 0, Math.sin(an) * 0.95); t.rotation.y = -an; ring1.add(t); }
  ring1.rotation.x = Math.PI / 2; V.spin.push({ m: ring1, ax: 'z', v: 0.8 });
  const ring2 = new THREE.Mesh(geo('vring2', () => new THREE.TorusGeometry(1.1, 0.008, 6, 64)), ringMat2); ring2.position.y = 1.2; ring2.rotation.set(Math.PI / 2 + 0.35, 0, 0); aura.add(ring2); V.ring2 = ring2;
  // holographic markings: a band of green/purple glyphs and a floor ring
  const tex = voltarHoloTex();
  const holoMat = new THREE.MeshBasicMaterial({ map: tex, color: 0xffffff, transparent: true, opacity: 0.7, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false });
  const band = new THREE.Mesh(geo('vband', () => new THREE.CylinderGeometry(0.78, 0.78, 0.13, 48, 1, true)), holoMat); band.position.y = 1.55; aura.add(band); V.holo.push(band);
  const floorMat = holoMat.clone(); floorMat.opacity = 0.55; V.floorMat = floorMat;
  const floor = new THREE.Mesh(geo('vfloor', () => { const g = new THREE.RingGeometry(0.9, 1.35, 48, 1); g.rotateX(-Math.PI / 2); return g; }), floorMat); floor.position.y = 0.04; aura.add(floor); V.holo.push(floor);
  V.holoMat = holoMat;
  // floating armor plates and small gears that orbit him
  for (let i = 0; i < 5; i++) { const p = new THREE.Mesh(box(0.16, 0.22, 0.03, 'float'), i % 2 ? purple : armor); const e = new THREE.Mesh(box(0.012, 0.18, 0.035, 'floatG'), glow); e.position.x = 0.08; p.add(e); aura.add(p); V.orbit.push({ m: p, r: 0.85 + (i % 2) * 0.15, y: 0.75 + i * 0.2, a: i / 5 * Math.PI * 2, v: 0.7 + i * 0.07, bob: i }); }
  for (let i = 0; i < 4; i++) { const g = new THREE.Mesh(gearGeo(0.07, 8, 0.025, 'o'), i % 2 ? gMid : steel); aura.add(g); V.orbit.push({ m: g, r: 1.05, y: 0.5 + i * 0.4, a: i / 4 * Math.PI * 2 + 0.4, v: -0.9, bob: i + 3, gear: true }); }
  // servo shield panels (only shown while Servo Shield is up)
  const servoMat = new THREE.MeshStandardMaterial({ color: VC.g2, metalness: 0.7, roughness: 0.3, emissive: VC.g3, emissiveIntensity: 0.35, transparent: true, opacity: 0.85 });
  const sg = new THREE.Group(); sg.position.y = 1.0; sg.visible = false; aura.add(sg); V.servo = sg;
  for (let i = 0; i < 6; i++) { const an = i / 6 * Math.PI * 2, p = new THREE.Mesh(geo('vservo', () => { const g = new THREE.CylinderGeometry(1.25, 1.25, 0.9, 8, 1, true, 0, 0.8); return g; }), servoMat); p.rotation.y = an; sg.add(p); const ed = new THREE.Mesh(geo('vservoE', () => new THREE.CylinderGeometry(1.27, 1.27, 0.04, 8, 1, true, 0, 0.8)), glow); ed.position.y = 0.45; p.add(ed); V.panels.push(p); }
  a.vrig = V; return rig;
}

// --- weapon fx: Precision Calibration ----------------------------------------------------------------------
// each consecutive hit tightens spread and recoil by 15% (4 stacks = -60%); two misses in a row reset it
const _vSpread0 = exoticSpreadMult;
exoticSpreadMult = function (a, item) { const X = exoticOf(item); if (X && X.fx === 'calibrate') return 1 - 0.15 * (item.calib || 0); return _vSpread0(a, item); };
const _vAfter0 = exoticAfterShot;
exoticAfterShot = function (a, item, hits, end) {
  const X = exoticOf(item);
  if (X && X.fx === 'calibrate') {
    if (hits.size) { item.calib = Math.min(4, (item.calib || 0) + 1); item.calibMiss = 0; if (item.calib === 4 && a === PLAYER && !item.calibToast) { item.calibToast = true; toast('Precision Calibration: fully calibrated'); } }
    else if (++item.calibMiss >= 2) { item.calib = 0; item.calibToast = false; }
    return;
  }
  return _vAfter0(a, item, hits, end);
};

// --- size: hitboxes and collision height grow with him ------------------------------------------------------
const _vHit0 = hitSpheres;
hitSpheres = function (a) { const s = _vHit0(a), k = actorK(a); if (k === 1) return s; return s.map(([y, r, h]) => [y * k, r * k, h]); };
// his drops are the rewards below, not whatever he was carrying
const _vDrop0 = dropAll;
dropAll = function (a) { if (a.voltar) { a.slots.fill(null); for (const k in a.ammo) a.ammo[k] = 0; for (const k in a.mats) a.mats[k] = 0; } return _vDrop0(a); };
// servo shield: damage taken is reduced while the plates spin
function voltarDefense(t, amount) { return t.voltar && t.servoT > 0 ? amount * VOLTAR_CFG.servoCut : amount; }

// --- spawning ---------------------------------------------------------------------------------------------
function meridianCentre() {
  const c = POIS.find(p => p.theme === 'city') || { x: 0, z: 0, r: 100 };
  // the open street spot nearest the middle of the city (never inside a tower)
  for (let r = 0; r < c.r * 0.6; r += 3) for (let k = 0; k < Math.max(1, Math.round(r / 2)); k++) {
    const an = k / Math.max(1, Math.round(r / 2)) * Math.PI * 2, x = c.x + Math.cos(an) * r, z = c.z + Math.sin(an) * r, g = H(x, z);
    if (g < waterAt(x, z) + 0.2 || onFootprint(x, z)) continue;
    const list = queryColliders(x - 2.2, z - 2.2, x + 2.2, z + 2.2, []); if (list.some(q => q.on !== false && q.y1 > g + 0.3 && q.y0 < g + 4)) continue;
    return new THREE.Vector3(x, groundAt(x, z, g + 1.5), z);
  }
  return new THREE.Vector3(c.x, groundAt(c.x, c.z, 400), c.z);
}
function voltarSummon(at, opt = {}) {
  if (!MATCH) return;
  voltarStrike(at);
  VOLTAR.pending.push({ at: at.clone(), t: 0.55, M: MATCH, training: !!opt.training });
}
function voltarStrike(at) {
  // a giant lightning blast where he lands (the only lightning in his kit)
  const top = at.y + 280;
  for (let b = 0; b < 7; b++) {
    const pts = []; let x = at.x + rand(-3, 3) * (b ? 6 : 0.3), z = at.z + rand(-3, 3) * (b ? 6 : 0.3);
    const tx = at.x + (b ? rand(-7, 7) : 0), tz = at.z + (b ? rand(-7, 7) : 0);
    for (let y = top; y > at.y; y -= rand(6, 14)) { pts.push(x, y, z); x += rand(-4, 4) + (tx - x) * 0.18; z += rand(-4, 4) + (tz - z) * 0.18; }
    pts.push(tx, at.y, tz);
    for (let k = 0; k < (b ? 1 : 3); k++) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pts.map((v, i) => i % 3 === 1 ? v : v + (k ? rand(-0.35, 0.35) : 0)), 3)); const m = new THREE.Line(g, new THREE.LineBasicMaterial({ color: b ? 0xbcd8ff : 0xffffff, transparent: true, opacity: 1, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })); scene.add(m); BOLTS.push({ m, life: 0.9 + b * 0.05, max: 0.9 + b * 0.05 }); }
  }
  // ground arcs out from the impact
  for (let i = 0; i < 10; i++) { const an = rand(0, 6.28), r = rand(6, 16); boltLine(at.clone().setY(at.y + 0.3), new THREE.Vector3(at.x + Math.cos(an) * r, groundAt(at.x + Math.cos(an) * r, at.z + Math.sin(an) * r, at.y + 4) + 0.2, at.z + Math.sin(an) * r), 0xcfe2ff, 0.6, 1.2); }
  const col = new THREE.Mesh(geo('vcolumn', () => { const g = new THREE.CylinderGeometry(2.2, 3.2, 300, 16, 1, true); g.translate(0, 150, 0); return g; }), new THREE.MeshBasicMaterial({ color: 0xdfefff, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }));
  col.position.copy(at); scene.add(col); VOLTAR.column = { m: col, t: 0.9 };
  flashSphere(at.clone().setY(at.y + 2), 16, 0xe8f2ff, 0.7); shockRing(at.clone().setY(at.y + 0.2), 34, 0xbfe0ff, 1.1, 2); shockRing(at.clone().setY(at.y + 0.3), 18, 0xffffff, 0.7);
  FX.burst(at.x, at.y + 1, at.z, 120, { col: pick([0xffffff, 0xcfe2ff, 0xa8c8ff]), speed: 16, vy: 6, life: 0.9, size: 0.45 });
  FX.burst(at.x, at.y + 0.5, at.z, 50, { col: 0x5a5a5a, speed: 9, vy: 5, life: 1.6, size: 1.6, grow: 2, solid: true, drag: 2 });
  FX.burst(at.x, at.y + 0.3, at.z, 40, { col: 0x3a3226, speed: 8, vy: 9, life: 1.2, size: 0.3, solid: true, grav: 18 });
  WEATHER.flash = 1.6;
  AUDIO.boom(at, 2.6); AUDIO.noise('sfx', { dur: 2.6, vol: 0.9, f: 3200, fEnd: 60, pos: at }); AUDIO.noise('ambient', { dur: 3.2, vol: 0.6, f: 240, fEnd: 40 });
  if (PLAYER && PLAYER.alive) addShake(clamp(1.2 - PLAYER.pos.distanceTo(at) / 140, 0.15, 1));
  // the shock knocks nearby players back (no damage: it's his entrance)
  for (const o of ACTORS) { if (!o.alive || o.state !== 'ground' || o.voltar) continue; const dx = o.pos.x - at.x, dz = o.pos.z - at.z, d = Math.hypot(dx, dz); if (d > 14 || d < 0.1) continue; o.vel.x += dx / d * (14 - d) * 1.3; o.vel.z += dz / d * (14 - d) * 1.3; o.vel.y = Math.max(o.vel.y, 5); o.onGround = false; o.knockT = 0.35; }
}
function spawnVoltar(at, training) {
  const a = createActor({ name: 'Voltar', isBot: true, isBoss: true, team: 901, skinId: 'recruit' });
  scene.remove(a.model); a.rig = buildVoltarModel(a); a.model = a.rig.root; a.model.scale.setScalar(0.01); a.growK = 0.01; scene.add(a.model);
  a.voltar = true; a.sizeK = VOLTAR_CFG.size; a.guardR = VOLTAR_CFG.guardR; a.growT = 0;
  a.pos.copy(at); a.state = 'ground'; a.hp = VOLTAR_CFG.hp; a.hpMax = VOLTAR_CFG.hp; a.shield = VOLTAR_CFG.shield; a.shieldMax = VOLTAR_CFG.shield; a.home = at.clone();
  a.slots[0] = { kind: 'weapon', wid: 'gearstorm', rarity: 'exotic', mag: WEAPONS.gearstorm.mag };
  a.slots[1] = { kind: 'weapon', wid: 'breacher', rarity: 'epic', mag: WEAPONS.breacher.mag };
  a.mode = 'slot'; a.sel = 0; a.ammo.medium = 240; a.ammo.shells = 40; a.invuln = 1.5;
  a.vphase = 1; a.vcd = { gear: 2.5, servo: 3, over: 5 }; a.servoT = 0; a.gearWind = 0; a.dashT = 0; a.dmgLog = []; a.training = training;
  if (PLAYER) a.yaw = Math.atan2(-(PLAYER.pos.x - at.x), -(PLAYER.pos.z - at.z));
  initBot(a, 'voltar'); VOLTAR.list.push(a);
  announce('VOLTAR — THE MECHANICAL ENFORCER', `<span style="color:#3aff8a">Phase 1: Mechanical Guardian</span> · ${training ? 'He has landed in front of you' : 'He has landed in the middle of Meridian City'}`, 4.5);
  feed('<b style="color:#3aff8a">Voltar</b> has arrived in Meridian City', true);
  AUDIO.tone('sfx', { f: 70, fEnd: 140, dur: 1.4, vol: 0.4, type: 'sawtooth', pos: at }); AUDIO.noise('sfx', { dur: 1.1, vol: 0.5, f: 5000, fEnd: 900, type: 'highpass', pos: at });
  return a;
}
// the storm hook: called when a storm circle has finished closing
function voltarOnCircle(z) {
  if (!MATCH || MATCH.training || MATCH.voltarDone || z.phase !== 1) return;
  MATCH.voltarDone = true; voltarSummon(meridianCentre());
}
function voltarTrainingSpawn() {
  if (!MATCH || !PLAYER || VOLTAR.pending.length) return; for (const v of VOLTAR.list) if (v.alive) { v.alive = false; scene.remove(v.model); }
  VOLTAR.list = VOLTAR.list.filter(v => v.alive);
  const f = new THREE.Vector3(-Math.sin(PLAYER.yaw), 0, -Math.cos(PLAYER.yaw)); let at = null;
  for (const d of [26, 20, 14, 9]) { const x = PLAYER.pos.x + f.x * d, z = PLAYER.pos.z + f.z * d, g = groundAt(x, z, PLAYER.pos.y + 3); if (Math.abs(g - PLAYER.pos.y) < 4) { at = new THREE.Vector3(x, g, z); break; } }
  voltarSummon(at || PLAYER.pos.clone().addScaledVector(f, 6), { training: true });
}

// --- brain: abilities, cover and repositioning on top of the normal bot logic ------------------------------
function voltarCd(a, k) { return VOLTAR_CFG.cd[k] * (a.vphase === 2 ? VOLTAR_CFG.phase2Cd : 1); }
function voltarFindCover(a, T) {
  // a nearby spot the target can't see (walls, cars, buildings), not too far from home
  let best = null, bs = 1e9; const eye = new THREE.Vector3(T.pos.x, T.pos.y + 1.6, T.pos.z), dir = new THREE.Vector3();
  for (let i = 0; i < 18; i++) {
    const an = i / 18 * Math.PI * 2 + rand(0, 0.3), r = rand(5, 16), x = a.pos.x + Math.cos(an) * r, z = a.pos.z + Math.sin(an) * r, g = groundAt(x, z, a.pos.y + 2.5);
    if (Math.abs(g - a.pos.y) > 2.2 || g < waterAt(x, z) + 0.1 || Math.hypot(x - a.home.x, z - a.home.z) > a.guardR) continue;
    if (queryColliders(x - 0.7, z - 0.7, x + 0.7, z + 0.7, []).some(q => q.on !== false && q.y1 > g + 0.4 && q.y0 < g + 2.8)) continue;
    const tgt = new THREE.Vector3(x, g + 2.2, z), d = dir.subVectors(tgt, eye).length(); dir.normalize();
    if (!raycastWorld(eye, dir, d - 0.5, { coarse: true })) continue; // exposed
    const s = r + Math.hypot(x - T.pos.x, z - T.pos.z) * 0.15; if (s < bs) { bs = s; best = new THREE.Vector3(x, g, z); }
  }
  return best;
}
const _vThink0 = botThink;
botThink = function (a) {
  if (!a.voltar) return _vThink0(a);
  const B = a.bot, now = MATCH.time;
  if (B.target && (!B.target.alive || B.target.state === 'plane')) B.target = null;
  // keep a sub-plan (taking cover / flanking) until it's done
  if ((B.state === 'cover' || B.state === 'flank') && B.goal && now < B.planEnd && !(B.state === 'cover' && a.reloadT <= 0 && a.servoT <= 0 && now > B.planMin)) return;
  _vThink0(a);
  const T = B.target; if (!T || B.reactT > 0) return;
  const d = a.pos.distanceTo(T.pos), it = heldItem(a), w = it && it.kind === 'weapon' ? WEAPONS[it.wid] : null;
  // reloading or badly hurt with the servo plates down: break line of sight
  const exposedHurt = a.shield <= 0 && a.servoT <= 0 && a.vcd.servo > 1.5 && Math.random() < 0.35;
  if (d < 70 && (a.reloadT > 0.4 || (it && it.kind === 'weapon' && it.mag === 0) || exposedHurt) && (B.coverCd || 0) < now) {
    const c = voltarFindCover(a, T); B.coverCd = now + 3; if (c) { B.state = 'cover'; B.goal = c; B.planEnd = now + 3.5; B.planMin = now + 1.2; return; }
  }
  // reposition every so often: swing round to the side of the target at his preferred range
  if ((B.flankAt ??= now + rand(5, 8)) < now && d > 9 && d < 90) {
    B.flankAt = now + rand(6, 10) * (a.vphase === 2 ? 0.8 : 1); const want = w && w.cat === 'shotgun' ? 8 : 26, s = Math.random() < 0.5 ? -1 : 1;
    const base = Math.atan2(a.pos.z - T.pos.z, a.pos.x - T.pos.x) + s * rand(0.7, 1.1), x = T.pos.x + Math.cos(base) * want, z = T.pos.z + Math.sin(base) * want;
    if (Math.hypot(x - a.home.x, z - a.home.z) < a.guardR) { B.state = 'flank'; B.goal = new THREE.Vector3(x, 0, z); B.planEnd = now + 2.6; }
  }
};
const _vUpdate0 = botUpdate;
botUpdate = function (a, dt) {
  if (!a.voltar) return _vUpdate0(a, dt);
  if (a.growT < 1) { a.growT = Math.min(1, a.growT + dt * 1.8); a.growK = 0.2 + 0.8 * a.growT; if (a.growT < 1) return; }
  if (a.dashT > 0) { voltarDash(a, dt); return; }
  if (a.gearWind > 0) { a.gearWind -= dt; a.vel.x *= 0.8; a.vel.z *= 0.8; if (a.gearWind <= 0) voltarGearFire(a); }
  _vUpdate0(a, dt);
  for (const k in a.vcd) a.vcd[k] -= dt;
  const B = a.bot, T = B.target; if (!T || !T.alive || B.reactT > 0 || !MATCH) return;
  const d = a.pos.distanceTo(T.pos), sees = (a.vSeeT = (a.vSeeT || 0) - dt) > 0 ? a.vSees : (a.vSeeT = 0.25, a.vSees = visibleTo(a, T, 120));
  // keeps firing while he swings round to a new angle
  if (B.state === 'flank' && sees) { const w = heldWeapon(a), aimP = botAim(a, T, w); a.yaw = Math.atan2(-(aimP.x - a.pos.x), -(aimP.z - a.pos.z)); if (w) botShoot(a, T, aimP, w, d); }
  // SERVO SHIELD: when he is taking real damage
  const now = MATCH.time; a.dmgLog = a.dmgLog.filter(e => now - e.t < 2);
  const recent = a.dmgLog.reduce((s, e) => s + e.n, 0);
  if (a.vcd.servo <= 0 && (recent > 55 || (a.shield <= 0 && recent > 25))) voltarServo(a);
  // GEAR BURST: mid range, clear shot
  if (a.vcd.gear <= 0 && sees && d > 6 && d < 70 && a.gearWind <= 0 && a.reloadT <= 0) { a.gearWind = VOLTAR_CFG.gear.windup; a.gearT = T; a.vcd.gear = voltarCd(a, 'gear'); voltarChargeFx(a); }
  // OVERDRIVE: close the gap (or escape a flank) with a hydraulic dash
  if (a.vcd.over <= 0 && a.onGround && sees && ((d > 14 && d < 45) || (d < 6 && a.shield <= 0))) voltarOverdrive(a, T, d);
};
function voltarHand(a) { const g = a.rig.arms[1].grip; g.updateWorldMatrix(true, false); return new THREE.Vector3().setFromMatrixPosition(g.matrixWorld); }
function voltarChargeFx(a) {
  const h = voltarHand(a); FX.burst(h.x, h.y, h.z, 14, { col: VC.g3, speed: 1.5, life: 0.35, size: 0.18 });
  AUDIO.tone('sfx', { f: 220, fEnd: 880, dur: VOLTAR_CFG.gear.windup, vol: 0.22, type: 'square', pos: a.pos });
}
function voltarGearFire(a) {
  const T = a.gearT; if (!T || !T.alive || !a.alive) return; const G = VOLTAR_CFG.gear, from = voltarHand(a);
  const d = from.distanceTo(T.pos), tt = d / G.speed, aim = new THREE.Vector3(T.pos.x + T.vel.x * tt, T.pos.y + 1.1 * actorK(T) + T.vel.y * tt * 0.3, T.pos.z + T.vel.z * tt);
  const target = maybeMiss(a, T, aim, d, 80), dir = target.sub(from).normalize();
  const p = spawnProjectile({ owner: a, pos: from, vel: dir.multiplyScalar(G.speed), grav: 0, dmg: G.dmg, aoe: G.aoe, struct: 1.5, kind: 'gear', knock: 6, name: 'Gear Burst', life: 2.5 });
  p.mesh.lookAt(from.clone().add(p.vel)); p.spin = true;
  AUDIO.noise('sfx', { dur: 0.25, vol: 0.4, f: 2400, fEnd: 500, type: 'bandpass', pos: from }); AUDIO.tone('sfx', { f: 140, fEnd: 60, dur: 0.2, vol: 0.3, type: 'square', pos: from });
  FX.burst(from.x, from.y, from.z, 10, { col: 0xdfe8e0, speed: 2, vy: 1, life: 0.5, size: 0.5, solid: true, grow: 1.5 });
}
function voltarServo(a) {
  a.servoT = VOLTAR_CFG.servoTime; a.vcd.servo = voltarCd(a, 'servo'); a.vrig.servo.visible = true; a.vrig.servo.scale.setScalar(0.2);
  AUDIO.tone('sfx', { f: 90, fEnd: 320, dur: 0.5, vol: 0.3, type: 'sawtooth', pos: a.pos }); AUDIO.noise('sfx', { dur: 0.4, vol: 0.3, f: 1800, type: 'bandpass', pos: a.pos });
  if (PLAYER && a.pos.distanceTo(PLAYER.pos) < 80) toast('Voltar raised his SERVO SHIELD — damage halved for 4 s');
}
function voltarOverdrive(a, T, d) {
  a.vcd.over = voltarCd(a, 'over');
  // straight in when far, a sideways burst when someone is in his face
  let dx = T.pos.x - a.pos.x, dz = T.pos.z - a.pos.z; const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l;
  if (d < 6) { const s = Math.random() < 0.5 ? -1 : 1; [dx, dz] = [-dz * s, dx * s]; }
  else { const sw = rand(-0.3, 0.3), c = Math.cos(sw), s = Math.sin(sw); [dx, dz] = [dx * c - dz * s, dx * s + dz * c]; }
  a.dashDir = new THREE.Vector3(dx, 0, dz); a.dashT = Math.min(VOLTAR_CFG.over.time, (d - 4) / VOLTAR_CFG.over.speed + 0.05); if (d < 6) a.dashT = 0.3;
  a.yaw = Math.atan2(-dx, -dz);
  AUDIO.noise('sfx', { dur: 0.45, vol: 0.55, f: 4200, fEnd: 800, type: 'highpass', pos: a.pos }); AUDIO.tone('sfx', { f: 60, fEnd: 120, dur: 0.35, vol: 0.35, type: 'sawtooth', pos: a.pos });
  for (const L of a.rig.legs) { L.kn.updateWorldMatrix(true, false); const p = new THREE.Vector3().setFromMatrixPosition(L.kn.matrixWorld); FX.burst(p.x, p.y, p.z, 12, { col: 0xe8efe8, speed: 2.5, vy: 1, life: 0.8, size: 0.7, grow: 2, solid: true }); }
}
function voltarDash(a, dt) {
  a.dashT -= dt; const V = VOLTAR_CFG.over; a.vel.x = a.dashDir.x * V.speed; a.vel.z = a.dashDir.z * V.speed; a.knockT = 0.05;
  moveActor(a, { x: 0, z: 0 }, {}, dt);
  if (Math.random() < 0.6) FX.emit(a.pos.x, a.pos.y + 0.3, a.pos.z, { col: VC.g3, speed: 0.5, life: 0.4, size: 0.5 });
  if (a.dashT <= 0) {
    a.vel.x *= 0.2; a.vel.z *= 0.2; const at = a.pos.clone().setY(a.pos.y + 0.2);
    explode(at, V.r, V.dmg, a, { col: VC.g3, name: 'Overdrive', struct: 1, knock: 10 });
    shockRing(at, V.r * 1.6, 0x9a8a6a, 0.6, 2); FX.burst(at.x, at.y, at.z, 30, { col: 0x6a5a40, speed: 7, vy: 5, life: 0.9, size: 0.35, solid: true, grav: 16 });
    FX.burst(at.x, at.y + 0.5, at.z, 18, { col: 0xe8efe8, speed: 3, vy: 1.5, life: 1.0, size: 1.0, grow: 2.5, solid: true });
    if (PLAYER && PLAYER.alive) addShake(clamp(0.5 - PLAYER.pos.distanceTo(at) / 60, 0, 0.5));
  }
}

// --- per frame: aura, phases, servo, timers ---------------------------------------------------------------
function updateVoltar(dt) {
  for (let i = VOLTAR.pending.length - 1; i >= 0; i--) { const P = VOLTAR.pending[i]; if (P.M !== MATCH) { VOLTAR.pending.splice(i, 1); continue; } P.t -= dt; if (P.t <= 0) { VOLTAR.pending.splice(i, 1); spawnVoltar(P.at, P.training); } }
  if (VOLTAR.column) { const C = VOLTAR.column; C.t -= dt; C.m.material.opacity = Math.max(0, C.t / 0.9) * 0.85; C.m.scale.x = C.m.scale.z = 1 + (0.9 - C.t) * 1.5; if (C.t <= 0) { scene.remove(C.m); C.m.material.dispose(); VOLTAR.column = null; } }
  for (const p of PROJ) if (p.spin) p.mesh.rotateX(dt * 26);
  const now = MATCH ? MATCH.time : 0;
  for (const a of VOLTAR.list) {
    if (!a.alive) continue; const V = a.vrig, p2 = a.vphase === 2, k = p2 ? 2.1 : 1;
    if (a.vphase === 1 && a.hp + a.shield <= VOLTAR_CFG.phase2At) voltarPhase2(a);
    for (const s of V.spin) s.m.rotation[s.ax] += s.v * k * dt;
    V.ring2.rotation.z += dt * 0.6 * k; V.ring2.rotation.x = Math.PI / 2 + 0.35 * Math.sin(now * 0.7);
    for (const o of V.orbit) { o.a += o.v * k * dt; o.m.position.set(Math.cos(o.a) * o.r, o.y + Math.sin(now * 1.7 + o.bob) * 0.06, Math.sin(o.a) * o.r); o.m.rotation.y = -o.a + Math.PI / 2; if (o.gear) o.m.rotation.x += dt * 4 * k; }
    VOLTAR.tex.offset.x = (now * 0.05 * k) % 1;
    V.holo[0].rotation.y -= dt * 0.5 * k; V.holo[1].rotation.y += dt * 0.25 * k;
    const pulse = 0.5 + 0.5 * Math.sin(now * (p2 ? 7 : 3));
    V.holoMat.opacity = (p2 ? 0.85 : 0.55) + pulse * 0.15; V.ringMats[0].opacity = (p2 ? 0.8 : 0.5) + pulse * 0.15; V.ringMats[1].opacity = p2 ? 0.7 : 0.4;
    // steam from the exhaust stacks and knee vents, and small robotic particles
    if ((a.steamT = (a.steamT || 0) - dt) <= 0 && GFXQ.q.particles > 0.2) {
      a.steamT = p2 ? 0.07 : 0.16; const vent = pick(V.vents); vent.updateWorldMatrix(true, false); const vp = new THREE.Vector3().setFromMatrixPosition(vent.matrixWorld);
      FX.emit(vp.x, vp.y + 0.1, vp.z, { col: 0xdfe6e2, speed: 0.3, vy: 1.6, life: 1.1, size: 0.45, grow: 1.4, solid: true, drag: 1 });
      const an = rand(0, 6.28), r = rand(0.6, 1.5) * a.sizeK; FX.emit(a.pos.x + Math.cos(an) * r, a.pos.y + rand(0.2, 2.6), a.pos.z + Math.sin(an) * r, { col: Math.random() < 0.7 ? (Math.random() < 0.5 ? VC.g3 : VC.g4) : 0xb07aff, speed: 0.2, vy: rand(0.4, 1.2), life: 0.9, size: 0.09 });
    }
    // servo shield plates spin up, then retract
    if (a.servoT > 0) { a.servoT -= dt; const s = V.servo; s.scale.setScalar(Math.min(1, s.scale.x + dt * 5)); s.rotation.y += dt * 3.2 * k; if (a.servoT <= 0) s.visible = false; }
    if (a.dmgLog.length > 40) a.dmgLog = a.dmgLog.filter(e => now - e.t < 2);
  }
  VOLTAR.list = VOLTAR.list.filter(a => a.alive || a.deathT == null || now - a.deathT < 1);
  updateBossBar();
}
function voltarPhase2(a) {
  a.vphase = 2; a.vcd.gear = Math.min(a.vcd.gear, 1); a.vcd.over = Math.min(a.vcd.over, 2);
  for (const m of a.vrig.glow) m.color.set(0x6affa8);
  a.vrig.aura.scale.setScalar(1.12);
  announce('VOLTAR — PHASE 2: OVERCLOCKED', 'His systems are running hot: faster abilities, brighter aura', 3.5);
  const at = a.pos.clone().setY(a.pos.y + 1.5); shockRing(a.pos.clone().setY(a.pos.y + 0.2), 12, VC.g3, 0.8, 2); FX.burst(at.x, at.y, at.z, 60, { col: pick([VC.g3, 0xb07aff, VC.g4]), speed: 7, vy: 2, life: 0.9, size: 0.25 });
  FX.burst(at.x, at.y, at.z, 30, { col: 0xe8efe8, speed: 3, vy: 2, life: 1.4, size: 1.2, grow: 2.5, solid: true });
  AUDIO.tone('sfx', { f: 110, fEnd: 440, dur: 1.0, vol: 0.4, type: 'sawtooth', pos: a.pos });
}
function voltarDefeated(t, src) {
  announce('VOLTAR DEFEATED', `${src ? esc(src.name) : 'Someone'} shut down the Mechanical Enforcer`, 4); AUDIO.jingle(true);
  const at = t.pos.clone().setY(t.pos.y + 1.2);
  FX.burst(at.x, at.y, at.z, 80, { col: pick([VC.g3, 0xb07aff, 0xffffff]), speed: 9, vy: 3, life: 1.1, size: 0.3 }); FX.burst(at.x, at.y, at.z, 40, { col: 0x2a2a2a, speed: 6, vy: 6, life: 1.4, size: 0.25, solid: true, grav: 14 });
  shockRing(t.pos.clone().setY(t.pos.y + 0.2), 10, VC.g3, 0.8);
  spawnPickup('weapon', exoticItem('gearstorm'), at, true);
  spawnPickup('weapon', rollWeapon('drop'), at, true);
  spawnPickup('heal', { kind: 'heal', hid: 'shieldbat', count: 2 }, at, true);
  if (src === PLAYER) { if (!MATCH.training) { SAVE.addCredits(VOLTAR_CFG.credits, 'Defeated Voltar'); SAVE.save(); toast(`+${VOLTAR_CFG.credits} Credits for defeating Voltar`); } else toast('Training: credits are only awarded in real matches'); }
  t.model.visible = false;
}
const _vBoss0 = bossDefeated;
bossDefeated = function (t, src) { if (t.voltar) return voltarDefeated(t, src); return _vBoss0(t, src); };

// --- boss health bar --------------------------------------------------------------------------------------
function updateBossBar() {
  let el = document.getElementById('bossBar'); const a = VOLTAR.list.find(v => v.alive && v.growT >= 1 && PLAYER && v.pos.distanceTo(PLAYER.pos) < 160);
  if (!a || !MATCH) { if (el) el.style.display = 'none'; return; }
  if (!el) { el = document.createElement('div'); el.id = 'bossBar'; el.innerHTML = '<div class="bbName"></div><div class="bbTrack"><div class="bbSh"></div></div><div class="bbTrack"><div class="bbHp"></div></div><div class="bbInfo"></div>'; document.body.appendChild(el); }
  el.style.display = 'block';
  el.querySelector('.bbName').innerHTML = `VOLTAR <span>— ${a.vphase === 2 ? 'OVERCLOCKED' : 'MECHANICAL GUARDIAN'}</span>`;
  el.querySelector('.bbSh').style.width = (a.shield / a.shieldMax * 100) + '%'; el.querySelector('.bbHp').style.width = (a.hp / a.hpMax * 100) + '%';
  el.querySelector('.bbInfo').textContent = `${Math.ceil(a.shield)} shield · ${Math.ceil(a.hp)} health${a.servoT > 0 ? ' · SERVO SHIELD UP' : ''}`;
  el.classList.toggle('p2', a.vphase === 2);
}
function clearVoltar() { for (const a of VOLTAR.list) scene.remove(a.model); VOLTAR.list = []; VOLTAR.pending = []; if (VOLTAR.column) { scene.remove(VOLTAR.column.m); VOLTAR.column = null; } const el = document.getElementById('bossBar'); if (el) el.style.display = 'none'; }
