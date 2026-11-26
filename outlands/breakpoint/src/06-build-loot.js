// ============================================================================
// 06 — Player construction (grid snapping, validation, support graph and
// structural collapse) and the loot / inventory / pickup systems.
// ============================================================================
const GS = CONFIG.build.grid, _gp = new THREE.Vector3();
// construction: wood springs up plank by plank, brick rises course by course from the ground, metal panels unfold sideways in a shower of sparks
function growPose(p, f) {
  const m = p.mesh; if (f >= 1) { m.scale.setScalar(1); m.position.y = p.baseY; return; }
  if (p.mat === 'stone') { const e = 1 - Math.pow(1 - f, 2), sy = Math.max(0.04, Math.floor(e * 8 + 1) / 8 * 0.98 + e * 0.02); m.scale.set(1, sy, 1); m.position.y = p.baseY - (1 - sy) * p.hgt / 2; if (Math.random() < 0.25) FX.emit(m.position.x + rand(-1.5, 1.5), p.baseY - p.hgt / 2 + 0.2, m.position.z + rand(-1.5, 1.5), { col: 0xc8b8a0, speed: 1, vy: 0.6, life: 0.6, size: 0.5, grow: 1, solid: true, drag: 3 }); }
  else if (p.mat === 'metal') { const e = 1 - Math.pow(1 - f, 3) + Math.sin(f * Math.PI) * 0.05, w = 0.06 + e * 0.94; m.scale.set(p.type === 'wall' && p.dir === 0 ? 1 : w, 1, p.type === 'wall' && p.dir === 1 ? 1 : w); m.position.y = p.baseY; if (Math.random() < 0.5) FX.emit(m.position.x + rand(-GS / 2, GS / 2) * w, m.position.y + rand(-GS / 2, GS / 2) * (p.type === 'floor' ? 0 : 1), m.position.z + rand(-GS / 2, GS / 2) * w, { col: pick([0xffe08a, 0xffb040, 0xffffff]), speed: 4, vy: 2, life: 0.35, size: 0.12, grav: 14 }); }
  else { const e = 1 - Math.pow(1 - f, 3) + Math.sin(f * Math.PI) * 0.07; m.scale.setScalar(0.3 + e * 0.7); m.position.y = p.baseY; }
}
const _EDGE = new Map(); function edgeMat(hex) { let m = _EDGE.get(hex); if (!m) _EDGE.set(hex, m = new THREE.LineBasicMaterial({ color: new THREE.Color(hex).multiplyScalar(0.42), transparent: true, opacity: 0.85 })); return m; }
const BUILD = {
  byKey: new Map(), nodes: new Map(), ghost: null, ghostMats: null, list: [],
  spec(type, gx, gy, gz, dir) {
    const s = { type, gx, gy, gz, dir };
    if (type === 'wall') {
      s.key = `w${dir}:${gx},${gy},${gz}`;
      if (dir === 0) { s.nodes = [[gx, gy, gz], [gx, gy, gz + 1], [gx, gy + 1, gz], [gx, gy + 1, gz + 1]]; s.box = [gx * GS - 0.2, gy * GS, gz * GS, gx * GS + 0.2, gy * GS + GS, gz * GS + GS]; }
      else { s.nodes = [[gx, gy, gz], [gx + 1, gy, gz], [gx, gy + 1, gz], [gx + 1, gy + 1, gz]]; s.box = [gx * GS, gy * GS, gz * GS - 0.2, gx * GS + GS, gy * GS + GS, gz * GS + 0.2]; }
      s.bottom = s.nodes.slice(0, 2);
    } else if (type === 'floor' || type === 'roof') {
      s.key = (type === 'floor' ? 'f' : 'c') + `:${gx},${gy},${gz}`;
      s.nodes = [[gx, gy, gz], [gx + 1, gy, gz], [gx, gy, gz + 1], [gx + 1, gy, gz + 1]]; s.bottom = s.nodes;
      s.box = [gx * GS, gy * GS - 0.3, gz * GS, gx * GS + GS, gy * GS + (type === 'roof' ? 0.2 : 0), gz * GS + GS];
    } else { // ramp
      s.key = `r:${gx},${gy},${gz}`;
      const lo = gy, hi = gy + 1;
      if (dir === 0) s.nodes = [[gx, lo, gz], [gx, lo, gz + 1], [gx + 1, hi, gz], [gx + 1, hi, gz + 1]];
      else if (dir === 1) s.nodes = [[gx + 1, lo, gz], [gx + 1, lo, gz + 1], [gx, hi, gz], [gx, hi, gz + 1]];
      else if (dir === 2) s.nodes = [[gx, lo, gz], [gx + 1, lo, gz], [gx, hi, gz + 1], [gx + 1, hi, gz + 1]];
      else s.nodes = [[gx, lo, gz + 1], [gx + 1, lo, gz + 1], [gx, hi, gz], [gx + 1, hi, gz]];
      s.bottom = s.nodes.slice(0, 2); s.box = [gx * GS, gy * GS, gz * GS, gx * GS + GS, gy * GS + GS, gz * GS + GS];
    }
    return s;
  },
  nodeKey: (n) => n[0] + ',' + n[1] + ',' + n[2],
  groundedNode(n) {
    const x = n[0] * GS, y = n[1] * GS, z = n[2] * GS;
    if (H(x, z) >= y - 0.6) return true;
    const list = queryColliders(x - 0.3, z - 0.3, x + 0.3, z + 0.3, _qc);
    for (const c of list) if (!(c.ref && c.ref.building) && c.kind === 'box' && x >= c.x0 - 0.3 && x <= c.x1 + 0.3 && z >= c.z0 - 0.3 && z <= c.z1 + 0.3 && y >= c.y1 - 0.8 && y <= c.y1 + 0.6) return true;
    return false;
  },
  grounded(s) { return s.bottom.some(n => this.groundedNode(n)); },
  neighbours(p) { // pieces sharing at least two nodes (a full edge)
    const count = new Map();
    for (const n of p.nodes) { const set = this.nodes.get(this.nodeKey(n)); if (set) for (const q of set) if (q !== p) count.set(q, (count.get(q) || 0) + 1); }
    const out = []; for (const [q, c] of count) if (c >= 2) out.push(q); return out;
  },
  supported(s) {
    if (this.grounded(s)) return true;
    for (const n of s.nodes) { const set = this.nodes.get(this.nodeKey(n)); if (set) for (const q of set) { let shared = 0; for (const m of s.nodes) if (q.nodes.some(k => k[0] === m[0] && k[1] === m[1] && k[2] === m[2])) shared++; if (shared >= 2) return true; } }
    return false;
  },
  edges(type, dir) { return geo('bedge' + type + dir, () => new THREE.EdgesGeometry(this.mesh(type, 'wood', dir), 30)); },
  mesh(type, mat, dir) {
    let g;
    if (type === 'wall') g = geo('bw' + dir, () => dir === 0 ? new THREE.BoxGeometry(0.34, GS, GS) : new THREE.BoxGeometry(GS, GS, 0.34));
    else if (type === 'floor') g = geo('bf', () => new THREE.BoxGeometry(GS, 0.34, GS));
    else if (type === 'roof') g = geo('bc', () => { const q = new THREE.ConeGeometry(GS * 0.72, GS * 0.42, 4); q.rotateY(Math.PI / 4); return q; });
    else g = geo('br' + dir, () => { const L = GS * Math.SQRT2; const q = dir < 2 ? new THREE.BoxGeometry(L, 0.3, GS) : new THREE.BoxGeometry(GS, 0.3, L); if (dir === 0) q.rotateZ(Math.PI / 4); if (dir === 1) q.rotateZ(-Math.PI / 4); if (dir === 2) q.rotateX(-Math.PI / 4); if (dir === 3) q.rotateX(Math.PI / 4); return q; });
    return g;
  },
  placeSpec(s, owner, mat, o = {}) {
    if (this.byKey.has(s.key)) return null;
    const hex = o.hex ?? (mat === 'ice' ? 0xbfefff : mat === 'stone' ? 0xb8674c : MAT_COLORS[mat]);
    const surf = mat === 'stone' ? 'brick' : SURF_OF[mat] || 'plain', m = new THREE.Mesh(this.mesh(s.type, mat, s.dir), surfaceMat(hex, surf));
    // framed edges: every piece gets a darker structural rim so walls, floors and ramps read clearly
    const frame = new THREE.LineSegments(this.edges(s.type, s.dir), edgeMat(hex)); m.add(frame);
    const [x0, y0, z0, x1, y1, z1] = s.box; m.position.set((x0 + x1) / 2, s.type === 'roof' ? s.gy * GS + GS * 0.21 : (y0 + y1) / 2, (z0 + z1) / 2); m.castShadow = m.receiveShadow = true;
    WORLD.dynRoot.add(m);
    const max = o.hp || CONFIG.build.hp[mat] || 300, bt = o.instant ? 0 : CONFIG.build.buildTime[mat] || 0.5;
    const p = Object.assign({ id: PIECE_ID++, building: true, alive: true, mat, hex, surf, owner, mesh: m, maxHp: max, hp: o.instant ? max : max * 0.15, growT: bt, growMax: bt, life: o.life || 0, noSupport: !!o.noSupport }, s);
    p.collider = s.type === 'ramp' ? addCollider({ kind: 'ramp', x0, y0, z0, x1, y1, z1, dir: s.dir, ref: p, mat }) : boxCollider(x0, y0, z0, x1, y1, z1, p, { mat });
    p.baseY = m.position.y; p.hgt = s.type === 'wall' || s.type === 'ramp' ? GS : 0.4; if (bt > 0) growPose(p, 0);
    this.byKey.set(s.key, p); WORLD.pieces.set(p.id, p); this.list.push(p);
    for (const n of s.nodes) { const k = this.nodeKey(n); let set = this.nodes.get(k); if (!set) this.nodes.set(k, set = new Set()); set.add(p); }
    AUDIO.build(m.position, mat); if (owner) owner.stats.built++;
    if (!o.instant || o.life) { const c = mat === 'ice' ? 0xdff6ff : MAT_COLORS[mat]; FX.burst(m.position.x, m.position.y, m.position.z, 8, { col: c, speed: 2.2, life: 0.5, size: 0.3, solid: true, grav: 6 }); FX.burst(m.position.x, y0 + 0.2, m.position.z, 6, { col: 0xe8e0d0, speed: 1.5, vy: 0.5, life: 0.7, size: 0.6, grow: 1, solid: true, drag: 3 }); }
    return p;
  },
  targetFor(a, type, rot = 0) {
    const yaw = a.yaw, fx = -Math.sin(yaw), fz = -Math.cos(yaw), p = a.pos, pitch = a.pitch || 0;
    let gy = Math.floor((p.y + 0.3) / GS);
    const ax = Math.abs(fx) > Math.abs(fz);
    const cx = Math.floor(p.x / GS), cz = Math.floor(p.z / GS);
    // standing on one of our ramps facing up it? continue the climb
    const on = a.groundRef && a.groundRef.building && a.groundRef.type === 'ramp' ? a.groundRef : null;
    if (type === 'wall') {
      const mk = (y) => ax ? this.spec('wall', cx + (fx > 0 ? 1 : 0), y, cz, 0) : this.spec('wall', cx, y, cz + (fz > 0 ? 1 : 0), 1);
      if (pitch > 0.7) { const up = mk(gy + 1); if (this.supported(up) || this.byKey.has(mk(gy).key)) return up; }
      return mk(gy);
    }
    const dir = ax ? (fx > 0 ? 0 : 1) : (fz > 0 ? 2 : 3);
    let tx = cx + (ax ? Math.sign(fx) : 0), tz = cz + (ax ? 0 : Math.sign(fz));
    if (type === 'roof') return this.spec('roof', cx, gy + 1, cz, 0);
    if (type === 'floor') { if (pitch > 0.7) { const up = this.spec('floor', cx, gy + 1, cz, 0); if (this.supported(up)) return up; } if (pitch < -0.7) return this.spec('floor', cx, gy, cz, 0); return this.spec('floor', tx, gy, tz, 0); }
    // ramp
    let rdir = (dir + rot) % 4;
    if (on && on.dir === dir) { const near = this.spec('ramp', on.gx + (dir === 0 ? 1 : dir === 1 ? -1 : 0), on.gy + 1, on.gz + (dir === 2 ? 1 : dir === 3 ? -1 : 0), on.dir); return near; }
    const lx = p.x - cx * GS, lz = p.z - cz * GS; // inside own cell near the back edge? build in own cell
    const back = ax ? (fx > 0 ? lx < 1.4 : lx > GS - 1.4) : (fz > 0 ? lz < 1.4 : lz > GS - 1.4);
    if (back) { tx = cx; tz = cz; }
    return this.spec('ramp', tx, gy, tz, rdir);
  },
  canPlace(a, s, mat) {
    if (this.byKey.has(s.key)) return 'occupied';
    if (a.mats[mat] < CONFIG.build.cost) return 'mats';
    if (!this.supported(s)) return 'support';
    return 'ok';
  },
  tryPlace(a, type, mat, rot = 0) {
    if (!MATCH.mode.build) return null;
    const s = this.targetFor(a, type, rot); if (this.canPlace(a, s, mat) !== 'ok') return null;
    a.mats[mat] -= CONFIG.build.cost; return this.placeSpec(s, a, mat);
  },
  onDestroyed(p) {
    this.byKey.delete(p.key); const i = this.list.indexOf(p); if (i >= 0) this.list.splice(i, 1);
    for (const n of p.nodes) { const set = this.nodes.get(this.nodeKey(n)); if (set) set.delete(p); }
    this.pendingCheck = true;
  },
  structuralPass() { // pieces not connected to the ground collapse
    if (!this.pendingCheck) return; this.pendingCheck = false;
    const seen = new Set(), q = [];
    for (const p of this.list) if (p.noSupport || this.grounded(p)) { seen.add(p); q.push(p); }
    while (q.length) { const p = q.shift(); for (const n of this.neighbours(p)) if (!seen.has(n)) { seen.add(n); q.push(n); } }
    const fall = this.list.filter(p => !seen.has(p));
    fall.forEach((p, i) => { p.collapsing = true; setTimeout(() => { if (p.alive) destroyPiece(p, null); }, 60 + i * 45); });
  },
  update(dt) {
    for (const p of this.list) {
      if (p.growT > 0) { p.growT -= dt; const f = 1 - Math.max(0, p.growT) / p.growMax; growPose(p, f); if (p.hp > 0) p.hp = Math.min(p.maxHp, p.hp + p.maxHp * 0.85 * dt / p.growMax); }
      if (p.hitT > 0) { p.hitT -= dt; const k = 1 + Math.sin(p.hitT * 60) * 0.015 * (p.hitT / 0.15); p.mesh.scale.set(k, k, k); if (p.hitT <= 0) p.mesh.scale.setScalar(1); }
      if (p.life > 0) { p.life -= dt; if (p.life <= 0) destroyPiece(p, null); }
    }
    this.structuralPass();
  },
  showGhost(a, type, mat, rot) {
    if (!this.ghost) { this.ghost = new THREE.Mesh(this.mesh('floor', 'wood', 0), new THREE.MeshBasicMaterial({ color: 0x4fb8ff, transparent: true, opacity: 0.28, depthWrite: false })); this.ghostLine = new THREE.LineSegments(this.edges('floor', 0), new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.9 })); this.ghost.add(this.ghostLine); scene.add(this.ghost); }
    const s = this.targetFor(a, type, rot), ok = this.canPlace(a, s, mat);
    this.ghost.geometry = this.mesh(type, mat, s.dir); this.ghostLine.geometry = this.edges(type, s.dir); const [x0, y0, z0, x1, y1, z1] = s.box;
    this.ghost.material.opacity = 0.22 + Math.sin(ART.uTime.value * 6) * 0.06;
    _gp.set((x0 + x1) / 2, type === 'roof' ? s.gy * GS + GS * 0.21 : (y0 + y1) / 2, (z0 + z1) / 2); if (this.ghostKey !== type + s.dir || this.ghost.position.distanceTo(_gp) > GS * 2.5) this.ghost.position.copy(_gp); else this.ghost.position.lerp(_gp, 0.55); this.ghostKey = type + s.dir; // glides between grid cells
    this.ghost.material.color.set(ok === 'ok' ? 0x4fb8ff : 0xff4d5e); this.ghostLine.material.color.set(ok === 'ok' ? 0xffffff : 0xff8a95); this.ghost.visible = SET.data.game.buildPreview; return ok;
  },
  hideGhost() { if (this.ghost) this.ghost.visible = false; },
  clear() { for (const p of [...this.list]) destroyPiece(p, null, true); this.byKey.clear(); this.nodes.clear(); this.list.length = 0; },
};

// ---------------------------------------------------------------------------
// Loot
// ---------------------------------------------------------------------------
function rollRarity(boost = 0) {
  let r = weighted(CONFIG.lootRarity);
  for (let i = 0; i < boost; i++) { const r2 = weighted(CONFIG.lootRarity); if (RARITY[r2].order > RARITY[r].order) r = r2; }
  return r;
}
function rollWeapon(boost = 0) {
  const pool = lootWeapons(MATCH ? MATCH.event : null);
  const w = pick(pool); let r = rollRarity(boost);
  if (w.cat === 'special' && RARITY[r].order < 2) r = 'rare';
  if (w.event && RARITY[r].order < 3) r = 'epic';
  return { kind: 'weapon', wid: w.id, rarity: r, mag: w.mag };
}
function rollHeal() { return { kind: 'heal', hid: weighted([['medsmall', 30], ['shieldcell', 30], ['medfull', 12], ['shieldbat', 18], ['stim', 6]]), count: 1 }; }
function ammoFor(wid) { const w = WEAPONS[wid]; return w.ammo; }
const AMMO_PACK = { light: 30, medium: 30, heavy: 8, shells: 10, rockets: 3, bolts: 6, cells: 20 };
const PICKUPS = []; const CHESTS = []; let PICK_ID = 1;
function spawnPickup(kind, data, pos, toss) {
  const p = { id: PICK_ID++, kind, data, pos: pos.clone(), vel: toss ? new THREE.Vector3(rand(-3, 3), 5, rand(-3, 3)) : null, mesh: null, alive: true, born: MATCH ? MATCH.time : 0 };
  if (!toss) p.pos.y = Math.max(p.pos.y, H(p.pos.x, p.pos.z) + 0.35);
  PICKUPS.push(p); return p;
}
function spawnFloorLoot(pos) {
  const r = Math.random();
  if (r < 0.55) { const w = rollWeapon(); spawnPickup('weapon', w, pos); const am = ammoFor(w.wid); if (am) spawnPickup('ammo', { type: am, n: AMMO_PACK[am] }, pos.clone().add(new THREE.Vector3(0.8, 0, 0.4))); }
  else if (r < 0.75) spawnPickup('heal', rollHeal(), pos);
  else if (r < 0.9) { const t = pick(['light', 'medium', 'heavy', 'shells', 'light', 'medium']); spawnPickup('ammo', { type: t, n: AMMO_PACK[t] }, pos); }
  else spawnPickup('mats', { mat: pick(['wood', 'stone', 'metal']), n: 30 }, pos);
}
function openChest(ch, a) {
  if (ch.opened) return; ch.opened = true; a.stats.chests++;
  const base = ch.pos.clone(); base.y += 0.6;
  const w = rollWeapon(1); spawnPickup('weapon', w, base, true); const am = ammoFor(w.wid); if (am) spawnPickup('ammo', { type: am, n: AMMO_PACK[am] * 1.5 }, base, true);
  spawnPickup('heal', rollHeal(), base, true); spawnPickup('mats', { mat: 'wood', n: 30 }, base, true);
  if (Math.random() < 0.4) spawnPickup('heal', rollHeal(), base, true);
  AUDIO.tone('sfx', { f: 520, fEnd: 1040, dur: 0.4, vol: 0.3, type: 'triangle', pos: ch.pos });
  FX.burst(base.x, base.y, base.z, 20, { col: 0xffd24a, speed: 3, life: 0.8, size: 0.25, vy: 3 });
  ch.openT = 0; if (ch.mesh) ch.mesh.userData.glow.visible = false;
}
function dropAll(a) {
  const base = a.pos.clone(); base.y += 1;
  for (const it of a.slots) if (it) spawnPickup(it.kind, Object.assign({}, it), base, true);
  for (const t in a.ammo) if (a.ammo[t] > 0) spawnPickup('ammo', { type: t, n: Math.min(a.ammo[t], 120) }, base, true);
  for (const m in a.mats) if (a.mats[m] > 0) spawnPickup('mats', { mat: m, n: Math.min(a.mats[m], 200) }, base, true);
  a.slots = [null, null, null, null, null];
  if (a.element) dropArtifact(a);
}
// inventory
function giveItem(a, item) { // returns true if fully taken
  if (item.kind === 'ammo') { a.ammo[item.type] = Math.min(999, (a.ammo[item.type] || 0) + Math.round(item.n)); return true; }
  if (item.kind === 'mats') { const room = 999 - a.mats[item.mat]; const n = Math.min(room, item.n); a.mats[item.mat] += n; a.stats.mats += n; item.n -= n; return item.n <= 0; }
  if (item.kind === 'heal') {
    const h = HEALS[item.hid];
    for (const s of a.slots) if (s && s.kind === 'heal' && s.hid === item.hid && s.count < h.stack) { const n = Math.min(h.stack - s.count, item.count); s.count += n; item.count -= n; if (item.count <= 0) return true; }
    const i = a.slots.indexOf(null); if (i >= 0) { a.slots[i] = Object.assign({}, item); return true; } return false;
  }
  if (item.kind === 'weapon') { const i = a.slots.indexOf(null); if (i >= 0) { a.slots[i] = Object.assign({}, item); return true; } return false; }
  return false;
}
function tryPickup(a, p, swap) {
  if (!p.alive) return false;
  if (p.kind === 'artifact') return pickupArtifact(a, p);
  const item = p.kind === 'ammo' ? { kind: 'ammo', type: p.data.type, n: p.data.n } : p.kind === 'mats' ? { kind: 'mats', mat: p.data.mat, n: p.data.n } : Object.assign({}, p.data);
  if (giveItem(a, item)) { removePickup(p, a); if (a === PLAYER) { AUDIO.pickup(); } return true; }
  if (item.kind === 'mats') { p.data.n = item.n; return false; }
  if (swap && (item.kind === 'weapon' || item.kind === 'heal')) { // swap with held slot
    const idx = a.mode === 'slot' ? a.sel : a.slots.findIndex(s => s);
    if (idx >= 0) { const old = a.slots[idx]; a.slots[idx] = item; if (old) spawnPickup(old.kind, old, a.pos.clone().add(new THREE.Vector3(0, 0.5, 0)), true); removePickup(p, a); if (a === PLAYER) AUDIO.pickup(); a.mode = 'slot'; a.sel = idx; return true; }
  }
  return false;
}
const FLYING = [];
function removePickup(p, to) { p.alive = false; if (p.mesh) { if (to && dist2(to.pos.x, to.pos.z, camera.position.x, camera.position.z) < 60 * 60) FLYING.push({ m: p.mesh, to, t: 0, from: p.mesh.position.clone() }); else scene.remove(p.mesh); p.mesh = null; } const i = PICKUPS.indexOf(p); if (i >= 0) PICKUPS.splice(i, 1); }
function updateFlying(dt) { // picked-up items arc into the player and shrink away, with a small sparkle
  for (let i = FLYING.length - 1; i >= 0; i--) { const f = FLYING[i]; f.t += dt / 0.28; const k = Math.min(1, f.t), e = k * k;
    f.m.position.lerpVectors(f.from, _v1.set(f.to.pos.x, f.to.pos.y + 1.2, f.to.pos.z), e); f.m.position.y += Math.sin(k * Math.PI) * 0.6; f.m.scale.setScalar(1 - e * 0.9);
    if (k >= 1) { scene.remove(f.m); FX.burst(f.to.pos.x, f.to.pos.y + 1.2, f.to.pos.z, 6, { col: 0xfff2b0, speed: 1.6, life: 0.4, size: 0.18 }); FLYING.splice(i, 1); } }
}
function pickupLabel(p) {
  if (p.kind === 'weapon') { const w = WEAPONS[p.data.wid]; return `<span style="color:${RARITY[p.data.rarity].color}">${RARITY[p.data.rarity].name} ${esc(w.name)}</span>`; }
  if (p.kind === 'heal') { const h = HEALS[p.data.hid]; return `${h.icon} ${h.name}${p.data.count > 1 ? ' ×' + p.data.count : ''}`; }
  if (p.kind === 'ammo') return `${AMMO[p.data.type]} ammo ×${Math.round(p.data.n)}`;
  if (p.kind === 'mats') return `${p.data.mat[0].toUpperCase() + p.data.mat.slice(1)} ×${p.data.n}`;
  if (p.kind === 'artifact') { const e = ELEMENTS[p.data.el]; return `<span style="color:#ffe04a">MYTHICAL · ${esc(e.artifact)}</span>`; }
  return '';
}
// visuals (built lazily near the camera)
const BEAM_GEO = new THREE.CylinderGeometry(0.06, 0.06, 6, 6, 1, true);
function pickupMesh(p) {
  const g = new THREE.Group();
  if (p.kind === 'weapon') {
    const m = buildWeaponModel(WEAPONS[p.data.wid], p.data.rarity); m.rotation.y = Math.PI / 2; m.scale.setScalar(1.3); g.add(m);
    const beam = new THREE.Mesh(BEAM_GEO, new THREE.MeshBasicMaterial({ color: RARITY[p.data.rarity].hex, transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, depthWrite: false })); beam.position.y = 3; g.add(beam);
    const ring = new THREE.Mesh(geo('lootRing', () => { const q = new THREE.RingGeometry(0.35, 0.75, 24); q.rotateX(-Math.PI / 2); return q; }), new THREE.MeshBasicMaterial({ color: RARITY[p.data.rarity].hex, transparent: true, opacity: 0.4, blending: THREE.AdditiveBlending, depthWrite: false })); ring.position.y = -0.3; g.add(ring); g.userData.ring = ring;
  } else if (p.kind === 'heal') { const h = HEALS[p.data.hid]; const col = p.data.hid.startsWith('shield') ? 0x3d8bff : p.data.hid === 'stim' ? 0xb85cff : 0xe8e8e8; g.add(part(geo('healBox', () => new THREE.BoxGeometry(0.4, 0.3, 0.3)), col, { emissive: col, ei: 0.25 })); const c = part(geo('healCross', () => new THREE.BoxGeometry(0.42, 0.08, 0.08)), p.data.hid.startsWith('shield') ? 0xffffff : 0xd83a3a); g.add(c); }
  else if (p.kind === 'ammo') { const col = { light: 0x9ab4c8, medium: 0x7fd65a, heavy: 0x5a6aff, shells: 0xd83a3a, rockets: 0xff8a3a, bolts: 0xc8a070, cells: 0x3af0ff }[p.data.type]; g.add(part(geo('ammoBox', () => new THREE.BoxGeometry(0.42, 0.24, 0.26)), 0x3a4a3a)); const s = part(geo('ammoStripe', () => new THREE.BoxGeometry(0.43, 0.06, 0.27)), col, { emissive: col, ei: 0.4 }); g.add(s); }
  else if (p.kind === 'mats') { g.add(part(geo('matCube', () => new THREE.BoxGeometry(0.4, 0.4, 0.4)), MAT_COLORS[p.data.mat], { emissive: MAT_COLORS[p.data.mat], ei: 0.15 })); }
  else if (p.kind === 'artifact') return artifactMesh(p);
  g.position.copy(p.pos); scene.add(g); return g;
}
function chestMesh(ch) {
  const g = new THREE.Group();
  const base = part(geo('chestB', () => { const q = new THREE.BoxGeometry(1.2, 0.6, 0.75); q.translate(0, 0.3, 0); return q; }), ch.gift ? 0xc23a3a : 0x8a5a2a); g.add(base);
  if (ch.gift) { const rb = part(geo('giftRib', () => { const q = new THREE.BoxGeometry(0.16, 0.62, 0.77); q.translate(0, 0.3, 0); return q; }), 0xffd24a); g.add(rb); }
  const lid = new THREE.Group(); lid.position.set(0, 0.6, -0.37); g.add(lid);
  const lm = part(geo('chestL', () => { const q = new THREE.BoxGeometry(1.22, 0.24, 0.77); q.translate(0, 0.12, 0.37); return q; }), ch.gift ? 0xffd24a : 0xd8a83a, { metal: 0.4, rough: 0.4 }); lid.add(lm);
  const glow = new THREE.Mesh(geo('chestGlow', () => new THREE.SphereGeometry(0.9, 10, 8)), new THREE.MeshBasicMaterial({ color: 0xffd24a, transparent: true, opacity: 0.15, blending: THREE.AdditiveBlending, depthWrite: false })); glow.position.y = 0.5; g.add(glow);
  g.userData = { lid, glow }; if (ch.opened) { lid.rotation.x = -1.6; glow.visible = false; }
  g.position.copy(ch.pos); g.rotation.y = ch.rot || 0; scene.add(g); return g;
}
let _lootTick = 0;
function updateLootVisuals(dt, t) {
  _lootTick -= dt; const cam = camera.position;
  if (_lootTick <= 0) {
    _lootTick = 0.25;
    for (const p of PICKUPS) { const near = dist2(p.pos.x, p.pos.z, cam.x, cam.z) < 170 * 170; if (near && !p.mesh) p.mesh = pickupMesh(p); else if (!near && p.mesh) { scene.remove(p.mesh); p.mesh = null; } }
    for (const c of CHESTS) { const near = dist2(c.pos.x, c.pos.z, cam.x, cam.z) < 170 * 170; if (near && !c.mesh) c.mesh = chestMesh(c); else if (!near && c.mesh) { scene.remove(c.mesh); c.mesh = null; } }
  }
  for (const p of PICKUPS) {
    if (p.vel) { p.vel.y -= 18 * dt; p.pos.addScaledVector(p.vel, dt); const gy = groundAt(p.pos.x, p.pos.z, p.pos.y + 0.5) + 0.35; if (p.pos.y <= gy) { p.pos.y = gy; p.vel = null; } }
    if (p.mesh && p.kind !== 'artifact') { p.mesh.position.set(p.pos.x, p.pos.y + Math.sin(t * 2 + p.id) * 0.08, p.pos.z); p.mesh.rotation.y = t * 0.8 + p.id; }
  }
  for (const c of CHESTS) { if (!c.mesh) continue; if (!c.opened) { c.mesh.userData.glow.material.opacity = 0.1 + Math.sin(t * 4) * 0.06; if (Math.random() < dt * 2) FX.emit(c.pos.x + rand(-0.5, 0.5), c.pos.y + 0.7, c.pos.z + rand(-0.3, 0.3), { col: 0xffe27a, speed: 0.3, vy: 0.8, life: 0.9, size: 0.12 }); }
    else if (c.openT != null && c.openT < 1) { c.openT = Math.min(1, c.openT + dt / 0.45); const e = c.openT, sp = 1 - Math.cos(e * Math.PI * 2.2) * Math.exp(-e * 4.5); c.mesh.userData.lid.rotation.x = -1.75 * sp; } }
  // rarity glow rings and sparkles on good weapons
  for (const p of PICKUPS) if (p.mesh && p.kind === 'weapon' && p.mesh.userData.ring) { p.mesh.userData.ring.material.opacity = 0.35 + Math.sin(t * 3 + p.id) * 0.15; if (RARITY[p.data.rarity].order >= 3 && Math.random() < dt * 3) FX.emit(p.pos.x + rand(-0.4, 0.4), p.pos.y + rand(0, 0.8), p.pos.z + rand(-0.4, 0.4), { col: RARITY[p.data.rarity].hex, speed: 0.2, vy: 0.6, life: 0.8, size: 0.14 }); }
  updateFlying(dt);
}
function clearLoot() { for (const f of FLYING) scene.remove(f.m); FLYING.length = 0; for (const p of [...PICKUPS]) removePickup(p); for (const c of CHESTS) if (c.mesh) scene.remove(c.mesh); CHESTS.length = 0; }
