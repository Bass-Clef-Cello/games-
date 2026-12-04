// ============================================================================
// 06b-exotics — the one weapon database every screen reads (weaponStats), the
// Exotic weapon mechanics, their looks and sounds, and shared firing helpers.
// Damage shown in the inventory comes from the same functions combat uses.
// ============================================================================
function weaponDamage(item) { const w = WEAPONS[item.wid]; return w.dmg * (RARITY[item.rarity]?.mult || 1) / (w.exotic ? RARITY.exotic.mult : 1); } // named Exotics' listed stats are their Exotic-rarity stats
const STAT_SCALE = { dmg: 200, rate: 15, acc: 100, range: 700, stab: 100, reload: 5 }; // fixed scales: bars compare across every weapon
function weaponStats(item) {
  const w = WEAPONS[item.wid], raw = weaponDamage(item), body = Math.round(raw), pellets = w.pellets || 1, P = w.proj; // the game rounds every hit to a whole number
  const headMul = P ? (P.aoe ? 1 : 1.5) : w.head || 1;
  const rate = w.burst ? w.burst / ((w.burst - 1) / w.rate + w.burstCd) : w.rate; // burst rifles: bursts per second, not shots within a burst
  const perShot = body * pellets, burst = perShot * rate;
  const sustained = w.mag > 0 ? perShot * w.mag / (w.mag / rate + w.reload) : burst;
  const acc = w.cat === 'melee' ? 100 : Math.round(clamp(100 - w.ads * 1500, 0, 100)), hip = w.cat === 'melee' ? 100 : Math.round(clamp(100 - w.spread * 800, 0, 100));
  const stab = Math.round(clamp(100 - (w.recoil || 0) * 1200, 0, 100));
  return {
    body, head: Math.round(raw * headMul), headMul, pellets, perShot, dps: burst, sustained, rate: w.rate, mag: w.mag, reload: w.reload, range: w.range,
    falloff: !P && w.cat !== 'melee' ? 'Full damage to ' + Math.round(w.range * 0.5) + ' m, down to 60% at ' + w.range + ' m' : null,
    projSpeed: P ? P.speed : null, splash: P && P.aoe ? { radius: P.aoe, max: body, edge: body * 0.45, onDirect: body * 0.5 } : null,
    acc, hip, stab, recoil: w.recoil || 0, ammo: w.ammo, struct: w.structMult || 1,
  };
}
const fmt1 = v => (Math.round(v * 10) / 10).toString();

// --- mechanics -------------------------------------------------------------------
function exoticOf(item) { return item && item.kind === 'weapon' ? WEAPONS[item.wid].exotic || null : null; }
// multiplier applied to a shot before it is fired (Ghostfire heat, Starfall last round)
function exoticShotMult(a, item) {
  const X = exoticOf(item); if (!X) return 1; const now = MATCH ? MATCH.time : 0;
  if (X.fx === 'thermal') { if (now - (item.lastHitT || -9) > 1) item.heat = 0; return 1 + (item.heat || 0); }
  if (X.fx === 'celestial' && item.mag === 1) { item.lastRound = true; return 1.4; }
  return 1;
}
function exoticSpreadMult(a, item) { const X = exoticOf(item); return X && X.fx === 'focus' ? 1 - 0.3 * (item.focus || 0) : 1; }
// after a hitscan shot: hits = Map(actor -> pellets that hit), end = last impact point
function exoticAfterShot(a, item, hits, end) {
  const X = exoticOf(item); if (!X) return; const now = MATCH ? MATCH.time : 0, w = WEAPONS[item.wid], any = hits.size > 0, col = X.col;
  switch (X.fx) {
    case 'solar':
      if (!any) { item.charge = 0; break; }
      if ((item.charge || 0) >= 5) { item.charge = 0; const t = [...hits.keys()][0], at = t.pos.clone().setY(t.pos.y + 1.1); explode(at, 2.5, 22, a, { col, name: w.name, skip: null }); FX.burst(at.x, at.y, at.z, 26, { col: 0xffe08a, speed: 6, life: 0.4, size: 0.3 }); }
      else item.charge = (item.charge || 0) + 1;
      break;
    case 'rift': for (const t of hits.keys()) { if (now - (t.riftT || -9) < 0.4) continue; t.riftT = now; const at = t.pos.clone().setY(t.pos.y + 1.1); exoticRing(at, col, 0.6); setTimeout(() => { if (t.alive && MATCH) { damageActor(t, 7, a, { weapon: w.name, kind: 'exotic' }); FX.burst(t.pos.x, t.pos.y + 1.1, t.pos.z, 14, { col, speed: 3, life: 0.35, size: 0.25 }); } }, 350); } break;
    case 'aegis': if (any) { a.ward = Math.min(30, (a.ward || 0) + 2); a.wardT = now; } break;
    case 'arc':
      for (const t of hits.keys()) { item.charge = (item.charge || 0) + 1; if (item.charge < 8) continue; item.charge = 0; let nx = null, nd = 10;
        for (const o of ACTORS) { if (!o.alive || o === t || o === a || o.team === a.team || o.state === 'plane') continue; const d = o.pos.distanceTo(t.pos); if (d < nd) { nd = d; nx = o; } }
        if (nx) { boltLine(t.pos.clone().setY(t.pos.y + 1.1), nx.pos.clone().setY(nx.pos.y + 1.1), col, 0.2, 0.5); damageActor(nx, weaponDamage(item) * 0.55, a, { weapon: w.name, kind: 'exotic' }); } }
      break;
    case 'thermal': if (any) { item.heat = now - (item.lastHitT || -9) < 0.5 ? Math.min(0.28, (item.heat || 0) + 0.04) : item.heat || 0; item.lastHitT = now; } break;
    case 'seismic':
      for (const [t, n] of hits) { if (n < 3 || t.pos.distanceTo(a.pos) > 9) continue; const c = t.pos.clone(); shockRing(c, 4, col, 0.5); FX.burst(c.x, c.y + 0.2, c.z, 30, { col: 0x9a7a4a, speed: 6, vy: 3, life: 0.6, size: 0.35, solid: true, grav: 14 });
        for (const o of ACTORS) { if (!o.alive || o === a || o.team === a.team || o.state === 'plane') continue; const d = Math.hypot(o.pos.x - c.x, o.pos.z - c.z); if (d > 4 || Math.abs(o.pos.y - c.y) > 2) continue; damageActor(o, 15, a, { weapon: w.name, kind: 'exotic', lift: 6 }); o.rootT = Math.max(o.rootT || 0, 0.4); }
        AUDIO.boom(c, 0.5); break; }
      break;
    case 'cryo': for (const t of hits.keys()) { const rep = now - (t.cryoT || -9) < 4; t.cryoDur = rep ? Math.max(0.4, (t.cryoDur || 1.6) / 2) : 1.6; t.cryoT = now; t.slowT = Math.max(t.slowT || 0, t.cryoDur); t.slowAmt = Math.max(t.slowAmt || 0, 0.4); FX.burst(t.pos.x, t.pos.y + 1, t.pos.z, 12, { col, speed: 2, life: 0.6, size: 0.22 }); } break;
    case 'focus': item.focus = any ? Math.min(2, (item.focus || 0) + 1) : 0; break;
    case 'mark': for (const t of hits.keys()) { if (now - (a.markCdT || -99) < 10) break; a.markCdT = now; t.markedBy = a; t.markUntil = now + 5; if (a === PLAYER) toast(`Spectral Mark: ${t.name}`); } break;
    case 'celestial': if (item.lastRound) { item.lastRound = false; explode(end.clone(), 3, 20, a, { col, name: w.name }); FX.burst(end.x, end.y, end.z, 30, { col: 0xffffff, speed: 7, life: 0.5, size: 0.25 }); } break;
  }
}
// projectile impacts (Singularity, Tempest)
function exoticImpact(p, at) {
  const X = exoticOf(p.item); if (!X) return; const a = p.owner, w = WEAPONS[p.item.wid];
  if (X.fx === 'gravity') { const c = at.clone(); exoticRing(c, X.col, 0.6, 9); for (const o of ACTORS) { if (!o.alive || o === a || o.team === a.team || o.state === 'plane' || o.state === 'vehicle') continue; const d = o.pos.distanceTo(c); if (d > 9 || d < 0.5) continue; o.pullT = 0.6; o.pullTo = c; }
    for (let i = 0; i < 30; i++) { const an = rand(0, 6.28), r = rand(4, 9); FX.emit(c.x + Math.cos(an) * r, c.y + rand(0, 3), c.z + Math.sin(an) * r, { col: X.col, vx: -Math.cos(an) * r * 1.6, vz: -Math.sin(an) * r * 1.6, speed: 0.1, life: 0.6, size: 0.25 }); } }
  if (X.fx === 'storm') FIELDS.push({ owner: a, pos: at.clone().setY(groundAt(at.x, at.z, at.y + 2)), ab: { name: w.name, radius: 5, life: 3, dmg: 6, slow: 0.3, stun: 0 }, life: 3, tick: 0, stunned: new Set(), arcT: 0 });
}
function exoticOnElim(src, info) { // Reaper's Touch
  if (!src || !src.slots) return; const it = heldItem(src); const X = exoticOf(it); if (!X || X.fx !== 'rebound' || info.weapon !== WEAPONS[it.wid].name) return;
  it.mag = Math.min(WEAPONS[it.wid].mag, it.mag + Math.ceil(WEAPONS[it.wid].mag / 2)); FX.burst(src.pos.x, src.pos.y + 1.2, src.pos.z, 20, { col: X.col, speed: 3, life: 0.5, size: 0.25 }); if (src === PLAYER) { toast('Energy Rebound: +' + Math.ceil(WEAPONS[it.wid].mag / 2) + ' rounds'); AUDIO.tone('sfx', { f: 400, fEnd: 1200, dur: 0.25, vol: 0.2, type: 'triangle' }); }
}
function wardAbsorb(t, amount) { if (!(t.ward > 0)) return amount; const a = Math.min(t.ward, amount); t.ward -= a; FX.burst(t.pos.x, t.pos.y + 1.1, t.pos.z, 6, { col: 0x4ab8ff, speed: 3, life: 0.3, size: 0.2 }); return amount - a; }
function exoticRing(pos, col, life, r = 1.6) { shockRing(pos, r, col, life); }
const _mk = new THREE.Vector3();
let MARKS = null;
function updateExotics(dt) {
  const now = MATCH ? MATCH.time : 0;
  for (const a of ACTORS) {
    if (a.ward > 0 && now - (a.wardT || 0) > 4) a.ward = Math.max(0, a.ward - dt * 15);
    if (a.pullT > 0) { a.pullT -= dt; const d = _mk.subVectors(a.pullTo, a.pos).setY(0), l = d.length(); if (l > 0.6) { a.vel.x += d.x / l * 40 * dt; a.vel.z += d.z / l * 40 * dt; a.knockT = 0.1; } }
    // exotic weapons shimmer in the hand
    const it = a.alive && a.state === 'ground' ? heldItem(a) : null, X = it && it.kind === 'weapon' && it.rarity === 'exotic' ? { col: pick([0x1fe8ff, 0x9ff8ff, 0x3af0ff]) } : null; /* Exotic rarity: cyan energy radiating */
    if (X && a.model && a.model.visible && Math.random() < dt * 18 && camera.position.distanceToSquared(a.pos) < 60 * 60) { const m = muzzlePos(a, _mk); FX.emit(m.x + rand(-0.15, 0.15), m.y + rand(-0.1, 0.1), m.z + rand(-0.15, 0.15), { col: X.col, speed: 0.3, vy: 0.5, life: 0.5, size: 0.08 }); }
  }
  // Spectral Mark: a marker over marked enemies that only the shooter sees, through walls
  if (!MARKS) { MARKS = []; }
  let k = 0;
  for (const a of ACTORS) { if (!a.alive || a.markedBy !== PLAYER || !(a.markUntil > now)) continue; let s = MARKS[k]; if (!s) { s = new THREE.Sprite(new THREE.SpriteMaterial({ map: markTex(), color: 0xc8a0ff, depthTest: false, transparent: true })); s.renderOrder = 9; scene.add(s); MARKS[k] = s; } s.visible = true; s.position.set(a.pos.x, a.pos.y + 2.4 + Math.sin(now * 4) * 0.1, a.pos.z); s.scale.setScalar(0.6 + a.pos.distanceTo(camera.position) * 0.02); k++; }
  for (; k < MARKS.length; k++) MARKS[k].visible = false;
}
let _markTex = null;
function markTex() { if (_markTex) return _markTex; const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'); g.strokeStyle = '#fff'; g.lineWidth = 6; g.beginPath(); g.moveTo(32, 6); g.lineTo(58, 32); g.lineTo(32, 58); g.lineTo(6, 32); g.closePath(); g.stroke(); g.fillStyle = 'rgba(255,255,255,.35)'; g.fill(); return (_markTex = new THREE.CanvasTexture(c)); }

// --- shared projectile firing (players and bots use the same numbers) -------------
function fireWeaponProjectile(a, it, m, dir) {
  const w = WEAPONS[it.wid], p = w.proj;
  return spawnProjectile({ owner: a, item: it, pos: m.clone(), vel: dir.clone().multiplyScalar(p.speed), grav: p.grav, dmg: weaponDamage(it), aoe: p.aoe, struct: p.struct, kind: p.kind, knock: p.knock, slow: p.slow, name: w.name, life: 5, headMult: p.aoe ? 1 : 1.5 });
}

// --- looks: rarity finishes and exotic designs ---------------------------------------
function dressWeaponModel(g, w, rarity) {
  const R = RARITY[rarity] || RARITY.common, ord = R.order, L = w.cat === 'sniper' ? 1 : w.cat === 'pistol' ? 0.4 : w.cat === 'melee' ? 0.6 : 0.75;
  if (rarity === 'exotic') { // Exotic rarity: a teal shell, a glowing core, spinning rings and fins radiating cyan energy (named Exotics in their signature colour)
    const X = { col: 0x1fe8ff }, glow = new THREE.MeshBasicMaterial({ color: X.col }), copper = getMat(0x2a6a78, { metal: 0.85, rough: 0.3, emissive: 0x003848, ei: 0.4 });
    const core = new THREE.Mesh(geo('exCore', () => new THREE.CylinderGeometry(0.035, 0.035, 0.32, 8)), glow); core.rotation.x = Math.PI / 2; core.position.set(0, 0.05, L * 0.25); g.add(core);
    for (let i = 0; i < 2; i++) { const r = new THREE.Mesh(geo('exRing', () => new THREE.TorusGeometry(0.09, 0.012, 6, 20)), i ? glow : copper); r.position.set(0, 0.02, L * (0.45 + i * 0.12)); r.onBeforeRender = () => { r.rotation.z = ART.uTime.value * (i ? -3 : 2); }; g.add(r); }
    for (const s of [-1, 1]) { const fin = new THREE.Mesh(geo('exFin', () => { const q = new THREE.BoxGeometry(0.012, 0.09, 0.22); q.translate(0, 0.04, 0); return q; }), copper); fin.position.set(s * 0.05, 0.06, L * 0.1); fin.rotation.z = s * 0.5; g.add(fin); }
    const strip = new THREE.Mesh(geo('exStrip', () => new THREE.BoxGeometry(0.088, 0.03, 0.5)), copper); strip.position.set(0, 0.07, L * 0.15); g.add(strip); const strip2 = new THREE.Mesh(geo('exStrip2', () => new THREE.BoxGeometry(0.09, 0.012, 0.42)), glow); strip2.position.set(0, -0.02, L * 0.15); g.add(strip2);
  } else if (ord >= 5) { // Mythic: gilded trim, gold inlays and a soft golden glow
    const gold = getMat(0xffd23a, { metal: 0.95, rough: 0.2, emissive: 0x6a4a00, ei: 0.55 }); const t = new THREE.Mesh(geo('lgTrim', () => new THREE.BoxGeometry(0.09, 0.02, 0.4)), gold); t.position.set(0, 0.075, L * 0.15); g.add(t);
    for (const s of [-1, 1]) { const inl = new THREE.Mesh(geo('myInlay', () => new THREE.BoxGeometry(0.006, 0.03, 0.34)), new THREE.MeshBasicMaterial({ color: 0xffe680 })); inl.position.set(s * 0.042, 0.02, L * 0.15); g.add(inl); }
  } else if (ord >= 4) { // Legendary: polished orange-gold trim
    const orange = getMat(0xff8a1e, { metal: 0.85, rough: 0.28, emissive: 0x4a1a00, ei: 0.35 }); const t = new THREE.Mesh(geo('lgTrim', () => new THREE.BoxGeometry(0.09, 0.02, 0.4)), orange); t.position.set(0, 0.075, L * 0.15); g.add(t);
  } else if (ord >= 3) { const s = new THREE.Mesh(geo('epSight', () => new THREE.BoxGeometry(0.03, 0.03, 0.06)), new THREE.MeshBasicMaterial({ color: R.hex })); s.position.set(0, 0.1, 0); g.add(s); }
  return g;
}
// loot presentation: exotics get a thick copper beam with a white core, a spiral of embers and a pulsing ring
function exoticLootFx(g, p) {
  const X = WEAPONS[p.data.wid].exotic || { col: 0x1fe8ff }, col = 0x1fe8ff;
  const beam = new THREE.Mesh(geo('exBeam', () => new THREE.CylinderGeometry(0.22, 0.5, 14, 12, 1, true)), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.45, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })); beam.position.y = 7; g.add(beam);
  const core = new THREE.Mesh(geo('exBeamC', () => new THREE.CylinderGeometry(0.06, 0.06, 14, 6, 1, true)), new THREE.MeshBasicMaterial({ color: 0xfff2e0, transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false })); core.position.y = 7; g.add(core);
  g.userData.exotic = X;
}
