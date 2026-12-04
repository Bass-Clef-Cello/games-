// ============================================================================
// 08-elements — Mythical artifacts (unique per match), M1 attacks, the three
// standard abilities per power, Elemental Supremacy super attacks, and the
// seasonal bosses that guard the Spectral and Aurora cores.
// ============================================================================
const ARTS = []; // one record per element present in the match — never duplicated
let ART_LIGHTS = [];
function artifactMesh(p) {
  const e = ELEMENTS[p.data.el], g = new THREE.Group(), dormant = p.data.dormant;
  const core = new THREE.Mesh(geo('artCore', () => new THREE.IcosahedronGeometry(0.5, 1)), dormant ? getMat(0x5a5a5a, { flat: true }) : new THREE.MeshBasicMaterial({ color: e.color }));
  core.position.y = 1.3; g.add(core); g.userData.core = core;
  for (let i = 0; i < 2; i++) { const r = new THREE.Mesh(geo('artRing', () => new THREE.TorusGeometry(0.85, 0.05, 6, 32)), dormant ? getMat(0x777777) : new THREE.MeshBasicMaterial({ color: 0xffe04a })); r.position.y = 1.3; r.rotation.x = i ? 1.2 : 0.4; g.add(r); g.userData['ring' + i] = r; }
  if (!dormant) { const beam = new THREE.Mesh(geo('artBeam', () => new THREE.CylinderGeometry(0.25, 0.25, 60, 8, 1, true)), new THREE.MeshBasicMaterial({ color: e.color, transparent: true, opacity: 0.25, blending: THREE.AdditiveBlending, depthWrite: false })); beam.position.y = 30; g.add(beam); }
  g.position.copy(p.pos); scene.add(g); return g;
}
function updateArtifacts(dt, t) {
  for (const p of PICKUPS) if (p.kind === 'artifact' && p.mesh) {
    const u = p.mesh.userData; u.core.rotation.y = t; u.core.position.y = 1.3 + Math.sin(t * 2) * 0.15; u.ring0.rotation.z = t * 1.5; u.ring1.rotation.y = t * 1.2;
    if (!p.data.dormant && Math.random() < 0.5) { const e = ELEMENTS[p.data.el]; FX.emit(p.pos.x + rand(-0.6, 0.6), p.pos.y + 1.3, p.pos.z + rand(-0.6, 0.6), { col: e.color, speed: 0.6, vy: 1.5, life: 0.9, size: 0.3 }); }
  }
  // a point light follows each awake artifact (pickup or carrier)
  let i = 0;
  for (const A of ARTS) {
    const L = ART_LIGHTS[i] || (ART_LIGHTS[i] = (() => { const l = new THREE.PointLight(0xffffff, 0, 22, 1.6); scene.add(l); return l; })()); i++;
    if (A.state === 'dormant' || A.state === 'gone') { L.intensity = 0; continue; }
    L.color.set(ELEMENTS[A.el].color); L.intensity = 30;
    if (A.holder) L.position.set(A.holder.pos.x, A.holder.pos.y + 1.6, A.holder.pos.z); else if (A.pickup) L.position.set(A.pickup.pos.x, A.pickup.pos.y + 1.6, A.pickup.pos.z);
    if (A.holder && Math.random() < 0.3) FX.emit(A.holder.pos.x, A.holder.pos.y + 1.2, A.holder.pos.z, { col: ELEMENTS[A.el].color, speed: 0.6, vy: 1, life: 0.6, size: 0.22 });
  }
  for (; i < ART_LIGHTS.length; i++) ART_LIGHTS[i].intensity = 0;
}
function placeArtifact(el, pos, dormant) {
  if (ARTS.some(A => A.el === el && A.state !== 'gone')) return null; // uniqueness guarantee
  const A = { el, state: dormant ? 'dormant' : 'awake', holder: null, pickup: null };
  A.pickup = spawnPickup('artifact', { el, dormant }, pos); A.pickup.art = A; ARTS.push(A); return A;
}
function awakenArtifacts() {
  for (const A of ARTS) if (A.state === 'dormant') {
    A.state = 'awake'; A.pickup.data.dormant = false; if (A.pickup.mesh) { scene.remove(A.pickup.mesh); A.pickup.mesh = null; }
    const e = ELEMENTS[A.el]; FX.burst(A.pickup.pos.x, A.pickup.pos.y + 1.3, A.pickup.pos.z, 60, { col: e.color, speed: 8, life: 1.2, size: 0.6 }); shockRing(A.pickup.pos, 20, e.color, 1.2);
  }
  if (ARTS.length) { announce('MYTHICAL ARTIFACTS AWAKEN', ARTS.map(A => `${ELEMENTS[A.el].icon} ${ELEMENTS[A.el].artifact}`).join('  ·  '), 4); AUDIO.alert(); }
}
function pickupArtifact(a, p) {
  if (p.data.dormant) { if (a === PLAYER) toast('The artifact is still dormant — it awakens soon.'); return false; }
  if (a.state !== 'ground') return false;
  if (a.element) dropArtifact(a);
  const A = p.art; A.holder = a; A.pickup = null; A.state = 'held'; removePickup(p);
  a.element = { id: A.el }; a.mode = 'element'; a.stats.artifacts++; a.abCd = [0, 0, 0];
  if (a === PLAYER && MATCH && !MATCH.training) { const AF = SAVE.data.artifacts || (SAVE.data.artifacts = {}), r = AF[A.el] || (AF[A.el] = { first: Date.now(), picks: 0 }); r.picks++; SAVE.save(); }
  const e = ELEMENTS[A.el]; AUDIO.element(A.el, 'ability', a.pos);
  FX.burst(a.pos.x, a.pos.y + 1, a.pos.z, 50, { col: e.color, speed: 6, life: 1, size: 0.5 });
  feed(`${nameTag(a)} claimed ${e.icon} <b>${esc(e.artifact)}</b>`, a === PLAYER);
  if (a === PLAYER) announce(e.artifact.toUpperCase(), `M1: ${e.m1.name} · ${keyName('ability1')} ${e.abilities[0].name} · ${keyName('ability2')} ${e.abilities[1].name} · ${keyName('ability3')} ${e.abilities[2].name}`, 4);
  return true;
}
function dropArtifact(a) {
  if (!a.element) return; const A = ARTS.find(x => x.holder === a);
  a.element = null; if (a.mode === 'element') a.mode = 'tool';
  if (!A) return; A.holder = null; A.state = 'awake';
  const pos = a.pos.clone(); pos.y = groundAt(pos.x, pos.z, pos.y + 1) + 0.05;
  A.pickup = spawnPickup('artifact', { el: A.el, dormant: false }, pos); A.pickup.art = A;
  // the same artifact drops; its charge stays with the player who earned it
}

// ---------------------------------------------------------------------------
// Casting
// ---------------------------------------------------------------------------
function handPos(a, out) { return muzzlePos(a, out); }
function castM1(a, aim) {
  if (!a.element || a.m1Cd > 0 || a.state !== 'ground') return;
  const e = ELEMENTS[a.element.id], m = e.m1; a.m1Cd = 1 / m.rate;
  const h = handPos(a, new THREE.Vector3()), dir = new THREE.Vector3().subVectors(aim, h).normalize();
  spawnProjectile({ owner: a, pos: h, vel: dir.multiplyScalar(m.speed), grav: 0, dmg: m.dmg, kind: m.kind, size: m.size, knock: m.knock, slow: m.slow, burn: m.burn, elem: e.id, name: m.name, life: 2.5, aoe: e.id === 'fire' ? 2 : 0, struct: 1 });
  a.stats.m1++; a.kick = 0.4; a.castT = 0.18; a.castKind = 'point'; AUDIO.element(e.id, 'm1', a === PLAYER ? null : a.pos);
  FX.burst(h.x, h.y, h.z, 6, { col: e.color, speed: 2, life: 0.25, size: 0.3 });
}
const WAVES = [], VORTICES = [];
function useAbility(a, i, aim) {
  if (!a.element || a.abCd[i] > 0 || !a.alive || a.state === 'downed' || a.state === 'vehicle' || a.state === 'plane') return false;
  const e = ELEMENTS[a.element.id], ab = e.abilities[i]; a.abCd[i] = ab.cd; a.stats.abilityUses++; a.emote = null;
  const h = handPos(a, new THREE.Vector3()), dir = new THREE.Vector3().subVectors(aim, h).normalize();
  const flat = new THREE.Vector3(dir.x, 0, dir.z).normalize();
  AUDIO.element(e.id, 'ability', a === PLAYER ? null : a.pos); a.castT = 0.45; a.castKind = CAST_POSE[ab.type] || 'push';
  if (castNewAbility(a, ab, e, h, dir, flat, aim)) return true;
  switch (ab.type) {
    case 'blast': spawnProjectile({ owner: a, pos: h, vel: dir.clone().multiplyScalar(ab.speed), grav: 0, dmg: ab.dmg, aoe: ab.aoe, struct: ab.struct / ab.dmg, kind: e.id === 'fire' ? 'blast_fire' : e.id === 'aurora' ? 'blast_aurora' : 'blast_air', size: ab.size, knock: ab.knock, slow: ab.slow, pierce: ab.pierce, elem: e.id, name: ab.name, life: 3 }); break;
    case 'wave': WAVES.push({ owner: a, el: e.id, pos: new THREE.Vector3(a.pos.x + flat.x * 1.5, a.pos.y, a.pos.z + flat.z * 1.5), dir: flat, ab, travelled: 0, hit: new Set(), hitRef: new Set() }); break;
    case 'burst': {
      const c = a.pos.clone().setY(a.pos.y + 0.5);
      if (ab.lift) { a.vel.y = ab.lift; a.onGround = false; a.invuln = 0.5; }
      explode(c, ab.aoe, ab.dmg, a, { struct: ab.struct, knock: ab.knock, slow: ab.slow, elem: e.id, col: e.color, name: ab.name });
      superVisual(e.id, c, ab.aoe * 0.6, true); break;
    }
    case 'barrier': {
      const yaw = Math.atan2(-flat.x, -flat.z), saved = a.yaw; a.yaw = yaw;
      const s = BUILD.targetFor(a, 'wall'); a.yaw = saved;
      const list = [s]; if (s.dir === 0) list.push(BUILD.spec('wall', s.gx, s.gy, s.gz - 1, 0, s.oy), BUILD.spec('wall', s.gx, s.gy, s.gz + 1, 0, s.oy)); else list.push(BUILD.spec('wall', s.gx - 1, s.gy, s.gz, 1, s.oy), BUILD.spec('wall', s.gx + 1, s.gy, s.gz, 1, s.oy));
      for (const sp of list) { const p = BUILD.placeSpec(sp, a, ab.mat, { hp: ab.hp, instant: true, noSupport: true, life: ab.life, hex: ab.mat === 'ice' ? 0xbfefff : 0x8a8a6a }); if (p) { FX.debris(p.mesh.position.x, p.mesh.position.y, p.mesh.position.z, ab.mat === 'ice' ? 0xdff6ff : 0x7a7a5a, 6); a.stats.built--; } }
      AUDIO.boom(a.pos, 0.6); break;
    }
    case 'vortex': { const at = groundPoint(aim, a, 30); VORTICES.push({ owner: a, el: e.id, pos: at, vel: flat.clone().multiplyScalar(ab.travel || 0), ab, life: ab.life, tick: 0 }); break; }
    case 'dash': {
      const d = flat, o = new THREE.Vector3(a.pos.x, a.pos.y + 1, a.pos.z); const wh = raycastWorld(o, d, ab.dist, { coarse: true }); const dist = wh ? Math.max(0, wh.t - 1) : ab.dist;
      FX.burst(a.pos.x, a.pos.y + 1, a.pos.z, 30, { col: e.color, speed: 3, life: 0.8, size: 0.5 });
      a.pos.addScaledVector(d, dist); a.pos.y = groundAt(a.pos.x, a.pos.z, a.pos.y + 3) ; a.invisT = ab.invis; a.invuln = 0.4;
      FX.burst(a.pos.x, a.pos.y + 1, a.pos.z, 30, { col: e.color, speed: 3, life: 0.8, size: 0.5 }); break;
    }
    case 'grasp': spawnProjectile({ owner: a, pos: h, vel: dir.clone().multiplyScalar(ab.speed), dmg: ab.dmg, kind: 'grasp', size: ab.size, root: ab.root, elem: e.id, name: ab.name, life: 2 }); break;
    case 'slam': a.vel.y = ab.lift; a.onGround = false; a.slam = ab; a.slamT = 0.25; a.invuln = 0.4; FX.burst(a.pos.x, a.pos.y, a.pos.z, 30, { col: e.color, speed: 5, life: 0.7, size: 0.5 }); break;
  }
  return true;
}
function groundPoint(aim, a, maxD) {
  const p = aim.clone(); const dx = p.x - a.pos.x, dz = p.z - a.pos.z, d = Math.hypot(dx, dz);
  if (d > maxD) { p.x = a.pos.x + dx / d * maxD; p.z = a.pos.z + dz / d * maxD; }
  p.y = groundAt(p.x, p.z, Math.max(p.y, a.pos.y) + 2); return p;
}
function updateAbilities(dt) {
  updateNewAbilities(dt);
  for (let i = WAVES.length - 1; i >= 0; i--) {
    const w = WAVES[i], ab = w.ab, e = ELEMENTS[w.el], step = ab.speed * dt; w.travelled += step; w.pos.addScaledVector(w.dir, step);
    w.pos.y = groundAt(w.pos.x, w.pos.z, w.pos.y + 3);
    const side = new THREE.Vector3(-w.dir.z, 0, w.dir.x);
    for (let k = 0; k < 6; k++) { const o = rand(-ab.width / 2, ab.width / 2); const x = w.pos.x + side.x * o, z = w.pos.z + side.z * o, y = w.pos.y;
      if (w.el === 'fire') FX.emit(x, y + 0.5, z, { col: pick([0xff6a1a, 0xffb040, 0xff3a10]), speed: 1, vy: 5, life: 0.6, size: 0.8 });
      else if (w.el === 'earth') { FX.emit(x, y + 0.3, z, { col: 0x8a7a5a, speed: 2, vy: 6, life: 0.6, size: 0.6, solid: true, grav: 15 }); if (Math.random() < 0.1) FX.debris(x, y + 0.5, z, 0x7a7a6a, 1, 0.6, 3); }
      else FX.emit(x, y + 0.5, z, { col: pick([0x2fa8ff, 0x9fe0ff, 0xffffff]), speed: 1.5, vy: 6, life: 0.7, size: 0.7, grav: 10 }); }
    for (const t of ACTORS) {
      if (!t.alive || w.hit.has(t) || t === w.owner || t.team === w.owner.team || t.state === 'plane') continue;
      const rx = t.pos.x - w.pos.x, rz = t.pos.z - w.pos.z, along = rx * w.dir.x + rz * w.dir.z, perp = Math.abs(rx * side.x + rz * side.z);
      if (Math.abs(along) < 2.2 && perp < ab.width / 2 && Math.abs(t.pos.y - w.pos.y) < 3) { w.hit.add(t); damageActor(t, ab.dmg, w.owner, { weapon: ab.name, elem: w.el, kind: 'aoe', burn: ab.burn, knock: ab.knock ? w.dir.clone().multiplyScalar(ab.knock).setY(5) : null }); }
    }
    const list = queryColliders(w.pos.x - ab.width / 2, w.pos.z - ab.width / 2, w.pos.x + ab.width / 2, w.pos.z + ab.width / 2, _qc).slice();
    for (const c of list) if (c.ref && !w.hitRef.has(c.ref) && c.y0 < w.pos.y + 3) { w.hitRef.add(c.ref); damageRef(c.ref, ab.struct, w.owner, false, null); }
    if (w.travelled >= ab.length) WAVES.splice(i, 1);
  }
  for (let i = VORTICES.length - 1; i >= 0; i--) {
    const v = VORTICES[i], ab = v.ab, e = ELEMENTS[v.el]; v.life -= dt; v.tick -= dt;
    v.pos.addScaledVector(v.vel, dt); v.pos.y = groundAt(v.pos.x, v.pos.z, v.pos.y + 3);
    for (let k = 0; k < 8; k++) { const ang = rand(0, 6.28), r = rand(0.5, ab.radius), hgt = rand(0, v.el === 'air' ? 9 : 3);
      FX.emit(v.pos.x + Math.cos(ang) * r, v.pos.y + hgt, v.pos.z + Math.sin(ang) * r, { col: e.color, speed: 0.3, vx: -Math.sin(ang) * 8, vz: Math.cos(ang) * 8, vy: v.el === 'air' ? 3 : 0.5, life: 0.5, size: 0.5, solid: v.el === 'air' }); }
    for (const t of ACTORS) {
      if (!t.alive || t === v.owner || t.team === v.owner.team || t.state === 'plane' || t.state === 'vehicle') continue;
      const dx = v.pos.x - t.pos.x, dz = v.pos.z - t.pos.z, d = Math.hypot(dx, dz); if (d > ab.radius || Math.abs(t.pos.y - v.pos.y) > 10) continue;
      t.vel.x += dx / (d || 1) * ab.pull * dt * 3; t.vel.z += dz / (d || 1) * ab.pull * dt * 3; t.knockT = 0.15;
      if (ab.lift) { t.vel.y = Math.max(t.vel.y, ab.lift * 0.6); t.onGround = false; }
      if (ab.slow) { t.slowT = 1; t.slowAmt = Math.max(t.slowAmt || 0, ab.slow); }
      if (v.tick <= 0) damageActor(t, ab.dmg, v.owner, { weapon: ab.name, elem: v.el, kind: 'aoe' });
    }
    if (v.tick <= 0) { v.tick = 0.5; const list = queryColliders(v.pos.x - ab.radius, v.pos.z - ab.radius, v.pos.x + ab.radius, v.pos.z + ab.radius, _qc).slice(); for (const c of list) if (c.ref) damageRef(c.ref, ab.struct, v.owner, false, null); }
    if (v.life <= 0) VORTICES.splice(i, 1);
  }
  // Skyfall Tempest landing slam
  for (const a of ACTORS) if (a.slam) { a.slamT -= dt; if (a.slamT <= 0 && a.vel.y < 0) a.vel.y = -40; if (a.onGround && a.slamT <= 0) { const ab = a.slam; a.slam = null; explode(a.pos.clone().setY(a.pos.y + 0.5), ab.aoe, ab.dmg, a, { struct: ab.struct, knock: ab.knock, elem: 'air', col: 0xbff6ff, name: ab.name }); superVisual('air', a.pos, 4, true); } }
}

// ---------------------------------------------------------------------------
// Elemental Supremacy — super attacks
// ---------------------------------------------------------------------------
const SUPERS = [];
function canSuper(a) { return a.element && a.superCharge >= CONFIG.superElims && a.superCd <= 0 && a.alive && a.state === 'ground'; }
function useSuper(a, aim) {
  if (!canSuper(a)) return false;
  const e = ELEMENTS[a.element.id], s = e.super; a.superCharge = 0; a.superCd = CONFIG.superCooldown; a.stats.supers++;
  const at = groundPoint(aim, a, 45);
  // telegraph: everyone gets a warning ring before it lands (counterplay)
  const warn = new THREE.Mesh(geo('warnRing', () => { const g = new THREE.RingGeometry(0.96, 1, 64); g.rotateX(-Math.PI / 2); return g; }), new THREE.MeshBasicMaterial({ color: e.color, transparent: true, opacity: 0.9, side: THREE.DoubleSide, depthWrite: false }));
  warn.position.copy(at).y += 0.4; warn.scale.setScalar(s.radius); scene.add(warn);
  const fill = new THREE.Mesh(geo('warnFill', () => { const g = new THREE.CircleGeometry(1, 48); g.rotateX(-Math.PI / 2); return g; }), new THREE.MeshBasicMaterial({ color: e.color, transparent: true, opacity: 0.18, depthWrite: false })); fill.position.copy(warn.position); fill.scale.setScalar(0.01); scene.add(fill);
  SUPERS.push({ a, e, s, at, t: 0, warn, fill, fired: false });
  feed(`${nameTag(a)} unleashed <b style="color:${e.css}">${esc(s.name)}</b>!`, true);
  announce(s.name.toUpperCase(), a === PLAYER ? 'Elemental Supremacy' : `${a.name} — get clear of the marked zone!`, 2.5);
  AUDIO.element(e.id, 'super', at); skyTint(s.tint, 4);
  return true;
}
function updateSupers(dt) {
  for (let i = SUPERS.length - 1; i >= 0; i--) {
    const S = SUPERS[i]; S.t += dt; const k = Math.min(1, S.t / 1.4);
    S.fill.scale.setScalar(S.s.radius * k); S.warn.material.opacity = 0.5 + Math.sin(S.t * 20) * 0.4;
    superVisual(S.e.id, S.at, S.s.radius, false, !S.spawned); S.spawned = true;
    if (!S.fired && S.t >= 1.4) {
      S.fired = true; const s = S.s;
      explode(S.at.clone().setY(S.at.y + 1), s.radius, Math.min(s.dmg, CONFIG.superDamageCap), S.a, { struct: s.struct, knock: s.knock, slow: s.slow, lift: s.lift, burn: s.burn, elem: S.e.id, col: S.e.color, name: s.name });
      if (S.e.id === 'air' || S.e.id === 'water' || S.e.id === 'earth') shockRing(S.at, s.radius * 1.6, S.e.color, 1.2);
      addShake(1);
    }
    if (S.t > 3.2) { scene.remove(S.warn, S.fill); S.warn.material.dispose(); S.fill.material.dispose(); SUPERS.splice(i, 1); }
  }
  updateSuperProps(dt);
}
// spectacle (shared by abilities with small=true)
const SUPER_PROPS = [];
function superProp(mesh, life, upd) { scene.add(mesh); SUPER_PROPS.push({ mesh, life, max: life, upd }); }
function updateSuperProps(dt) { for (let i = SUPER_PROPS.length - 1; i >= 0; i--) { const p = SUPER_PROPS[i]; p.life -= dt; p.upd && p.upd(p, 1 - p.life / p.max, dt); if (p.life <= 0) { scene.remove(p.mesh); SUPER_PROPS.splice(i, 1); } } }
function superVisual(el, at, R, small, first = false) {
  const e = ELEMENTS[el], n = small ? 30 : 14;
  if (small) { FX.burst(at.x, at.y + 1, at.z, n, { col: e.color, speed: R * 1.5, life: 0.8, size: 0.7 }); return; }
  if (first) { // first frame: spawn the set pieces
    if (el === 'fire') { // phoenix with spread wings
      const g = new THREE.Group(); const mat = new THREE.MeshBasicMaterial({ color: 0xff8a2a, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, depthWrite: false });
      for (const s of [-1, 1]) { const w = new THREE.Mesh(geo('phxWing', () => { const sh = new THREE.Shape(); sh.moveTo(0, 0); sh.lineTo(14, 6); sh.lineTo(18, -2); sh.lineTo(10, -3); sh.lineTo(13, -8); sh.lineTo(4, -4); sh.lineTo(0, -6); return new THREE.ShapeGeometry(sh); }), mat); w.scale.x = s; g.add(w); }
      const body = new THREE.Mesh(geo('phxBody', () => new THREE.SphereGeometry(2, 10, 8)), mat); body.scale.set(1, 2.2, 1); body.position.y = -2; g.add(body);
      g.position.set(at.x, at.y + 4, at.z); superProp(g, 3, (p, f) => { p.mesh.position.y = at.y + 6 + f * 18; p.mesh.scale.setScalar(0.6 + f * 1.2); p.mesh.lookAt(camera.position); mat.opacity = 0.9 * (1 - f); });
    } else if (el === 'earth') {
      for (let i = 0; i < 14; i++) { const a = i / 14 * 6.28, r = rand(3, R * 0.9); const m = new THREE.Mesh(geo('pillar', () => new THREE.CylinderGeometry(1, 1.6, 9, 6)), getMat(0x7a7262, { flat: true })); const x = at.x + Math.cos(a) * r, z = at.z + Math.sin(a) * r, gy = H(x, z); m.position.set(x, gy - 5, z); m.rotation.set(rand(-0.3, 0.3), rand(0, 6), rand(-0.3, 0.3)); m.castShadow = true; superProp(m, 3, (p, f) => { p.mesh.position.y = gy - 5 + Math.min(1, f * 3) * 7 - Math.max(0, f - 0.7) * 30; }); }
    } else if (el === 'air') {
      const g = new THREE.Group(); for (let i = 0; i < 12; i++) { const r = new THREE.Mesh(geo('tornRing', () => new THREE.TorusGeometry(1, 0.25, 6, 24)), new THREE.MeshBasicMaterial({ color: 0xdff6ff, transparent: true, opacity: 0.45, depthWrite: false })); r.rotation.x = Math.PI / 2; r.position.y = i * 3; r.scale.setScalar(2 + i * 1.1); g.add(r); }
      g.position.copy(at); superProp(g, 3.2, (p, f) => { p.mesh.rotation.y += 0.3; p.mesh.scale.setScalar(0.5 + Math.sin(f * Math.PI) * 0.8); });
      for (let i = 0; i < 6; i++) setTimeout(() => { const x = at.x + rand(-R, R), z = at.z + rand(-R, R), y = H(x, z); FX.tracer(new THREE.Vector3(x, y + 60, z), new THREE.Vector3(x, y, z), 0xdff6ff, 0.25); FX.burst(x, y + 0.5, z, 20, { col: 0xdff6ff, speed: 6, life: 0.4, size: 0.4 }); }, 200 + i * 220);
    } else if (el === 'water') {
      const g = new THREE.Group(); const wave = new THREE.Mesh(geo('waveG', () => new THREE.CylinderGeometry(R, R, 14, 32, 1, true, 0, Math.PI)), new THREE.MeshBasicMaterial({ color: 0x2f8fff, transparent: true, opacity: 0.55, side: THREE.DoubleSide, depthWrite: false })); wave.position.y = 7; g.add(wave);
      const serpent = new THREE.Group(); for (let i = 0; i < 8; i++) { const s = new THREE.Mesh(geo('serp', () => new THREE.SphereGeometry(1.4, 10, 8)), getMat(0x0a2a4a)); s.position.set(i * 2.2 - 8, 10 + Math.sin(i * 0.8) * 3, -R * 0.3); s.scale.setScalar(1 - i * 0.07); serpent.add(s); } g.add(serpent);
      g.position.copy(at); superProp(g, 3.2, (p, f) => { wave.scale.y = Math.sin(f * Math.PI) * 1.2 + 0.01; serpent.position.x = (f - 0.5) * 20; p.mesh.rotation.y += 0.01; });
    } else if (el === 'spectral') {
      for (let i = 0; i < 8; i++) { const gh = new THREE.Mesh(geo('ghost', () => new THREE.CapsuleGeometry(0.8, 1.6, 4, 8)), new THREE.MeshBasicMaterial({ color: 0xc8b0ff, transparent: true, opacity: 0.4, depthWrite: false })); const a = i / 8 * 6.28; gh.position.set(at.x + Math.cos(a) * R * 0.6, at.y + 1, at.z + Math.sin(a) * R * 0.6); superProp(gh, 3, (p, f) => { p.mesh.position.y = at.y + 1 + f * 12; p.mesh.material.opacity = 0.45 * (1 - f); }); }
    } else if (el === 'lightning') { // a storm of strikes across the zone, then a white-out flash
      for (let i = 0; i < 14; i++) setTimeout(() => { const an = rand(0, 6.28), r = rand(0, R), x = at.x + Math.cos(an) * r, z = at.z + Math.sin(an) * r, y = H(x, z); boltLine(new THREE.Vector3(x + rand(-6, 6), y + 70, z + rand(-6, 6)), new THREE.Vector3(x, y, z), pick([0xe8f0ff, 0xb08aff, 0x9fb8ff]), 0.3, 3); FX.burst(x, y + 0.5, z, 18, { col: 0xcfe2ff, speed: 7, life: 0.35, size: 0.3 }); AUDIO.noise('elemental', { dur: 0.5, vol: 0.4, f: 3000, fEnd: 300, pos: new THREE.Vector3(x, y, z) }); }, i * 100);
    } else if (el === 'aurora') {
      for (let i = 0; i < 3; i++) { const rib = new THREE.Mesh(geo('ribbon', () => new THREE.PlaneGeometry(80, 10, 20, 1)), new THREE.MeshBasicMaterial({ color: [0x7fffd4, 0x9ff3ff, 0xb07aff][i], transparent: true, opacity: 0.35, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false })); rib.position.set(at.x, at.y + 40 + i * 6, at.z - 10 + i * 8); rib.rotation.x = 0.3; superProp(rib, 3.2, (p, f) => { p.mesh.material.opacity = 0.4 * Math.sin(f * Math.PI); p.mesh.position.x = at.x + Math.sin(f * 4 + i) * 6; }); }
      for (let i = 0; i < 16; i++) { const c = new THREE.Mesh(geo('iceSpike', () => new THREE.OctahedronGeometry(1.2, 0)), getMat(0xbfefff, { flat: true, rough: 0.1, emissive: 0x5ab4ff, ei: 0.3 })); const a = rand(0, 6.28), r = rand(2, R); const x = at.x + Math.cos(a) * r, z = at.z + Math.sin(a) * r; c.position.set(x, H(x, z), z); c.scale.set(1, rand(2, 4), 1); superProp(c, 3, (p, f) => { p.mesh.scale.y = Math.min(1, f * 3) * 3 * (1 - Math.max(0, f - 0.8) * 5); }); }
    }
  }
  // continuous swirl while the attack resolves
  for (let i = 0; i < n; i++) { const a = rand(0, 6.28), r = rand(0, R); FX.emit(at.x + Math.cos(a) * r, at.y + rand(0, el === 'air' ? 30 : 6), at.z + Math.sin(a) * r, { col: e.color, speed: 1, vy: el === 'fire' ? 6 : 2, life: 0.8, size: 0.9, solid: el === 'earth' }); }
}
// temporary sky tint
const SKY = { t: 0, col: new THREE.Color() };
function skyTint(hex, t) { SKY.t = t; SKY.max = t; SKY.col.set(hex); }

// ---------------------------------------------------------------------------
// Seasonal bosses
// ---------------------------------------------------------------------------
const BOSSES = {
  halloween: { name: 'The Pumpkin Warden', weapon: 'graveglow', core: 'spectral', outfit: O(0x2a2a2a, 0x2a1a10, 'armor', 0xff8c1a, 0x1a1208, 'pants', 0x111111, 'boot', 0x111111, 'bald', { hat: 'pumpkin', hatCol: 0xff8c1a, glow: 0xff6a00, back: 'cape', backCol: 0x3a1a4a }) },
  christmas: { name: 'The Frostbound Sentinel', weapon: 'snowburst', core: 'aurora', outfit: O(0x9fd8ff, 0xbfe6ff, 'armor', 0x5ab4ff, 0x8fbfdf, 'pants', 0x5ab4ff, 'boot', 0xdff6ff, 'bald', { hat: 'knighthelm', hatCol: 0xdff6ff, glow: 0x9ff3ff, gloves: 0xdff6ff }) },
};
function spawnBoss(ev) {
  const B = BOSSES[ev], at = WORLD.bossSpots[ev]; if (!B || !at) return null;
  const a = createActor({ name: B.name, isBot: true, isBoss: true, team: 900, skinId: 'recruit' });
  scene.remove(a.model); a.rig = buildCharacter(B.outfit); a.model = a.rig.root; a.model.scale.setScalar(1.25); scene.add(a.model);
  a.sizeK = 1.25; a.pos.copy(at); a.state = 'ground'; a.hp = 100; a.shield = 1000; a.shieldMax = 1000; a.home = at.clone(); a.event = ev;
  a.slots[0] = { kind: 'weapon', wid: B.weapon, rarity: 'legendary', mag: WEAPONS[B.weapon].mag }; a.mode = 'slot'; a.sel = 0;
  a.ammo[WEAPONS[B.weapon].ammo] = 999;
  initBot(a, 'boss'); return a;
}
function bossDefeated(t, src) {
  const B = BOSSES[t.event]; if (!B) return;
  announce(`${B.name.toUpperCase()} DEFEATED`, `${src ? src.name : 'Someone'} broke the curse — ${ELEMENTS[B.core].artifact} has dropped!`, 4); AUDIO.jingle(true);
  placeArtifact(B.core, t.pos.clone().setY(groundAt(t.pos.x, t.pos.z, t.pos.y + 1) + 0.05), false);
  spawnPickup('weapon', exoticItem(), t.pos.clone().setY(t.pos.y + 1), true); // bosses always drop an Exotic
}
