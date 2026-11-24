// ============================================================================
// 07-actors — players (human and bot share everything here): movement,
// stamina, collision, swimming, mantling, weapons, reloading, healing,
// harvesting, and the third-person camera.
// ============================================================================
let PLAYER = null, ACTOR_ID = 1;
function newStats() { return { elims: 0, botElims: 0, humanElims: 0, damage: 0, taken: 0, built: 0, destroyed: 0, mats: 0, chests: 0, healed: 0, distance: 0, m1: 0, abilityUses: 0, supers: 0, bosses: 0, artifacts: 0, phases: 0, shots: 0, hits: 0 }; }
function createActor(o) {
  const a = Object.assign({
    id: ACTOR_ID++, name: 'Player', isBot: false, team: 0, pos: new THREE.Vector3(), vel: new THREE.Vector3(), yaw: 0, pitch: 0,
    hp: 100, shield: 0, alive: true, state: 'ground', onGround: false, crouch: false, slide: false, slideT: 0, sprinting: false,
    stamina: CONFIG.stamina.max, staminaDelay: 0, slots: [null, null, null, null, null], sel: 0, mode: 'tool',
    ammo: { light: 0, medium: 0, heavy: 0, shells: 0, rockets: 0, bolts: 0, cells: 0 }, mats: { wood: 0, stone: 0, metal: 0 },
    element: null, superCharge: 0, superCd: 0, abCd: [0, 0, 0], m1Cd: 0, fireCd: 0, reloadT: 0, healT: 0, swingT: 0, kick: 0,
    invuln: 0, stats: newStats(), skinId: 'recruit', back: null, glider: null, wrap: null, fallVy: 0, lastPos: new THREE.Vector3(),
  }, o);
  a.rig = buildCharacter(outfitFor(a.skinId)); a.model = a.rig.root; scene.add(a.model);
  if (a.back) setBack(a.rig, COSMETICS[a.back]); if (a.rig.cape === undefined) { }
  a.heldKey = ''; ACTORS.push(a); return a;
}
function removeActor(a) { scene.remove(a.model); if (a.gliderMesh) scene.remove(a.gliderMesh); const i = ACTORS.indexOf(a); if (i >= 0) ACTORS.splice(i, 1); }
function heldItem(a) { return a.mode === 'slot' ? a.slots[a.sel] : null; }
function heldWeapon(a) { const it = heldItem(a); return it && it.kind === 'weapon' ? WEAPONS[it.wid] : a.mode === 'tool' ? WEAPONS.harvester : null; }
function refreshHeldModel(a) {
  const it = heldItem(a); let key = a.mode + ':' + (it ? (it.kind === 'weapon' ? it.wid + it.rarity : it.hid) : '') + (a.element && a.mode === 'element' ? a.element.id : '');
  if (key === a.heldKey) return; a.heldKey = key; a.rig.weapon.clear();
  const wrap = a.wrap ? COSMETICS[a.wrap] : null;
  if (a.mode === 'tool') a.rig.weapon.add(buildWeaponModel(WEAPONS.harvester, 'common', wrap));
  else if (a.mode === 'element' && a.element) { const e = ELEMENTS[a.element.id]; const orb = new THREE.Mesh(geo('handOrb', () => new THREE.SphereGeometry(0.14, 12, 10)), new THREE.MeshBasicMaterial({ color: e.color })); orb.position.z = 0.1; a.rig.weapon.add(orb); }
  else if (it && it.kind === 'weapon') a.rig.weapon.add(buildWeaponModel(WEAPONS[it.wid], it.rarity, wrap));
  else if (it && it.kind === 'heal') { const m = part(geo('healHand', () => new THREE.BoxGeometry(0.22, 0.16, 0.16)), it.hid.startsWith('shield') ? 0x3d8bff : 0xe8e8e8); a.rig.weapon.add(m); }
}

// ---------------------------------------------------------------------------
// Surfaces & collision
// ---------------------------------------------------------------------------
const PR = 0.42; // player radius
function groundAt(x, z, maxY, out, ignore) {
  let best = H(x, z), ref = null; const list = queryColliders(x - PR, z - PR, x + PR, z + PR, _qc);
  for (const c of list) {
    if (ignore && c.ref === ignore) continue;
    if (c.kind === 'ramp') { if (x < c.x0 || x > c.x1 || z < c.z0 || z > c.z1) continue; const y = rampY(c, x, z); if (y <= maxY + 0.5 && y > best) { best = y; ref = c.ref; } continue; }
    if (x < c.x0 - PR * 0.6 || x > c.x1 + PR * 0.6 || z < c.z0 - PR * 0.6 || z > c.z1 + PR * 0.6) continue;
    if (c.y1 <= maxY && c.y1 > best) { best = c.y1; ref = c.ref; }
  }
  if (out) out.ref = ref; return best;
}
const _gOut = {};
function collideActor(a, height) {
  const foot = a.pos.y, head = foot + height; let blockedTop = null;
  const list = queryColliders(a.pos.x - PR - 1, a.pos.z - PR - 1, a.pos.x + PR + 1, a.pos.z + PR + 1, _qc);
  for (const c of list) {
    if (c.kind === 'ramp') continue;
    if (c.y1 <= foot + 0.55 || c.y0 >= head) continue;
    const cx = clamp(a.pos.x, c.x0, c.x1), cz = clamp(a.pos.z, c.z0, c.z1);
    let dx = a.pos.x - cx, dz = a.pos.z - cz; const d2 = dx * dx + dz * dz;
    if (d2 >= PR * PR) continue;
    if (d2 > 1e-8) { const d = Math.sqrt(d2), push = PR - d; a.pos.x += dx / d * push; a.pos.z += dz / d * push; }
    else { // centre inside the box: shortest way out
      const opts = [[a.pos.x - c.x0 + PR, -1, 0], [c.x1 - a.pos.x + PR, 1, 0], [a.pos.z - c.z0 + PR, 0, -1], [c.z1 - a.pos.z + PR, 0, 1]].sort((p, q) => p[0] - q[0]);
      a.pos.x += opts[0][1] * opts[0][0]; a.pos.z += opts[0][2] * opts[0][0];
    }
    if (c.y1 - foot < 2.3 && c.y1 - foot > 0.55) blockedTop = Math.max(blockedTop ?? -1e9, c.y1);
    if (a.vel.y > 0 && c.y0 > foot + 1 && c.y0 < head + 0.2) a.vel.y = 0;
  }
  return blockedTop;
}
function isWater(a) { return H(a.pos.x, a.pos.z) < WORLD.water - 1.4 && a.pos.y < WORLD.water - 0.6; }

// wish: {x, z} world-space direction scaled 0..1; flags: {jump, sprint, crouch}
function moveActor(a, wish, flags, dt) {
  const M = CONFIG.move, S = CONFIG.stamina;
  if (a.rootT > 0) { a.rootT -= dt; wish = { x: 0, z: 0 }; flags = {}; }
  const slowMul = a.slowT > 0 ? 1 - a.slowAmt : 1; if (a.slowT > 0) { a.slowT -= dt; if (a.slowT <= 0) a.slowAmt = 0; }
  const wl = Math.hypot(wish.x, wish.z);
  const swimming = isWater(a);
  // stamina & sprint
  const wantsSprint = flags.sprint && wl > 0.3 && !a.crouch && !a.ads && a.state === 'ground' && !swimming;
  if (wantsSprint && (a.sprinting ? a.stamina > 0 : a.stamina >= S.minToSprint)) { a.sprinting = true; a.stamina = Math.max(0, a.stamina - S.drain * dt); a.staminaDelay = S.regenDelay; if (a.stamina <= 0) a.sprinting = false; }
  else { a.sprinting = false; if (a.staminaDelay > 0) a.staminaDelay -= dt; else a.stamina = Math.min(S.max, a.stamina + S.regen * dt); }
  // slide: crouch while sprinting
  if (flags.crouch && a.sprinting && a.onGround && !a.slide) { a.slide = true; a.slideT = 0.9; const f = M.slide / Math.max(0.01, wl); a.vel.x = wish.x * f; a.vel.z = wish.z * f; }
  if (a.slide) { a.slideT -= dt; if (a.slideT <= 0 || !a.onGround) a.slide = false; }
  a.crouch = !!flags.crouch && !a.sprinting;
  let speed = swimming ? M.swim : a.crouch ? M.crouch : a.sprinting ? M.sprint : a.ads ? M.ads : M.walk;
  if (a.state === 'downed') speed = 1.6;
  if (a.healT > 0) speed = Math.min(speed, M.ads);
  speed *= slowMul;
  const accel = a.onGround || swimming ? 60 : 12;
  if (!a.slide && !(a.knockT > 0)) {
    const tx = wish.x * speed, tz = wish.z * speed;
    const k = Math.min(1, accel * dt / Math.max(speed, 1));
    a.vel.x += (tx - a.vel.x) * (a.onGround || swimming ? Math.min(1, dt * 14) : k);
    a.vel.z += (tz - a.vel.z) * (a.onGround || swimming ? Math.min(1, dt * 14) : k);
  } else if (a.slide) { a.vel.x *= Math.exp(-dt * 1.1); a.vel.z *= Math.exp(-dt * 1.1); }
  if (a.knockT > 0) a.knockT -= dt;
  // vertical
  if (swimming) { a.state = a.state === 'ground' ? 'ground' : a.state; a.swim = true; const target = WORLD.water - 1.35; a.vel.y += (target - a.pos.y) * 6 * dt - a.vel.y * 3 * dt; if (flags.jump) a.vel.y = 3; }
  else { a.swim = false; a.vel.y -= M.gravity * dt; if (flags.jump && a.onGround && a.state === 'ground' && !a.crouch) { a.vel.y = M.jump; a.onGround = false; } }
  if (a.vel.y < a.fallVy) a.fallVy = a.vel.y;
  const ox = a.pos.x, oz = a.pos.z;
  a.pos.x += a.vel.x * dt; a.pos.z += a.vel.z * dt; a.pos.y += a.vel.y * dt;
  const height = a.state === 'downed' ? 0.8 : a.crouch || a.slide ? 1.25 : 1.9;
  const blockedTop = collideActor(a, height);
  // mantle onto ledges (climbing)
  if (blockedTop != null && wl > 0.5 && (flags.jump || !a.onGround) && blockedTop - a.pos.y < 2.3 && a.state === 'ground' && !swimming) {
    a.pos.y = blockedTop + 0.02; a.vel.y = 2; a.pos.x += wish.x * 0.35; a.pos.z += wish.z * 0.35; a.mantleT = 0.3;
  }
  const g = groundAt(a.pos.x, a.pos.z, a.pos.y + 0.6, _gOut); a.groundRef = _gOut.ref;
  if (a.pos.y <= g + 0.02 && a.vel.y <= 0.5) {
    if (!a.onGround && a.fallVy < -24 && a.state === 'ground' && !swimming && MATCH && !MATCH.training) damageActor(a, (-a.fallVy - 24) * 3.5, null, { kind: 'fall' });
    a.pos.y = g; a.vel.y = 0; a.onGround = true; a.fallVy = 0;
  } else if (a.pos.y > g + 0.25) a.onGround = false;
  if (a.pos.y < g - 0.5) { a.pos.y = g; } // never fall through the world
  // world bounds
  const r = Math.hypot(a.pos.x, a.pos.z); if (r > 640) { a.pos.x *= 640 / r; a.pos.z *= 640 / r; }
  a.stats.distance += Math.hypot(a.pos.x - ox, a.pos.z - oz) * (a.state === 'ground' ? 1 : 0);
}

// ---------------------------------------------------------------------------
// Weapons, reload, healing, harvesting
// ---------------------------------------------------------------------------
const _mz = new THREE.Vector3(), _ad = new THREE.Vector3();
function muzzlePos(a, out) { // forward (-sin, -cos), right (cos, -sin)
  const fx = -Math.sin(a.yaw), fz = -Math.cos(a.yaw), rx = Math.cos(a.yaw), rz = -Math.sin(a.yaw);
  return out.set(a.pos.x + rx * 0.35 + fx * 0.6, a.pos.y + (a.crouch ? 1.05 : 1.45), a.pos.z + rz * 0.35 + fz * 0.6);
}
function startReload(a) {
  const it = heldItem(a); if (!it || it.kind !== 'weapon') return false; const w = WEAPONS[it.wid];
  if (!w.ammo || it.mag >= w.mag || a.ammo[w.ammo] <= 0 || a.reloadT > 0) return false;
  a.reloadT = w.reload; a.reloadFor = it; a.healT = 0; return true;
}
function tickActorTimers(a, dt) {
  if (a.fireCd > 0) a.fireCd -= dt; if (a.m1Cd > 0) a.m1Cd -= dt; if (a.swingT > 0) a.swingT -= dt; if (a.invuln > 0) a.invuln -= dt;
  a.kick = Math.max(0, a.kick - dt * 6);
  for (let i = 0; i < 3; i++) if (a.abCd[i] > 0) a.abCd[i] -= dt;
  if (a.superCd > 0) { a.superCd -= dt; if (a.superCd <= 0 && a === PLAYER && a.element && a.superCharge >= CONFIG.superElims) announce('ELEMENTAL SUPREMACY READY!', '', 2.5); }
  if (a.burnT > 0) { a.burnT -= dt; a.burnAcc = (a.burnAcc || 0) + a.burnDps * dt; if (a.burnAcc >= 1) { const n = Math.floor(a.burnAcc); a.burnAcc -= n; damageActor(a, n, a.burnSrc, { kind: 'burn', weapon: 'Burning' }); } if (Math.random() < 0.4) FX.emit(a.pos.x, a.pos.y + 1, a.pos.z, { col: 0xff7a1a, speed: 0.8, vy: 2, life: 0.5, size: 0.3 }); }
  if (a.reloadT > 0) {
    if (heldItem(a) !== a.reloadFor) a.reloadT = 0;
    else { a.reloadT -= dt; if (a.reloadT <= 0) { const it = a.reloadFor, w = WEAPONS[it.wid]; const n = Math.min(w.mag - it.mag, a.ammo[w.ammo]); it.mag += n; a.ammo[w.ammo] -= n; } }
  }
  if (a.healT > 0) {
    const it = heldItem(a);
    if (!it || it !== a.healItem) a.healT = 0;
    else { a.healT -= dt; if (a.healT <= 0) { const h = HEALS[it.hid]; healActor(a, h.hp, h.hpCap, h.sh, h.shCap); it.count--; if (it.count <= 0) a.slots[a.sel] = null; AUDIO.tone('sfx', { f: 660, fEnd: 1200, dur: 0.3, vol: 0.2, pos: a.pos }); } }
  }
}
function canHeal(a, it) { const h = HEALS[it.hid]; return (h.hp && a.hp < (h.hpCap ?? 100)) || (h.sh && a.shield < (h.shCap ?? 100)); }
// trigger: {down, pressed}; aim: world point
function useHeld(a, trigger, aim, ads) {
  if (a.state !== 'ground' || a.emote) return;
  if (a.mode === 'element') { if (trigger.down) castM1(a, aim); return; }
  if (a.mode === 'build') return;
  const it = heldItem(a);
  if (a.mode === 'tool' || (it && it.kind === 'weapon' && WEAPONS[it.wid].cat === 'melee')) { if (trigger.down) meleeSwing(a, a.mode === 'tool' ? WEAPONS.harvester : WEAPONS[it.wid], aim); return; }
  if (!it) return;
  if (it.kind === 'heal') { if (trigger.pressed && a.healT <= 0) { if (canHeal(a, it)) { a.healT = HEALS[it.hid].time; a.healItem = it; a.reloadT = 0; } else if (a === PLAYER) toast('Already full'); } return; }
  const w = WEAPONS[it.wid];
  if (a.reloadT > 0 || a.fireCd > 0) return;
  if (!(w.auto ? trigger.down : trigger.pressed)) return;
  if (it.mag <= 0) { if (!startReload(a) && trigger.pressed && a === PLAYER) AUDIO.tone('ui', { f: 200, dur: 0.05, vol: 0.2, type: 'square' }); return; }
  a.healT = 0;
  const m = muzzlePos(a, _mz); const dir = _ad.subVectors(aim, m).normalize();
  const moving = Math.hypot(a.vel.x, a.vel.z) > 1;
  let spread = (ads ? w.ads : w.spread) * (moving ? 1.35 : 1) * (a.onGround ? 1 : 1.8) * (a.crouch ? 0.8 : 1);
  if (w.proj) {
    const p = w.proj; spawnProjectile({ owner: a, pos: m.clone(), vel: dir.clone().multiplyScalar(p.speed), grav: p.grav, dmg: w.dmg * RARITY[it.rarity].mult, aoe: p.aoe, struct: p.struct, kind: p.kind, knock: p.knock, slow: p.slow, name: w.name, life: 5, headMult: p.aoe ? 1 : 1.5 });
  } else { const hit = fireHitscan(a, it, m, dir, spread); if (hit) a.stats.hits++; }
  a.stats.shots++; it.mag--; a.fireCd = 1 / w.rate; a.kick = Math.min(1, a.kick + (w.cat === 'sniper' || w.cat === 'shotgun' ? 1 : 0.35));
  AUDIO.shot(w, a === PLAYER ? null : a.pos);
  FX.emit(m.x, m.y, m.z, { col: 0xffd080, speed: 0.5, life: 0.06, size: 0.9 });
  if (a === PLAYER) { addRecoil(w); if (SET.data.pad.vibration) padRumble(0.2, 60); }
  if (it.mag <= 0) startReload(a);
}
function meleeSwing(a, w, aim) {
  if (a.swingT > 0) return; a.swingT = 1 / w.rate; a.swinging = 0.25;
  const o = _v1.set(a.pos.x, a.pos.y + 1.3, a.pos.z), d = _v2.subVectors(aim, o).normalize();
  const range = (w.range || 3.4) + 0.4;
  {
    // players in a short cone first
    let best = null, bd = range;
    for (const t of ACTORS) { if (!t.alive || t === a || t.team === a.team || t.state === 'plane') continue; const dx = t.pos.x - a.pos.x, dz = t.pos.z - a.pos.z, dy = t.pos.y - a.pos.y, dl = Math.hypot(dx, dz); if (dl > bd || Math.abs(dy) > 2) continue; const dot = (dx * d.x + dz * d.z) / (dl || 1); if (dot < 0.6) continue; best = t; bd = dl; }
    if (best) { if (w.pvpRate) a.swingT = Math.max(a.swingT, 1 / w.pvpRate); damageActor(best, w.dmg, a, { weapon: w.name, kind: 'melee', knock: w.knock ? new THREE.Vector3(d.x * w.knock, 3, d.z * w.knock) : null }); AUDIO.noise('sfx', { dur: 0.1, vol: 0.4, f: 600, pos: a.pos }); return; }
    const o2 = new THREE.Vector3(a.pos.x, a.pos.y + 1.3, a.pos.z);
    const wh = raycastWorld(o2, d, range, { coarse: true });
    if (wh && wh.c && wh.c.ref) { const hp = o2.clone().addScaledVector(d, wh.t); damageRef(wh.c.ref, w.tool ? CONFIG.harvest.structDmg : w.dmg * (w.structMult || 1), a, !!w.tool, hp); }
    else if (wh) AUDIO.noise('sfx', { dur: 0.06, vol: 0.2, f: 300, pos: a.pos });
  }
  AUDIO.shot(w, a === PLAYER ? null : a.pos);
}
function switchSlot(a, i) { if (a.mode === 'slot' && a.sel === i) return; a.mode = 'slot'; a.sel = i; a.reloadT = 0; a.healT = 0; a.fireCd = Math.max(a.fireCd, 0.25); }
function cycleSlot(a, dir) {
  const order = ['tool', 0, 1, 2, 3, 4]; if (a.element) order.push('element');
  let i = a.mode === 'tool' ? 0 : a.mode === 'element' ? order.length - 1 : a.mode === 'slot' ? a.sel + 1 : 0;
  for (let k = 0; k < order.length; k++) { i = (i + dir + order.length) % order.length; const o = order[i]; if (o === 'tool') { a.mode = 'tool'; return; } if (o === 'element') { a.mode = 'element'; return; } if (a.slots[o]) { switchSlot(a, o); return; } }
}

// ---------------------------------------------------------------------------
// Model sync
// ---------------------------------------------------------------------------
function syncModel(a, dt) {
  const m = a.model; m.visible = a.state !== 'plane' && (a.alive || MATCH.time - a.deathT < 2.5) && !(a.invisT > 0 && a !== PLAYER);
  if (a.invisT > 0) a.invisT -= dt;
  if (!m.visible) { if (a.gliderMesh) a.gliderMesh.visible = false; return; }
  const cd2 = dist2(a.pos.x, a.pos.z, camera.position.x, camera.position.z); if (a !== PLAYER && cd2 > 190 * 190) { m.visible = false; return; }
  const sh = cd2 < 45 * 45; if (a.castsShadow !== sh) { a.castsShadow = sh; m.traverse(o => { if (o.isMesh) o.castShadow = sh; }); }
  m.position.copy(a.pos); m.rotation.y = a.yaw + Math.PI;
  if (!a.alive) { m.rotation.z = Math.min(1.5, (MATCH.time - a.deathT) * 3); m.position.y -= Math.min(0.6, (MATCH.time - a.deathT) * 0.2); return; }
  m.rotation.z = 0;
  const sp = Math.hypot(a.vel.x, a.vel.z);
  let st = a.state === 'downed' ? 'downed' : a.state === 'vehicle' ? 'drive' : a.state === 'glide' ? 'glide' : a.state === 'fall' ? 'fall' : a.swim ? 'swim' : !a.onGround ? 'air' : sp > 0.6 ? (a.sprinting ? 'sprint' : a.crouch ? 'crouch' : 'run') : 'idle';
  if (a.emote) st = 'emote';
  const w = heldWeapon(a), it = heldItem(a);
  let aim = null; if (a.state === 'ground' && !a.emote) { if (a.mode === 'element') aim = 'cast'; else if (a.mode === 'tool' || (w && w.cat === 'melee')) aim = a.swinging > 0 ? 'melee' : null; else if (it && it.kind === 'heal' && a.healT > 0) aim = 'heal'; else if (w) aim = 'gun'; }
  if (a.swinging > 0) a.swinging -= dt;
  animateRig(a.rig, { speed: sp, state: st, crouch: a.crouch && a.state === 'ground', slide: a.slide, aim: aim === null && (a.mode === 'tool') ? null : aim, pitch: a.pitch, kick: a.kick, swing: a.swinging > 0 ? 1 - a.swinging / 0.25 : 0, building: a.mode === 'build' }, dt);
  refreshHeldModel(a); a.rig.weapon.visible = !a.emote && a.state === 'ground';
  // glider
  if (a.state === 'glide') { if (!a.gliderMesh) { a.gliderMesh = buildGlider(COSMETICS[a.glider]); scene.add(a.gliderMesh); } a.gliderMesh.visible = true; a.gliderMesh.position.copy(a.pos); a.gliderMesh.rotation.y = a.yaw; }
  else if (a.gliderMesh) a.gliderMesh.visible = false;
}

// ---------------------------------------------------------------------------
// Camera
// ---------------------------------------------------------------------------
const CAM = { shake: 0, recoilP: 0, recoilY: 0, dist: 3.6, fov: 75, specTarget: null, orbit: 0 };
function addShake(n) { if (SET.data.acc.shake) CAM.shake = Math.min(1, CAM.shake + n); }
function addRecoil(w) { const k = { ar: 0.012, smg: 0.008, shotgun: 0.05, sniper: 0.06, pistol: 0.018, special: 0.03 }[w.cat] || 0.01; PLAYER.pitch += k * (PLAYER.ads ? 0.6 : 1); PLAYER.yaw += rand(-k, k) * 0.4; }
const _cp = new THREE.Vector3(), _cd = new THREE.Vector3();
function updateCamera(dt) {
  const g = SET.data.game; let a = PLAYER;
  if ((!a || !a.alive) && CAM.specTarget && CAM.specTarget.alive) a = CAM.specTarget;
  if (!a) return;
  if (a.state === 'plane') { // view from the Vanguard
    const v = MATCH.plane; CAM.orbit += dt * 0.08;
    _cp.set(v.pos.x + Math.sin(a.yaw) * 26, v.pos.y + 8 - a.pitch * 10, v.pos.z + Math.cos(a.yaw) * 26);
    camera.position.lerp(_cp, Math.min(1, dt * 6)); camera.lookAt(v.pos.x, v.pos.y, v.pos.z); camera.fov = g.fov; camera.updateProjectionMatrix(); return;
  }
  if (!a.alive && a === PLAYER) { // orbit the elimination spot
    CAM.orbit += dt * 0.3; camera.position.set(a.pos.x + Math.sin(CAM.orbit) * 9, a.pos.y + 5, a.pos.z + Math.cos(CAM.orbit) * 9); camera.lookAt(a.pos.x, a.pos.y + 1, a.pos.z); return;
  }
  const ads = a === PLAYER && a.ads, w = heldWeapon(a);
  const scoped = ads && w && w.scope;
  const veh = a.vehicle;
  const tgtDist = veh ? 8.5 : a.state === 'glide' || a.state === 'fall' ? 6 : ads ? 1.7 : a.mode === 'build' ? 4.2 : 3.6;
  CAM.dist = lerp(CAM.dist, tgtDist, Math.min(1, dt * 10));
  const fovT = scoped ? g.fov / (w.scopeZoom || 4) : ads ? g.fov * 0.78 : a.sprinting ? g.fov * 1.06 : g.fov;
  CAM.fov = lerp(CAM.fov, fovT, Math.min(1, dt * 12)); camera.fov = CAM.fov; camera.updateProjectionMatrix();
  $('#scope').classList.toggle('hidden', !scoped || CAM.fov > g.fov * 0.6);
  const yaw = a.yaw, pitch = a.pitch, right = veh ? 0 : ads ? 0.62 : 0.75;
  const pivot = _cp.set(a.pos.x, a.pos.y + (a.crouch ? 1.25 : a.state === 'downed' ? 0.9 : veh ? 2.2 : 1.7), a.pos.z);
  pivot.x += Math.cos(yaw) * right; pivot.z -= Math.sin(yaw) * right;
  const back = _cd.set(Math.sin(yaw) * Math.cos(pitch), -Math.sin(pitch) + 0.08, Math.cos(yaw) * Math.cos(pitch)).normalize();
  let dist = CAM.dist; const hit = raycastWorld(pivot, back, dist + 0.3, { coarse: true, skip: c => c.ref && c.ref.mat === 'glass' }); if (hit) dist = Math.max(0.4, hit.t - 0.3);
  camera.position.copy(pivot).addScaledVector(back, dist);
  camera.rotation.set(pitch, yaw, 0);
  if (CAM.shake > 0) { const s = CAM.shake * 0.25; camera.position.x += rand(-s, s); camera.position.y += rand(-s, s); CAM.shake = Math.max(0, CAM.shake - dt * 2.5); }
  AUDIO.listener.copy(a.pos);
}
// What the crosshair is pointing at
const _ao = new THREE.Vector3(), _adir = new THREE.Vector3(), AIM = new THREE.Vector3();
function computeAim(a) {
  camera.getWorldDirection(_adir); _ao.copy(camera.position);
  const wh = raycastWorld(_ao, _adir, 900, { skip: c => c.ref && c.ref.mat === 'glass' && false });
  const ah = rayActors(_ao, _adir, wh ? wh.t : 900, a);
  const t = ah ? ah.t : wh ? wh.t : 900; AIM.copy(_ao).addScaledVector(_adir, t);
  // don't aim at things between the camera and the player's chest
  const toAim = _v3.subVectors(AIM, a.pos); if (toAim.dot(_adir) < 1) AIM.copy(_ao).addScaledVector(_adir, 40);
  return AIM;
}
