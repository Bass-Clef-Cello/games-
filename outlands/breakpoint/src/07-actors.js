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
  a.rig = buildCharacter(a.bodyVar ? botOutfit(a.skinId, a.id, a.bodySex) : outfitFor(a.skinId)); a.model = a.rig.root; scene.add(a.model);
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
  else if (a.mode === 'element' && a.element) { /* the power shows as an aura around the body (08b-auras), not as something held */ }
  else if (it && it.kind === 'weapon') a.rig.weapon.add(buildWeaponModel(WEAPONS[it.wid], it.rarity, wrap));
  else if (it && it.kind === 'heal') { const m = healModel(it.hid); m.scale.setScalar(it.hid === 'medfull' ? 0.8 : 1.1); m.position.set(0, -0.08, 0.06); a.rig.weapon.add(m); }
}

// ---------------------------------------------------------------------------
// Surfaces & collision
// ---------------------------------------------------------------------------
const PR = 0.42; // player radius at size 1 (actors use PR * actorK)
// an actor's size: the global character scale times its own (bosses are bigger); in a vehicle the body is drawn
// at the old size so it fits the seat
function actorK(a) { return ACTOR_K * (a.sizeK || 1); }
// stride for the character scale: at 2x size people move 1.5x as fast (bosses' extra size doesn't add speed)
function moveK(a) { return 1 + (ACTOR_K - 1) * 0.5; }
// the ground you stand on matches the terrain as it is drawn up close (its finest mesh is a 3.125 m triangle grid)
let HV_G = 200 / 64, HV_N = 2, HV_CACHE = null, HV_ON = false;
function hvInit() { HV_G = TERRAIN.chunk / 64; HV_N = Math.round(WORLD.size / HV_G) + 2; HV_CACHE = new Float32Array(HV_N * HV_N).fill(NaN); HV_ON = true; }
function hvAt(i, j) { const k = j * HV_N + i; let h = HV_CACHE[k]; if (h !== h) h = HV_CACHE[k] = H(-WORLD.half + i * HV_G, -WORLD.half + j * HV_G); return h; }
function HV(x, z) {
  if (!HV_ON) return H(x, z); const gx = (x + WORLD.half) / HV_G, gz = (z + WORLD.half) / HV_G, i = Math.floor(gx), j = Math.floor(gz); if (i < 0 || j < 0 || i >= HV_N - 1 || j >= HV_N - 1) return H(x, z);
  const u = gx - i, v = gz - j; return u + v <= 1 ? hvAt(i, j) + (hvAt(i + 1, j) - hvAt(i, j)) * u + (hvAt(i, j + 1) - hvAt(i, j)) * v : hvAt(i + 1, j + 1) + (hvAt(i, j + 1) - hvAt(i + 1, j + 1)) * (1 - u) + (hvAt(i + 1, j) - hvAt(i + 1, j + 1)) * (1 - v);
}
function groundAt(x, z, maxY, out, ignore) {
  let best = HV(x, z), ref = null; const list = queryColliders(x - PR, z - PR, x + PR, z + PR, _qc);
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
  const k = actorK(a), PR = 0.42 * k; // (shadows the size-1 radius)
  const foot = a.pos.y, head = foot + height; let blockedTop = null;
  const list = queryColliders(a.pos.x - PR - 1, a.pos.z - PR - 1, a.pos.x + PR + 1, a.pos.z + PR + 1, _qc);
  for (const c of list) {
    if (c.kind === 'ramp') continue;
    if (c.y1 <= foot + 0.55 * k || c.y0 >= head) continue;
    const cx = clamp(a.pos.x, c.x0, c.x1), cz = clamp(a.pos.z, c.z0, c.z1);
    let dx = a.pos.x - cx, dz = a.pos.z - cz; const d2 = dx * dx + dz * dz;
    if (d2 >= PR * PR) continue;
    if (d2 > 1e-8) { const d = Math.sqrt(d2), push = PR - d; a.pos.x += dx / d * push; a.pos.z += dz / d * push; }
    else { // centre inside the box: shortest way out
      const opts = [[a.pos.x - c.x0 + PR, -1, 0], [c.x1 - a.pos.x + PR, 1, 0], [a.pos.z - c.z0 + PR, 0, -1], [c.z1 - a.pos.z + PR, 0, 1]].sort((p, q) => p[0] - q[0]);
      a.pos.x += opts[0][1] * opts[0][0]; a.pos.z += opts[0][2] * opts[0][0];
    }
    if (c.y1 - foot < 2.3 * k && c.y1 - foot > 0.55 * k) blockedTop = Math.max(blockedTop ?? -1e9, c.y1);
    if (a.vel.y > 0 && c.y0 > foot + k && c.y0 < head + 0.2) a.vel.y = 0;
  }
  return blockedTop;
}
function isWater(a) { const wl = waterAt(a.pos.x, a.pos.z); a.wl = wl; return H(a.pos.x, a.pos.z) < wl - 1.4 * actorK(a) && a.pos.y < wl - 0.6; } // a bigger person wades deeper water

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
  if (flags.crouch && a.sprinting && a.onGround && !a.slide) { a.slide = true; a.slideT = 0.9; const f = M.slide * moveK(a) / Math.max(0.01, wl); a.vel.x = wish.x * f; a.vel.z = wish.z * f; }
  if (a.slide) { a.slideT -= dt; if (a.slideT <= 0 || !a.onGround) a.slide = false; }
  a.crouch = !!flags.crouch && !a.sprinting;
  let speed = swimming ? M.swim : a.crouch ? M.crouch : a.sprinting ? M.sprint : a.ads ? M.ads : M.walk;
  if (a.state === 'downed') speed = 1.6;
  if (a.speedK) speed *= a.speedK; speed *= adminSpeed(a); // Ragnar and Vexa are quicker than anyone
  speed *= moveK(a); // bigger bodies cover ground faster (everyone the same size gets the same speed)
  if (a.healT > 0) speed = Math.min(speed, M.ads);
  speed *= slowMul; if (a.element && a.element.id === 'air') speed *= 1.12; // Air: lighter on your feet
  const accel = a.onGround || swimming ? 60 : a.element && a.element.id === 'air' ? 30 : 12; // and far better control in the air
  if (!a.slide && !(a.knockT > 0)) {
    const tx = wish.x * speed, tz = wish.z * speed;
    const k = Math.min(1, accel * dt / Math.max(speed, 1));
    a.vel.x += (tx - a.vel.x) * (a.onGround || swimming ? Math.min(1, dt * 14) : k);
    a.vel.z += (tz - a.vel.z) * (a.onGround || swimming ? Math.min(1, dt * 14) : k);
  } else if (a.slide) { a.vel.x *= Math.exp(-dt * 1.1); a.vel.z *= Math.exp(-dt * 1.1); }
  if (a.knockT > 0) a.knockT -= dt; if (a.windDash > 0) a.windDash -= dt;
  // vertical
  if (swimming) { a.state = a.state === 'ground' ? 'ground' : a.state; a.swim = true; const target = (a.wl ?? WORLD.water) - 1.35 * actorK(a); a.vel.y += (target - a.pos.y) * 6 * dt - a.vel.y * 3 * dt; if (flags.jump) a.vel.y = 3; }
  else if (adminFly(a)) { a.swim = false; a.vel.y = flags.jump ? 14 : flags.crouch ? -14 : 0; a.onGround = false; a.fallVy = 0; }
  else { a.swim = false; a.vel.y -= M.gravity * dt * (a.windDash > 0 ? 0.35 : 1); if (flags.jump && a.onGround && a.state === 'ground' && !a.crouch) { a.vel.y = M.jump; a.onGround = false; } }
  if (a.vel.y < a.fallVy) a.fallVy = a.vel.y;
  const ox = a.pos.x, oz = a.pos.z;
  a.pos.x += a.vel.x * dt; a.pos.z += a.vel.z * dt; a.pos.y += a.vel.y * dt;
  const height = (a.state === 'downed' ? 0.8 : a.crouch || a.slide ? 1.25 : 1.9) * actorK(a);
  const blockedTop = collideActor(a, height);
  // mantle onto ledges (climbing)
  if (blockedTop != null && wl > 0.5 && (flags.jump || !a.onGround) && blockedTop - a.pos.y < 2.3 * actorK(a) && a.state === 'ground' && !swimming) {
    a.pos.y = blockedTop + 0.02; a.vel.y = 2; a.pos.x += wish.x * 0.35; a.pos.z += wish.z * 0.35; a.mantleT = 0.3;
  }
  const g = groundAt(a.pos.x, a.pos.z, a.pos.y + 0.6, _gOut); a.groundRef = _gOut.ref;
  if (a.pos.y <= g + 0.02 && a.vel.y <= 0.5) {
    if (!a.onGround && a.fallVy < -24 && a.state === 'ground' && !swimming && MATCH && !MATCH.training) damageActor(a, (-a.fallVy - 24) * 3.5, null, { kind: 'fall' });
    if (!a.onGround && a.fallVy < -9 && !swimming) { a.landFx = -a.fallVy; if (a === PLAYER) CAM.dip = Math.min(0.5, -a.fallVy / 60); }
    a.pos.y = g; a.vel.y = 0; a.onGround = true; a.fallVy = 0;
  } else if (a.pos.y > g + 0.25) a.onGround = false;
  if (a.pos.y < g - 0.5) { a.pos.y = g; } // never fall through the world
  // world bounds
  const r = Math.hypot(a.pos.x, a.pos.z), RB = WORLD.half - 50; if (r > RB) { a.pos.x *= RB / r; a.pos.z *= RB / r; }
  a.stats.distance += Math.hypot(a.pos.x - ox, a.pos.z - oz) * (a.state === 'ground' ? 1 : 0);
}

// ---------------------------------------------------------------------------
// Weapons, reload, healing, harvesting
// ---------------------------------------------------------------------------
const _mz = new THREE.Vector3(), _ad = new THREE.Vector3();
function muzzlePos(a, out) { // forward (-sin, -cos), right (cos, -sin)
  const fx = -Math.sin(a.yaw), fz = -Math.cos(a.yaw), rx = Math.cos(a.yaw), rz = -Math.sin(a.yaw);
  const k = actorK(a); return out.set(a.pos.x + (rx * 0.35 + fx * 0.6) * k, a.pos.y + (a.crouch ? 1.05 : 1.45) * k, a.pos.z + (rz * 0.35 + fz * 0.6) * k);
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
// how far a shot can stray from the crosshair (radians, the radius of the cone): hip or aimed, moving, airborne, crouched
function weaponSpread(a, w, it, ads) {
  if (!w || w.cat === 'melee') return 0; const moving = Math.hypot(a.vel.x, a.vel.z) > 1;
  return exoticSpreadMult(a, it) * (ads ? w.ads : w.spread) * (moving ? 1.35 : 1) * (a.onGround ? 1 : 1.8) * (a.crouch ? 0.8 : 1);
}
// shots from a person go down the crosshair line (from level with their chest), so what's under the crosshair is what
// gets hit, even when the gun's barrel is beside a corner; the tracer is still drawn from the barrel
const _cf = new THREE.Vector3(), _co = new THREE.Vector3(), _cch = new THREE.Vector3();
function crosshairOrigin(a, muzzle) {
  camera.getWorldDirection(_cf); const k = actorK(a), chest = _cch.set(a.pos.x, a.pos.y + 1.3 * k, a.pos.z);
  const t = Math.max(0, _cch.clone().sub(camera.position).dot(_cf)); _co.copy(camera.position).addScaledVector(_cf, t);
  const gap = _co.distanceTo(chest); if (gap > 0.05) { const d = _co.clone().sub(chest).divideScalar(gap); if (raycastWorld(chest, d, gap, { coarse: true })) return null; } // never through a wall you're pressed against
  return { o: _co.clone(), d: _cf.clone() };
}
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
  const spread = weaponSpread(a, w, it, ads);
  if (w.proj) {
    fireWeaponProjectile(a, it, m, dir);
  } else { const X = a === PLAYER && !a.vehicle ? crosshairOrigin(a, m) : null; const hit = X ? fireHitscan(a, it, X.o, X.d, spread, undefined, m) : fireHitscan(a, it, m, dir, spread); if (hit) a.stats.hits++; }
  a.stats.shots++; it.mag--; a.fireCd = 1 / w.rate; a.kick = Math.min(1, a.kick + (w.cat === 'sniper' || w.cat === 'shotgun' ? 1 : 0.35));
  AUDIO.shot(w, a === PLAYER ? null : a.pos);
  FX.emit(m.x, m.y, m.z, { col: 0xffd080, speed: 0.5, life: 0.06, size: 0.9 });
  if (a === PLAYER) { addRecoil(w, it); if (SET.data.pad.vibration) padRumble(0.2, 60); }
  if (it.mag <= 0) startReload(a);
}
function meleeSwing(a, w, aim) {
  if (a.swingT > 0) return; a.swingT = 1 / w.rate; startSwing(a, w); a.meleePending = { w, aim: aim.clone(), t: SWING.strike * Math.min(1, a.swingDur / SWING.dur) }; // the hit lands on the strike frame
}
function meleeStrike(a, w, aim) { // the moment the swing connects
  const mk = actorK(a), o = _v1.set(a.pos.x, a.pos.y + 1.3 * mk, a.pos.z), d = _v2.subVectors(aim, o).normalize();
  const range = ((w.range || 3.4) + 0.4) * mk;
  {
    // players in a short cone first
    let best = null, bd = range;
    for (const t of ACTORS) { if (!t.alive || t === a || t.team === a.team || t.state === 'plane') continue; const dx = t.pos.x - a.pos.x, dz = t.pos.z - a.pos.z, dy = t.pos.y - a.pos.y, dl = Math.hypot(dx, dz); if (dl > bd || Math.abs(dy) > 2 * mk) continue; const dot = (dx * d.x + dz * d.z) / (dl || 1); if (dot < 0.6) continue; best = t; bd = dl; }
    if (best) { if (w.pvpRate) a.swingT = Math.max(a.swingT, 1 / w.pvpRate); damageActor(best, w.dmg, a, { weapon: w.name, burn: w.exotic && w.exotic.fx === 'ember' ? 4 : undefined, kind: 'melee', knock: w.knock ? new THREE.Vector3(d.x * w.knock, 3, d.z * w.knock) : null }); meleeImpact(a, best.pos.clone().setY(best.pos.y + 1.2), 'actor', w); return; }
    const o2 = new THREE.Vector3(a.pos.x, a.pos.y + 1.3 * mk, a.pos.z);
    const wh = raycastWorld(o2, d, range, { coarse: true });
    if (wh && wh.c && wh.c.ref) { const hp = o2.clone().addScaledVector(d, wh.t); damageRef(wh.c.ref, (w.tool ? CONFIG.harvest.structDmg : w.dmg * (w.structMult || 1)) * (wh.c.ref.tower && !wh.c.ref.pane ? 0.35 : 1), a, !!w.tool, hp); meleeImpact(a, hp, wh.c.ref.mat || 'stone', w); }
    else if (wh) meleeImpact(a, o2.clone().addScaledVector(d, wh.t), wh.c && wh.c.mat || 'dirt', w);
  }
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
// a short hand gesture (opening a chest or door, picking something up), played by the rig
function actGesture(a, kind, dur) { if (!a) return; a.interactT = a.interactDur = dur; a.interactKind = kind; }
function syncModel(a, dt) {
  if (a.state === 'plane') { syncBusRider(a, dt); return; }
  const m = a.model; m.visible = a.state !== 'plane' && (a.alive || MATCH.time - a.deathT < 4.2) && !(a.invisT > 0 && a !== PLAYER);
  if (a.invisT > 0) a.invisT -= dt;
  if (!m.visible) { if (a.gliderMesh) a.gliderMesh.visible = false; return; }
  const cd2 = dist2(a.pos.x, a.pos.z, camera.position.x, camera.position.z); if (a !== PLAYER && cd2 > 190 * 190) { m.visible = false; return; }
  const sh = cd2 < 45 * 45; if (a.castsShadow !== sh) { a.castsShadow = sh; m.traverse(o => { if (o.isMesh) o.castShadow = sh; }); }
  m.position.copy(a.pos); m.scale.setScalar(actorK(a) * (a.growK ?? 1));
  // body turns smoothly toward where the player faces (never snaps), and remembers how fast it is turning
  a.visYaw = a.visYaw == null ? a.yaw : turnTo(a.visYaw, a.yaw, dt * (a === PLAYER ? 22 : 10)); m.rotation.y = a.visYaw + Math.PI;
  const dyaw = angDiff(a.prevYaw ?? a.yaw, a.yaw); a.prevYaw = a.yaw; a.turnRate = lerp(a.turnRate || 0, dt > 0 ? dyaw / dt : 0, Math.min(1, dt * 6));
  if (!a.alive) { if (a.rig && deathPose(a.rig, MATCH.time - a.deathT, dt)) { m.rotation.z = 0; humanPost(a.rig, { state: 'dead' }, dt); return; } m.rotation.z = Math.min(1.5, (MATCH.time - a.deathT) * 3); m.position.y -= Math.min(0.6 * actorK(a), (MATCH.time - a.deathT) * 0.2 * actorK(a)); return; }
  m.rotation.z = 0;
  const sp = Math.hypot(a.vel.x, a.vel.z);
  let st = a.state === 'downed' ? 'downed' : a.state === 'vehicle' ? 'drive' : a.state === 'glide' ? 'glide' : a.state === 'fall' ? 'fall' : a.swim ? 'swim' : !a.onGround ? 'air' : sp > 0.6 ? (a.sprinting ? 'sprint' : a.crouch ? 'crouch' : 'run') : 'idle';
  if (a.emote) st = 'emote';
  const w = heldWeapon(a), it = heldItem(a);
  let aim = null; if (a.state === 'ground' && !a.emote) { if (a.mode === 'element') aim = 'cast'; else if (a.mode === 'tool' || (w && w.cat === 'melee')) aim = a.swinging > 0 ? 'melee' : null; else if (it && it.kind === 'heal' && a.healT > 0) aim = 'heal'; else if (w) aim = 'gun'; }
  if (a.swinging > 0) a.swinging -= dt;
  if (a.state === 'glide') a.glideT = Math.min(1, (a.glideT || 0) + dt / 0.45); else a.glideT = 0;
  const fy = a.visYaw + Math.PI, fx2 = Math.sin(fy), fz2 = Math.cos(fy), fwd = sp > 0.3 ? (a.vel.x * fx2 + a.vel.z * fz2) / sp : 1, side = sp > 0.3 ? (a.vel.x * fz2 - a.vel.z * fx2) / sp : 0;
  setCharLOD(a.rig, a === PLAYER || cd2 < 11 * 11 ? 0 : cd2 < 38 * 38 ? 1 : 2);
  if (a.castT > 0) a.castT -= dt; if (a.interactT > 0) a.interactT -= dt;
  animateRig(a.rig, { castT: a.castT, castKind: a.castKind, fwd, side, hurt: a.lastHit && MATCH ? 0.35 - (MATCH.time - a.lastHit.t) : 0, interact: a.interactT > 0 ? 1 - a.interactT / a.interactDur : 0, interactKind: a.interactKind, reviving: MATCH.time - (a.revivingT ?? -9) < 0.25, reload: a.reloadT > 0 && a.reloadFor && WEAPONS[a.reloadFor.wid] ? clamp(1 - a.reloadT / WEAPONS[a.reloadFor.wid].reload, 0, 1) : 0, speed: sp, state: st, crouch: a.crouch && a.state === 'ground', slide: a.slide, aim: aim === null && (a.mode === 'tool') ? null : aim, pitch: a.pitch, kick: a.kick, swing: a.swinging > 0 ? 1 - a.swinging / (a.swingDur || 0.25) : 0, swingDir: a.swingDir || 0, heavy: a.swingW === 'harvester' || a.swingW === 'hammer', building: a.mode === 'build', vy: a.vel.y, turn: a.turnRate, glideT: a.glideT, dive: a.state === 'fall' ? a.dive || 0 : 0 }, dt);
  actorFX(a, st, sp, cd2, dt);
  refreshHeldModel(a); a.rig.weapon.visible = !a.emote && a.state === 'ground';
  // glider
  if (a.state === 'glide') { // the glider unfolds with a springy overshoot, banks into turns and flexes in the wind
    if (!a.gliderMesh) { a.gliderMesh = buildGlider(COSMETICS[a.glider]); scene.add(a.gliderMesh); }
    const g = a.gliderMesh, e = a.glideT, open = e >= 1 ? 1 : 1 - Math.cos(e * Math.PI * 2.5) * Math.exp(-e * 5); g.visible = true;
    g.position.copy(a.pos); g.rotation.set(Math.sin(MATCH.time * 2.1) * 0.03, a.visYaw, clamp(-a.turnRate * 0.12, -0.35, 0.35) + Math.sin(MATCH.time * 1.7) * 0.03);
    const gk = actorK(a); g.scale.set(open * gk, (0.3 + 0.7 * Math.min(1, e * 2)) * gk, open * gk); m.rotation.z = clamp(-a.turnRate * 0.1, -0.3, 0.3);
    g.children.forEach((c, i) => { if (c.userData.wing) c.rotation.z = c.userData.wing * (0.12 + Math.sin(MATCH.time * 3 + i) * 0.03); });
  } else if (a.gliderMesh) a.gliderMesh.visible = false;
  if (a.state === 'fall') m.rotation.z = clamp(-a.turnRate * 0.12, -0.4, 0.4);
}

// Footstep dust on dry ground, landing puffs, water splashes and wakes
function dustColor(x, z) { const h = GROUND.habitat(x, z), b = biomeAt(x, z); return h === 7 ? 0xd8803a : h === 1 ? 0xe8d6a8 : h === 4 ? (b === 'snow' ? 0xffffff : b === 'desert' ? 0xe2b880 : b === 'volcanic' ? 0x3a3432 : 0xb8b0a4) : h === 3 ? 0xc8c0b0 : h === 2 ? 0x9ac46a : 0; }
function actorFX(a, st, sp, cd2, dt) {
  if (cd2 > 45 * 45) return; const q = GFXQ.q.particles; const A = a.rig.anim;
  if ((st === 'run' || st === 'sprint') && sp > 3) {
    const step = Math.floor((A.phase || 0) / Math.PI); if (step !== a.lastStep) { a.lastStep = step;
      const c = dustColor(a.pos.x, a.pos.z), side = step % 2 ? 1 : -1, rx = Math.cos(a.yaw) * 0.12 * side, rz = -Math.sin(a.yaw) * 0.12 * side;
      if (c && (c !== 0x9ac46a || Math.random() < 0.25) && Math.random() < q) FX.burst(a.pos.x + rx, a.pos.y + 0.08, a.pos.z + rz, st === 'sprint' ? 4 : 2, { col: c, speed: 0.9, vy: 0.9, life: 0.55, size: 0.32, grow: 0.9, solid: true, drag: 3 });
      AUDIO.noise('footsteps', { dur: 0.07, vol: a === PLAYER ? 0.12 : 0.18, f: c === 0xffffff ? 1600 : 900, type: 'bandpass', q: 2, pos: a === PLAYER ? null : a.pos });
    }
  }
  if (a.landFx) { const v = a.landFx; a.landFx = 0; const c = dustColor(a.pos.x, a.pos.z) || 0xd8d0c0; for (let i = 0; i < Math.round(14 * q); i++) { const ang = i / 14 * 6.28; FX.emit(a.pos.x, a.pos.y + 0.1, a.pos.z, { col: c, vx: Math.cos(ang) * v * 0.35, vz: Math.sin(ang) * v * 0.35, vy: 0.6, speed: 0.4, life: 0.7, size: 0.45, grow: 1.2, solid: true, drag: 4 }); } }
  if (a.swim !== a.wasSwim) { if (a.swim) { FX.burst(a.pos.x, (a.wl ?? WORLD.water) + 0.2, a.pos.z, Math.round(24 * q), { col: 0xe8fbff, speed: 3, vy: 5, life: 0.8, size: 0.35, grav: 14, solid: true }); AUDIO.noise('sfx', { dur: 0.4, vol: 0.3, f: 1200, fEnd: 300, pos: a === PLAYER ? null : a.pos }); } a.wasSwim = a.swim; }
  if (a.swim && sp > 1 && Math.random() < 0.5 * q) FX.emit(a.pos.x - a.vel.x * 0.1, (a.wl ?? WORLD.water) + 0.08, a.pos.z - a.vel.z * 0.1, { col: 0xf4feff, speed: 0.4, vy: 0.2, life: 1.1, size: 0.5, grow: 0.8, solid: true, flat: true });
  if (a.vehicle && Math.abs(a.vehicle.speed) > 8 && Math.random() < 0.6 * q) { const v = a.vehicle, c = v.T.boat ? 0xf4feff : dustColor(v.pos.x, v.pos.z); if (c) FX.emit(v.pos.x + Math.sin(v.yaw) * v.T.size[2] * 0.5, (v.T.boat ? WORLD.water : v.pos.y) + 0.2, v.pos.z + Math.cos(v.yaw) * v.T.size[2] * 0.5, { col: c, speed: 0.8, vy: 1.2, life: 0.8, size: 0.7, grow: 1.5, solid: true, drag: 2 }); }
}

// ---------------------------------------------------------------------------
// Camera
// ---------------------------------------------------------------------------
const CAM = { shake: 0, recoilP: 0, recoilY: 0, dist: 3.6, fov: 75, specTarget: null, orbit: 0, dip: 0, dipCur: 0, piv: new THREE.Vector3(), pivOK: false, crY: 1.7 };
function addShake(n) { if (SET.data.acc.shake) CAM.shake = Math.min(1, CAM.shake + n); }
function addRecoil(w, it) { const k = (w.recoil ?? 0.01) * exoticSpreadMult(PLAYER, it); PLAYER.pitch += k * (PLAYER.ads ? 0.6 : 1); PLAYER.yaw += rand(-k, k) * 0.4; }
const _cp = new THREE.Vector3(), _cd = new THREE.Vector3();
function updateCamera(dt) { updateCameraInner(dt); if (!window.__CAMO) cameraBlendApply(dt); }
function updateCameraInner(dt) {
  if (window.__CAMO) { camera.position.copy(window.__CAMO.p); camera.lookAt(window.__CAMO.l); return; } // fixed shot for screenshots/tests
  const g = SET.data.game; let a = PLAYER;
  if ((!a || !a.alive) && CAM.specTarget && CAM.specTarget.alive) a = CAM.specTarget;
  if (!a) return;
  if (a.state === 'plane' && VANGUARD.visible) { skybusCamera(a, dt); return; }
  if (a.state === 'plane') { // view from the Vanguard
    const v = MATCH.plane; CAM.orbit += dt * 0.08;
    _cp.set(v.pos.x + Math.sin(a.yaw) * 26, v.pos.y + 8 - a.pitch * 10, v.pos.z + Math.cos(a.yaw) * 26);
    camera.position.lerp(_cp, Math.min(1, dt * 6)); camera.lookAt(v.pos.x, v.pos.y, v.pos.z); camera.fov = g.fov; camera.updateProjectionMatrix(); return;
  }
  if (!a.alive && a === PLAYER) { // orbit the elimination spot
    CAM.orbit += dt * 0.3; const ok = actorK(a); camera.position.set(a.pos.x + Math.sin(CAM.orbit) * 9 * ok, a.pos.y + 5 * ok, a.pos.z + Math.cos(CAM.orbit) * 9 * ok); camera.lookAt(a.pos.x, a.pos.y + ok, a.pos.z); return;
  }
  const ads = a === PLAYER && a.ads, w = heldWeapon(a);
  const scoped = ads && w && w.scope;
  const veh = a.vehicle;
  const ck = actorK(a), tgtDist = veh ? 8.5 * VEH_K : (a.state === 'glide' ? 7.5 : a.state === 'fall' ? 6.5 : ads ? 1.7 : a.mode === 'build' ? 4.2 : a.emote ? 4.6 : a.swim ? 4.2 : 3.6) * ck;
  CAM.dist = lerp(CAM.dist, tgtDist, Math.min(1, dt * (CAM.dist < tgtDist ? 3 : 10))); // pulls back gently, closes in quickly
  const fovT = scoped ? g.fov / (w.scopeZoom || 4) : ads ? g.fov * 0.78 : a.sprinting ? g.fov * 1.06 : g.fov;
  CAM.fov = lerp(CAM.fov, fovT, Math.min(1, dt * 12)); camera.fov = CAM.fov; camera.updateProjectionMatrix();
  $('#scope').classList.toggle('hidden', !scoped || CAM.fov > g.fov * 0.6);
  const yaw = a.yaw, pitch = a.pitch, right = veh ? 0 : (ads ? 0.62 : 0.75) * ck;
  // eye height eases between standing, crouching and sliding; landings dip the camera a touch
  CAM.crY = lerp(CAM.crY, veh ? 2.2 * VEH_K : (a.crouch || a.slide ? 1.2 : a.state === 'downed' ? 0.9 : a.state === 'glide' ? 2.2 : 1.7) * ck, Math.min(1, dt * 10));
  CAM.dipCur = lerp(CAM.dipCur, CAM.dip, Math.min(1, dt * 18)); CAM.dip = Math.max(0, CAM.dip - dt * 1.6);
  const tgt = _ao.set(a.pos.x, a.pos.y + CAM.crY - CAM.dipCur, a.pos.z);
  // follow with a short spring so bumps, steps and network-style jitter never shake the view
  if (!CAM.pivOK || CAM.piv.distanceTo(tgt) > 6) { CAM.piv.copy(tgt); CAM.pivOK = true; }
  else { const kxz = 1 - Math.exp(-dt * 28), ky = 1 - Math.exp(-dt * (a.onGround ? 16 : 30)); CAM.piv.x += (tgt.x - CAM.piv.x) * kxz; CAM.piv.z += (tgt.z - CAM.piv.z) * kxz; CAM.piv.y += (tgt.y - CAM.piv.y) * ky; }
  const pivot = _cp.copy(CAM.piv);
  pivot.x += Math.cos(yaw) * right; pivot.z -= Math.sin(yaw) * right;
  const back = _cd.set(Math.sin(yaw) * Math.cos(pitch), -Math.sin(pitch) + 0.08, Math.cos(yaw) * Math.cos(pitch)).normalize();
  let dist = CAM.dist; const hit = raycastWorld(pivot, back, dist + 0.3, { coarse: true, skip: c => c.ref && (c.ref.mat === 'glass' || c.ref === a.vehicle) }); if (hit) dist = Math.max(0.4, hit.t - 0.3);
  CAM.hitDist = CAM.hitDist == null ? dist : dist < CAM.hitDist ? dist : lerp(CAM.hitDist, dist, Math.min(1, dt * 6)); dist = CAM.hitDist; // snap in when blocked, ease back out
  camera.position.copy(pivot).addScaledVector(back, dist);
  const floorY = H(camera.position.x, camera.position.z) + 0.4; if (camera.position.y < floorY) camera.position.y = floorY; // never under the terrain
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
  const toAim = _v3.subVectors(AIM, a.pos); if (toAim.dot(_adir) < actorK(a)) AIM.copy(_ao).addScaledVector(_adir, 40);
  return AIM;
}
