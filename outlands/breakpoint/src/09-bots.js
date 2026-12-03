// ============================================================================
// 09-bots — AI opponents. Bots obey the same rules as people: line of sight,
// view cones, reaction time, projectile travel, range, ammo, fire rate and
// reloads. Accuracy is a per-shot probability measured over many shots.
// ============================================================================
function initBot(a, level) {
  a.isBot = true; a.bot = { level, L: BOT_LEVELS[level], state: 'loot', target: null, goal: null, thinkT: rand(0, 0.3), reactT: 0, strafe: 1, strafeT: 0, stuckT: 0, lastPos: a.pos.clone(), buildCd: 0, abilityCd: rand(1, 3), drop: null, jumpT: 0, crouchT: 0, alertT: 0, seen: 0 };
}
function botOnDamaged(a, src) {
  if (!a.bot || !src || src === a || !src.alive) return;
  const B = a.bot; B.alertT = 4; B.threat = src;
  if (!B.target || !B.target.alive || Math.random() < 0.5) { if (B.target !== src) { B.target = src; B.reactT = B.L.react * 1.2; } }
  if (B.buildCd <= 0 && MATCH.mode.build && Math.random() < B.L.build && a.state === 'ground') { // box up toward the shooter
    const mat = a.mats.metal >= 10 ? 'metal' : a.mats.stone >= 10 ? 'stone' : 'wood';
    const saved = a.yaw; a.yaw = Math.atan2(-(src.pos.x - a.pos.x), -(src.pos.z - a.pos.z));
    if (BUILD.tryPlace(a, 'wall', mat)) { B.buildCd = 2.5; if (Math.random() < B.L.build * 0.6) BUILD.tryPlace(a, 'ramp', mat); }
    a.yaw = saved;
  }
}
function visibleTo(a, t, maxD) {
  const dx = t.pos.x - a.pos.x, dz = t.pos.z - a.pos.z, dy = t.pos.y - a.pos.y, d = Math.hypot(dx, dz, dy); if (d > maxD || d < 0.1) return false;
  if (t.invisT > 0 && d > 6) return false;
  const o = _bo.set(a.pos.x, a.pos.y + 1.6 * actorK(a), a.pos.z), dir = _bd.set(dx, dy + 1.1 * actorK(t), dz).normalize();
  const hit = raycastWorld(o, dir, d - 0.6, { coarse: true }); return !hit;
}
const _bo = new THREE.Vector3(), _bd = new THREE.Vector3(), _ba = new THREE.Vector3();
function botFindTarget(a) {
  const B = a.bot, L = B.L, fx = -Math.sin(a.yaw), fz = -Math.cos(a.yaw); let best = null, bd = 1e9;
  for (const t of ACTORS) {
    if (!t.alive || t === a || t.team === a.team || t.state === 'plane' || t.dummy || adminGhost(t)) continue;
    if (a.isBoss && dist2(t.pos.x, t.pos.z, a.home.x, a.home.z) > (a.guardR || 70) ** 2) continue;
    const dx = t.pos.x - a.pos.x, dz = t.pos.z - a.pos.z, d = Math.hypot(dx, dz); if (d > Math.min(botDetect(L), engageRange(a)) || d > bd) continue;
    const dot = (dx * fx + dz * fz) / (d || 1);
    const heard = d < 40 && t.fireCd > 0; // gunfire is audible nearby
    if (dot < L.cone && !heard && B.threat !== t && d > 8) continue;
    if (!visibleTo(a, t, botDetect(L))) continue;
    best = t; bd = d;
  }
  return best;
}
function engageRange(a) { // how far this bot will start a fight, given what it carries
  if (a.isBoss) return 90; let r = a.element ? 55 : 12;
  for (const s of a.slots) if (s && s.kind === 'weapon') { const w = WEAPONS[s.wid]; if (s.mag > 0 || a.ammo[w.ammo] > 0 || w.cat === 'melee') r = Math.max(r, w.cat === 'melee' ? 4 : Math.min(w.range * 0.6, 160)); }
  if (a.bot.threat && a.bot.alertT > 0) r = Math.max(r, 90); return r;
}
function bestWeaponSlot(a, d) {
  let best = -1, bs = -1;
  a.slots.forEach((it, i) => {
    if (!it || it.kind !== 'weapon') return; const w = WEAPONS[it.wid]; if (w.cat === 'melee') { if (a.meleeMain && bs < 0) { bs = 0; best = i; } return; }
    if (it.mag <= 0 && a.ammo[w.ammo] <= 0) return;
    const pref = { shotgun: d < 12 ? 5 : d < 25 ? 1 : 0, smg: d < 30 ? 4 : d < 60 ? 2 : 0, ar: d < 150 ? 3.5 : 2, sniper: d > 70 ? 5 : d > 30 ? 2 : 0.5, pistol: d < 40 ? 2.5 : 1, special: d > 10 && d < 80 ? 3 : 0.5 }[w.cat] || 1;
    const s = pref + RARITY[it.rarity].order * 0.3; if (s > bs) { bs = s; best = i; }
  });
  return best;
}
function botArmed(a) { return !!a.element || a.slots.some(s => s && s.kind === 'weapon' && (WEAPONS[s.wid].cat === 'melee' || s.mag > 0 || a.ammo[WEAPONS[s.wid].ammo] > 0)); }
function slotScore(it) { if (!it || it.kind !== 'weapon') return -1; return RARITY[it.rarity].order + (WEAPONS[it.wid].cat === 'melee' ? -3 : 0); }
function botWantsPickup(a, p) {
  if (p.kind === 'ammo' || p.kind === 'mats') return true;
  if (p.kind === 'artifact') return !p.data.dormant && !a.element && !a.isBoss;
  if (p.kind === 'heal') return a.slots.some(s => !s || (s.kind === 'heal' && s.hid === p.data.hid && s.count < HEALS[s.hid].stack));
  if (p.kind === 'weapon') { if (a.slots.some(s => !s)) return true; const worst = Math.min(...a.slots.map(slotScore)); return RARITY[p.data.rarity].order > worst + 0.5; }
  return false;
}
function zoneGoal(a) {
  const z = MATCH.zone, c = z.next || z.cur; const ang = rand(0, 6.28), r = rand(0, c.r * 0.6);
  return new THREE.Vector3(c.x + Math.cos(ang) * r, 0, c.z + Math.sin(ang) * r);
}
function botThink(a) {
  const B = a.bot, L = B.L;
  if (B.target && (!B.target.alive || B.target.state === 'plane')) B.target = null;
  const t = botFindTarget(a);
  if (t && t !== B.target) {
    // not every bot picks a fight on sight: aggression depends on skill, distance and whether we're being shot at
    const d = a.pos.distanceTo(t.pos), seen = (B.ignored ||= new Map()), last = seen.get(t);
    const fresh = a.landedAt != null && MATCH.time - a.landedAt < 12;
    const engage = B.threat === t && B.alertT > 0 || (!fresh && d < 9) || (last === undefined ? Math.random() < L.aggro : false);
    if (last === undefined && !fresh) seen.set(t, engage);
    if (engage || last === true) { B.target = t; B.reactT = L.react * rand(0.8, 1.3); }
  }
  if (B.target && !visibleTo(a, B.target, botDetect(L) * 1.2)) { B.lostT = (B.lostT || 0) + L.think; if (B.lostT > 3) { B.target = null; B.lostT = 0; } } else B.lostT = 0;
  // storm
  const z = MATCH.zone; const zc = z.cur, outside = zc && Math.hypot(a.pos.x - zc.x, a.pos.z - zc.z) > zc.r - 4;
  const nextOut = z.next && Math.hypot(a.pos.x - z.next.x, a.pos.z - z.next.z) > z.next.r - 6 && z.timer < 30;
  if (a.isBoss) { B.state = B.target ? 'fight' : 'guard'; if (!B.target) B.goal = a.home.clone().add(new THREE.Vector3(rand(-12, 12), 0, rand(-12, 12))); return; }
  if (outside || nextOut) { if (B.state !== 'rotate' || !B.goal) B.goal = zoneGoal(a); B.state = B.target && !outside ? 'fight' : 'rotate'; return; }
  if (B.target) {
    const armed = botArmed(a), d = a.pos.distanceTo(B.target.pos);
    if (armed || a.isBoss || (d < 4.5 && B.alertT > 0 && B.threat === B.target && !botArmed(B.target) && (B.brave ??= Math.random() < 0.5))) { B.state = 'fight'; return; }
    if (!armed && d > 4.5) B.target = null;
    // unarmed: keep looting, but run if they're shooting at us
  }
  // revive teammates
  const down = ACTORS.find(m => m.alive && m.team === a.team && m !== a && m.state === 'downed' && a.pos.distanceTo(m.pos) < 50);
  if (down) { B.state = 'revive'; B.goal = down.pos.clone(); B.reviveTarget = down; return; }
  // heal when safe
  const hi = a.slots.findIndex(s => s && s.kind === 'heal' && canHeal(a, s));
  if (hi >= 0 && a.hp + a.shield < 150 && Math.random() < L.heal) { B.state = 'heal'; switchSlot(a, hi); return; }
  // keep following the current plan while it is still valid
  if ((B.state === 'loot' || B.state === 'artifact') && B.goal && (B.goalPickup ? B.goalPickup.alive : B.goalChest ? !B.goalChest.opened : false) && (B.planT = (B.planT || 0) + L.think) < 14) return;
  B.planT = 0; B.goalPickup = null; B.goalChest = null;
  // go for an awake artifact
  if (!a.element) { const A = ARTS.find(x => x.pickup && x.state === 'awake' && a.pos.distanceTo(x.pickup.pos) < 260); if (A) { B.state = 'artifact'; B.goal = A.pickup.pos.clone(); B.goalPickup = A.pickup; return; } }
  // loot
  if (Math.random() < L.loot) {
    let best = null, bd = (botArmed(a) ? 60 : 110) ** 2;
    for (const p of PICKUPS) { if (!p.alive || p.vel) continue; const d = dist2(a.pos.x, a.pos.z, p.pos.x, p.pos.z); if (d < bd && !(B.avoid && B.avoid.has(p)) && botWantsPickup(a, p) && (p.kind === 'weapon' || p.kind === 'heal' || p.kind === 'artifact' || d < 400)) { bd = d; best = p; } }
    let ch = null; for (const c of CHESTS) { if (c.opened || (B.avoid && B.avoid.has(c))) continue; const d = dist2(a.pos.x, a.pos.z, c.pos.x, c.pos.z); if (d < bd) { bd = d; ch = c; best = null; } }
    if (best || ch) { B.state = 'loot'; B.goal = (best ? best.pos : ch.pos).clone(); B.goalPickup = best; B.goalChest = ch; return; }
  }
  // teammates of the human stick near them
  if (PLAYER && PLAYER.alive && a.team === PLAYER.team && a.pos.distanceTo(PLAYER.pos) > 25) { B.state = 'follow'; B.goal = PLAYER.pos.clone().add(new THREE.Vector3(rand(-6, 6), 0, rand(-6, 6))); return; }
  if (B.state !== 'roam' || !B.goal || a.pos.distanceTo(B.goal) < 6) { B.state = 'roam'; B.goal = zoneGoal(a); B.lootCheck = 0; }
}
function botAim(a, t, w) {
  // chest point, with lead for projectile weapons
  const tp = _ba.set(t.pos.x, t.pos.y + (t.crouch ? 0.9 : t.state === 'downed' ? 0.4 : 1.2) * actorK(t), t.pos.z);
  const speed = w && w.proj ? w.proj.speed : a.mode === 'element' && a.element ? ELEMENTS[a.element.id].m1.speed : 0;
  if (speed) { const d = a.pos.distanceTo(t.pos), tt = d / speed; tp.addScaledVector(t.vel, tt); if (w && w.proj && w.proj.grav) tp.y += 0.5 * w.proj.grav * tt * tt; }
  return tp;
}
function botUpdate(a, dt) {
  const B = a.bot, L = B.L;
  if (a.state === 'plane') { const v = MATCH.plane; if (!B.drop) { B.drop = pickDropSpot(v); B.jumpAt = clamp(routeT(v, B.drop) - rand(0.02, 0.07), v.doorsAt + 0.01, v.dropBy); } if (v.t >= B.jumpAt) jumpFromPlane(a); return; }
  if (a.state === 'fall' || a.state === 'glide') {
    const d = B.drop || a.pos; const dx = d.x - a.pos.x, dz = d.z - a.pos.z, dl = Math.hypot(dx, dz) || 1; a.yaw = Math.atan2(-dx, -dz);
    skydive(a, { x: dx / dl * clamp(dl / 30, 0, 1), z: dz / dl * clamp(dl / 30, 0, 1) }, dt, false); return;
  }
  if (a.state === 'vehicle') return;
  B.thinkT -= dt; B.alertT -= dt; B.buildCd -= dt; B.reactT -= dt; B.strafeT -= dt; B.abilityCd -= dt;
  const far = PLAYER && dist2(a.pos.x, a.pos.z, PLAYER.pos.x, PLAYER.pos.z) > 350 * 350;
  if (B.thinkT <= 0) { B.thinkT = L.think * (far ? 2 : 1) + rand(0, 0.1); botThink(a); }
  if (a.state === 'downed') { const goal = ACTORS.find(m => m.alive && m.team === a.team && m !== a && m.state !== 'downed'); const g = goal ? goal.pos : a.pos; const dx = g.x - a.pos.x, dz = g.z - a.pos.z, dl = Math.hypot(dx, dz) || 1; moveActor(a, { x: dx / dl * (dl > 2 ? 1 : 0), z: dz / dl * (dl > 2 ? 1 : 0) }, {}, dt); return; }
  let wish = { x: 0, z: 0 }, flags = { sprint: false, jump: false, crouch: false };
  const T = B.target;
  const goTo = (g, sprint) => { const dx = g.x - a.pos.x, dz = g.z - a.pos.z, dl = Math.hypot(dx, dz); if (dl < 1.2) return true; wish = { x: dx / dl, z: dz / dl }; flags.sprint = sprint && dl > 12; a.yaw = turnTo(a.yaw, Math.atan2(-dx, -dz), dt * 6); return false; };
  if (B.state === 'fight' && T) {
    const d = a.pos.distanceTo(T.pos);
    // weapon choice
    if (a.element && (d < 60 || !a.slots.some(s => s && s.kind === 'weapon'))) { if (a.mode !== 'element') a.mode = 'element'; }
    else { const bi = bestWeaponSlot(a, d); if (bi >= 0 && (a.mode !== 'slot' || a.sel !== bi) && a.reloadT <= 0) switchSlot(a, bi); else if (bi < 0 && a.mode !== 'element') a.mode = 'tool'; }
    const w = heldWeapon(a);
    // movement: keep a sensible distance and strafe
    const want = !w || w.cat === 'melee' || a.mode === 'tool' ? 1.5 * actorK(a) : w.cat === 'shotgun' ? 7 : w.cat === 'smg' ? 14 : w.cat === 'sniper' ? 70 : 28;
    const dx = T.pos.x - a.pos.x, dz = T.pos.z - a.pos.z, dl = Math.hypot(dx, dz) || 1;
    if (B.strafeT <= 0) { B.strafe = Math.random() < 0.5 ? -1 : 1; B.strafeT = rand(0.6, 1.8); if (Math.random() < L.strafe * 0.25 && a.onGround) flags.jump = true; }
    const band = want < 3 ? 0.6 : 4, fwd = d > want + band ? 1 : d < want - band ? -0.7 : 0, sideAmt = want < 3 ? L.strafe * 0.3 : L.strafe;
    wish = { x: dx / dl * fwd + (-dz / dl) * B.strafe * sideAmt, z: dz / dl * fwd + (dx / dl) * B.strafe * sideAmt };
    const wl = Math.hypot(wish.x, wish.z); if (wl > 1) { wish.x /= wl; wish.z /= wl; }
    flags.sprint = d > want + 30;
    // face & shoot
    const aimP = botAim(a, T, w); const ax = aimP.x - a.pos.x, az = aimP.z - a.pos.z;
    a.yaw = turnTo(a.yaw, Math.atan2(-ax, -az), dt * (4 + L.acc * 8)); a.pitch = Math.atan2(aimP.y - (a.pos.y + 1.45 * actorK(a)), Math.hypot(ax, az));
    const facing = Math.abs(angDiff(a.yaw, Math.atan2(-ax, -az))) < 0.25;
    if (B.reactT <= 0 && facing && visibleTo(a, T, botDetect(L) * 1.3)) botShoot(a, T, aimP, w, d);
    if (a.element && B.abilityCd <= 0 && d < 45) { const i = [0, 1, 2].find(k => a.abCd[k] <= 0); if (i !== undefined) { useAbility(a, i, aimP); B.abilityCd = rand(2, 5) / (0.4 + L.acc); } }
    if (a.element && canSuper(a) && d < 40) useSuper(a, aimP);
    if (a.isBoss && a.pos.distanceTo(a.home) > (a.guardR ? a.guardR * 0.8 : 55)) goTo(a.home, true);
  } else if (B.state === 'heal') {
    const it = heldItem(a); if (it && it.kind === 'heal') { if (a.healT <= 0) useHeld(a, { down: true, pressed: true }, a.pos, false); } else B.state = 'roam';
    if (a.healT <= 0 && !(it && it.kind === 'heal' && canHeal(a, it))) B.thinkT = 0;
  } else if (B.state === 'revive' && B.reviveTarget) {
    if (goTo(B.reviveTarget.pos, true) || a.pos.distanceTo(B.reviveTarget.pos) < 2.4 * actorK(a)) { if (B.reviveTarget.state === 'downed') { B.reviveTarget.reviveT = (B.reviveTarget.reviveT || 0) + dt; a.revivingT = MATCH.time; B.reviveTarget.reviver = a; if (B.reviveTarget.reviveT >= 5) { revive(B.reviveTarget); B.state = 'roam'; } } else B.state = 'roam'; }
  } else if (B.goal) {
    const arrived = goTo(B.goal, B.state === 'rotate' || B.state === 'artifact' || B.state === 'roam' || B.state === 'follow');
    if (arrived) { if (B.goalChest) { openChest(B.goalChest, a); B.goalChest = null; } B.goal = null; B.thinkT = 0; }
    if (a.mode === 'build') a.mode = 'tool';
    if (B.state !== 'fight' && a.mode !== 'tool' && a.mode !== 'element' && heldItem(a)?.kind !== 'heal') { /* holster for speed */ }
  }
  // open doors that are in the way
  if (Math.hypot(wish.x, wish.z) > 0.5 && (B.doorT = (B.doorT || 0) - dt) <= 0) { B.doorT = 0.3; for (const d of WORLD.doors) if (d.alive && !d.open && dist2(d.pos.x, d.pos.z, a.pos.x, a.pos.z) < (3.2 * actorK(a)) ** 2 && Math.abs(d.pos.y - a.pos.y - 1.5) < 2 * actorK(a)) { toggleDoor(d, a); break; } }
  // grab nearby pickups as we pass
  for (const p of PICKUPS) { if (!p.alive || p.vel) continue; if (dist2(a.pos.x, a.pos.z, p.pos.x, p.pos.z) < (2.4 * actorK(a)) ** 2 && Math.abs(p.pos.y - a.pos.y) < 2 * actorK(a) && botWantsPickup(a, p)) { if (!tryPickup(a, p, false) && p.kind === 'weapon') { const worst = a.slots.reduce((b, s, i) => slotScore(s) < slotScore(a.slots[b]) ? i : b, 0); a.mode = 'slot'; a.sel = worst; tryPickup(a, p, true); } break; } }
  // stuck handling: jump, then sidestep
  if (Math.hypot(wish.x, wish.z) > 0.5) {
    if (Math.hypot(a.pos.x - B.lastPos.x, a.pos.z - B.lastPos.z) < 0.05 * dt * 60) { B.stuckT += dt; // (hopping on the spot doesn't count as progress) if (B.stuckT > 0.3 && a.onGround) flags.jump = true;
      // still stuck after the jump: if what's in the way can be broken (a wall, a built piece, a tree or rock), chop through it with the harvesting tool
      if (B.stuckT > 0.5 && !B.chop) { const k = actorK(a), wl = Math.hypot(wish.x, wish.z) || 1, dir = new THREE.Vector3(wish.x / wl, 0, wish.z / wl), o = new THREE.Vector3(a.pos.x, a.pos.y + 1.0 * k, a.pos.z), h = raycastWorld(o, dir, 0.42 * k + 3, {});
        const ref = h && h.c && !h.c.indestructible ? h.c.ref : null;
        if (ref && ref.door && !ref.open) { toggleDoor(ref, a); B.stuckT = 0; }
        else if (ref && !ref.tower && !ref.vehicle && ref.alive !== false && (ref.hp == null || ref.hp > 0)) { B.chop = { ref, at: o.clone().addScaledVector(dir, h.t), t: 6, prev: { mode: a.mode, sel: a.sel } }; B.stuckT = 0; } }
      if (B.stuckT > 1.2) { const bad = B.goalPickup || B.goalChest; if (bad) (B.avoid = B.avoid || new Set()).add(bad); B.goalPickup = B.goalChest = null; B.state = 'roam'; B.goal = zoneGoal(a); B.stuckT = 0; } } else B.stuckT = 0;
  }
  if (B.chop) { const C = B.chop; C.t -= dt;
    const done = C.ref.alive === false || (C.ref.hp != null && C.ref.hp <= 0) || C.t <= 0 || (B.target && B.target.alive && B.state === 'fight' && a.pos.distanceTo(B.target.pos) < 25);
    if (done) { B.chop = null; if (C.prev.mode === 'slot' && a.slots[C.prev.sel]) switchSlot(a, C.prev.sel); else if (C.prev.mode !== 'tool') a.mode = C.prev.mode; }
    else { wish = { x: 0, z: 0 }; flags.jump = false; a.yaw = turnTo(a.yaw, Math.atan2(-(C.at.x - a.pos.x), -(C.at.z - a.pos.z)), dt * 8); if (a.mode !== 'tool') a.mode = 'tool'; useHeld(a, { down: true, pressed: true }, C.at, false); B.stuckT = 0; } }
  B.lastPos.copy(a.pos);
  if (L.strafe > 0.5 && B.state === 'fight' && Math.random() < 0.002) flags.crouch = true;
  moveActor(a, wish, flags, dt);
  if (a.reloadT <= 0) { const it = heldItem(a); if (it && it.kind === 'weapon' && it.mag < WEAPONS[it.wid].mag * 0.3 && (B.state !== 'fight' || it.mag === 0)) startReload(a); }
}
function botShoot(a, T, aimP, w, d) {
  // decide hit or miss for this shot; misses are aimed beside the target
  if (a.mode === 'element') { castM1(a, maybeMiss(a, T, aimP, d, 60)); return; }
  if (!w) return;
  if (a.mode === 'tool' || w.cat === 'melee') { if (d < 3.5 * actorK(a)) useHeld(a, { down: true, pressed: true }, aimP, false); return; }
  const it = heldItem(a); if (!it || it.kind !== 'weapon' || a.fireCd > 0 || a.reloadT > 0) return;
  if (d > w.range) return;
  const target = maybeMiss(a, T, aimP, d, w.range);
  const m = muzzlePos(a, new THREE.Vector3()); const dir = new THREE.Vector3().subVectors(target, m).normalize();
  if (it.mag <= 0) { startReload(a); return; }
  if (w.proj) fireWeaponProjectile(a, it, m, dir);
  else { const hit = fireHitscan(a, it, m, dir, a.lastShotHit ? w.spread * 0.15 : w.spread * 0.6); if (hit) a.stats.hits++; }
  a.stats.shots++; it.mag--; a.fireCd = 1 / w.rate * (a.isBoss ? 1 : rand(1, 1.25)); AUDIO.shot(w, a.pos); a.kick = 0.5;
  FX.emit(m.x, m.y, m.z, { col: 0xffd080, speed: 0.5, life: 0.06, size: 0.9 });
}
function maybeMiss(a, T, aimP, d, range) {
  const L = a.bot.L, rangeF = d < range * 0.5 ? 1 : clamp(1 - (d - range * 0.5) / range, 0.5, 1), moveF = Math.hypot(T.vel.x, T.vel.z) > 8 ? 0.95 : 1;
  const p = L.acc * rangeF * moveF; a.lastShotHit = Math.random() < p;
  if (a.lastShotHit) return aimP.clone();
  const side = new THREE.Vector3(-(aimP.z - a.pos.z), 0, aimP.x - a.pos.x).normalize(); const off = rand(1.1, 2.4) * (Math.random() < 0.5 ? -1 : 1);
  return aimP.clone().addScaledVector(side, off).add(new THREE.Vector3(0, rand(-0.6, 1.2), 0));
}
const angDiff = (a, b) => { let d = b - a; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2; return d; };
const turnTo = (cur, tgt, maxStep) => { const d = angDiff(cur, tgt); return cur + clamp(d, -maxStep, maxStep); };
function routeT(v, p) { const dx = v.end.x - v.start.x, dz = v.end.z - v.start.z; return clamp(((p.x - v.start.x) * dx + (p.z - v.start.z) * dz) / (dx * dx + dz * dz), 0, 1); }
function pickDropSpot(v) { // only places a parachutist can actually reach from the route
  const reach = POIS.filter(q => !q.event && distToSeg(q.x, q.z, v.start.x, v.start.z, v.end.x, v.end.z) < 190);
  if (reach.length && Math.random() < 0.55) { const p = pick(reach); return new THREE.Vector3(p.x + rand(-p.r * 0.7, p.r * 0.7), 0, p.z + rand(-p.r * 0.7, p.r * 0.7)); }
  for (let i = 0; i < 20; i++) { const t = rand(0.1, 0.9), side = rand(-170, 170); const x = lerp(v.start.x, v.end.x, t) - v.dir.z * side, z = lerp(v.start.z, v.end.z, t) + v.dir.x * side; if (H(x, z) > 1.5) return new THREE.Vector3(x, 0, z); }
  return new THREE.Vector3(0, 0, 0);
}

function botDetect(L) { return L.detect * (1 - 0.4 * (WEATHER.cur.fog || 0)); } // fog hides you from bots as much as it hides them from you
