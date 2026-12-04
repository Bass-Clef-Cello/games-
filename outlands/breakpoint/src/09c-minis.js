// ============================================================================
// 09c-minis — four mini-bosses, one at each mini location, spawned at the
// start of every battle royale match (and on demand in the Playground).
// Every one has exactly 200 health and 350 shield, never builds, and runs on
// the normal bot rules (line of sight, reactions, per-shot accuracy, magazines
// and reloads) with its own weapon, behaviour and special attack.
//   Commander Hale (Ironwatch Outpost)  AR-42, controlled bursts, cover, Tactical Barrage
//   Ragnar         (Frostfang Keep)     Frostcleaver axe, very fast, dodges, Berserker Rush
//   Morrow         (Gloamwatch Ruins)   Relic Burst Rifle, keeps range, Phantom Decoy
//   Vexa           (Mirefang Camp)      Marshfang crossbow, evasive, Thorn Snare
// Rewards (once per boss): their signature weapon at Legendary, ammo, a Shield
// Pot and Minis, building materials and 125 Credits.
// ============================================================================
const MINI = { list: [], shells: [], snares: [], decoys: [] };
const MINI_STATS = { hp: 200, shield: 350, credits: 125, guardR: 75 };
const MINIS = {
  hale: { name: 'Commander Hale', title: 'The Warmaster', poi: 'Ironwatch Outpost', weapon: 'ar42', level: 'hale', team: 910, size: 1.04, ammo: { medium: 300 }, special: 'Tactical Barrage', cd: 16,
    outfit: O(SK.c, 0x3e4a30, 'armor', 0x2e3230, 0x2e3230, 'cargo', 0x1e1e1e, 'boot', 0x2a2218, 'short', { gloves: 0x2a2a26, body: 'mathletic' }) },
  ragnar: { name: 'Ragnar', title: 'The Frostborn', poi: 'Frostfang Keep', weapon: 'frostcleaver', level: 'ragnar', team: 911, size: 1.12, speedK: 1.45, ammo: {}, special: 'Berserker Rush', cd: 10, melee: true,
    outfit: O(SK.a, 0x5a4632, 'armor', 0x8a8e94, 0x3a3026, 'pants', 0x3a2a1c, 'boot', 0xc8742a, 'long', { gloves: 0x4a3a2a, body: 'mbroad' }) },
  morrow: { name: 'Morrow', title: 'The Relic Keeper', poi: 'Gloamwatch Ruins', weapon: 'relicburst', level: 'morrow', team: 912, size: 1.06, ammo: { medium: 300 }, special: 'Phantom Decoy', cd: 15,
    outfit: O(0xb8a898, 0x4a1a22, 'armor', 0xc8a040, 0x262426, 'pants', 0x1e1c1e, 'boot', 0x111111, 'bald', { hat: 'hood', hatCol: 0x3a1218, back: 'cape', backCol: 0x3a1218, gloves: 0x2a2224, body: 'mlean' }) },
  vexa: { name: 'Vexa', title: 'The Marsh Stalker', poi: 'Mirefang Camp', weapon: 'marshfang', level: 'vexa', team: 913, size: 1.0, speedK: 1.15, ammo: { bolts: 90 }, special: 'Thorn Snare', cd: 12,
    outfit: O(SK.d, 0x3a4a2a, 'jacket', 0x6a4a2a, 0x3e3424, 'cargo', 0x2a2218, 'boot', 0x1a140e, 'long', { hat: 'hood', hatCol: 0x2e3a22, back: 'quiver', backCol: 0x5a3e24, gloves: 0x4a3420, body: 'fathletic' }) },
};

// --- looks: extra armour and gear hung on the shared rig ----------------------------------------------------
function miniDress(id, R) {
  const std = (hex, o = {}) => new THREE.MeshStandardMaterial(Object.assign({ color: hex, roughness: 0.7, metalness: 0.1 }, o));
  const M = (g, m, p, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.castShadow = true; p.add(o); return o; };
  const B = (w, h, d) => new THREE.BoxGeometry(w, h, d), C = (r0, r1, h, n = 12) => new THREE.CylinderGeometry(r0, r1, h, n), Sph = (r, a = 0, b = Math.PI * 2, c = 0, d = Math.PI) => new THREE.SphereGeometry(r, 16, 10, a, b, c, d);
  const T = R.torso, Hd = R.head, gold = std(0xd8b04a, { metalness: 0.8, roughness: 0.3 });
  if (id === 'hale') {
    const vest = std(0x2e3230, { roughness: 0.8 }), olive = std(0x4a5a38), dark = std(0x1e2220);
    M(B(0.38, 0.4, 0.3), vest, T, 0, 0.36, 0.0); for (let i = 0; i < 3; i++) M(B(0.08, 0.1, 0.05), olive, T, -0.1 + i * 0.1, 0.24, 0.165);
    M(B(0.1, 0.06, 0.02), gold, T, 0.1, 0.48, 0.16); for (let i = 0; i < 3; i++) M(new THREE.OctahedronGeometry(0.018, 0), gold, T, 0.07 + i * 0.03, 0.42, 0.162); // commander's bars and stars
    for (const A of R.arms) { M(B(0.13, 0.1, 0.14), vest, A.sh, A.side * 0.03, 0.0, 0); M(B(0.05, 0.05, 0.01), std(0x6a7a4a), A.sh, A.side * 0.1, -0.05, 0.0).rotation.y = A.side * Math.PI / 2; }
    const ber = M(Sph(0.2, 0, Math.PI * 2, 0, Math.PI * 0.5), std(0x2a4a26, { roughness: 0.95 }), Hd, 0.02, 0.27, 0); ber.scale.set(1.15, 0.5, 1.1); ber.rotation.z = -0.25;
    M(C(0.035, 0.035, 0.012, 10), gold, Hd, -0.12, 0.31, 0.12).rotation.x = Math.PI / 2;
    M(B(0.2, 0.04, 0.03), dark, Hd, 0, 0.2, 0.17); // shades
    M(C(0.03, 0.03, 0.12, 8), dark, T, -0.17, 0.52, 0.05); // radio on the shoulder
  } else if (id === 'ragnar') {
    const iron = std(0x6a6e74, { metalness: 0.85, roughness: 0.4 }), fur = std(0x6a5038, { roughness: 1 }), fur2 = std(0x8a7050, { roughness: 1 }), beard = std(0xb0642a, { roughness: 0.95 }), leather = std(0x4a3424);
    const helm = M(Sph(0.215, 0, Math.PI * 2, 0, Math.PI * 0.55), iron, Hd, 0, 0.2, 0); helm.scale.set(1, 1.12, 1.05);
    M(B(0.03, 0.14, 0.03), iron, Hd, 0, 0.18, 0.205); M(C(0.22, 0.22, 0.035, 18), iron, Hd, 0, 0.2, 0); M(B(0.025, 0.2, 0.42), iron, Hd, 0, 0.36, 0); // nasal, rim, crest
    const bd = M(new THREE.ConeGeometry(0.13, 0.34, 10), beard, Hd, 0, -0.02, 0.1); bd.rotation.x = Math.PI + 0.35; for (const s of [-1, 1]) { const br = M(C(0.025, 0.015, 0.22, 6), beard, Hd, s * 0.05, -0.17, 0.15); br.rotation.x = 0.3; M(C(0.03, 0.03, 0.02, 8), iron, Hd, s * 0.05, -0.27, 0.18); }
    M(B(0.16, 0.03, 0.03), beard, Hd, 0, 0.12, 0.19); // moustache
    const mantle = M(new THREE.TorusGeometry(0.2, 0.09, 8, 18), fur, T, 0, 0.56, -0.01); mantle.rotation.x = Math.PI / 2; mantle.scale.set(1.2, 1, 0.9);
    const cape = M(B(0.5, 0.75, 0.05), fur2, T, 0, 0.2, -0.2); cape.rotation.x = 0.12;
    for (const A of R.arms) { M(Sph(0.11, 0, Math.PI * 2, 0, Math.PI * 0.55), iron, A.sh, A.side * 0.02, 0.03, 0); M(C(0.055, 0.06, 0.14, 10), leather, A.el, 0, -0.15, 0); M(new THREE.TorusGeometry(0.06, 0.012, 6, 14), iron, A.el, 0, -0.08, 0).rotation.x = Math.PI / 2; }
    M(B(0.42, 0.08, 0.26), leather, T, 0, 0.04, 0); M(C(0.05, 0.05, 0.02, 10), iron, T, 0, 0.04, 0.135).rotation.x = Math.PI / 2;
    for (const L of R.legs) { M(C(0.07, 0.065, 0.24, 10), fur, L.kn, 0, -0.25, 0); }
  } else if (id === 'morrow') {
    const plate = std(0x2a2628, { metalness: 0.6, roughness: 0.45 }), burg = std(0x5a1a24, { metalness: 0.3, roughness: 0.5 }), mask = std(0xc8b48a, { metalness: 0.5, roughness: 0.35 });
    const hood = M(Sph(0.25, 0, Math.PI * 2, 0, Math.PI * 0.62), std(0x3a1218, { roughness: 0.95 }), Hd, 0, 0.17, -0.02); hood.scale.set(1, 1.15, 1.12);
    M(new THREE.ConeGeometry(0.12, 0.3, 8), std(0x3a1218, { roughness: 0.95 }), Hd, 0, 0.32, -0.18).rotation.x = -1.9;
    const mk = M(Sph(0.19, -1.1, 2.2, 0.4, 1.5), mask, Hd, 0, 0.14, 0.02); mk.scale.set(1, 1.05, 1.08);
    for (const s of [-1, 1]) M(B(0.05, 0.016, 0.02), new THREE.MeshBasicMaterial({ color: 0xffc860 }), Hd, s * 0.06, 0.19, 0.205);
    M(B(0.012, 0.12, 0.012), gold, Hd, 0, 0.12, 0.21);
    M(B(0.36, 0.34, 0.06), plate, T, 0, 0.38, 0.13); M(B(0.22, 0.2, 0.03), burg, T, 0, 0.38, 0.165);
    M(new THREE.TorusGeometry(0.06, 0.012, 8, 20), gold, T, 0, 0.42, 0.185); M(new THREE.OctahedronGeometry(0.035, 0), std(0xff4a3a, { emissive: 0xaa1a10 }), T, 0, 0.42, 0.19); // relic medallion
    for (const A of R.arms) { M(Sph(0.12, 0, Math.PI * 2, 0, Math.PI * 0.55), plate, A.sh, A.side * 0.02, 0.03, 0); M(new THREE.TorusGeometry(0.1, 0.012, 6, 18, Math.PI), gold, A.sh, A.side * 0.02, 0.06, 0).rotation.y = Math.PI / 2; M(C(0.06, 0.055, 0.16, 10), plate, A.el, 0, -0.15, 0); }
    M(B(0.4, 0.07, 0.25), burg, T, 0, 0.04, 0); for (let i = 0; i < 3; i++) M(B(0.05, 0.05, 0.02), gold, T, -0.1 + i * 0.1, 0.04, 0.13);
    for (const L of R.legs) M(B(0.13, 0.22, 0.05), plate, L.kn, 0, -0.18, 0.07);
  } else if (id === 'vexa') {
    const leather = std(0x5a3e24, { roughness: 0.85 }), dark = std(0x2e3a22, { roughness: 0.95 }), bone = std(0xe8dcc0), feather = std(0x3a6a4a);
    M(B(0.34, 0.3, 0.28), leather, T, 0, 0.36, 0.0); const strap = M(B(0.06, 0.5, 0.31), dark, T, 0, 0.36, 0.0); strap.rotation.z = 0.7;
    for (let i = 0; i < 4; i++) M(C(0.02, 0.02, 0.07, 6), std(0x8a6a3a), T, -0.1 + i * 0.06, 0.38 + i * 0.065, 0.16).rotation.z = 0.7; // bolts on the bandolier
    for (let i = 0; i < 5; i++) { const a = -0.8 + i * 0.4; M(new THREE.ConeGeometry(0.012, 0.05, 5), bone, T, Math.sin(a) * 0.11, 0.53 - Math.cos(a) * 0.04, 0.12).rotation.x = Math.PI; } // tooth necklace
    M(B(0.18, 0.08, 0.03), dark, Hd, 0, 0.1, 0.17); // face scarf
    for (const s of [-1, 1]) { const f = M(B(0.02, 0.16, 0.05), feather, Hd, s * 0.17, 0.33, -0.08); f.rotation.z = -s * 0.5; }
    for (const A of R.arms) { M(C(0.058, 0.052, 0.17, 10), leather, A.el, 0, -0.14, 0); M(B(0.1, 0.08, 0.13), leather, A.sh, A.side * 0.03, 0.02, 0); }
    M(B(0.38, 0.06, 0.24), dark, T, 0, 0.04, 0); M(B(0.09, 0.12, 0.06), leather, T, 0.17, -0.04, 0.06); // belt and a snare pouch
    M(new THREE.TorusGeometry(0.06, 0.012, 5, 10), std(0x4a6a2a), T, -0.17, -0.02, 0.07).rotation.y = Math.PI / 2;
  }
}

// --- spawning ---------------------------------------------------------------------------------------------
function spawnMini(id, at, training) {
  const C = MINIS[id];
  const a = createActor({ name: C.name, isBot: true, isBoss: true, team: C.team, skinId: 'recruit' });
  scene.remove(a.model); a.rig = buildCharacter(C.outfit); miniDress(id, a.rig); a.model = a.rig.root; a.model.scale.setScalar(C.size); scene.add(a.model);
  a.mini = id; a.sizeK = C.size; a.speedK = C.speedK || 1; a.guardR = MINI_STATS.guardR; a.meleeMain = !!C.melee;
  a.pos.copy(at); a.state = 'ground'; a.home = at.clone();
  a.hp = a.hpMax = MINI_STATS.hp; a.shield = a.shieldMax = MINI_STATS.shield;
  a.slots[0] = { kind: 'weapon', wid: C.weapon, rarity: 'rare', mag: WEAPONS[C.weapon].mag }; a.mode = 'slot'; a.sel = 0;
  Object.assign(a.ammo, C.ammo); a.mcd = { special: C.cd * 0.5, dodge: 0 }; a.dmgLog = []; a.training = !!training; a.burstLen = 4;
  if (PLAYER) a.yaw = Math.atan2(-(PLAYER.pos.x - at.x), -(PLAYER.pos.z - at.z));
  initBot(a, C.level); MINI.list.push(a); MINIS_BY_POI[C.poi] = a;
  return a;
}
function spawnMinis() {
  if (!MINI_MARK.list.length) buildMiniMarkers();
  for (const id in MINIS) { if (MINI.list.some(a => a.mini === id && a.alive)) continue; const at = WORLD.miniSpots[id]; if (at) spawnMini(id, at.clone().setY(groundAt(at.x, at.z, at.y + 2)), false); }
}
function miniTrainingSpawn(id) {
  if (!MATCH || !PLAYER) return;
  for (const v of MINI.list) if (v.mini === id && v.alive) { v.alive = false; scene.remove(v.model); }
  MINI.list = MINI.list.filter(v => v.alive || v.mini !== id);
  const f = new THREE.Vector3(-Math.sin(PLAYER.yaw), 0, -Math.cos(PLAYER.yaw)); let at = PLAYER.pos.clone().addScaledVector(f, 6);
  for (const d of [22, 16, 10]) { const x = PLAYER.pos.x + f.x * d, z = PLAYER.pos.z + f.z * d, g = groundAt(x, z, PLAYER.pos.y + 3); if (Math.abs(g - PLAYER.pos.y) < 4) { at = new THREE.Vector3(x, g, z); break; } }
  FX.burst(at.x, at.y + 1, at.z, 40, { col: 0xff9a32, speed: 5, vy: 2, life: 0.8, size: 0.3 }); FX.burst(at.x, at.y + 0.5, at.z, 20, { col: 0x6a6a6a, speed: 3, vy: 2, life: 1.2, size: 1.2, grow: 2, solid: true });
  shockRing(at.clone().setY(at.y + 0.2), 6, 0xff9a32, 0.6);
  const a = spawnMini(id, at, true); announce(`${MINIS[id].name.toUpperCase()} — ${MINIS[id].title.toUpperCase()}`, `<span style="color:${MINI_COL}">Mini-boss</span> · 200 health · 350 shield`, 3); return a;
}

// --- shared helpers -----------------------------------------------------------------------------------------
function miniCd(a) { return MINIS[a.mini].cd; }
function miniSees(a, T) { if ((a.mSeeT = (a.mSeeT || 0) - 1 / 60) > 0) return a.mSees; a.mSeeT = 0.25; return (a.mSees = visibleTo(a, T, 110)); }
function miniDodge(a, dx, dz, speed, t) { a.vel.x = dx * speed; a.vel.z = dz * speed; a.knockT = t; FX.burst(a.pos.x, a.pos.y + 0.2, a.pos.z, 10, { col: a.mini === 'ragnar' ? 0xf2f6fa : 0x6a5a40, speed: 2, vy: 1, life: 0.5, size: 0.4, solid: true }); }
function sideOf(a, T) { const dx = T.pos.x - a.pos.x, dz = T.pos.z - a.pos.z, l = Math.hypot(dx, dz) || 1, s = Math.random() < 0.5 ? -1 : 1; return [-dz / l * s, dx / l * s, dx / l, dz / l]; }
// a spot behind a nearby tree or bush, on the far side from the target (Vexa)
function vegCover(a, T) {
  let best = null, bs = 1e9;
  for (const p of WORLD.props) { if (!p.alive || PROP_KINDS[p.kind].rock) continue; const d = Math.hypot(p.x - a.pos.x, p.z - a.pos.z); if (d < 4 || d > 26 || Math.hypot(p.x - a.home.x, p.z - a.home.z) > a.guardR) continue;
    const ox = p.x - T.pos.x, oz = p.z - T.pos.z, ol = Math.hypot(ox, oz) || 1, x = p.x + ox / ol * 2.2, z = p.z + oz / ol * 2.2, s = d + Math.random() * 6; if (s < bs) { bs = s; best = new THREE.Vector3(x, 0, z); } }
  return best;
}
function burstGate(a, lenMin, lenMax, pauseMin, pauseMax) {
  if (a.stats.shots !== a._ls) { a._ls = a.stats.shots; a.burstN = (a.burstN || 0) + 1; if (a.burstN >= a.burstLen) { a.fireCd = Math.max(a.fireCd, rand(pauseMin, pauseMax)); a.burstN = 0; a.burstLen = lenMin + Math.floor(Math.random() * (lenMax - lenMin + 1)); } }
}

// --- brain: thinking ----------------------------------------------------------------------------------------
const _mThink0 = botThink;
botThink = function (a) {
  if (!a.mini) return _mThink0(a);
  const B = a.bot, now = MATCH.time;
  if (B.target && (!B.target.alive || B.target.state === 'plane')) B.target = null;
  if ((B.state === 'cover' || B.state === 'flank') && B.goal && now < B.planEnd && !(B.state === 'cover' && a.reloadT <= 0 && now > B.planMin)) return;
  _mThink0(a);
  const T = B.target; if (!T || B.reactT > 0 || a.mini === 'ragnar') return;
  const d = a.pos.distanceTo(T.pos), it = heldItem(a);
  // reloading, or the shield is gone: break line of sight
  if (d < 80 && (a.reloadT > 0.3 || (it && it.mag === 0) || (a.shield <= 0 && Math.random() < 0.3)) && (B.coverCd || 0) < now) {
    const c = a.mini === 'vexa' ? vegCover(a, T) || voltarFindCover(a, T) : voltarFindCover(a, T); B.coverCd = now + 3;
    if (c) { B.state = 'cover'; B.goal = c; B.planEnd = now + 3; B.planMin = now + 1; return; }
  }
  // reposition: Hale and Morrow swing round to a new angle at their range; Vexa slips between bushes and trees
  const every = a.mini === 'vexa' ? rand(3.5, 5.5) : a.mini === 'morrow' ? rand(6, 9) : rand(7, 10);
  if ((B.flankAt ??= now + every) < now && d < 100) {
    B.flankAt = now + every; let g = null;
    if (a.mini === 'vexa') g = vegCover(a, T);
    if (!g) { const want = a.mini === 'morrow' ? 34 : 24, s = Math.random() < 0.5 ? -1 : 1, base = Math.atan2(a.pos.z - T.pos.z, a.pos.x - T.pos.x) + s * rand(0.6, 1.0); g = new THREE.Vector3(T.pos.x + Math.cos(base) * want, 0, T.pos.z + Math.sin(base) * want); }
    if (Math.hypot(g.x - a.home.x, g.z - a.home.z) < a.guardR) { B.state = 'flank'; B.goal = g; B.planEnd = now + 2.6; }
  }
};

// --- brain: every frame -----------------------------------------------------------------------------------
const _mUpdate0 = botUpdate;
botUpdate = function (a, dt) {
  if (!a.mini) return _mUpdate0(a, dt);
  for (const k in a.mcd) a.mcd[k] -= dt;
  if (a.actT > 0) { a.actT -= dt; a.vel.x *= 0.85; a.vel.z *= 0.85; moveActor(a, { x: 0, z: 0 }, {}, dt); if (a.actT <= 0 && a.onAct) { const f = a.onAct; a.onAct = null; f(); } return; }
  if (a.rush) { ragnarRush(a, dt); return; }
  _mUpdate0(a, dt);
  const B = a.bot, T = B.target; if (!T || !T.alive || B.reactT > 0 || !MATCH) return;
  const d = a.pos.distanceTo(T.pos), sees = miniSees(a, T), now = MATCH.time, hurt = a.dmgLog.reduce((s, e) => now - e.t < 0.7 ? s + e.n : s, 0);
  // keep shooting while moving to a new position
  if (B.state === 'flank' && sees && !MINIS[a.mini].melee) { const w = heldWeapon(a), aimP = botAim(a, T, w); a.yaw = Math.atan2(-(aimP.x - a.pos.x), -(aimP.z - a.pos.z)); if (w) botShoot(a, T, aimP, w, d); }
  if (a.mini === 'hale') {
    burstGate(a, 3, 5, 0.45, 0.75);
    if (a.mcd.special <= 0 && sees && d > 10 && d < 90) haleBarrage(a, T);
  } else if (a.mini === 'ragnar') {
    if (hurt > 14 && a.mcd.dodge <= 0 && d > 3.2 && a.onGround) { const [sx, sz] = sideOf(a, T); miniDodge(a, sx, sz, 17, 0.22); a.mcd.dodge = 2.0; }
    else if (a.mcd.special <= 0 && sees && d > 6 && d < 30 && a.onGround) ragnarRushStart(a, T);
  } else if (a.mini === 'morrow') {
    burstGate(a, 3, 3, 0.65, 0.95);
    if (d < 14 && a.mcd.dodge <= 0 && a.onGround) { const [, , fx, fz] = sideOf(a, T); miniDodge(a, -fx, -fz, 15, 0.3); a.mcd.dodge = 3; }
    if (a.mcd.special <= 0 && sees && d < 75) morrowDecoys(a, T);
  } else if (a.mini === 'vexa') {
    if (hurt > 12 && a.mcd.dodge <= 0 && a.onGround) { const [sx, sz] = sideOf(a, T); miniDodge(a, sx, sz, 15, 0.25); a.mcd.dodge = 1.8; }
    if (a.mcd.special <= 0 && sees && d < 45 && d > 5) vexaSnare(a, T);
  }
};

// --- Commander Hale: TACTICAL BARRAGE ---------------------------------------------------------------------
// he radios it in (1 s), then six shells land around where the target stood, each marked on the ground first
function haleBarrage(a, T) {
  a.mcd.special = miniCd(a); a.actT = 1.0; a.pose = 'radio';
  AUDIO.tone('sfx', { f: 900, dur: 0.08, vol: 0.2, type: 'square', pos: a.pos }); AUDIO.noise('sfx', { dur: 0.6, vol: 0.15, f: 2500, type: 'bandpass', pos: a.pos });
  if (T === PLAYER) toast('Commander Hale called in a TACTICAL BARRAGE — move!');
  const c = T.pos.clone();
  a.onAct = () => { a.pose = null; for (let i = 0; i < 6; i++) { const an = rand(0, 6.28), r = i === 0 ? 0 : rand(2.5, 8), x = c.x + Math.cos(an) * r, z = c.z + Math.sin(an) * r, y = groundAt(x, z, c.y + 4);
    const ring = new THREE.Mesh(geo('mBarrage', () => { const g = new THREE.RingGeometry(2.6, 3.4, 28); g.rotateX(-Math.PI / 2); return g; }), new THREE.MeshBasicMaterial({ color: 0xff3a1a, transparent: true, opacity: 0.6, depthWrite: false }));
    ring.position.set(x, y + 0.08, z); scene.add(ring); MINI.shells.push({ owner: a, pos: new THREE.Vector3(x, y, z), t: 1.3 + i * 0.28, max: 1.3 + i * 0.28, ring, whistle: false }); } };
}
// --- Ragnar: BERSERKER RUSH ------------------------------------------------------------------------------------
// roar (a red lane shows his path) -> straight charge (not homing) -> axe raised over a red circle -> strike -> recovery
function ragnarRushStart(a, T) {
  a.mcd.special = miniCd(a); const dx = T.pos.x - a.pos.x, dz = T.pos.z - a.pos.z, l = Math.hypot(dx, dz) || 1;
  a.rush = { ph: 'roar', t: 0.75, dir: new THREE.Vector3(dx / l, 0, dz / l), dist: l, T };
  a.yaw = Math.atan2(-dx, -dz); a.pose = 'roar';
  AUDIO.noise('sfx', { dur: 0.8, vol: 0.55, f: 420, fEnd: 160, type: 'lowpass', pos: a.pos }); AUDIO.tone('sfx', { f: 110, fEnd: 70, dur: 0.75, vol: 0.35, type: 'sawtooth', pos: a.pos });
  const lane = new THREE.Mesh(geo('mLane', () => { const g = new THREE.PlaneGeometry(2.2, 1); g.rotateX(-Math.PI / 2); g.translate(0, 0, -0.5); return g; }), new THREE.MeshBasicMaterial({ color: 0xff2a1a, transparent: true, opacity: 0.35, depthWrite: false }));
  lane.scale.z = Math.min(l + 3, 34); lane.scale.x = ACTOR_K; lane.position.set(a.pos.x, a.pos.y + 0.1, a.pos.z); lane.rotation.y = a.yaw; scene.add(lane); a.rush.lane = lane;
  if (T === PLAYER) toast('Ragnar is winding up a BERSERKER RUSH — get out of his path!');
}
function ragnarRush(a, dt) {
  const r = a.rush; r.t -= dt; const R = a.rig;
  if (r.ph === 'roar') { a.vel.x *= 0.8; a.vel.z *= 0.8; moveActor(a, { x: 0, z: 0 }, {}, dt); if (Math.random() < 0.5) FX.emit(a.pos.x, a.pos.y + 2, a.pos.z, { col: 0xff3a2a, speed: 1.5, life: 0.4, size: 0.3 }); r.lane.material.opacity = 0.25 + 0.2 * Math.sin(r.t * 30);
    if (r.t <= 0) { r.ph = 'charge'; r.t = Math.min(1.4, (r.dist + 2) / 24); r.start = a.pos.clone(); scene.remove(r.lane); } return; }
  if (r.ph === 'charge') {
    a.vel.x = r.dir.x * 24; a.vel.z = r.dir.z * 24; a.knockT = 0.05; moveActor(a, { x: 0, z: 0 }, {}, dt);
    if (Math.random() < 0.7) FX.emit(a.pos.x, a.pos.y + 0.2, a.pos.z, { col: 0xf2f6fa, speed: 1.5, vy: 1.5, life: 0.5, size: 0.5, solid: true });
    const hitSomeone = ACTORS.some(o => o.alive && o !== a && o.team !== a.team && o.state !== 'plane' && o.pos.distanceTo(a.pos) < 2.6 * ACTOR_K);
    const moved = a.pos.distanceTo(r.prev || r.start); r.prev = a.pos.clone();
    if (r.t <= 0 || hitSomeone || (moved < 0.05 && a.pos.distanceTo(r.start) > 0.5)) { r.ph = 'windup'; r.t = 0.55; a.pose = 'raise'; a.vel.x *= 0.1; a.vel.z *= 0.1;
      r.at = a.pos.clone().addScaledVector(r.dir, 1.6 * ACTOR_K); r.at.y = groundAt(r.at.x, r.at.z, a.pos.y + 2);
      r.ring = new THREE.Mesh(geo('mStrike', () => { const g = new THREE.RingGeometry(2.9, 3.4, 30); g.rotateX(-Math.PI / 2); return g; }), new THREE.MeshBasicMaterial({ color: 0xff2a1a, transparent: true, opacity: 0.7, depthWrite: false }));
      r.ring.position.copy(r.at).setY(r.at.y + 0.08); r.ring.scale.setScalar(ACTOR_K); scene.add(r.ring); AUDIO.tone('sfx', { f: 300, fEnd: 600, dur: 0.5, vol: 0.2, type: 'triangle', pos: a.pos }); }
    return; }
  if (r.ph === 'windup') { moveActor(a, { x: 0, z: 0 }, {}, dt); r.ring.material.opacity = 0.4 + 0.4 * Math.sin(r.t * 40);
    if (r.t <= 0) { r.ph = 'recover'; r.t = 0.8; a.pose = 'slam'; scene.remove(r.ring);
      for (const o of ACTORS) { if (!o.alive || o === a || o.team === a.team || o.state === 'plane') continue; const dd = Math.hypot(o.pos.x - r.at.x, o.pos.z - r.at.z); if (dd > 3.2 * ACTOR_K || Math.abs(o.pos.y - r.at.y) > 2.2 * ACTOR_K) continue;
        damageActor(o, 60, a, { weapon: 'Berserker Rush', kind: 'melee', knock: new THREE.Vector3(r.dir.x * 11, 5, r.dir.z * 11), from: a.pos.clone() }); }
      shockRing(r.at.clone().setY(r.at.y + 0.15), 4.5, 0x9fe8ff, 0.6, 2); FX.burst(r.at.x, r.at.y + 0.3, r.at.z, 40, { col: pick([0xdff6ff, 0x9fe8ff, 0xffffff]), speed: 7, vy: 4, life: 0.7, size: 0.3, grav: 12 });
      FX.burst(r.at.x, r.at.y + 0.3, r.at.z, 20, { col: 0xe8eef2, speed: 4, vy: 2, life: 1, size: 0.9, grow: 2, solid: true }); AUDIO.boom(r.at, 0.9); if (PLAYER && PLAYER.alive) addShake(clamp(0.5 - PLAYER.pos.distanceTo(r.at) / 40, 0, 0.5)); }
    return; }
  moveActor(a, { x: 0, z: 0 }, {}, dt); if (r.t <= 0) { a.rush = null; a.pose = null; }
}
// --- Morrow: PHANTOM DECOY ------------------------------------------------------------------------------------
// two look-alikes peel off to the sides and fade after a few seconds. They are scenery only: no hitbox, no
// damage, never shown as players on any map, and bots never target them.
function morrowDecoys(a, T) {
  a.mcd.special = miniCd(a);
  const dx = T.pos.x - a.pos.x, dz = T.pos.z - a.pos.z, l = Math.hypot(dx, dz) || 1, fx = dx / l, fz = dz / l;
  FX.burst(a.pos.x, a.pos.y + 1.2, a.pos.z, 40, { col: pick([0x8a1a2a, 0xd8b04a, 0x2a2628]), speed: 4, vy: 1, life: 0.9, size: 0.6, grow: 1.5, solid: true });
  AUDIO.tone('sfx', { f: 520, fEnd: 180, dur: 0.6, vol: 0.2, type: 'sine', pos: a.pos }); AUDIO.noise('sfx', { dur: 0.5, vol: 0.2, f: 900, type: 'bandpass', pos: a.pos });
  for (const s of [-1, 1]) {
    const R = buildCharacter(MINIS.morrow.outfit); miniDress('morrow', R); R.root.scale.setScalar(MINIS.morrow.size * ACTOR_K); R.root.position.copy(a.pos).addScaledVector(new THREE.Vector3(-fz * s, 0, fx * s), 1.2); scene.add(R.root);
    const dir = new THREE.Vector3(-fz * s - fx * 0.4, 0, fx * s - fz * 0.4).normalize();
    MINI.decoys.push({ R, dir, t: 5, yaw: Math.atan2(-dir.x, -dir.z), owner: a });
  }
  // Morrow himself slips the other way in the smoke
  const s = Math.random() < 0.5 ? -1 : 1; miniDodge(a, -fz * s * 0.7 - fx * 0.3, fx * s * 0.7 - fz * 0.3, 14, 0.3);
}
function updateDecoys(dt) {
  for (let i = MINI.decoys.length - 1; i >= 0; i--) { const D = MINI.decoys[i], P = D.R.root.position; D.t -= dt;
    const nx = P.x + D.dir.x * 5.5 * dt, nz = P.z + D.dir.z * 5.5 * dt, g = groundAt(nx, nz, P.y + 1.5);
    if (Math.abs(g - P.y) < 1.2 && !queryColliders(nx - 0.4, nz - 0.4, nx + 0.4, nz + 0.4, []).some(c => c.on !== false && c.y1 > g + 0.5 && c.y0 < g + 1.8)) { P.x = nx; P.z = nz; P.y = g; } else D.dir.set(-D.dir.z, 0, D.dir.x);
    D.R.root.rotation.y = Math.atan2(-D.dir.x, -D.dir.z) + Math.PI; animateRig(D.R, { speed: 5.5, state: 'run' }, dt);
    if (Math.random() < 0.08) FX.emit(P.x, P.y + rand(0.5, 2), P.z, { col: 0xd8b04a, speed: 0.3, vy: 0.6, life: 0.6, size: 0.12 });
    const near = PLAYER && PLAYER.pos.distanceTo(P) < 2.5 * ACTOR_K;
    if (D.t <= 0 || near || !D.owner.alive) { FX.burst(P.x, P.y + 1.1, P.z, 30, { col: pick([0x8a1a2a, 0xd8b04a, 0x3a3236]), speed: 3, vy: 1, life: 0.8, size: 0.7, grow: 1.5, solid: true }); scene.remove(D.R.root); MINI.decoys.splice(i, 1); }
  }
}
// --- Vexa: THORN SNARE ---------------------------------------------------------------------------------------
// a thrown bundle of thorns that arms on the ground; stepping in snaps it shut: 10 damage and a 60% slow for
// 2 s. You can still walk out of it. At most three of hers are out at once and each lasts 14 s.
function vexaSnare(a, T) {
  a.mcd.special = miniCd(a);
  const to = T.pos.clone().addScaledVector(T.vel, 0.6); to.y = groundAt(to.x, to.z, T.pos.y + 2);
  const from = a.pos.clone().setY(a.pos.y + 1.4), mine = MINI.snares.filter(s => s.owner === a);
  if (mine.length >= 3) { const old = mine[0]; scene.remove(old.m); MINI.snares.splice(MINI.snares.indexOf(old), 1); }
  const m = new THREE.Group();
  for (let i = 0; i < 12; i++) { const an = i / 12 * Math.PI * 2, t = new THREE.Mesh(geo('mThorn', () => new THREE.ConeGeometry(0.07, 0.55, 5)), getMat(i % 2 ? 0x3a4a22 : 0x5a3e24, { rough: 0.9 })); t.position.set(Math.cos(an) * 1.1, 0.2, Math.sin(an) * 1.1); t.rotation.set(Math.sin(an) * 0.8, 0, -Math.cos(an) * 0.8); m.add(t); }
  const ring = new THREE.Mesh(geo('mSnareR', () => { const g = new THREE.RingGeometry(1.0, 1.5, 24); g.rotateX(-Math.PI / 2); return g; }), new THREE.MeshBasicMaterial({ color: 0x6aff3a, transparent: true, opacity: 0.25, depthWrite: false })); ring.position.y = 0.05; m.add(ring);
  m.position.copy(from); scene.add(m);
  m.scale.setScalar(ACTOR_K); MINI.snares.push({ owner: a, m, from, to, fly: 0.5, life: 14, armed: false, r: 1.5 * ACTOR_K, snap: 0 });
  AUDIO.noise('sfx', { dur: 0.25, vol: 0.2, f: 1500, type: 'bandpass', pos: a.pos });
}
function updateSnares(dt) {
  for (let i = MINI.snares.length - 1; i >= 0; i--) { const S = MINI.snares[i];
    if (S.fly > 0) { S.fly -= dt; const k = 1 - Math.max(0, S.fly) / 0.5; S.m.position.lerpVectors(S.from, S.to, k); S.m.position.y += Math.sin(k * Math.PI) * 3; if (S.fly <= 0) { S.m.position.copy(S.to); S.armed = true; FX.burst(S.to.x, S.to.y + 0.2, S.to.z, 10, { col: 0x5a6a2e, speed: 2, life: 0.4, size: 0.2, solid: true }); } continue; }
    if (S.snap > 0) { S.snap -= dt; S.m.scale.setScalar((1 - (0.6 - S.snap) * 0.8) * ACTOR_K); if (S.snap <= 0) { scene.remove(S.m); MINI.snares.splice(i, 1); } continue; }
    S.life -= dt; if (S.life <= 0 || !S.owner.alive && S.life > 2) { if (S.life <= 0) { scene.remove(S.m); MINI.snares.splice(i, 1); continue; } S.life = 2; }
    S.m.children[S.m.children.length - 1].material.opacity = 0.18 + 0.1 * Math.sin(MATCH.time * 4);
    for (const o of ACTORS) { if (!o.alive || o.team === S.owner.team || o.state !== 'ground' || o.dummy) continue; if (Math.hypot(o.pos.x - S.to.x, o.pos.z - S.to.z) > S.r || Math.abs(o.pos.y - S.to.y) > 1.5 * ACTOR_K) continue;
      damageActor(o, 10, S.owner, { weapon: 'Thorn Snare', kind: 'trap', slow: 0.6 }); S.snap = 0.6;
      FX.burst(S.to.x, S.to.y + 0.4, S.to.z, 24, { col: pick([0x3a4a22, 0x6aff3a, 0x5a3e24]), speed: 4, vy: 2, life: 0.5, size: 0.2, solid: true }); AUDIO.noise('sfx', { dur: 0.2, vol: 0.4, f: 3000, fEnd: 800, type: 'bandpass', pos: S.to });
      if (o === PLAYER) toast('Caught in a Thorn Snare — slowed for 2 s'); break; }
  }
}
// --- Hale's shells ----------------------------------------------------------------------------------------------
function updateShells(dt) {
  for (let i = MINI.shells.length - 1; i >= 0; i--) { const S = MINI.shells[i]; S.t -= dt; S.ring.material.opacity = 0.35 + 0.35 * Math.abs(Math.sin(S.t * 10)); S.ring.scale.setScalar(0.85 + 0.15 * (1 - S.t / S.max));
    if (!S.whistle && S.t < 0.6) { S.whistle = true; AUDIO.tone('sfx', { f: 1400, fEnd: 500, dur: 0.6, vol: 0.18, type: 'sine', pos: S.pos }); }
    if (S.t <= 0) { scene.remove(S.ring); MINI.shells.splice(i, 1); if (S.owner.alive && MATCH) explode(S.pos.clone().setY(S.pos.y + 0.3), 3.4, 24, S.owner, { col: 0xffa040, name: 'Tactical Barrage', struct: 1.2, knock: 6 }); }
  }
}

// --- poses for the specials, laid over the normal animation ----------------------------------------------
const _mAnim0 = animateRig;
animateRig = function (R, s, dt) {
  _mAnim0(R, s, dt); const p = R.pose; if (!p) return; const A = R.arms[1], L = R.arms[0];
  if (p === 'radio') { L.sh.rotation.set(-0.4, 0, 2.3); L.el.rotation.set(-1.9, 0, 0); }
  else if (p === 'roar') { A.sh.rotation.set(0, 0, -1.2); L.sh.rotation.set(0, 0, 1.2); }
  else if (p === 'raise') { A.sh.rotation.set(-2.9, 0, 0); A.el.rotation.set(-0.4, 0, 0); L.sh.rotation.set(-2.7, 0, 0); }
  else if (p === 'slam') { A.sh.rotation.set(-0.6, 0, 0); L.sh.rotation.set(-0.5, 0, 0); }
};

// --- burst-fire weapons (the Relic Burst Rifle) in a person's hands: one pull fires the whole burst ---------------
const _mHeld0 = useHeld;
useHeld = function (a, trigger, aim, ads) {
  const it = heldItem(a), w = it && it.kind === 'weapon' && a.mode === 'slot' ? WEAPONS[it.wid] : null;
  if (!w || !w.burst || a.isBot) { a.burstLeft = 0; return _mHeld0(a, trigger, aim, ads); }
  if (a.burstLeft > 0 && a.burstItem === it) { if (it.mag <= 0 || a.reloadT > 0) a.burstLeft = 0; else if (a.fireCd <= 0) { _mHeld0(a, { down: true, pressed: true }, aim, ads); if (--a.burstLeft <= 0) a.fireCd = Math.max(a.fireCd, w.burstCd); } return; }
  const before = it.mag; _mHeld0(a, trigger, aim, ads);
  if (it.mag < before) { a.burstItem = it; a.burstLeft = w.burst - 1; if (!a.burstLeft) a.fireCd = Math.max(a.fireCd, w.burstCd); }
};

// --- per frame -------------------------------------------------------------------------------------------------
function updateMinis(dt) {
  if (!MATCH) return;
  for (const a of MINI.list) if (a.alive && a.rig) a.rig.pose = a.pose || null;
  updateShells(dt); updateSnares(dt); updateDecoys(dt); updateMiniMarkers();
  // camp fires and braziers at Frostfang Keep
  if (PLAYER && GFXQ.q.particles > 0.2) for (const f of WORLD.miniFires) { if (Math.hypot(f.x - PLAYER.pos.x, f.z - PLAYER.pos.z) > 140 || Math.random() > 0.5) continue; FX.emit(f.x + rand(-0.3, 0.3), f.y, f.z + rand(-0.3, 0.3), { col: pick([0xff8a2a, 0xffc040, 0xff5a1a]), speed: 0.4, vy: 2.2, life: 0.6, size: 0.35 }); if (Math.random() < 0.2) FX.emit(f.x, f.y + 1, f.z, { col: 0x5a5a5a, speed: 0.3, vy: 1.4, life: 2, size: 0.8, grow: 1.5, solid: true }); }
  for (const a of MINI.list) if (a.alive && a.dmgLog.length > 40) a.dmgLog = a.dmgLog.filter(e => MATCH.time - e.t < 2);
}
function miniDefeated(t, src) {
  const C = MINIS[t.mini]; if (t.rewarded) return; t.rewarded = true;
  announce(`${C.name.toUpperCase()} DEFEATED`, `<span style="color:${MINI_COL}">${esc(C.poi)}</span> is clear — ${src ? esc(src.name) : 'someone'} claims the spoils`, 3.5); AUDIO.jingle(true);
  const at = t.pos.clone().setY(t.pos.y + 1.2), w = WEAPONS[C.weapon];
  FX.burst(at.x, at.y, at.z, 50, { col: pick([0xff9a32, 0xffd080, 0xffffff]), speed: 6, vy: 3, life: 0.9, size: 0.3 });
  spawnPickup('weapon', { kind: 'weapon', wid: C.weapon, rarity: 'legendary', mag: w.mag }, at, true);
  const am = w.ammo || 'medium'; spawnPickup('ammo', { type: am, n: AMMO_PACK[am] * 2 }, at, true);
  spawnPickup('heal', { kind: 'heal', hid: 'shieldbat', count: 1 }, at, true); spawnPickup('heal', { kind: 'heal', hid: 'shieldcell', count: 3 }, at, true);
  for (const m of ['wood', 'stone', 'metal']) spawnPickup('mats', { mat: m, n: m === 'metal' ? 30 : 50 }, at, true);
  if (src === PLAYER) { if (!MATCH.training) { SAVE.addCredits(MINI_STATS.credits, `Defeated ${C.name}`); SAVE.save(); toast(`+${MINI_STATS.credits} Credits for defeating ${C.name}`); } else toast('Training: credits are only awarded in real matches'); }
  t.model.visible = false;
  for (const s of MINI.snares.filter(s => s.owner === t)) s.life = Math.min(s.life, 2);
}
const _mBoss0 = bossDefeated;
bossDefeated = function (t, src) { if (t.mini) return miniDefeated(t, src); return _mBoss0(t, src); };
const _mDrop0 = dropAll;
dropAll = function (a) { if (a.mini) { a.slots.fill(null); for (const k in a.ammo) a.ammo[k] = 0; for (const k in a.mats) a.mats[k] = 0; } return _mDrop0(a); };
function clearMinis() {
  for (const a of MINI.list) scene.remove(a.model); MINI.list = [];
  for (const s of MINI.shells) scene.remove(s.ring); for (const s of MINI.snares) scene.remove(s.m); for (const d of MINI.decoys) scene.remove(d.R.root);
  MINI.shells = []; MINI.snares = []; MINI.decoys = []; for (const k in MINIS_BY_POI) delete MINIS_BY_POI[k];
  for (const m of MINI_MARK.list) m.s.visible = false;
}

// --- one boss bar for whichever boss you're fighting (Voltar or a mini-boss) --------------------------------
updateBossBar = function () {
  let el = document.getElementById('bossBar'); let a = null, bd = 1e9;
  if (PLAYER && MATCH) for (const v of [...VOLTAR.list, ...MINI.list]) { if (!v.alive || (v.voltar && v.growT < 1)) continue; const d = v.pos.distanceTo(PLAYER.pos), lim = v.voltar ? 160 : 90; if (d < lim && d < bd) { bd = d; a = v; } }
  if (!a || MATCH.phase === 'ended' || (PLAYER && !PLAYER.alive)) { if (el) el.style.display = 'none'; return; }
  if (!el) { el = document.createElement('div'); el.id = 'bossBar'; el.innerHTML = '<div class="bbName"></div><div class="bbTrack"><div class="bbSh"></div></div><div class="bbTrack"><div class="bbHp"></div></div><div class="bbInfo"></div>'; document.body.appendChild(el); }
  el.style.display = 'block'; el.classList.toggle('mini', !!a.mini); el.classList.toggle('p2', a.vphase === 2);
  el.querySelector('.bbName').innerHTML = a.voltar ? `VOLTAR <span>— ${a.vphase === 2 ? 'OVERCLOCKED' : 'MECHANICAL GUARDIAN'}</span>` : `${esc(MINIS[a.mini].name.toUpperCase())} <span>— ${esc(MINIS[a.mini].title.toUpperCase())} · ${esc(MINIS[a.mini].poi.toUpperCase())}</span>`;
  el.querySelector('.bbSh').style.width = (a.shield / a.shieldMax * 100) + '%'; el.querySelector('.bbHp').style.width = (a.hp / a.hpMax * 100) + '%';
  el.querySelector('.bbInfo').textContent = `${Math.ceil(a.shield)} shield · ${Math.ceil(a.hp)} health${a.servoT > 0 ? ' · SERVO SHIELD UP' : ''}${a.mini ? ' · special: ' + MINIS[a.mini].special : ''}`;
};
