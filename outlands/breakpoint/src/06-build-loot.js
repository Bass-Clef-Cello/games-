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
  spec(type, gx, gy, gz, dir, oy = 0) { // oy: the structure's vertical origin, so pieces sit on the ground instead of a global grid
    oy = Math.round(oy * 20) / 20; const s = { type, gx, gy, gz, dir, oy }, Y = oy;
    if (type === 'wall') {
      s.key = `w${dir}:${gx},${gy},${gz}@${oy}`;
      if (dir === 0) { s.nodes = [[gx, gy, gz, Y], [gx, gy, gz + 1, Y], [gx, gy + 1, gz, Y], [gx, gy + 1, gz + 1, Y]]; s.box = [gx * GS - 0.2, (Y + gy * GS), gz * GS, gx * GS + 0.2, (Y + gy * GS) + GS, gz * GS + GS]; }
      else { s.nodes = [[gx, gy, gz, Y], [gx + 1, gy, gz, Y], [gx, gy + 1, gz, Y], [gx + 1, gy + 1, gz, Y]]; s.box = [gx * GS, (Y + gy * GS), gz * GS - 0.2, gx * GS + GS, (Y + gy * GS) + GS, gz * GS + 0.2]; }
      s.bottom = s.nodes.slice(0, 2);
    } else if (type === 'floor' || type === 'roof') {
      s.key = (type === 'floor' ? 'f' : 'c') + `:${gx},${gy},${gz}@${oy}`;
      s.nodes = [[gx, gy, gz, Y], [gx + 1, gy, gz, Y], [gx, gy, gz + 1, Y], [gx + 1, gy, gz + 1, Y]]; s.bottom = s.nodes;
      s.box = [gx * GS, (Y + gy * GS) - 0.3, gz * GS, gx * GS + GS, (Y + gy * GS) + (type === 'roof' ? 0.2 : 0), gz * GS + GS];
    } else { // ramp
      s.key = `r:${gx},${gy},${gz}@${oy}`;
      const lo = gy, hi = gy + 1;
      if (dir === 0) s.nodes = [[gx, lo, gz, Y], [gx, lo, gz + 1, Y], [gx + 1, hi, gz, Y], [gx + 1, hi, gz + 1, Y]];
      else if (dir === 1) s.nodes = [[gx + 1, lo, gz, Y], [gx + 1, lo, gz + 1, Y], [gx, hi, gz, Y], [gx, hi, gz + 1, Y]];
      else if (dir === 2) s.nodes = [[gx, lo, gz, Y], [gx + 1, lo, gz, Y], [gx, hi, gz + 1, Y], [gx + 1, hi, gz + 1, Y]];
      else s.nodes = [[gx, lo, gz + 1, Y], [gx + 1, lo, gz + 1, Y], [gx, hi, gz, Y], [gx + 1, hi, gz, Y]];
      s.bottom = s.nodes.slice(0, 2); s.box = [gx * GS, (Y + gy * GS), gz * GS, gx * GS + GS, (Y + gy * GS) + GS, gz * GS + GS];
    }
    return s;
  },
  nodeKey: (n) => n[0] + ',' + n[1] + ',' + n[2] + '@' + n[3],
  groundedNode(n) {
    const x = n[0] * GS, y = n[3] + n[1] * GS, z = n[2] * GS;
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
    for (const n of s.nodes) { const set = this.nodes.get(this.nodeKey(n)); if (set) for (const q of set) { let shared = 0; for (const m of s.nodes) if (q.nodes.some(k => k[0] === m[0] && k[1] === m[1] && k[2] === m[2] && k[3] === m[3])) shared++; if (shared >= 2) return true; } }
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
    netOnBuild(s, owner, mat);
    const hex = o.hex ?? (mat === 'ice' ? 0xbfefff : mat === 'stone' ? 0xb8674c : MAT_COLORS[mat]);
    const surf = mat === 'stone' ? 'brick' : SURF_OF[mat] || 'plain', m = new THREE.Mesh(this.mesh(s.type, mat, s.dir), surfaceMat(hex, surf));
    // framed edges: every piece gets a darker structural rim so walls, floors and ramps read clearly
    const frame = new THREE.LineSegments(this.edges(s.type, s.dir), edgeMat(hex)); m.add(frame);
    const [x0, y0, z0, x1, y1, z1] = s.box; m.position.set((x0 + x1) / 2, s.type === 'roof' ? s.oy + s.gy * GS + GS * 0.21 : (y0 + y1) / 2, (z0 + z1) / 2); m.castShadow = m.receiveShadow = true;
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
    const base = this.originFor(a);
    if (base !== null) return this.pick(a, type, rot, base, Math.floor((a.pos.y + 0.3 - base) / GS));
    // a new structure: its grid starts on top of the ground under this piece's base (never sunk into the slope)
    const s0 = this.pick(a, type, rot, 0, 0); let top = -1e9;
    for (const n of s0.bottom) top = Math.max(top, groundAt(n[0] * GS, n[2] * GS, a.pos.y + 1.5));
    return this.pick(a, type, rot, top - 0.05, 0);
  },
  pick(a, type, rot, oy, gy) {
    const yaw = a.yaw, fx = -Math.sin(yaw), fz = -Math.cos(yaw), p = a.pos, pitch = a.pitch || 0;
    const ax = Math.abs(fx) > Math.abs(fz);
    const cx = Math.floor(p.x / GS), cz = Math.floor(p.z / GS);
    // standing on one of our ramps facing up it? continue the climb
    const on = a.groundRef && a.groundRef.building && a.groundRef.type === 'ramp' ? a.groundRef : null;
    if (type === 'wall') {
      const mk = (y) => ax ? this.spec('wall', cx + (fx > 0 ? 1 : 0), y, cz, 0, oy) : this.spec('wall', cx, y, cz + (fz > 0 ? 1 : 0), 1, oy);
      if (pitch > 0.7) { const up = mk(gy + 1); if (this.supported(up) || this.byKey.has(mk(gy).key)) return up; }
      return mk(gy);
    }
    const dir = ax ? (fx > 0 ? 0 : 1) : (fz > 0 ? 2 : 3);
    let tx = cx + (ax ? Math.sign(fx) : 0), tz = cz + (ax ? 0 : Math.sign(fz));
    if (type === 'roof') return this.spec('roof', cx, gy + 1, cz, 0, oy);
    if (type === 'floor') { if (pitch > 0.7) { const up = this.spec('floor', cx, gy + 1, cz, 0, oy); if (this.supported(up)) return up; } if (pitch < -0.7) return this.spec('floor', cx, gy, cz, 0, oy); return this.spec('floor', tx, gy, tz, 0, oy); }
    // ramp
    let rdir = (dir + rot) % 4;
    if (on && on.dir === dir) { const near = this.spec('ramp', on.gx + (dir === 0 ? 1 : dir === 1 ? -1 : 0), on.gy + 1, on.gz + (dir === 2 ? 1 : dir === 3 ? -1 : 0), on.dir, on.oy); return near; }
    const lx = p.x - cx * GS, lz = p.z - cz * GS; // inside own cell near the back edge? build in own cell
    const back = ax ? (fx > 0 ? lx < 1.4 : lx > GS - 1.4) : (fz > 0 ? lz < 1.4 : lz > GS - 1.4);
    if (back) { tx = cx; tz = cz; }
    return this.spec('ramp', tx, gy, tz, rdir, oy);
  },
  // where a new structure's grid starts vertically: an existing structure you're on or next to keeps its own origin
  // (so pieces keep connecting); otherwise the grid starts on top of the ground under the piece
  originFor(a) {
    if (a.groundRef && a.groundRef.building) return a.groundRef.oy;
    const p = a.pos; let best = null, bd = 1e9;
    for (const q of this.list) { const [x0, y0, z0, x1, y1, z1] = q.box, dx = Math.max(x0 - p.x, 0, p.x - x1), dz = Math.max(z0 - p.z, 0, p.z - z1); if (dx > GS * 2.2 || dz > GS * 2.2 || p.y < y0 - GS * 1.2 || p.y > y1 + GS * 1.6) continue; const d = dx + dz + Math.abs(p.y - y0) * 0.5; if (d < bd) { bd = d; best = q; } }
    return best ? best.oy : null;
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
    _gp.set((x0 + x1) / 2, type === 'roof' ? s.oy + s.gy * GS + GS * 0.21 : (y0 + y1) / 2, (z0 + z1) / 2); if (this.ghostKey !== type + s.dir || this.ghost.position.distanceTo(_gp) > GS * 2.5) this.ghost.position.copy(_gp); else this.ghost.position.lerp(_gp, 0.55); this.ghostKey = type + s.dir; // glides between grid cells
    this.ghost.material.color.set(ok === 'ok' ? 0x4fb8ff : 0xff4d5e); this.ghostLine.material.color.set(ok === 'ok' ? 0xffffff : 0xff8a95); this.ghost.visible = SET.data.game.buildPreview; return ok;
  },
  hideGhost() { if (this.ghost) this.ghost.visible = false; },
  clear() { for (const p of [...this.list]) destroyPiece(p, null, true); this.byKey.clear(); this.nodes.clear(); this.list.length = 0; },
};

// ---------------------------------------------------------------------------
// Loot
// ---------------------------------------------------------------------------
function rollRarity(src = 'floor') { return weighted(CONFIG.loot[src] || CONFIG.loot.floor); }
// every weapon in the game can drop at every rarity; the source decides the rarity odds
function rollWeapon(src = 'floor') {
  const w = pick(lootWeapons(MATCH ? MATCH.event : null)), r = typeof src === 'string' && RARITY[src] ? src : rollRarity(src);
  return { kind: 'weapon', wid: w.id, rarity: r, mag: w.mag };
}
function exoticItem(wid) { const w = wid ? WEAPONS[wid] : pick(lootWeapons(MATCH ? MATCH.event : null)); return { kind: 'weapon', wid: w.id, rarity: 'exotic', mag: w.mag }; }
function rollHeal() { const hid = weighted([['medsmall', 30], ['shieldcell', 30], ['medfull', 12], ['shieldbat', 18], ['stim', 6]]); return { kind: 'heal', hid, count: hid === 'shieldcell' ? 3 : 1 }; } // Minis always come in packs of 3
function ammoFor(wid) { const w = WEAPONS[wid]; return w.ammo; }
const AMMO_PACK = { light: 30, medium: 30, heavy: 8, shells: 10, rockets: 3, bolts: 6, cells: 20 };
const PICKUPS = []; const CHESTS = []; let PICK_ID = 1;
function spawnPickup(kind, data, pos, toss) {
  const p = { id: PICK_ID++, kind, data, pos: pos.clone(), vel: toss ? new THREE.Vector3(rand(-3, 3), 5, rand(-3, 3)) : null, mesh: null, alive: true, born: MATCH ? MATCH.time : 0 };
  if (!toss) p.pos.y = Math.max(p.pos.y, H(p.pos.x, p.pos.z) + 0.35);
  netPickupId(p); PICKUPS.push(p); netOnSpawn(p, toss); return p;
}
function spawnFloorLoot(pos) {
  const r = Math.random();
  if (r < 0.55) { const w = rollWeapon('floor'); spawnPickup('weapon', w, pos); const am = ammoFor(w.wid); if (am) spawnPickup('ammo', { type: am, n: AMMO_PACK[am] }, pos.clone().add(new THREE.Vector3(0.8, 0, 0.4))); }
  else if (r < 0.75) spawnPickup('heal', rollHeal(), pos);
  else if (r < 0.9) { const t = pick(['light', 'medium', 'heavy', 'shells', 'light', 'medium']); spawnPickup('ammo', { type: t, n: AMMO_PACK[t] }, pos); }
  else spawnPickup('mats', { mat: pick(['wood', 'stone', 'metal']), n: 30 }, pos);
}
function openChest(ch, a) {
  if (ch.opened) return; ch.opened = true; netOnChest(ch, a); a.stats.chests++; actGesture(a, 'interact', 0.9);
  const base = ch.pos.clone(); base.y += 0.6;
  if (ch.legendary) { // always an Exotic, plus a Legendary-or-better weapon, shields and supplies
    const ex = exoticItem(); spawnPickup('weapon', ex, base, true); const am0 = ammoFor(ex.wid); if (am0) spawnPickup('ammo', { type: am0, n: AMMO_PACK[am0] * 2 }, base, true);
    const w2 = rollWeapon('legendaryChest'); spawnPickup('weapon', w2, base, true); const am2 = ammoFor(w2.wid); if (am2) spawnPickup('ammo', { type: am2, n: AMMO_PACK[am2] * 1.5 }, base, true);
    spawnPickup('heal', { kind: 'heal', hid: 'shieldbat', count: 1 }, base, true); spawnPickup('mats', { mat: 'metal', n: 40 }, base, true);
    AUDIO.tone('sfx', { f: 392, fEnd: 784, dur: 0.6, vol: 0.3, type: 'triangle', pos: ch.pos }); AUDIO.tone('sfx', { f: 587, fEnd: 1175, dur: 0.7, vol: 0.25, type: 'sine', pos: ch.pos, delay: 0.12 }); AUDIO.tone('sfx', { f: 784, fEnd: 1568, dur: 0.8, vol: 0.2, type: 'sine', pos: ch.pos, delay: 0.24 });
    FX.burst(base.x, base.y, base.z, 50, { col: pick([0x7ac8ff, 0xffffff, 0x3a8aff]), speed: 5, life: 1.1, size: 0.3, vy: 4 }); shockRing(ch.pos, 5, 0x7ac8ff, 0.7);
    ch.openT = 0; if (ch.mesh) ch.mesh.userData.glow.visible = false; return;
  }
  const w = rollWeapon('chest'); spawnPickup('weapon', w, base, true); const am = ammoFor(w.wid); if (am) spawnPickup('ammo', { type: am, n: AMMO_PACK[am] * 1.5 }, base, true);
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
  if (!p.alive) return false; if (swap && a) actGesture(a, 'pickup', 0.75);
  if (p.kind === 'artifact') return pickupArtifact(a, p);
  const item = p.kind === 'ammo' ? { kind: 'ammo', type: p.data.type, n: p.data.n } : p.kind === 'mats' ? { kind: 'mats', mat: p.data.mat, n: p.data.n } : Object.assign({}, p.data);
  if (giveItem(a, item)) { removePickup(p, a); if (a === PLAYER) { AUDIO.pickup(); onPlayerGotItem(p.data); } return true; }
  if (item.kind === 'mats') { p.data.n = item.n; return false; }
  if (swap && (item.kind === 'weapon' || item.kind === 'heal')) { // swap with held slot
    const idx = a.mode === 'slot' ? a.sel : a.slots.findIndex(s => s);
    if (idx >= 0) { const old = a.slots[idx]; a.slots[idx] = item; if (old) spawnPickup(old.kind, old, a.pos.clone().add(new THREE.Vector3(0, 0.5, 0)), true); removePickup(p, a); if (a === PLAYER) { AUDIO.pickup(); onPlayerGotItem(p.data); } a.mode = 'slot'; a.sel = idx; return true; }
  }
  return false;
}
const FLYING = [];
function removePickup(p, to) { netOnTake(p, to); p.alive = false; if (p.mesh) { if (to && dist2(to.pos.x, to.pos.z, camera.position.x, camera.position.z) < 60 * 60) FLYING.push({ m: p.mesh, to, t: 0, from: p.mesh.position.clone() }); else scene.remove(p.mesh); p.mesh = null; } const i = PICKUPS.indexOf(p); if (i >= 0) PICKUPS.splice(i, 1); }
function updateFlying(dt) { // picked-up items arc into the player and shrink away, with a small sparkle
  for (let i = FLYING.length - 1; i >= 0; i--) { const f = FLYING[i]; f.t += dt / 0.28; const k = Math.min(1, f.t), e = k * k;
    f.m.position.lerpVectors(f.from, _v1.set(f.to.pos.x, f.to.pos.y + 1.2, f.to.pos.z), e); f.m.position.y += Math.sin(k * Math.PI) * 0.6; f.m.scale.setScalar((1 - e * 0.9) * PICK_K);
    if (k >= 1) { scene.remove(f.m); FX.burst(f.to.pos.x, f.to.pos.y + 1.2, f.to.pos.z, 6, { col: 0xfff2b0, speed: 1.6, life: 0.4, size: 0.18 }); FLYING.splice(i, 1); } }
}
function pickupLabel(p) {
  if (p.kind === 'weapon') { const w = WEAPONS[p.data.wid], R = RARITY[p.data.rarity]; return `<span style="color:${R.color}">${R.sym} ${R.name} ${esc(w.name)}</span>`; }
  if (p.kind === 'heal') { const h = HEALS[p.data.hid]; return `${h.icon} ${h.name}${p.data.count > 1 ? ' ×' + p.data.count : ''}`; }
  if (p.kind === 'ammo') return `${AMMO[p.data.type]} ammo ×${Math.round(p.data.n)}`;
  if (p.kind === 'mats') return `${p.data.mat[0].toUpperCase() + p.data.mat.slice(1)} ×${p.data.n}`;
  if (p.kind === 'artifact') { const e = ELEMENTS[p.data.el]; return `<span style="color:${RARITY.mythic.color}">${RARITY.mythic.sym} MYTHICAL · ${esc(e.artifact)}</span>`; }
  return '';
}
// visuals (built lazily near the camera)
const BEAM_GEO = new THREE.CylinderGeometry(0.06, 0.06, 6, 6, 1, true);
function pickupMesh(p) {
  const g = new THREE.Group();
  if (p.kind === 'weapon') {
    const m = buildWeaponModel(WEAPONS[p.data.wid], p.data.rarity); m.rotation.y = Math.PI / 2; m.scale.setScalar(1.3); g.add(m); if (p.data.rarity === 'exotic') exoticLootFx(g, p);
    const beam = new THREE.Mesh(BEAM_GEO, new THREE.MeshBasicMaterial({ color: RARITY[p.data.rarity].hex, transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, depthWrite: false })); beam.position.y = 3; g.add(beam);
    const ring = new THREE.Mesh(geo('lootRing', () => { const q = new THREE.RingGeometry(0.35, 0.75, 24); q.rotateX(-Math.PI / 2); return q; }), new THREE.MeshBasicMaterial({ color: RARITY[p.data.rarity].hex, transparent: true, opacity: 0.4, blending: THREE.AdditiveBlending, depthWrite: false })); ring.position.y = -0.3; g.add(ring); g.userData.ring = ring;
  } else if (p.kind === 'heal') { // the real item models; a pack of Minis shows all three
    const id = p.data.hid, n = id === 'shieldcell' ? Math.min(3, p.data.count) : 1, sc = id === 'medfull' ? 1.5 : id === 'shieldbat' ? 1.7 : 2.0;
    for (let i = 0; i < n; i++) { const m = healModel(id); m.scale.setScalar(sc); if (n > 1) m.position.set(Math.cos(i * 2.09) * 0.16, -0.12, Math.sin(i * 2.09) * 0.16); else m.position.y = -0.14; g.add(m); }
    const glow = id.startsWith('shield') ? 0x3a9aff : id === 'stim' ? 0xb85cff : 0xff5a5a; const ring = new THREE.Mesh(geo('healRing', () => { const q = new THREE.RingGeometry(0.3, 0.5, 24); q.rotateX(-Math.PI / 2); return q; }), new THREE.MeshBasicMaterial({ color: glow, transparent: true, opacity: 0.3, blending: THREE.AdditiveBlending, depthWrite: false })); ring.position.y = -0.3; g.add(ring); }
  else if (p.kind === 'ammo') { const col = { light: 0x9ab4c8, medium: 0x7fd65a, heavy: 0x5a6aff, shells: 0xd83a3a, rockets: 0xff8a3a, bolts: 0xc8a070, cells: 0x3af0ff }[p.data.type]; g.add(part(geo('ammoBox', () => new THREE.BoxGeometry(0.42, 0.24, 0.26)), 0x3a4a3a)); const s = part(geo('ammoStripe', () => new THREE.BoxGeometry(0.43, 0.06, 0.27)), col, { emissive: col, ei: 0.4 }); g.add(s); }
  else if (p.kind === 'mats') { g.add(part(geo('matCube', () => new THREE.BoxGeometry(0.4, 0.4, 0.4)), MAT_COLORS[p.data.mat], { emissive: MAT_COLORS[p.data.mat], ei: 0.15 })); }
  else if (p.kind === 'artifact') return artifactMesh(p);
  g.position.copy(p.pos); g.scale.setScalar(PICK_K); scene.add(g); return g;
}
// chests: a gold-painted plank chest bound in dark iron with a golden glow leaking out, and the rare
// Legendary chest: blue steel framed in silver with a glowing sigil lock and drifting blue wisps
let _haloTex = null;
function haloTex() { if (_haloTex) return _haloTex; const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'), gr = g.createRadialGradient(64, 64, 0, 64, 64, 64); gr.addColorStop(0, 'rgba(255,255,255,0.9)'); gr.addColorStop(0.35, 'rgba(255,255,255,0.35)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 128, 128); return (_haloTex = new THREE.CanvasTexture(c)); }
function chestMesh(ch) {
  if (ch.gift) return giftMesh(ch);
  const L = !!ch.legendary, g = new THREE.Group(), W = 1.3, Hb = 0.62, D = 0.82, R = D / 2;
  const bodyM = L ? getMat(0x2f6fd0, { metal: 0.35, rough: 0.35 }) : surfaceMat(0xe8ad2a, 'wood'), lidM = L ? getMat(0x3a80e0, { metal: 0.35, rough: 0.35 }) : surfaceMat(0xf0b832, 'wood');
  const bandM = L ? getMat(0xcfd8e2, { metal: 0.9, rough: 0.25 }) : getMat(0x25262b, { metal: 0.6, rough: 0.45 }), rivM = getMat(L ? 0xeef4fa : 0xb8bcc4, { metal: 0.9, rough: 0.2 });
  const glowCol = L ? 0x7ac8ff : 0xffc23a, glowM = new THREE.MeshBasicMaterial({ color: glowCol, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false });
  const box = (w, h, d, m, x, y, z, parent = g) => { const q = new THREE.Mesh(GEO_BOX, m); q.scale.set(w, h, d); q.position.set(x, y, z); q.castShadow = true; parent.add(q); return q; };
  box(W, Hb, D, bodyM, 0, Hb / 2 + (L ? 0.08 : 0), 0);
  if (L) { for (const sx of [-1, 1]) for (const sz of [-1, 1]) { box(0.14, Hb + 0.12, 0.14, bandM, sx * (W / 2 - 0.04), Hb / 2 + 0.02, sz * (D / 2 - 0.04)); box(0.22, 0.1, 0.22, bandM, sx * (W / 2 - 0.06), 0.05, sz * (D / 2 - 0.06)); } box(W + 0.04, 0.09, D + 0.04, bandM, 0, Hb + 0.04, 0); box(0.36, Hb + 0.04, D + 0.06, bandM, 0, Hb / 2 + 0.08, 0); }
  else { for (const x of [-0.45, 0.45]) box(0.13, Hb + 0.02, D + 0.04, bandM, x, Hb / 2, 0); box(W + 0.04, 0.08, D + 0.04, bandM, 0, 0.04, 0); for (const sx of [-1, 1]) for (const sz of [-1, 1]) box(0.16, 0.16, 0.16, bandM, sx * (W / 2 - 0.05), Hb - 0.06, sz * (D / 2 - 0.05)); }
  // rivets along the bands
  for (const x of L ? [-0.12, 0.12] : [-0.45, 0.45]) for (const y of [0.15, 0.38]) { const r = new THREE.Mesh(geo('rivet', () => new THREE.SphereGeometry(0.025, 6, 4)), rivM); r.position.set(x, y + (L ? 0.08 : 0), D / 2 + 0.03); g.add(r); }
  // the lock: an iron plate with a keyhole, or the legendary sigil
  if (L) { const disc = new THREE.Mesh(geo('lgDisc', () => new THREE.CylinderGeometry(0.17, 0.17, 0.05, 24)), bandM); disc.rotation.x = Math.PI / 2; disc.position.set(0, Hb * 0.6 + 0.08, D / 2 + 0.05); g.add(disc);
    const sig = new THREE.Mesh(geo('lgSig', () => new THREE.TorusGeometry(0.09, 0.022, 6, 20, Math.PI * 1.6)), glowM); sig.position.set(0, Hb * 0.6 + 0.08, D / 2 + 0.085); sig.onBeforeRender = () => { sig.rotation.z = ART.uTime.value * 1.5; }; g.add(sig);
    const dot = new THREE.Mesh(geo('lgDot', () => new THREE.CircleGeometry(0.04, 12)), glowM); dot.position.set(0, Hb * 0.6 + 0.08, D / 2 + 0.086); g.add(dot); }
  else { box(0.24, 0.28, 0.04, rivM, 0, Hb * 0.62, D / 2 + 0.03); box(0.04, 0.09, 0.02, getMat(0x111111), 0, Hb * 0.58, D / 2 + 0.055); for (const sx of [-1, 1]) { const ring = new THREE.Mesh(geo('chHandle', () => new THREE.TorusGeometry(0.09, 0.018, 6, 14)), rivM); ring.position.set(sx * (W / 2 + 0.03), Hb * 0.55, 0); ring.rotation.y = Math.PI / 2; g.add(ring); } }
  // curved lid (hinged at the back) with its own bands
  const lid = new THREE.Group(); lid.position.set(0, Hb + (L ? 0.08 : 0), -R); g.add(lid);
  const lidG = geo('chLidC', () => { const q = new THREE.CylinderGeometry(R, R, W, 20, 1, false, 0, Math.PI); q.rotateZ(Math.PI / 2); q.rotateX(Math.PI / 2); q.scale(1, 0.62, 1); q.translate(0, 0, R); return q; });
  const lm = new THREE.Mesh(lidG, lidM); lm.castShadow = true; lid.add(lm);
  const lbG = geo('chLidB', () => { const q = new THREE.CylinderGeometry(R + 0.025, R + 0.025, 1, 20, 1, true, 0, Math.PI); q.rotateZ(Math.PI / 2); q.rotateX(Math.PI / 2); q.scale(1, 0.64, 1); q.translate(0, 0, R); return q; });
  for (const x of L ? [-W / 2 + 0.05, 0, W / 2 - 0.05] : [-0.45, 0.45]) { const b = new THREE.Mesh(lbG, bandM); b.material.side = THREE.DoubleSide; b.scale.x = L && x === 0 ? 0.36 : 0.13; b.position.x = x; lid.add(b); }
  // light leaking from under the lid, a soft halo and a pool of light on the ground
  const seam = box(W - 0.04, 0.035, D - 0.04, glowM, 0, Hb + (L ? 0.08 : 0) + 0.01, 0); seam.castShadow = false;
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: haloTex(), color: glowCol, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false })); halo.scale.setScalar(L ? 3.4 : 2.4); halo.position.y = 0.6; g.add(halo);
  const pool = new THREE.Mesh(geo('chPool', () => { const q = new THREE.CircleGeometry(1, 24); q.rotateX(-Math.PI / 2); return q; }), new THREE.MeshBasicMaterial({ map: haloTex(), color: glowCol, transparent: true, opacity: 0.6, blending: THREE.AdditiveBlending, depthWrite: false })); pool.scale.setScalar(L ? 2.4 : 1.8); pool.position.y = 0.03; g.add(pool);
  g.userData = { lid, glow: halo, seam, pool, legendary: L };
  if (ch.opened) { lid.rotation.x = -1.6; halo.visible = false; seam.visible = false; pool.visible = false; }
  g.position.copy(ch.pos); g.rotation.y = ch.rot || 0; g.scale.setScalar(CHEST_K); scene.add(g); return g;
}
function giftMesh(ch) {
  const g = new THREE.Group();
  const base = part(geo('chestB', () => { const q = new THREE.BoxGeometry(1.2, 0.6, 0.75); q.translate(0, 0.3, 0); return q; }), 0xc23a3a); g.add(base);
  const rb = part(geo('giftRib', () => { const q = new THREE.BoxGeometry(0.16, 0.62, 0.77); q.translate(0, 0.3, 0); return q; }), 0xffd24a); g.add(rb);
  const lid = new THREE.Group(); lid.position.set(0, 0.6, -0.37); g.add(lid);
  const lm = part(geo('chestL', () => { const q = new THREE.BoxGeometry(1.22, 0.24, 0.77); q.translate(0, 0.12, 0.37); return q; }), 0xffd24a, { metal: 0.4, rough: 0.4 }); lid.add(lm);
  const glow = new THREE.Mesh(geo('chestGlow', () => new THREE.SphereGeometry(0.9, 10, 8)), new THREE.MeshBasicMaterial({ color: 0xffd24a, transparent: true, opacity: 0.15, blending: THREE.AdditiveBlending, depthWrite: false })); glow.position.y = 0.5; g.add(glow);
  g.userData = { lid, glow }; if (ch.opened) { lid.rotation.x = -1.6; glow.visible = false; }
  g.position.copy(ch.pos); g.rotation.y = ch.rot || 0; g.scale.setScalar(CHEST_K); scene.add(g); return g;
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
  for (const c of CHESTS) { if (!c.mesh) continue; if (!c.opened) { const U = c.mesh.userData, L = U.legendary;
      if (U.seam) { U.glow.material.opacity = (L ? 0.5 : 0.42) + Math.sin(t * 3 + c.pos.x) * 0.12; U.pool.material.opacity = 0.45 + Math.sin(t * 2.2 + c.pos.z) * 0.12; U.seam.material.opacity = 0.75 + Math.sin(t * 5) * 0.2; } else U.glow.material.opacity = 0.1 + Math.sin(t * 4) * 0.06;
      const near = dist2(c.pos.x, c.pos.z, cam.x, cam.z) < 60 * 60, q = GFXQ.q.particles;
      if (near && Math.random() < dt * (L ? 10 : 6) * q) { const an = rand(0, 6.28); // golden mist rolling out from the seam / blue wisps rising
        if (L) FX.emit(c.pos.x + rand(-0.5, 0.5), c.pos.y + rand(0.4, 0.9), c.pos.z + rand(-0.4, 0.4), { col: pick([0xbfe6ff, 0x7ac8ff, 0xffffff]), speed: 0.15, vy: rand(0.6, 1.3), life: 1.8, size: rand(0.18, 0.32), grow: 1.8 });
        else FX.emit(c.pos.x + Math.cos(an) * 0.5, c.pos.y + rand(0.1, 0.6), c.pos.z + Math.sin(an) * 0.35, { col: pick([0xffc23a, 0xffe08a, 0xffa020]), vx: Math.cos(an) * 0.8, vz: Math.sin(an) * 0.8, vy: 0.15, speed: 0.1, life: 1.4, size: rand(0.25, 0.45), grow: 2.2, drag: 1.5 }); } }
    else if (c.openT != null && c.openT < 1) { c.openT = Math.min(1, c.openT + dt / 0.45); const e = c.openT, sp = 1 - Math.cos(e * Math.PI * 2.2) * Math.exp(-e * 4.5); c.mesh.userData.lid.rotation.x = -1.75 * sp; const U = c.mesh.userData; if (U.seam) { U.seam.visible = false; U.pool.visible = false; } } }
  // rarity glow rings and sparkles on good weapons
  for (const p of PICKUPS) if (p.mesh && p.mesh.userData.exotic && dist2(p.pos.x, p.pos.z, cam.x, cam.z) < 80 * 80) { const X = p.mesh.userData.exotic, an = t * 3 + p.id; if (Math.random() < dt * 24 * GFXQ.q.particles) FX.emit(p.pos.x + Math.cos(an) * 0.6, p.pos.y + ((t * 2 + p.id) % 4), p.pos.z + Math.sin(an) * 0.6, { col: pick([0x1fe8ff, 0x9ff8ff, X.col]), speed: 0.1, vy: 1.4, life: 0.9, size: 0.14 }); if (Math.random() < dt * 0.8) shockRing(p.pos.clone().setY(p.pos.y - 0.3), 1.6, 0x1fe8ff, 0.6); }
  for (const p of PICKUPS) if (p.mesh && p.kind === 'weapon' && p.mesh.userData.ring) { p.mesh.userData.ring.material.opacity = 0.35 + Math.sin(t * 3 + p.id) * 0.15; if (RARITY[p.data.rarity].order >= 3 && Math.random() < dt * 3) FX.emit(p.pos.x + rand(-0.4, 0.4), p.pos.y + rand(0, 0.8), p.pos.z + rand(-0.4, 0.4), { col: RARITY[p.data.rarity].hex, speed: 0.2, vy: 0.6, life: 0.8, size: 0.14 }); }
  updateFlying(dt);
}
function clearLoot() { for (const f of FLYING) scene.remove(f.m); FLYING.length = 0; for (const p of [...PICKUPS]) removePickup(p); for (const c of CHESTS) if (c.mesh) scene.remove(c.mesh); CHESTS.length = 0; }

// discoveries: the Armory remembers every weapon you've picked up; an Exotic gets its own moment
function onPlayerGotItem(d) {
  if (!d || d.kind !== 'weapon') return; const w = WEAPONS[d.wid]; if (!w) return;
  const A = SAVE.data.armory || (SAVE.data.armory = {}), rec = A[d.wid] || (A[d.wid] = { first: Date.now(), picks: 0, best: d.rarity }); rec.picks++; if (!rec.rarities) rec.rarities = { [rec.best]: 1 }; rec.rarities[d.rarity] = 1; if (RARITY[d.rarity].order > RARITY[rec.best].order) rec.best = d.rarity; SAVE.save();
  if (d.rarity !== 'exotic' || d.found) return; d.found = true;
  announce('EXOTIC WEAPON DISCOVERED!', `<span style="color:${RARITY.exotic.color}">${RARITY.exotic.sym} Exotic ${esc(w.name)}</span>${w.exotic ? ' · ' + esc(w.exotic.ability) : ''} — open your inventory (${keyName('inventory')}) to inspect it`, 4.5);
  [523, 659, 784, 1047, 1319].forEach((f, i) => AUDIO.tone('ui', { f, dur: 0.4, vol: 0.18, type: 'triangle', delay: i * 0.09 })); AUDIO.tone('ui', { f: 131, fEnd: 262, dur: 1.2, vol: 0.2, type: 'sawtooth' });
  const p = PLAYER.pos; shockRing(p, 6, 0x1fe8ff, 0.8); FX.burst(p.x, p.y + 1.2, p.z, 60, { col: pick([0x1fe8ff, 0x9ff8ff, w.exotic ? w.exotic.col : 0xffffff]), speed: 6, vy: 3, life: 1.1, size: 0.3 });
}
