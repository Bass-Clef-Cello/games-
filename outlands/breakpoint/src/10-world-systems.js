// ============================================================================
// 10 — Vehicles, wildlife, NPCs (merchant, researcher, mechanic, explorer
// quests), training dummies, supply drops and seasonal decorations.
// ============================================================================
// ---------------------------------------------------------------------------
// Vehicles
// ---------------------------------------------------------------------------
const VEH_TYPES = {
  sedan: { name: 'Sedan', max: 30, accel: 14, turn: 1.6, hp: 700, col: 0x3a6ab4, size: [2.2, 1.3, 4.4], seats: 4 },
  sports: { name: 'Sports Car', max: 42, accel: 22, turn: 1.9, hp: 550, col: 0xd83a3a, size: [2.1, 1.0, 4.2], seats: 2 },
  truck: { name: 'Off-road Truck', max: 28, accel: 12, turn: 1.4, hp: 1000, col: 0x5a6a3a, size: [2.5, 1.7, 5], seats: 4, offroad: true },
  armored: { name: 'Armored Transport', max: 22, accel: 9, turn: 1.1, hp: 1800, col: 0x4a4f44, size: [2.7, 2.1, 5.6], seats: 4, offroad: true },
  moto: { name: 'Motorcycle', max: 38, accel: 20, turn: 2.4, hp: 300, col: 0x222222, size: [0.7, 1.1, 2.1], seats: 1 },
  dirtbike: { name: 'Dirt Bike', max: 32, accel: 18, turn: 2.6, hp: 280, col: 0xffa020, size: [0.7, 1.1, 2.0], seats: 1, offroad: true },
  atv: { name: 'ATV', max: 26, accel: 15, turn: 2.0, hp: 420, col: 0x2f8a4a, size: [1.5, 1.1, 2.3], seats: 1, offroad: true },
  hover: { name: 'Experimental Hovercraft', max: 34, accel: 16, turn: 1.8, hp: 500, col: 0x2ee6c5, size: [2.2, 0.9, 3.6], seats: 2, hover: true, amphibious: true },
  speedboat: { name: 'Speedboat', max: 36, accel: 16, turn: 1.7, hp: 500, col: 0xf4f4f4, size: [2.2, 1.0, 5], seats: 2, boat: true },
  motorboat: { name: 'Motorboat', max: 24, accel: 10, turn: 1.4, hp: 650, col: 0xc8a060, size: [2.4, 1.2, 5.4], seats: 4, boat: true },
};
const VEHICLES = [];
// vehicles are built at their original size and scaled to fit the bigger people: VEH_K for the model, T.dim for physics
const VEH_K = ACTOR_K;
for (const k in VEH_TYPES) { const T = VEH_TYPES[k]; T.type = k; T.dim = T.size.map(v => v * VEH_K); T.max *= 1.5; T.accel *= 1.5; }
// side profiles (z forward, y up) extruded across the car's width
const VEH_PROFILES = {
  sedan: [[-2.2, 0.35], [-2.25, 0.85], [-1.4, 0.95], [-0.9, 1.45], [0.6, 1.45], [1.15, 0.98], [2.15, 0.85], [2.2, 0.35]],
  sports: [[-2.1, 0.3], [-2.12, 0.75], [-1.3, 0.82], [-0.6, 1.18], [0.45, 1.18], [1.2, 0.72], [2.1, 0.55], [2.12, 0.3]],
  truck: [[-2.5, 0.5], [-2.5, 1.2], [-0.6, 1.2], [-0.5, 2.0], [1.0, 2.0], [1.4, 1.3], [2.5, 1.2], [2.5, 0.5]],
  armored: [[-2.8, 0.55], [-2.8, 2.0], [-2.3, 2.15], [1.3, 2.15], [2.1, 1.55], [2.8, 1.25], [2.8, 0.55]],
};
function extrudeProfile(pts, width, bevel = 0.12) {
  const sh = new THREE.Shape(); pts.forEach(([z, y], i) => i ? sh.lineTo(z, y) : sh.moveTo(z, y));
  const g = new THREE.ExtrudeGeometry(sh, { depth: width - bevel * 2, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 2 });
  g.translate(0, 0, -(width - bevel * 2) / 2); g.rotateY(Math.PI / 2); return g; // now x = across, z = forward
}
function wheelMesh(r, wdt, rimCol = 0xd8dde2) {
  const w = new THREE.Group();
  const tire = part(geo('tire' + r + wdt, () => { const q = new THREE.CylinderGeometry(r, r, wdt, 16); q.rotateZ(Math.PI / 2); return q; }), 0x1c1c1e); w.add(tire);
  const rim = part(geo('rim' + r + wdt, () => { const q = new THREE.CylinderGeometry(r * 0.6, r * 0.6, wdt + 0.02, 10); q.rotateZ(Math.PI / 2); return q; }), rimCol, { metal: 0.5, rough: 0.3 }); w.add(rim);
  for (let i = 0; i < 5; i++) { const sp = part(geo('spoke' + r, () => new THREE.BoxGeometry(wdt + 0.04, r * 0.95, 0.06)), 0x8a9098); sp.rotation.x = i / 5 * Math.PI; w.add(sp); }
  return w;
}
function vehicleMesh(T) {
  const g = new THREE.Group(), body = new THREE.Group(), [w, h, l] = T.size; g.add(body); g.userData = { body, wheels: [], front: [] };
  const glass = getMat(0x2a4a6a, { metal: 0.4, rough: 0.15 }), dark = 0x2a2d33, col = T.col;
  const addWheel = (x, y, z, r, wd, front) => { const wh = wheelMesh(r, wd); wh.position.set(x, y, z); g.add(wh); g.userData.wheels.push(wh); if (front) g.userData.front.push(wh); };
  const lights = (zF, zB, y, xs) => { for (const sx of xs) { const hl = part(geo('hl2', () => new THREE.BoxGeometry(0.34, 0.16, 0.06)), 0xfff6d8, { emissive: 0xfff2c0, ei: 1.2 }); hl.position.set(sx, y, zF); body.add(hl); const tl = part(geo('tl2', () => new THREE.BoxGeometry(0.3, 0.14, 0.06)), 0xff3a3a, { emissive: 0xff2020, ei: 0.9 }); tl.position.set(sx, y, zB); body.add(tl); } };
  const prof = VEH_PROFILES[T.type || ''];
  if (prof) {
    const shell = part(extrudeProfile(prof, w), col, { metal: 0.35, rough: 0.35 }); shell.castShadow = true; body.add(shell);
    // glass: windscreen, rear and side windows follow the cabin
    const cab = prof.filter(p => p[1] > (T.type === 'truck' ? 1.9 : T.type === 'armored' ? 2.1 : 1.1));
    const cz0 = Math.min(...cab.map(p => p[0])), cz1 = Math.max(...cab.map(p => p[0])), cy = Math.max(...prof.map(p => p[1]));
    for (const sx of [-1, 1]) { const sw = new THREE.Mesh(geo('sidewin' + T.type, () => new THREE.BoxGeometry(0.04, (T.type === 'armored' ? 0.35 : 0.42), (cz1 - cz0) * 0.95)), glass); sw.position.set(sx * (w / 2 + 0.005), cy - (T.type === 'armored' ? 0.35 : 0.3), (cz0 + cz1) / 2 + 0.05); body.add(sw); }
    const ws = new THREE.Mesh(geo('ws' + T.type, () => new THREE.BoxGeometry(w * 0.86, 0.6, 0.05)), glass); ws.position.set(0, cy - 0.27, cz1 + 0.28); ws.rotation.x = -0.75; body.add(ws);
    const bumperF = part(geo('bump' + w, () => new THREE.BoxGeometry(w + 0.1, 0.22, 0.25)), 0x3a3d44); bumperF.position.set(0, 0.45, prof[prof.length - 1][0] + 0.05); body.add(bumperF);
    const bumperB = bumperF.clone(); bumperB.position.z = prof[0][0] - 0.05; body.add(bumperB);
    const grille = part(geo('grille' + w, () => new THREE.BoxGeometry(w * 0.45, 0.22, 0.05)), 0x1a1a1e); grille.position.set(0, 0.7, prof[prof.length - 1][0] + 0.02); body.add(grille);
    lights(prof[prof.length - 1][0] + 0.03, prof[0][0] - 0.03, 0.72, [-w * 0.33, w * 0.33]);
    if (T.type === 'truck') { const bed = part(geo('bed', () => new THREE.BoxGeometry(w * 0.9, 0.08, 1.7)), dark); bed.position.set(0, 1.21, -1.6); body.add(bed); const rack = part(geo('rack', () => new THREE.BoxGeometry(w * 0.9, 0.06, 0.06)), dark); rack.position.set(0, 2.1, 0.2); body.add(rack); }
    if (T.type === 'armored') { const tur = part(geo('tur', () => new THREE.CylinderGeometry(0.5, 0.6, 0.4, 10)), new THREE.Color(col).multiplyScalar(0.8).getHex()); tur.position.set(0, 2.35, -0.4); body.add(tur); }
    if (T.type === 'sports') { const sp = part(geo('spoiler', () => new THREE.BoxGeometry(w * 0.9, 0.06, 0.4)), dark); sp.position.set(0, 1.05, -1.95); body.add(sp); }
    const wr = T.type === 'truck' || T.type === 'armored' ? 0.55 : 0.42, wz = l * 0.33;
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) addWheel(sx * (w / 2 - 0.08), wr, sz * wz, wr, 0.32, sz > 0);
  } else if (T.boat) {
    const hull = new THREE.Shape(); hull.moveTo(-w / 2, 0); hull.lineTo(-w / 2 - 0.05, 0.9); hull.lineTo(w / 2 + 0.05, 0.9); hull.lineTo(w / 2, 0); hull.lineTo(0, -0.45); hull.lineTo(-w / 2, 0);
    const hg = new THREE.ExtrudeGeometry(hull, { depth: l, bevelEnabled: false }); hg.translate(0, 0, -l / 2); const pa = hg.attributes.position; for (let i = 0; i < pa.count; i++) { const z = pa.getZ(i); if (z > l * 0.2) { const k = 1 - (z - l * 0.2) / (l * 0.3) * 0.85; pa.setX(i, pa.getX(i) * Math.max(0.12, k)); } } hg.computeVertexNormals();
    const hm = part(hg, col); hm.position.y = 0.3; body.add(hm);
    const stripe = part(geo('bstripe' + l, () => new THREE.BoxGeometry(w + 0.12, 0.15, l * 0.62)), T.type === 'speedboat' ? 0x2f86ff : 0xd8344a); stripe.position.set(0, 0.95, -l * 0.08); body.add(stripe);
    const ws = new THREE.Mesh(geo('bws', () => new THREE.BoxGeometry(w * 0.8, 0.5, 0.05)), glass); ws.position.set(0, 1.45, 0.2); ws.rotation.x = -0.5; body.add(ws);
    const seat = part(geo('bseat', () => new THREE.BoxGeometry(w * 0.6, 0.35, 0.6)), 0xf2f2f2); seat.position.set(0, 1.25, -0.6); body.add(seat);
    const mot = part(geo('motor', () => new THREE.BoxGeometry(0.45, 0.9, 0.45)), 0x2a2d33); mot.position.set(0, 0.95, -l / 2 - 0.15); body.add(mot);
  } else if (T.hover) {
    const shell = part(extrudeProfile([[-1.8, 0.4], [-1.8, 0.75], [-0.6, 0.95], [0.6, 0.95], [1.8, 0.6], [1.8, 0.4]], w), col, { metal: 0.4, rough: 0.3 }); body.add(shell);
    const skirt = part(geo('skirt2', () => new THREE.CylinderGeometry(1, 1, 0.25, 24)), 0x111318, { emissive: 0x2ee6c5, ei: 0.7 }); skirt.scale.set(w * 0.55, 1, l * 0.55); skirt.position.y = 0.25; body.add(skirt);
    for (const sx of [-1, 1]) { const fin = part(geo('fin', () => new THREE.BoxGeometry(0.06, 0.6, 0.6)), col); fin.position.set(sx * 0.6, 1.15, -1.5); fin.rotation.z = sx * 0.3; body.add(fin); }
    const cock = new THREE.Mesh(geo('hcock', () => { const q = new THREE.SphereGeometry(0.7, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2); q.scale(1, 0.6, 1.3); return q; }), glass); cock.position.set(0, 0.95, 0.2); body.add(cock);
    lights(1.82, -1.82, 0.62, [-0.6, 0.6]);
  } else { // motorcycle / dirt bike / ATV
    const quad = T.type === 'atv';
    const frame = part(geo('frame' + T.type, () => new THREE.BoxGeometry(quad ? 0.9 : 0.25, 0.35, quad ? 1.4 : 1.3)), col, { metal: 0.35, rough: 0.35 }); frame.position.y = 0.75; body.add(frame);
    const tank = part(geo('tank' + T.type, () => { const q = new THREE.SphereGeometry(0.3, 10, 8); q.scale(quad ? 1.6 : 0.9, 0.7, 1.4); return q; }), col, { metal: 0.35, rough: 0.35 }); tank.position.set(0, 1.0, 0.25); body.add(tank);
    const seat = part(geo('seat' + T.type, () => new THREE.BoxGeometry(quad ? 0.7 : 0.3, 0.12, 0.7)), 0x1a1a1a); seat.position.set(0, 1.0, -0.35); body.add(seat);
    const bars = part(geo('hbar', () => new THREE.CylinderGeometry(0.03, 0.03, 0.8, 6)), 0x2a2d33); bars.rotation.z = Math.PI / 2; bars.position.set(0, 1.25, 0.65); body.add(bars);
    const fork = part(geo('fork', () => new THREE.CylinderGeometry(0.04, 0.04, 0.8, 6)), 0xb8bec6); fork.position.set(0, 0.85, 0.75); fork.rotation.x = 0.35; body.add(fork);
    const hl = part(geo('bikeHL', () => new THREE.SphereGeometry(0.1, 8, 6)), 0xfff6d8, { emissive: 0xfff2c0, ei: 1.2 }); hl.position.set(0, 1.1, 0.85); body.add(hl);
    if (quad) for (const sx of [-1, 1]) for (const sz of [-1, 1]) addWheel(sx * 0.62, 0.38, sz * 0.75, 0.38, 0.3, sz > 0);
    else { addWheel(0, 0.38, 0.85, 0.38, 0.14, true); addWheel(0, 0.38, -0.85, 0.38, 0.16, false); }
  }
  g.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  g.rotation.order = 'YXZ'; scene.add(g); return g;
}
// the nearest spot where the (bigger) vehicle doesn't overlap a wall, tree or rock
function vehicleClearSpot(T, x, z) {
  const r = Math.max(T.dim[0], T.dim[2]) * 0.5, free = (px, pz) => { const g = T.boat ? waterAt(px, pz) : groundAt(px, pz, 999); return !queryColliders(px - r, pz - r, px + r, pz + r, []).some(c => c.on !== false && c.kind !== 'ramp' && c.y1 > g + 0.6 && c.y0 < g + T.dim[1] && Math.hypot(px - clamp(px, c.x0, c.x1), pz - clamp(pz, c.z0, c.z1)) < r); };
  if (free(x, z)) return [x, z];
  for (let d = 2; d <= 16; d += 2) for (let k = 0; k < 12; k++) { const an = k / 12 * Math.PI * 2, px = x + Math.cos(an) * d, pz = z + Math.sin(an) * d; if ((T.boat ? H(px, pz) < waterAt(px, pz) - 1 : H(px, pz) > waterAt(px, pz) + 0.3) && free(px, pz)) return [px, pz]; }
  return [x, z];
}
function spawnVehicle(type, x, z, yaw = rand(0, 6.28)) {
  [x, z] = vehicleClearSpot(VEH_TYPES[type], x, z);
  const T = VEH_TYPES[type], v = { vehicle: true, type, T, pos: new THREE.Vector3(x, 0, z), yaw, speed: 0, hp: T.hp, maxHp: T.hp, alive: true, driver: null, mat: 'metal', mesh: vehicleMesh(T), collider: null }; v.mesh.scale.setScalar(VEH_K);
  v.pos.y = T.boat ? waterAt(x, z) : groundAt(x, z, 999); VEHICLES.push(v); vehicleCollider(v); return v;
}
function vehicleCollider(v) {
  if (v.collider) removeCollider(v.collider); const r = Math.max(v.T.dim[0], v.T.dim[2]) * 0.38;
  v.collider = boxCollider(v.pos.x - r, v.pos.y, v.pos.z - r, v.pos.x + r, v.pos.y + v.T.dim[1], v.pos.z + r, v, { mat: 'metal' }); v.colPos = v.pos.clone();
}
function enterVehicle(a, v) { if (v.driver || !v.alive) return; v.driver = a; a.vehicle = v; a.state = 'vehicle'; a.mode = a.mode === 'build' ? 'tool' : a.mode; if (a === PLAYER) toast(`${v.T.name} — ${keyName('forward')}/${keyName('back')} drive · ${keyName('interact')} exit`); AUDIO.loop('engine', 'vehicles', 60, 0.2); }
function exitVehicle(a) { if (a.vehicle) { a.vehicle.lastDriver = a; a.vehicle.exitT = MATCH ? MATCH.time : 0; } const v = a.vehicle; if (!v) return; v.driver = null; a.vehicle = null; if (a.state === 'vehicle') a.state = 'ground'; const side = new THREE.Vector3(Math.cos(v.yaw), 0, -Math.sin(v.yaw)).multiplyScalar(v.T.dim[0] / 2 + 1.2 * ACTOR_K); a.pos.copy(v.pos).add(side); a.pos.y = groundAt(a.pos.x, a.pos.z, v.pos.y + 3, null, v); a.vel.set(0, 0, 0); if (a === PLAYER) AUDIO.setLoop('engine', 0); }
function destroyVehicle(v, src) {
  if (!v.alive) return; v.alive = false; removeCollider(v.collider); scene.remove(v.mesh);
  if (v.driver) { const d = v.driver; exitVehicle(d); }
  explode(v.pos.clone().setY(v.pos.y + 1), 7, 60, src, { struct: 150, knock: 12, col: 0xff8a3a, name: 'Vehicle explosion' });
}
function driveVehicle(v, input, dt) {
  const T = v.T, throttle = input.y, steer = input.x; v.steerIn = lerp(v.steerIn || 0, steer, 0.25);
  const target = throttle > 0 ? T.max * throttle : throttle < 0 ? -T.max * 0.4 * -throttle : 0;
  v.speed += clamp(target - v.speed, -T.accel * 1.6 * dt, T.accel * dt) * (input.brake ? 3 : 1);
  if (input.brake) v.speed *= Math.exp(-dt * 2);
  v.yaw -= steer * T.turn * dt * clamp(Math.abs(v.speed) / 8, 0, 1) * Math.sign(v.speed || 1);
  const fx = -Math.sin(v.yaw), fz = -Math.cos(v.yaw);
  let nx = v.pos.x + fx * v.speed * dt, nz = v.pos.z + fz * v.speed * dt;
  // water: only where there is no deck to drive on (bridges count as land)
  const deckY = groundAt(nx, nz, v.pos.y + 1.5, null, v), wlN = waterAt(nx, nz), water = H(nx, nz) < wlN - 0.6 && deckY < wlN - 0.3;
  if ((T.boat && !water) || (!T.boat && !T.hover && water)) { v.speed *= -0.2; return; }
  const offroadSlow = !T.offroad && !T.boat && !T.hover && Math.abs(H(nx + 2, nz) - H(nx - 2, nz)) > 2.5 && deckY - H(nx, nz) < 0.3 ? 0.97 : 1; v.speed *= offroadSlow;
  // collisions with the world: slide along walls instead of bouncing straight back
  const r = Math.max(T.dim[0], T.dim[2]) * 0.4;
  // the body is probed as two circles (front and back half) the width of the car, so a long car doesn't snag on things beside it
  const hw = T.dim[0] * 0.5, off = Math.max(0, T.dim[2] * 0.5 - hw);
  const hitAt = (px, pz) => { for (const s of off > 0 ? [off, -off] : [0]) { const c = hitCircle(px + fx * s, pz + fz * s, hw); if (c) return c; } return null; };
  const hitCircle = (px, pz, r) => { const list = queryColliders(px - r, pz - r, px + r, pz + r, _qc); for (const c of list) { if (c === v.collider || c.kind === 'ramp') continue; if (c.y1 < v.pos.y + 0.8 * VEH_K || c.y0 > v.pos.y + T.dim[1]) continue; if (c.y1 - v.pos.y < 1.3 * VEH_K && Math.abs(v.speed) > 1 && c.y1 <= deckY + 1.3 * VEH_K && !c.passRay) continue; /* low ledges and kerbs: drive up them */ const qx = clamp(px, c.x0, c.x1), qz = clamp(pz, c.z0, c.z1); if ((px - qx) ** 2 + (pz - qz) ** 2 < r * r) return c; } return null; };
  const c = hitAt(nx, nz);
  if (c) {
    const sp = Math.abs(v.speed), ox = hitAt(nx, v.pos.z) ? null : [nx, v.pos.z], oz = hitAt(v.pos.x, nz) ? null : [v.pos.x, nz];
    const slide = ox && oz ? (Math.abs(nx - v.pos.x) > Math.abs(nz - v.pos.z) ? ox : oz) : ox || oz;
    // only the speed going INTO the obstacle counts, and only once per crash (scraping along a wall doesn't keep hurting)
    const impact = slide === ox ? Math.abs(fz * v.speed) : slide === oz ? Math.abs(fx * v.speed) : sp, now = MATCH ? MATCH.time : 0, fresh = now - (v.lastHit || -9) > 0.6; v.lastHit = now;
    if (fresh && c.ref && impact > 8) damageRef(c.ref, impact * 12, v.driver, false, null);
    if (fresh && impact > 5) { v.hp -= impact * 2; if (impact > 7) { AUDIO.noise('vehicles', { dur: 0.3, vol: 0.5, f: 400, pos: v.pos }); if (v.driver === PLAYER) addShake(Math.min(0.5, impact / 40)); } }
    if (v.hp <= 0) { destroyVehicle(v, null); return; }
    if (slide) { v.speed *= 0.86; nx = slide[0]; nz = slide[1]; } else { v.speed *= -0.25; return; }
  }
  v.pos.x = nx; v.pos.z = nz;
  v.pos.y = T.boat || (T.hover && water) ? wlN + (T.hover ? 0.5 * VEH_K : 0) : groundAt(nx, nz, v.pos.y + 1.5 * VEH_K, null, v) + (T.hover ? 0.6 * VEH_K : 0);
  // run over players
  if (Math.abs(v.speed) > 10) for (const a of ACTORS) { if (!a.alive || a === v.driver || a.state === 'vehicle' || a.state === 'plane' || (a === v.lastDriver && MATCH.time - v.exitT < 2.5)) continue; /* you can't be run over by the car you just jumped out of */ if (dist2(a.pos.x, a.pos.z, v.pos.x, v.pos.z) < (2.4 * VEH_K) ** 2 && Math.abs(a.pos.y - v.pos.y) < 2 * VEH_K) { damageActor(a, Math.abs(v.speed) * 2, v.driver, { weapon: T.name, knock: new THREE.Vector3(fx * v.speed * 0.6, 8, fz * v.speed * 0.6) }); v.speed *= 0.7; } }
}
function updateVehicles(dt) {
  for (const v of VEHICLES) {
    if (!v.alive) continue;
    if (v.driver && !v.driver.alive) exitVehicle(v.driver);
    if (!v.driver) { v.speed *= Math.exp(-dt * 1.5); if (Math.abs(v.speed) > 0.3) driveVehicle(v, { x: 0, y: 0 }, dt); }
    const T = v.T; v.mesh.position.copy(v.pos); v.mesh.rotation.set(0, v.yaw + Math.PI, 0);
    // wheels roll with speed, front wheels steer, the body leans into turns and squats under acceleration
    const U = v.mesh.userData; v.spin = (v.spin || 0) + v.speed * dt / (0.42 * VEH_K); for (const wh of U.wheels) wh.rotation.x = -v.spin;
    for (const wh of U.front) wh.rotation.y = -(v.steerIn || 0) * 0.45;
    const acc = (v.speed - (v.lastSpeed ?? v.speed)) / Math.max(dt, 1e-3); v.lastSpeed = v.speed;
    v.roll = lerp(v.roll || 0, -(v.steerIn || 0) * clamp(Math.abs(v.speed) / T.max, 0, 1) * (T.boat ? 0.18 : 0.08), Math.min(1, dt * 5)); v.squat = lerp(v.squat || 0, clamp(acc / 40, -0.08, 0.08), Math.min(1, dt * 5));
    if (U.body) { U.body.rotation.z = v.roll; U.body.rotation.x = -v.squat; }
    if (!T.boat && !T.hover) { const fx = -Math.sin(v.yaw) * T.dim[2] / 2, fz = -Math.cos(v.yaw) * T.dim[2] / 2; const pitch = Math.atan2(H(v.pos.x + fx, v.pos.z + fz) - H(v.pos.x - fx, v.pos.z - fz), T.dim[2]); v.mesh.rotation.x = -clamp(pitch, -0.5, 0.5); }
    else v.mesh.position.y += Math.sin(MATCH.time * 2 + v.pos.x) * 0.08;
    if (v.colPos.distanceTo(v.pos) > 0.8) vehicleCollider(v);
    if (v.driver) { const d = v.driver; d.pos.copy(v.pos); d.pos.y += T.dim[1] * 0.35; d.yaw = v.yaw; d.vel.set(-Math.sin(v.yaw) * v.speed, 0, -Math.cos(v.yaw) * v.speed); if (d === PLAYER) AUDIO.setLoop('engine', 0.15 + Math.abs(v.speed) / T.max * 0.25, 50 + Math.abs(v.speed) * 4); }
    if (v.hp < v.maxHp * 0.3 && Math.random() < 0.3) FX.emit(v.pos.x, v.pos.y + T.dim[1], v.pos.z, { col: 0x444444, speed: 0.5, vy: 2, life: 1.5, size: 0.8, grow: 1, solid: true });
  }
}
function clearVehicles() { for (const v of VEHICLES) { removeCollider(v.collider); scene.remove(v.mesh); } VEHICLES.length = 0; }

// ---------------------------------------------------------------------------
// Wildlife
// ---------------------------------------------------------------------------
const ANIMALS = [];
const ANIMAL_TYPES = {
  deer: { hp: 60, speed: 9, col: 0x9a6a3a, size: [0.5, 1.1, 1.4], flee: true },
  rabbit: { hp: 15, speed: 8, col: 0xc8b8a0, size: [0.25, 0.3, 0.45], flee: true },
  boar: { hp: 90, speed: 7, col: 0x4a3a2a, size: [0.5, 0.7, 1.1], aggressive: 'defend' },
  wolf: { hp: 80, speed: 10, col: 0x7a7a80, size: [0.4, 0.8, 1.2], aggressive: 'hunt' },
  bird: { hp: 10, speed: 12, col: 0x3a3a3a, size: [0.3, 0.2, 0.4], flying: true },
  fish: { hp: 10, speed: 4, col: 0xffa040, size: [0.2, 0.2, 0.5], swim: true },
};
function animalMesh(type) {
  const T = ANIMAL_TYPES[type], [w, h, l] = T.size, g = new THREE.Group();
  const body = part(new THREE.BoxGeometry(w, h * 0.5, l), T.col, { flat: true }); body.position.y = h * 0.6; g.add(body);
  const head = part(new THREE.BoxGeometry(w * 0.7, h * 0.4, w * 0.8), T.col); head.position.set(0, h * 0.85, l / 2 + w * 0.2); g.add(head);
  if (type === 'deer') { for (const s of [-1, 1]) { const ant = part(geo('antD', () => new THREE.CylinderGeometry(0.02, 0.03, 0.4, 4)), 0xd8c8a0); ant.position.set(s * 0.12, h * 1.15, l / 2 + 0.1); ant.rotation.z = s * 0.4; g.add(ant); } }
  if (type === 'bird') { for (const s of [-1, 1]) { const wg = part(geo('wingB', () => new THREE.BoxGeometry(0.5, 0.03, 0.25)), T.col); wg.position.set(s * 0.3, h * 0.6, 0); g.add(wg); g.userData['w' + s] = wg; } }
  const legs = []; if (!T.flying && !T.swim) for (const [x, z] of [[-w / 3, l / 3], [w / 3, l / 3], [-w / 3, -l / 3], [w / 3, -l / 3]]) { const lg = part(geo('leg' + type, () => { const q = new THREE.BoxGeometry(w * 0.15, h * 0.45, w * 0.15); q.translate(0, -h * 0.22, 0); return q; }), T.col); lg.position.set(x, h * 0.45, z); g.add(lg); legs.push(lg); }
  g.userData.legs = legs; scene.add(g); return g;
}
function spawnWildlife() {
  const spots = [['deer', -150, 185, 6], ['deer', -255, -120, 6], ['deer', -185, 40, 4], ['rabbit', -60, 135, 6], ['rabbit', -150, 185, 6], ['boar', -255, -120, 3], ['boar', 100, -60, 3], ['wolf', -120, -385, 3], ['wolf', -300, -285, 3], ['bird', 0, 0, 6], ['bird', -255, -120, 5], ['bird', 190, 65, 4], ['fish', -330, 210, 5], ['fish', 455, 70, 5]];
  for (const [type, cx, cz, n] of spots) for (let i = 0; i < n; i++) {
    const x = cx + rand(-60, 60), z = cz + rand(-60, 60), T = ANIMAL_TYPES[type];
    if (T.swim) { if (H(x, z) > WORLD.water - 2) continue; } else if (H(x, z) < 1) continue;
    ANIMALS.push({ type, T, pos: new THREE.Vector3(x, T.swim ? WORLD.water - 1 : T.flying ? H(x, z) + rand(18, 35) : H(x, z), z), home: new THREE.Vector3(x, 0, z), yaw: rand(0, 6.28), hp: T.hp, alive: true, state: 'wander', t: rand(0, 3), atkT: 0, mesh: animalMesh(type) });
  }
}
function rayAnimals(o, d, maxT) {
  let best = null, bt = maxT;
  for (const an of ANIMALS) { if (!an.alive) continue; const r = Math.max(an.T.size[2], 0.5) * 0.6; const t = raySphere(o.x, o.y, o.z, d.x, d.y, d.z, an.pos.x, an.pos.y + an.T.size[1] * 0.6, an.pos.z, r); if (t >= 0 && t < bt) { bt = t; best = an; } }
  return best ? { an: best, t: bt } : null;
}
function hurtAnimal(an, dmg, src) {
  an.hp -= dmg; an.state = an.T.aggressive && src ? 'attack' : 'flee'; an.foe = src; an.t = 6;
  FX.burst(an.pos.x, an.pos.y + 0.6, an.pos.z, 6, { col: 0xc03030, speed: 2, life: 0.4, size: 0.2, solid: true });
  if (an.hp <= 0) { an.alive = false; scene.remove(an.mesh); if (src && Math.random() < 0.5) spawnPickup('heal', { kind: 'heal', hid: 'medsmall', count: 1 }, an.pos.clone()); }
}
function updateWildlife(dt) {
  if (!PLAYER) return; const t = MATCH.time;
  for (const an of ANIMALS) {
    if (!an.alive) continue; const T = an.T; const near = dist2(an.pos.x, an.pos.z, PLAYER.pos.x, PLAYER.pos.z) < 220 * 220;
    an.mesh.visible = near; if (!near) continue;
    an.t -= dt; const pd = Math.hypot(PLAYER.pos.x - an.pos.x, PLAYER.pos.z - an.pos.z);
    let sp = 0;
    if (T.flying) { an.yaw += dt * 0.6; sp = T.speed; an.pos.y = H(an.home.x, an.home.z) + 25 + Math.sin(t + an.home.x) * 4; an.pos.x = an.home.x + Math.sin(an.yaw) * 25; an.pos.z = an.home.z + Math.cos(an.yaw) * 25; an.mesh.userData['w-1'].rotation.z = Math.sin(t * 12) * 0.6; an.mesh.userData.w1.rotation.z = -Math.sin(t * 12) * 0.6; }
    else {
      if (T.flee && pd < 18 && PLAYER.alive) an.state = 'flee';
      if (T.aggressive === 'hunt' && pd < 22 && PLAYER.alive && PLAYER.state === 'ground') { an.state = 'attack'; an.foe = PLAYER; }
      if (an.state === 'flee') { an.yaw = Math.atan2(an.pos.x - PLAYER.pos.x, an.pos.z - PLAYER.pos.z); sp = T.speed; if (pd > 40) an.state = 'wander'; }
      else if (an.state === 'attack' && an.foe && an.foe.alive) { const f = an.foe, fd = Math.hypot(f.pos.x - an.pos.x, f.pos.z - an.pos.z); an.yaw = Math.atan2(f.pos.x - an.pos.x, f.pos.z - an.pos.z); sp = fd > 1.6 ? T.speed : 0; an.atkT -= dt; if (fd < 1.8 && an.atkT <= 0) { an.atkT = 1; damageActor(f, 10, null, { weapon: 'Wildlife', kind: 'animal' }); } if (fd > 40) an.state = 'wander'; }
      else { if (an.t <= 0) { an.t = rand(2, 5); an.yaw = rand(0, 6.28); an.moving = Math.random() < 0.6; } sp = an.moving ? T.speed * 0.25 : 0; if (an.pos.distanceTo(an.home) > 50) an.yaw = Math.atan2(an.home.x - an.pos.x, an.home.z - an.pos.z); }
      const nx = an.pos.x + Math.sin(an.yaw) * sp * dt, nz = an.pos.z + Math.cos(an.yaw) * sp * dt;
      if (T.swim) { if (H(nx, nz) < WORLD.water - 1.5) { an.pos.x = nx; an.pos.z = nz; } else an.yaw += Math.PI; an.pos.y = WORLD.water - 1 + Math.sin(t * 2 + an.home.x) * 0.2; }
      else if (H(nx, nz) > 0.5) { an.pos.x = nx; an.pos.z = nz; an.pos.y = groundAt(nx, nz, an.pos.y + 1); } else an.yaw += Math.PI;
      an.mesh.userData.legs.forEach((l, i) => l.rotation.x = sp > 0.5 ? Math.sin(t * sp * 1.5 + i * Math.PI) * 0.6 : 0);
    }
    an.mesh.position.copy(an.pos); an.mesh.rotation.y = an.yaw;
  }
}
function clearWildlife() { for (const an of ANIMALS) scene.remove(an.mesh); ANIMALS.length = 0; }

// ---------------------------------------------------------------------------
// NPCs — each one does something real
// ---------------------------------------------------------------------------
const NPCS = [];
const NPC_DEFS = [
  { kind: 'merchant', name: 'Traveling Merchant Odessa', poi: 'Meridian City', off: [10, 10], outfit: O(SK.c, 0x8a4a2a, 'coat', 0xe8c25a, 0x3a2a1a, 'pants', 0x2a1a10, 'boot', 0x2a1a10, 'beard', { hat: 'tophat', hatCol: 0x3a2a1a, back: 'pack' }) },
  { kind: 'merchant', name: 'Traveling Merchant Bram', poi: 'Neon Harbor', off: [-8, 12], outfit: O(SK.b, 0x2a3a5a, 'coat', 0xe8c25a, 0x1a1a2a, 'pants', 0x111111, 'boot', 0x5a3a22, 'short', { hat: 'cap', hatCol: 0xe8c25a, back: 'pack' }) },
  { kind: 'merchant', name: 'Traveling Merchant Sefa', poi: 'Sunstone Desert', off: [4, -6], outfit: O(SK.d, 0xd8c8a0, 'coat', 0xc0392b, 0x8a6a4a, 'pants', 0x5a3a22, 'boot', 0x2a1a10, 'short', { hat: 'wrap', hatCol: 0xc0392b, back: 'pack' }) },
  { kind: 'researcher', name: 'Dr. Ilse Varga', poi: 'Grand Observatory', off: [8, 6], outfit: O(SK.a, 0xf6f6f6, 'coat', 0x2ee6c5, 0x2a3a4a, 'pants', 0x111111, 'sneaker', 0x8a5a2a, 'bun', { glasses: 0x2ee6c5 }) },
  { kind: 'researcher', name: 'Dr. Tomas Rhee', poi: 'Emberworks Foundry', off: [-10, 8], outfit: O(SK.b, 0xf6f6f6, 'coat', 0xff8a3a, 0x3a3a3a, 'pants', 0x111111, 'sneaker', 0x222222, 'short', { glasses: 0xff8a3a }) },
  { kind: 'mechanic', name: 'Mechanic Juno', poi: 'Rustfield Outpost', off: [6, 6], outfit: O(SK.c, 0x3a5a8a, 'tee', 0xffb020, 0x3a5a8a, 'cargo', 0x2a2a2a, 'boot', 0x2a1a10, 'buzz', { gloves: 0x222222, hat: 'cap', hatCol: 0xffb020 }) },
  { kind: 'mechanic', name: 'Mechanic Pell', poi: 'Skybreak Airport', off: [-12, 20], outfit: O(SK.d, 0xd86a2a, 'tee', 0x222222, 0xd86a2a, 'cargo', 0x2a2a2a, 'boot', 0x111111, 'fade', { gloves: 0x222222 }) },
  { kind: 'explorer', name: 'Explorer Quill', poi: 'Verdant Valley', off: [-4, 14], outfit: O(SK.b, 0x6a7a4a, 'jacket', 0xd8c8a0, 0x5a4a3a, 'cargo', 0x3a2a1a, 'boot', 0x5a3a22, 'short', { hat: 'cap', hatCol: 0x6a7a4a, back: 'pack' }) },
  { kind: 'explorer', name: 'Explorer Maren', poi: 'Hollowpoint Ruins', off: [14, -14], outfit: O(SK.e, 0x8a6a4a, 'jacket', 0xe8dcc0, 0x4a3a2a, 'cargo', 0x2a1a10, 'boot', 0x2a1a10, 'braids', { back: 'quiver' }) },
  { kind: 'security', name: 'Security Chief Varro', poi: 'Ironclad Airbase', off: [0, -20], outfit: O(SK.c, 0x2a2a3a, 'armor', 0x4da3ff, 0x2a2a3a, 'cargo', 0x111111, 'boot', 0x111111, 'buzz', { hat: 'helmet', hatCol: 0x2a2a3a, glasses: 0x111111 }) },
];
function spawnNPCs(ev) {
  const defs = NPC_DEFS.slice();
  if (ev === 'halloween') defs.push({ kind: 'seasonal', name: 'The Lantern Keeper', poi: 'Haunted Manor', off: [-8, -6], outfit: COSMETICS.lanternwarden.outfit });
  if (ev === 'christmas') defs.push({ kind: 'seasonal', name: 'Toymaker Hollis', poi: 'Northstar Village', off: [6, -6], outfit: COSMETICS.toymaker.outfit });
  for (const d of defs) {
    const p = POIS.find(q => q.name === d.poi); if (!p) continue;
    const x = p.x + d.off[0], z = p.z + d.off[1]; const rig = buildCharacter(d.outfit); const pos = new THREE.Vector3(x, groundAt(x, z, 999), z); rig.root.position.copy(pos); rig.root.scale.setScalar(ACTOR_K); scene.add(rig.root);
    NPCS.push({ def: d, rig, pos, used: new Set(), trades: 0, yaw: rand(0, 6.28) });
  }
}
function npcPrompt(n) {
  const d = n.def;
  switch (d.kind) {
    case 'merchant': return n.trades >= 3 ? `${d.name}: "Sold out — safe travels."` : `Trade with ${d.name} — 150 of any material for a Rare-or-better weapon`;
    case 'researcher': return n.used.has(PLAYER.id) ? `${d.name}: "Come back next match."` : `Ask ${d.name} to track elemental energy (reveals artifacts on your map)`;
    case 'mechanic': return n.used.has(PLAYER.id) ? `${d.name}: "That's all I can spare."` : `Ask ${d.name} for supplies (100 metal, and repairs a vehicle within 15 m)`;
    case 'explorer': return MATCH.quest ? `${d.name}: "Reach ${MATCH.quest.poi} for your reward."` : `Accept ${d.name}'s expedition quest`;
    case 'security': return `Talk to ${d.name}`;
    case 'seasonal': return n.used.has(PLAYER.id) ? `${d.name}: "Happy hunting."` : `Talk to ${d.name} (seasonal gift)`;
  }
}
function npcInteract(n, a) {
  const d = n.def;
  if (d.kind === 'merchant') {
    if (n.trades >= 3) return; const mat = ['metal', 'stone', 'wood'].find(m => a.mats[m] >= 150);
    if (!mat) { toast('You need 150 of one building material to trade.'); return; }
    a.mats[mat] -= 150; n.trades++; const w = rollWeapon('merchant');
    spawnPickup('weapon', w, a.pos.clone().add(new THREE.Vector3(0, 1, 0)), true); toast(`${d.name}: "A fine ${RARITY[w.rarity].name} ${WEAPONS[w.wid].name}. Pleasure doing business."`);
  } else if (d.kind === 'researcher') {
    if (n.used.has(a.id)) return; n.used.add(a.id); MATCH.revealArtifactsUntil = MATCH.time + 45;
    const live = ARTS.filter(A => A.state !== 'gone'); toast(live.length ? `${d.name}: "I'm reading ${live.length} elemental signature${live.length > 1 ? 's' : ''}. They're on your map for 45 seconds."` : `${d.name}: "No elemental energy this match… strange."`);
  } else if (d.kind === 'mechanic') {
    if (n.used.has(a.id)) return; n.used.add(a.id); a.mats.metal = Math.min(999, a.mats.metal + 100);
    const v = VEHICLES.find(v => v.alive && v.pos.distanceTo(n.pos) < 15); if (v) v.hp = v.maxHp;
    toast(`${d.name}: "Here — 100 metal.${v ? ' Your ride is patched up too.' : ''}"`);
  } else if (d.kind === 'explorer') {
    if (MATCH.quest) return; const options = POIS.filter(p => !p.event && p.name !== d.poi && Math.hypot(p.x - n.pos.x, p.z - n.pos.z) < 300);
    const p = pick(options); MATCH.quest = { poi: p.name, x: p.x, z: p.z, r: p.r, giver: d.name }; toast(`${d.name}: "Scout ${p.name} for me — there's a reward in it."`);
  } else if (d.kind === 'security') {
    toast(`${d.name}: "Airbase is locked down — the storm took the last convoy. Watch for supply drops after each storm phase."`);
  } else if (d.kind === 'seasonal') {
    if (n.used.has(a.id)) return; n.used.add(a.id); healActor(a, 0, 0, 50, 100); toast(`${d.name}: "A little seasonal protection for you." (+50 shield)`);
  }
  AUDIO.ui();
}
function updateNPCs(dt) {
  for (const n of NPCS) {
    const near = PLAYER && dist2(n.pos.x, n.pos.z, PLAYER.pos.x, PLAYER.pos.z) < 120 * 120; n.rig.root.visible = near; if (!near) continue;
    if (PLAYER.pos.distanceTo(n.pos) < 10) n.yaw = turnTo(n.yaw, Math.atan2(PLAYER.pos.x - n.pos.x, PLAYER.pos.z - n.pos.z), dt * 3);
    n.rig.root.rotation.y = n.yaw; animateRig(n.rig, { speed: 0, state: 'idle', talk: true }, dt);
  }
  const q = MATCH.quest; if (q && !q.done && PLAYER && PLAYER.alive && Math.hypot(PLAYER.pos.x - q.x, PLAYER.pos.z - q.z) < q.r) { q.done = true; MATCH.bonusXP += 500; healActor(PLAYER, 0, 0, 50, 100); announce('QUEST COMPLETE', `${q.giver}'s expedition: +500 XP and +50 shield`, 3); MATCH.quest = null; }
}
function clearNPCs() { for (const n of NPCS) scene.remove(n.rig.root); NPCS.length = 0; }

// ---------------------------------------------------------------------------
// Supply drops
// ---------------------------------------------------------------------------
const DROPS = [];
function spawnSupplyDrop(x, z) {
  netOnSupplyDrop(x, z);
  const g = new THREE.Group(); const box = part(new THREE.BoxGeometry(1.6, 1.4, 1.6), 0x2a6ab4, { metal: 0.3 }); box.position.y = 0.7; g.add(box);
  const band = part(new THREE.BoxGeometry(1.65, 0.2, 1.65), 0xffb020, { emissive: 0xffb020, ei: 0.6 }); band.position.y = 0.9; g.add(band);
  const balloon = part(new THREE.SphereGeometry(1.6, 12, 10), 0xff4d5e); balloon.position.y = 6; g.add(balloon);
  for (const [dx, dz] of [[-0.7, -0.7], [0.7, -0.7], [-0.7, 0.7], [0.7, 0.7]]) { const r = part(geo('rope', () => new THREE.CylinderGeometry(0.02, 0.02, 4.6)), 0xdddddd); r.position.set(dx * 0.6, 3.6, dz * 0.6); g.add(r); }
  const ground = groundAt(x, z, 999); g.position.set(x, ground + 180, z); scene.add(g);
  const d = { pos: g.position, ground, mesh: g, balloon, landed: false, opened: false }; DROPS.push(d);
  announce('SUPPLY DROP INBOUND', `Landing near ${nearestPOI(x, z)?.name || 'the wilds'}`, 3);
  return d;
}
function updateDrops(dt) {
  for (const d of DROPS) {
    if (d.opened) continue;
    if (!d.landed) { d.pos.y -= 7 * dt; if (d.pos.y <= d.ground) { d.pos.y = d.ground; d.landed = true; d.balloon.visible = false; FX.burst(d.pos.x, d.pos.y + 1, d.pos.z, 30, { col: 0xc8b898, speed: 5, life: 1, size: 1, grow: 1, solid: true }); } }
    else if (Math.random() < 0.2) FX.emit(d.pos.x, d.pos.y + 1.6, d.pos.z, { col: 0x4da3ff, speed: 0.4, vy: 6, life: 2, size: 0.5 });
  }
}
function openDrop(d, a) {
  if (d.opened || !d.landed) return; d.opened = true; netOnDropOpen(d); actGesture(a, 'interact', 0.9); scene.remove(d.mesh);
  const base = d.pos.clone(); base.y += 1;
  for (let i = 0; i < 2; i++) { const w = i === 0 && Math.random() < CONFIG.chests.dropExoticChance ? exoticItem() : rollWeapon('drop'); spawnPickup('weapon', w, base, true); const am = ammoFor(w.wid); if (am) spawnPickup('ammo', { type: am, n: AMMO_PACK[am] * 2 }, base, true); }
  spawnPickup('heal', { kind: 'heal', hid: 'shieldbat', count: 2 }, base, true); spawnPickup('mats', { mat: 'metal', n: 60 }, base, true);
  a.stats.chests++; AUDIO.pickup();
}
function clearDrops() { for (const d of DROPS) scene.remove(d.mesh); DROPS.length = 0; }

// ---------------------------------------------------------------------------
// Seasonal decoration
// ---------------------------------------------------------------------------
let SNOW = null;
function eventFor(date = new Date()) {
  const o = SET.data.game.eventOverride; if (o && o !== 'auto') return o === 'none' ? null : o;
  const m = date.getUTCMonth() + 1, d = date.getUTCDate(), md = m * 100 + d;
  for (const [id, e] of Object.entries(CONFIG.events)) { const s = e.start[0] * 100 + e.start[1], en = e.end[0] * 100 + e.end[1]; if (s < en ? md >= s && md < en : md >= s || md < en) return id; }
  return null;
}
function applyEventLook(ev) {
  WORLD.decor.clear(); if (SNOW) { scene.remove(SNOW); SNOW = null; }
  tintTerrainForEvent(ev);
  if (ev === 'halloween') {
    skyUni.top.value.set(0x1a1030); skyUni.mid.value.set(0x5a3a5a); skyUni.bot.value.set(0x2a1a2a); scene.fog.color.set(0x3a2a3a); hemi.color.set(0x9a8ab0); hemi.groundColor.set(0x2a2020); hemi.intensity = 0.7; sun.color.set(0xffb070); sun.intensity = 1.1;
    for (const p of POIS.filter(p => ['Timberfall Forest', 'Hollowpoint Ruins', 'Meridian City', 'Haunted Manor'].includes(p.name))) for (let i = 0; i < 14; i++) {
      const a = rand(0, 6.28), r = rand(4, p.r), x = p.x + Math.cos(a) * r, z = p.z + Math.sin(a) * r, y = groundAt(x, z, 999);
      const pk = part(geo('pk', () => { const q = new THREE.SphereGeometry(0.5, 10, 8); q.scale(1.1, 0.85, 1.1); return q; }), 0xff8c1a, { emissive: 0xff5a00, ei: 0.5 }); pk.position.set(x, y + 0.4, z); WORLD.decor.add(pk);
      if (i % 3 === 0) { const lan = part(geo('lanD', () => new THREE.BoxGeometry(0.3, 0.4, 0.3)), 0xffa040, { emissive: 0xffa040, ei: 1.5 }); lan.position.set(x + 1, y + 2.4, z); const post = part(geo('lanP', () => new THREE.CylinderGeometry(0.05, 0.05, 2.2)), 0x222222); post.position.set(x + 1, y + 1.1, z); WORLD.decor.add(lan, post); }
    }
  } else if (ev === 'christmas') {
    skyUni.top.value.set(0x6a8ab4); skyUni.mid.value.set(0xc8d8e8); skyUni.bot.value.set(0xf0f4f8); scene.fog.color.set(0xc8d8e8); hemi.color.set(0xe0eeff); hemi.groundColor.set(0xb0b8c8); hemi.intensity = 1.0; sun.color.set(0xfff4e8); sun.intensity = 1.8;
    for (const p of POIS.filter(p => ['Meridian City', 'Verdant Valley', 'Frostline Station', 'Northstar Village'].includes(p.name))) for (let i = 0; i < 10; i++) {
      const a = rand(0, 6.28), r = rand(6, p.r), x = p.x + Math.cos(a) * r, z = p.z + Math.sin(a) * r, y = groundAt(x, z, 999);
      if (i % 2) { const tr = part(geo('xt', () => new THREE.ConeGeometry(1.6, 4, 7)), 0x1f5a2a, { flat: true }); tr.position.set(x, y + 2, z); const st = part(geo('xs', () => new THREE.OctahedronGeometry(0.35)), 0xffe04a, { emissive: 0xffe04a, ei: 1.2 }); st.position.set(x, y + 4.2, z); WORLD.decor.add(tr, st); for (let k = 0; k < 6; k++) { const b = part(geo('bulb', () => new THREE.SphereGeometry(0.12, 6, 4)), [0xff3a3a, 0x3aff6a, 0xffd23a, 0x3a8aff][k % 4], { emissive: [0xff3a3a, 0x3aff6a, 0xffd23a, 0x3a8aff][k % 4], ei: 1.5 }); const aa = k * 1.1; b.position.set(x + Math.cos(aa) * 1.1, y + 1 + k * 0.45, z + Math.sin(aa) * 1.1); WORLD.decor.add(b); } }
      else { CHESTS.push({ pos: new THREE.Vector3(x, y, z), opened: false, gift: true, rot: rand(0, 6) }); }
    }
    // falling snow follows the camera
    const N = 2500, pos = new Float32Array(N * 3); for (let i = 0; i < N; i++) { pos[i * 3] = rand(-80, 80); pos[i * 3 + 1] = rand(0, 60); pos[i * 3 + 2] = rand(-80, 80); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    SNOW = new THREE.Points(g, new THREE.PointsMaterial({ color: 0xffffff, size: 0.35, transparent: true, opacity: 0.85, depthWrite: false })); SNOW.frustumCulled = false; scene.add(SNOW);
  } else if (ev === 'independence') {
    skyUni.top.value.set(0x2d6fd1); skyUni.mid.value.set(0xa9c8e0); skyUni.bot.value.set(0xe6eef2); scene.fog.color.set(0xa9c8e0); hemi.color.set(0xcfe6ff); hemi.groundColor.set(0x5a6a3a); hemi.intensity = 0.9; sun.color.set(0xfff1d6); sun.intensity = 2.2;
    for (const p of POIS.filter(p => !p.event)) { const x = p.x + 6, z = p.z + 6, y = groundAt(x, z, 999); const pole = part(geo('pole', () => new THREE.CylinderGeometry(0.08, 0.08, 8)), 0xdddddd); pole.position.set(x, y + 4, z); const flag = part(geo('flag', () => new THREE.BoxGeometry(2.4, 1.4, 0.04)), 0x1f3a7a); flag.position.set(x + 1.2, y + 7.2, z); const stripe = part(geo('fstripe', () => new THREE.BoxGeometry(2.4, 0.3, 0.05)), 0xc23a3a); stripe.position.set(x + 1.2, y + 6.8, z); WORLD.decor.add(pole, flag, stripe); }
  } else {
    skyUni.top.value.set(0x3d7fd1); skyUni.mid.value.set(0xa9c8e0); skyUni.bot.value.set(0xe6eef2); scene.fog.color.set(0xa9c8e0); hemi.color.set(0xd8ecff); hemi.groundColor.set(0x5a7040); hemi.intensity = 1.05; sun.color.set(0xfff0d2); sun.intensity = 2.3; skyUni.top.value.set(PAL.skyTop); skyUni.mid.value.set(PAL.skyMid); skyUni.bot.value.set(PAL.skyLow); scene.fog.color.set(PAL.fog);
  }
  WORLD.baseFog = scene.fog.color.clone(); WORLD.baseHemi = hemi.color.clone();
}
function updateEventFX(dt) {
  if (SNOW) { SNOW.position.set(camera.position.x, camera.position.y - 20, camera.position.z); const p = SNOW.geometry.attributes.position; for (let i = 0; i < p.count; i++) { let y = p.getY(i) - dt * 4; if (y < 0) y += 60; p.setY(i, y); p.setX(i, p.getX(i) + Math.sin(MATCH.time + i) * dt * 0.5); } p.needsUpdate = true; }
  if (MATCH.event === 'independence' && Math.random() < dt * 0.6) { const x = camera.position.x + rand(-150, 150), z = camera.position.z + rand(-150, 150), y = H(x, z) + rand(50, 80); const c = pick([0xff3a3a, 0xffffff, 0x3a6aff]); FX.burst(x, y, z, 60, { col: c, speed: 12, life: 1.4, size: 0.5, grav: 4 }); AUDIO.noise('ambient', { dur: 0.6, vol: 0.2, f: 300, pos: new THREE.Vector3(x, y, z) }); }
  // super-attack sky tint
  if (SKY.t > 0) { SKY.t -= dt; const k = Math.sin(clamp(SKY.t / SKY.max, 0, 1) * Math.PI) * 0.65; scene.fog.color.copy(WORLD.baseFog).lerp(SKY.col, k); hemi.color.copy(WORLD.baseHemi).lerp(SKY.col, k); if (SKY.t <= 0) { scene.fog.color.copy(WORLD.baseFog); hemi.color.copy(WORLD.baseHemi); } }
}

// ---------------------------------------------------------------------------
// World reset between matches (destruction is restored)
// ---------------------------------------------------------------------------
let ENV_ALL = [];
function snapshotEnv() { ENV_ALL = [...WORLD.pieces.values()]; }
function resetWorld() {
  for (let i = COLLAPSING.length - 1; i >= 0; i--) finishCollapse(COLLAPSING[i], i);
  BUILD.clear();
  for (const p of ENV_ALL) {
    p.hp = p.maxHp;
    if (p.tower) continue;
    if (!p.alive) { p.alive = true; WORLD.pieces.set(p.id, p); const root = p.root || WORLD.dynRoot; if (p.pivot) root.add(p.pivot); else root.add(p.mesh); if (p.deco) root.add(p.deco); addCollider(p.collider); }
    if (p.door) { p.open = false; p.target = 0; p.pivot.rotation.y = 0; p.collider.on = true; }
    else p.mesh.material = surfaceMat(p.hex ?? MAT_COLORS[p.mat], p.surf || SURF_OF[p.mat] || 'plain');
  }
  resetTowers(); resetElevators();
  for (const p of WORLD.props) { p.hp = p.maxHp; if (!p.alive) { p.alive = true; addCollider(p.collider); showProp(p); } }
}
let _cullT = 0;
function cullEnvironment(dt) { // hide far destructible pieces (fog hides them anyway)
  _cullT -= dt; if (_cullT > 0) return; _cullT = 0.4; const cx = camera.position.x, cz = camera.position.z, R2 = (SET.data.gfx.viewDist * 0.95) ** 2; /* the fog ends at the view distance, so buildings stay until it hides them */
  for (const p of WORLD.pieces.values()) { if (!p.env || !p.mesh) continue; const o = p.pivot || p.mesh, q = p.pos || o.position; const v = dist2(q.x, q.z, cx, cz) < R2; if (o.visible !== v) o.visible = v; if (p.deco) p.deco.visible = v; }
}
function updateDoors(dt) { for (const d of WORLD.doors) { if (!d.alive) continue; const t = d.target || 0; d.pivot.rotation.y += (t - d.pivot.rotation.y) * Math.min(1, dt * 10); } }
