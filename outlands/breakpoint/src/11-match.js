// ============================================================================
// 11-match — match lifecycle: setup, the Vanguard transport aircraft,
// skydiving & gliders, the storm, supply drops, the player controller,
// end-of-match results and progression.
// ============================================================================
let MATCH = null;
const _stormC = new THREE.Color(0x5a2a8a);
const STORM_MESH = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 700, 96, 1, true), stormMaterial());
STORM_MESH.visible = false; scene.add(STORM_MESH);
const NEXT_RING = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 700, 72, 1, true), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.06, side: THREE.DoubleSide, depthWrite: false, fog: false }));
NEXT_RING.visible = false; scene.add(NEXT_RING);
// The Vanguard — an original transport aircraft with a rear cargo ramp
function buildVanguard() {
  const g = new THREE.Group(), body = 0xe9eef3, acc = 0xffb020, blue = 0x2f86ff;
  const fus = part(new THREE.CylinderGeometry(3.2, 3.2, 26, 16), body, { metal: 0.4, rough: 0.5 }); fus.rotation.x = Math.PI / 2; g.add(fus);
  const nose = part(new THREE.SphereGeometry(3.2, 16, 12, 0, Math.PI * 2, 0, Math.PI / 2), body); nose.rotation.x = Math.PI / 2; nose.position.z = -13; g.add(nose);
  const cockpit = part(new THREE.BoxGeometry(3.4, 1.2, 2.2), 0x1a3a5a, { metal: 0.5, rough: 0.1 }); cockpit.position.set(0, 1.8, -13.5); g.add(cockpit);
  for (const s of [-1, 1]) { for (let i = 0; i < 7; i++) { const w = part(geo('vwin', () => new THREE.BoxGeometry(0.1, 0.55, 0.8)), 0x1a3a5a, { metal: 0.5, rough: 0.1 }); w.position.set(s * 3.17, 1.2, -8 + i * 2.4); g.add(w); } const band = part(geo('vband', () => new THREE.BoxGeometry(0.08, 0.35, 24)), blue); band.position.set(s * 3.18, 0.3, 0); g.add(band); }
  const wing = part(new THREE.BoxGeometry(38, 0.6, 6), 0xd8dfe6); wing.position.set(0, 2.6, -2); g.add(wing);
  for (const s of [-1, 1]) { const tip = part(geo('wtip', () => new THREE.BoxGeometry(2, 0.62, 6.02)), acc); tip.position.set(s * 18, 2.6, -2); g.add(tip); }
  for (const s of [-1, 1]) { const eng = part(new THREE.CylinderGeometry(1.1, 1.3, 4.5, 12), 0x3a424a, { metal: 0.6 }); eng.rotation.x = Math.PI / 2; eng.position.set(s * 9, 1.3, -3.2); g.add(eng); const prop = part(new THREE.BoxGeometry(5, 0.3, 0.2), 0x222222); prop.position.set(s * 9, 1.3, -5.6); g.add(prop); g.userData['prop' + s] = prop; }
  const tail = part(new THREE.BoxGeometry(0.5, 7, 4), blue); tail.position.set(0, 5, 11); g.add(tail);
  const stab = part(new THREE.BoxGeometry(14, 0.4, 3), body); stab.position.set(0, 7.5, 11.5); g.add(stab);
  const stripe = part(new THREE.BoxGeometry(6.5, 0.4, 20), acc, { emissive: acc, ei: 0.3 }); stripe.position.set(0, 3.1, 0); g.add(stripe);
  const rampPivot = new THREE.Group(); rampPivot.position.set(0, -2.4, 13); g.add(rampPivot);
  const ramp = part(new THREE.BoxGeometry(5, 0.3, 5), 0x3a424a); ramp.position.set(0, 0, 2.5); rampPivot.add(ramp); g.userData.ramp = rampPivot;
  const lightL = part(geo('navL', () => new THREE.SphereGeometry(0.3, 6, 4)), 0xff3a3a, { emissive: 0xff3a3a, ei: 2 }); lightL.position.set(-19, 2.6, -2); g.add(lightL);
  const lightR = part(geo('navL', () => new THREE.SphereGeometry(0.3, 6, 4)), 0x3aff6a, { emissive: 0x3aff6a, ei: 2 }); lightR.position.set(19, 2.6, -2); g.add(lightR);
  g.visible = false; scene.add(g); return g;
}
const VANGUARD = buildVanguard();

function makeTeams(total, size) { const teams = []; for (let i = 0; i < total; i++) teams.push(Math.floor(i / size)); return teams; }
function cosmeticFor(a, eq) { a.skinId = eq.skin; a.back = eq.back; a.glider = eq.glider; a.wrap = eq.wrap; }
function randomBotCosmetics() {
  const skins = Object.values(COSMETICS).filter(c => c.type === 'skin' && !c.src.startsWith('vault') && c.id !== 'primordial');
  const backs = Object.values(COSMETICS).filter(c => c.type === 'back'), gl = Object.values(COSMETICS).filter(c => c.type === 'glider');
  return { skin: pick(skins).id, back: Math.random() < 0.6 ? pick(backs).id : null, glider: pick(gl).id, wrap: null };
}
function startMatch(modeId, opt = {}) {
  endMatchCleanup();
  const mode = opt.build === false && MODES[modeId].build ? Object.assign({}, MODES[modeId], { build: false, sub: MODES[modeId].sub + ' · Zero Build' }) : MODES[modeId], ev = mode.training ? eventFor() : eventFor();
  MATCH = { modeId, mode, event: ev, time: 0, phase: mode.training ? 'live' : 'plane', training: !!mode.training, zone: null, plane: null, bonusXP: 0, quest: null, revealArtifactsUntil: 0, feedLog: [], startedAt: Date.now(), awakened: false, elimOrder: [], killLog: [] };
  Object.assign(MATCH, { teamAliveCount, aliveCount: matchAliveCount, onEliminated, dummyDown });
  resetWorld(); clearLoot(); applyEventLook(ev);
  // loot & chests
  for (const s of WORLD.chestSpots) CHESTS.push({ pos: s.clone().setY(groundAt(s.x, s.z, s.y + 1)), opened: false, rot: rand(0, 6) });
  for (const s of WORLD.lootSpots) if (Math.random() < 0.72) spawnFloorLoot(s.clone().setY(groundAt(s.x, s.z, s.y + 1) + 0.35));
  // vehicles
  const landTypes = ['sedan', 'sports', 'truck', 'armored', 'moto', 'dirtbike', 'atv', 'hover'];
  WORLD.vehicleSpots.forEach(([x, z], i) => spawnVehicle(landTypes[i % landTypes.length], x, z));
  for (const [x, z] of [[-330, 190], [-445, 110], [455, 50], [375, 290], ...WORLD.boatSpots]) if (H(x, z) < WORLD.water - 1) spawnVehicle(Math.random() < 0.5 ? 'speedboat' : 'motorboat', x, z);
  spawnWildlife(); spawnNPCs(ev);
  // the human player
  PLAYER = createActor({ name: SAVE.data.name, team: 0, skinId: SAVE.data.equipped.skin });
  cosmeticFor(PLAYER, SAVE.data.equipped); scene.remove(PLAYER.model); PLAYER.rig = buildCharacter(outfitFor(PLAYER.skinId)); PLAYER.model = PLAYER.rig.root; scene.add(PLAYER.model); if (PLAYER.back) setBack(PLAYER.rig, COSMETICS[PLAYER.back]);
  PLAYER.slots = [null, null, null, null, null];
  if (mode.training) return startTraining();
  // bots fill the remaining places — clearly labelled as bots
  const total = CONFIG.maxParticipants, teams = makeTeams(total, mode.team);
  for (let i = 1; i < total; i++) {
    const c = randomBotCosmetics(); const a = createActor({ name: BOT_NAMES[(i - 1) % BOT_NAMES.length] + (i > BOT_NAMES.length ? ' ' + Math.ceil(i / BOT_NAMES.length) : ''), team: teams[i], skinId: c.skin });
    cosmeticFor(a, c); if (a.back) setBack(a.rig, COSMETICS[a.back]); initBot(a, weighted(CONFIG.botDifficulty));
  }
  for (const a of ACTORS) { a.state = 'plane'; }
  // artifacts — never more than one of each element
  const ids = mode.chaos ? PERMANENT_ELEMENTS.slice() : (() => { const n = weighted(CONFIG.elementCount); const pool = PERMANENT_ELEMENTS.slice(); const out = []; for (let i = 0; i < n; i++) out.push(pool.splice(Math.floor(Math.random() * pool.length), 1)[0]); return out; })();
  for (const id of ids) placeArtifact(id, pick(WORLD.shrines[id]).clone(), true);
  if (ev === 'halloween' || ev === 'christmas') MATCH.boss = spawnBoss(ev);
  // the Vanguard's flight path
  const ang = rand(0, Math.PI * 2), off = rand(-160, 160), dir = new THREE.Vector3(Math.cos(ang), 0, Math.sin(ang)), side = new THREE.Vector3(-dir.z, 0, dir.x);
  const start = side.clone().multiplyScalar(off).addScaledVector(dir, -620), end = side.clone().multiplyScalar(off).addScaledVector(dir, 620);
  MATCH.plane = { start: start.setY(190), end: end.setY(190), pos: start.clone(), t: 0, dur: 32, doorsAt: 0.07, dropBy: 0.93, dir };
  VANGUARD.visible = true; VANGUARD.position.copy(start); VANGUARD.lookAt(end); VANGUARD.rotateY(Math.PI);
  MATCH.zone = { cur: { x: 0, z: 0, r: 600 }, from: null, next: null, phase: -1, timer: 0, state: 'idle', acc: new Map() };
  AUDIO.loop('plane', 'vehicles', 55, 0.3, 'sawtooth'); AUDIO.setLoop('plane', 0.12);
  PLAYER.yaw = Math.atan2(-dir.x, -dir.z) + Math.PI;
  enterHUD();
  announce('BOARDING THE VANGUARD', `${mode.name} · ${mode.sub} — offline match: you + ${total - 1} bots`, 4);
}
function startTraining() {
  const s = WORLD.trainingSpot;
  PLAYER.pos.copy(s).add(new THREE.Vector3(0, 0, 12)); PLAYER.pos.y = groundAt(PLAYER.pos.x, PLAYER.pos.z, 999); PLAYER.state = 'ground';
  PLAYER.mats = { wood: 999, stone: 999, metal: 999 }; for (const k in PLAYER.ammo) PLAYER.ammo[k] = 999;
  MATCH.zone = { cur: { x: 0, z: 0, r: 2000 }, next: null, phase: -1, timer: 0, state: 'off', acc: new Map() };
  MATCH.infinite = true; MATCH.dummyHp = 100; MATCH.dummyShield = 100;
  // weapon rack: every weapon in the game, Epic rarity
  const list = Object.values(WEAPONS).filter(w => !w.noLoot); const cols = 8;
  list.forEach((w, i) => { const x = s.x - 21 + (i % cols) * 6, z = s.z - 18 + Math.floor(i / cols) * 3.2; spawnPickup('weapon', { kind: 'weapon', wid: w.id, rarity: w.event ? 'legendary' : 'epic', mag: w.mag }, new THREE.Vector3(x, groundAt(x, z, 999) + 0.4, z)); });
  for (const h of Object.keys(HEALS)) spawnPickup('heal', { kind: 'heal', hid: h, count: HEALS[h].stack }, new THREE.Vector3(s.x + 26, groundAt(s.x + 26, s.z, 999) + 0.4, s.z - 10 + Object.keys(HEALS).indexOf(h) * 3));
  // target dummies
  for (let i = 0; i < 5; i++) { const d = createActor({ name: 'Target Dummy ' + (i + 1), team: 500 + i, skinId: 'recruit', dummy: true }); scene.remove(d.model); d.rig = buildCharacter(O(0xd8c8a0, 0xd8a83a, 'armor', 0xd83a3a, 0x8a6a3a, 'pants', 0x5a3a22, 'boot', 0x5a3a22, 'bald')); d.model = d.rig.root; scene.add(d.model); const x = s.x - 16 + i * 8, z = s.z + 16; d.pos.set(x, groundAt(x, z, 999), z); d.yaw = 0; d.state = 'ground'; d.onGround = true; d.hp = MATCH.dummyHp; d.shield = MATCH.dummyShield; }
  spawnVehicle('sports', s.x + 30, s.z + 25); spawnVehicle('truck', s.x + 36, s.z + 25);
  enterHUD(); $('#trainPanel').classList.remove('hidden'); renderTrainPanel();
  announce('TRAINING GROUNDS', 'Grand Stadium · nothing here counts toward progression', 3);
}
function aliveParticipants() { return ACTORS.filter(a => a.alive && !a.isBoss && !a.dummy); }
function teamsAlive() { const s = new Set(); for (const a of aliveParticipants()) s.add(a.team); return s; }
function matchAliveCount() { return aliveParticipants().length; }
function teamAliveCount(team, except) { return ACTORS.filter(a => a.alive && a.team === team && a !== except && a.state !== 'downed' && !a.isBoss).length; }

// ---------------------------------------------------------------------------
// The Vanguard & skydiving
// ---------------------------------------------------------------------------
function jumpFromPlane(a) {
  if (a.state !== 'plane') return; const v = MATCH.plane;
  a.state = 'fall'; a.pos.copy(v.pos).add(new THREE.Vector3(rand(-2, 2), -4, rand(-2, 2))).addScaledVector(v.dir, -14); a.vel.copy(v.dir).multiplyScalar(12);
  if (a === PLAYER) { AUDIO.noise('sfx', { dur: 0.6, vol: 0.3, f: 800, fEnd: 200 }); a.pitch = -0.6; }
}
function skydive(a, wish, dt, deploy) {
  const g = groundAt(a.pos.x, a.pos.z, a.pos.y), h = a.pos.y - g;
  if (a.state === 'fall') { if (h < 70 || (deploy && h > 15 && h < 160)) { a.state = 'glide'; if (a === PLAYER) AUDIO.noise('sfx', { dur: 0.4, vol: 0.25, f: 1200 }); } a.vel.y = lerp(a.vel.y, -40, dt * 2); const s = 22; a.vel.x = lerp(a.vel.x, wish.x * s, dt * 2); a.vel.z = lerp(a.vel.z, wish.z * s, dt * 2); }
  else { a.vel.y = lerp(a.vel.y, -9, dt * 4); const s = 19; a.vel.x = lerp(a.vel.x, wish.x * s, dt * 3); a.vel.z = lerp(a.vel.z, wish.z * s, dt * 3); }
  a.pos.addScaledVector(a.vel, dt);
  const r = Math.hypot(a.pos.x, a.pos.z); if (r > 600) { a.pos.x *= 600 / r; a.pos.z *= 600 / r; }
  const g2 = groundAt(a.pos.x, a.pos.z, a.pos.y + 1);
  if (a.pos.y <= g2) { a.pos.y = g2; a.state = 'ground'; a.landedAt = MATCH.time; a.landFx = 7; if (a === PLAYER) CAM.dip = 0.25; a.vel.set(0, 0, 0); a.onGround = true; a.fallVy = 0; if (a === PLAYER) { AUDIO.noise('sfx', { dur: 0.2, vol: 0.3, f: 300 }); a.pitch = 0; } }
}
function updatePlane(dt) {
  const v = MATCH.plane; if (!v || !VANGUARD.visible) return;
  v.t = Math.min(1.08, v.t + dt / v.dur); v.pos.lerpVectors(v.start, v.end, v.t);
  VANGUARD.position.copy(v.pos); VANGUARD.userData['prop-1'].rotation.z += dt * 40; VANGUARD.userData.prop1.rotation.z += dt * 40;
  const doors = v.t >= v.doorsAt; VANGUARD.userData.ramp.rotation.x = lerp(VANGUARD.userData.ramp.rotation.x, doors ? 0.6 : 0, dt * 2);
  if (doors && MATCH.phase === 'plane') { MATCH.phase = 'live'; MATCH.liveAt = MATCH.time; announce('CARGO RAMP OPEN', `Press ${keyName('jump')} to jump`, 2.5); startZone(); }
  if (v.t >= v.dropBy) for (const a of ACTORS) if (a.state === 'plane') jumpFromPlane(a); // everyone is out before the end of the route
  if (v.t >= 1.08) { VANGUARD.visible = false; AUDIO.setLoop('plane', 0); }
  else { const near = PLAYER.state === 'plane' ? 0.25 : clamp(1 - camera.position.distanceTo(v.pos) / 400, 0, 1) * 0.2; AUDIO.setLoop('plane', near); }
}

// ---------------------------------------------------------------------------
// Storm
// ---------------------------------------------------------------------------
function startZone() { const z = MATCH.zone; z.phase = 0; beginWait(); }
function beginWait() {
  const z = MATCH.zone, P = CONFIG.storm[z.phase]; if (!P) { z.state = 'final'; return; }
  const r = 600 * P.frac, c = z.cur, maxOff = Math.max(0, c.r - r);
  let nx, nz, tries = 0; do { const a = rand(0, 6.28), d = Math.sqrt(Math.random()) * maxOff; nx = c.x + Math.cos(a) * d; nz = c.z + Math.sin(a) * d; tries++; } while (H(nx, nz) < 1 && tries < 30);
  z.next = { x: nx, z: nz, r }; z.state = 'wait'; z.timer = P.wait;
  if (z.phase >= 1 && z.phase <= 4) { const a = rand(0, 6.28), d = rand(0, r * 0.7); spawnSupplyDrop(nx + Math.cos(a) * d, nz + Math.sin(a) * d); }
}
function updateZone(dt) {
  const z = MATCH.zone; if (!z || z.state === 'idle' || z.state === 'off') return;
  z.timer -= dt;
  if (z.state === 'wait' && z.timer <= 0) { z.state = 'shrink'; z.from = Object.assign({}, z.cur); z.timer = CONFIG.storm[z.phase].shrink; z.dur = z.timer; announce('THE STORM IS CLOSING', '', 2); AUDIO.alert(); }
  else if (z.state === 'shrink') {
    const f = 1 - Math.max(0, z.timer) / z.dur; z.cur = { x: lerp(z.from.x, z.next.x, f), z: lerp(z.from.z, z.next.z, f), r: lerp(z.from.r, z.next.r, f) };
    if (z.timer <= 0) { z.cur = Object.assign({}, z.next); for (const a of aliveParticipants()) a.stats.phases++; z.phase++; beginWait(); }
  }
  const dps = CONFIG.storm[Math.min(z.phase, CONFIG.storm.length - 1)]?.dps || 14;
  for (const a of ACTORS) {
    if (!a.alive || a.state === 'plane' || a.isBoss || a.dummy) continue;
    if (Math.hypot(a.pos.x - z.cur.x, a.pos.z - z.cur.z) > z.cur.r) { a.stormAcc = (a.stormAcc || 0) + dps * dt; if (a.stormAcc >= 1) { const n = Math.floor(a.stormAcc); a.stormAcc -= n; const t = a.hp; a.shield = a.shield; a.hp -= Math.min(a.hp, n); if (a === PLAYER) hurtFlash(n); if (a.hp <= 0) { a.hp = 0; if (a.state === 'downed') eliminate(a, null, { kind: 'storm' }); else if (MATCH.mode.team > 1 && teamAliveCount(a.team, a) > 0) downActor(a, null); else eliminate(a, null, { kind: 'storm' }); } } a.inStorm = true; }
    else a.inStorm = false;
  }
  STORM_MESH.visible = true; STORM_MESH.position.set(z.cur.x, 200, z.cur.z); STORM_MESH.scale.set(z.cur.r, 1, z.cur.r);
  NEXT_RING.visible = !!z.next && z.state !== 'final'; if (z.next) { NEXT_RING.position.set(z.next.x, 200, z.next.z); NEXT_RING.scale.set(z.next.r + 0.01, 1, z.next.r + 0.01); }
  $('#vignette').style.opacity = PLAYER && PLAYER.inStorm && PLAYER.alive ? 1 : 0;
  // inside the storm the air turns violet and fills with drifting energy; lightning flashes on the wall
  const inS = PLAYER && PLAYER.inStorm && PLAYER.alive ? 1 : 0; MATCH.stormK = lerp(MATCH.stormK || 0, inS, Math.min(1, dt * 1.5));
  if (MATCH.stormK > 0.01 && WORLD.baseFog && SKY.t <= 0) { scene.fog.color.copy(WORLD.baseFog).lerp(_stormC, MATCH.stormK * 0.75); scene.fog.near = lerp(GFXQ.q.viewDist * 0.3, 15, MATCH.stormK); scene.fog.far = lerp(GFXQ.q.viewDist, 140, MATCH.stormK); }
  else if (WORLD.baseFog && SKY.t <= 0) { scene.fog.near = GFXQ.q.viewDist * 0.3; scene.fog.far = GFXQ.q.viewDist; }
  if (inS && Math.random() < 0.7 * GFXQ.q.particles) { const c = camera.position; FX.emit(c.x + rand(-14, 14), c.y + rand(-3, 6), c.z + rand(-14, 14), { col: pick([0xb06bff, 0x7a3dff, 0xe0b0ff]), speed: 1.5, vy: -1, life: 1.6, size: 0.35 }); }
  const u = STORM_MESH.material.uniforms; u.uFlash.value = Math.max(0, u.uFlash.value - dt * 3); if (Math.random() < dt * 0.25) { u.uFlash.value = 1; if (inS) AUDIO.noise('ambient', { dur: 1.2, vol: 0.35, f: 200, fEnd: 50 }); }
}

// ---------------------------------------------------------------------------
// Player controller
// ---------------------------------------------------------------------------
const PC = { sprintToggle: false, crouchToggle: false, buildType: 'wall', buildMat: 'wood', buildRot: 0, buildRepeat: 0, prevMode: 'tool', interact: null, holdE: 0, emoteWheel: false };
function updatePlayer(dt) {
  const a = PLAYER; if (!a || !a.alive) return;
  const I = INPUT, g = SET.data.game;
  const mv = I.moveAxis();
  const fx = -Math.sin(a.yaw), fz = -Math.cos(a.yaw), rx = Math.cos(a.yaw), rz = -Math.sin(a.yaw);
  let wish = { x: fx * mv.y + rx * mv.x, z: fz * mv.y + rz * mv.x }; const wl = Math.hypot(wish.x, wish.z); if (wl > 1) { wish.x /= wl; wish.z /= wl; }
  if (I.pressed('map')) toggleMap();
  if (a.state === 'plane') { if (I.pressed('jump') && MATCH.plane.t >= MATCH.plane.doorsAt) jumpFromPlane(a); return; }
  if (a.state === 'fall' || a.state === 'glide') { skydive(a, wish, dt, I.pressed('jump')); return; }
  if (a.state === 'vehicle') { driveVehicle(a.vehicle, { x: mv.x, y: mv.y, brake: I.down('jump') }, dt); if (I.pressed('interact')) exitVehicle(a); return; }
  // sprint & crouch modes
  if (g.sprintMode === 'toggle' && I.pressed('sprint')) PC.sprintToggle = !PC.sprintToggle;
  if (mv.y <= 0.1) PC.sprintToggle = false;
  const sprint = g.sprintMode === 'hold' ? I.down('sprint') : g.sprintMode === 'toggle' ? PC.sprintToggle : mv.y > 0.5 && !I.down('sprint');
  if (g.crouchToggle && I.pressed('crouch')) PC.crouchToggle = !PC.crouchToggle;
  const crouch = g.crouchToggle ? PC.crouchToggle : I.down('crouch');
  if (a.state === 'downed') { moveActor(a, wish, {}, dt); return; }
  // emote handling
  if (a.emote && (wl > 0.1 || I.down('fire') || I.pressed('jump'))) a.emote = null;
  // mode switching
  const build = MATCH.mode.build;
  if (I.pressed('build') && build) { if (a.mode === 'build') a.mode = PC.prevMode; else { PC.prevMode = a.mode; a.mode = 'build'; } a.emote = null; }
  if (a.mode === 'build') {
    for (const [k, t] of [['wall', 'wall'], ['floor', 'floor'], ['ramp', 'ramp'], ['roof', 'roof']]) if (I.pressed(k)) PC.buildType = t;
    if (I.padBuild) { for (const [k, t] of [['padWall', 'wall'], ['padFloor', 'floor'], ['padRamp', 'ramp'], ['padRoof', 'roof']]) if (I.pressed(k)) { PC.buildType = t; PC.buildRepeat = 0; tryBuild(a); } }
    if (I.pressed('material')) PC.buildMat = { wood: 'stone', stone: 'metal', metal: 'wood' }[PC.buildMat];
    if (I.pressed('rotate')) PC.buildRot = (PC.buildRot + 1) % 4;
    BUILD.showGhost(a, PC.buildType, PC.buildMat, PC.buildRot);
    if (I.down('fire') && !I.padBuild) { PC.buildRepeat -= dt; if (PC.buildRepeat <= 0) { tryBuild(a); PC.buildRepeat = 0.14; } } else PC.buildRepeat = 0;
    if (I.pressed('harvest')) { a.mode = 'tool'; }
  } else BUILD.hideGhost();
  if (a.mode !== 'build') {
    for (let i = 0; i < 5; i++) if (I.pressed('slot' + (i + 1)) && a.slots[i]) switchSlot(a, i);
    if (I.pressed('harvest')) a.mode = 'tool';
    if (I.pressed('element') && a.element) a.mode = 'element';
    if (I.wheel) cycleSlot(a, I.wheel > 0 ? 1 : -1);
    if (I.pressed('nextWeapon')) cycleSlot(a, 1); if (I.pressed('prevWeapon')) cycleSlot(a, -1);
    if (I.pressed('reload')) startReload(a);
  }
  a.ads = a.mode !== 'build' && I.down('aim') && a.onGround !== undefined && !a.emote;
  moveActor(a, a.emote ? { x: 0, z: 0 } : wish, { jump: I.pressed('jump') && !a.emote, sprint, crouch }, dt);
  // aim & shoot
  const aim = computeAim(a);
  if (a.mode !== 'build') useHeld(a, { down: I.down('fire'), pressed: I.pressed('fire') }, aim, a.ads);
  // elemental abilities
  if (a.element) {
    for (let i = 0; i < 3; i++) if (I.pressed('ability' + (i + 1))) { if (!useAbility(a, i, aim) && a.abCd[i] > 0) AUDIO.tone('ui', { f: 220, dur: 0.06, vol: 0.15, type: 'square' }); }
    if (I.pressed('super')) { if (!useSuper(a, aim)) toast(a.superCd > 0 ? `Super Attack cooling down — ${Math.ceil(a.superCd)}s` : `Super Attack charge: ${a.superCharge}/${CONFIG.superElims} eliminations while carrying the artifact`); }
  }
  // interaction
  updateInteraction(a, dt);
  if (I.pressed('ping')) placePing(aim);
  if (I.pressed('emote')) toggleEmoteWheel();
}
function tryBuild(a) {
  const s = BUILD.targetFor(a, PC.buildType, PC.buildRot), ok = BUILD.canPlace(a, s, PC.buildMat);
  if (ok === 'ok') { a.mats[PC.buildMat] -= CONFIG.build.cost; BUILD.placeSpec(s, a, PC.buildMat); if (MATCH.infinite) a.mats[PC.buildMat] = 999; }
  else if (ok === 'mats' && PC.buildRepeat === 0) toast(`Not enough ${PC.buildMat} — harvest with ${keyName('harvest')}`);
}
function updateInteraction(a, dt) {
  const I = INPUT; let best = null, bd = 1e9, label = '';
  const fx = -Math.sin(a.yaw), fz = -Math.cos(a.yaw);
  const consider = (pos, range, obj, text) => { const dx = pos.x - a.pos.x, dz = pos.z - a.pos.z, dy = pos.y - a.pos.y, d = Math.hypot(dx, dz); if (d > range || Math.abs(dy) > 2.6) return; const facing = (dx * fx + dz * fz) / (d || 1); const score = d - facing * 1.2; if (score < bd) { bd = score; best = obj; label = text; } };
  for (const p of PICKUPS) if (p.alive && !p.vel) consider(p.pos, 2.6, p, (p.kind === 'artifact' && p.data.dormant ? 'Dormant · ' : '') + pickupLabel(p));
  for (const c of CHESTS) if (!c.opened) consider(c.pos, 2.6, c, c.gift ? 'Open gift' : 'Open chest');
  for (const d of WORLD.doors) if (d.alive) consider(d.pos, 2.4, d, d.open ? 'Close door' : 'Open door');
  for (const v of VEHICLES) if (v.alive && !v.driver) consider(v.pos, 3.8, v, `Drive ${v.T.name}`);
  for (const n of NPCS) consider(n.pos, 3.2, n, npcPrompt(n));
  for (const d of DROPS) if (d.landed && !d.opened) consider(d.pos, 3, d, 'Open supply drop');
  for (const t of ACTORS) if (t !== a && t.alive && t.team === a.team && t.state === 'downed') consider(t.pos, 2.6, t, `Hold ${keyName('interact')} to revive ${esc(t.name)}`);
  PC.interact = best;
  const pr = $('#prompt');
  if (best) { pr.classList.remove('hidden'); pr.innerHTML = `<span class="kbd">${keyName('interact')}</span> ${label}${best.kind === 'weapon' && !a.slots.includes(null) ? ' <span class="muted">(swaps held item)</span>' : ''}`; }
  else pr.classList.add('hidden');
  // auto pickup of ammo / materials / stackable heals
  if (SET.data.game.autoPickup) for (const p of PICKUPS) if (p.alive && !p.vel && (p.kind === 'ammo' || p.kind === 'mats' || p.kind === 'heal') && dist2(p.pos.x, p.pos.z, a.pos.x, a.pos.z) < 1.6 && Math.abs(p.pos.y - a.pos.y) < 1.8) { tryPickup(a, p, false); break; }
  if (!best) { PC.holdE = 0; return; }
  if (best.state === 'downed') { if (I.down('interact')) { PC.holdE += dt; best.reviveT = PC.holdE; if (PC.holdE >= 5) { revive(best); PC.holdE = 0; } pr.innerHTML += ` <b>${Math.floor(PC.holdE / 5 * 100)}%</b>`; } else PC.holdE = 0; return; }
  if (!I.pressed('interact')) return;
  if (best.kind) { tryPickup(a, best, true) || (best.kind === 'weapon' && toast('Inventory full')); }
  else if (best.door) toggleDoor(best, a);
  else if (best.vehicle) enterVehicle(a, best);
  else if (best.def) npcInteract(best, a);
  else if (best.balloon) openDrop(best, a);
  else if (best.pos && 'opened' in best) openChest(best, a);
}
// pings
const PINGS = [];
function placePing(at) {
  const m = new THREE.Mesh(geo('pingG', () => new THREE.ConeGeometry(0.5, 1.2, 4)), new THREE.MeshBasicMaterial({ color: 0xffb020, depthTest: false, transparent: true })); m.rotation.x = Math.PI; m.position.copy(at).y += 2; m.renderOrder = 10; scene.add(m);
  let what = 'Location'; const ah = ACTORS.find(t => t.alive && t !== PLAYER && t.pos.distanceTo(at) < 3); if (ah) what = ah.team === PLAYER.team ? 'Teammate' : ah.isBoss ? 'Boss' : 'Enemy';
  const pk = PICKUPS.find(p => p.pos.distanceTo(at) < 2.5); if (pk) what = pk.kind === 'artifact' ? 'Elemental power' : pk.kind === 'weapon' ? WEAPONS[pk.data.wid].name : 'Loot';
  if (VEHICLES.find(v => v.pos.distanceTo(at) < 4)) what = 'Vehicle';
  PINGS.push({ m, pos: at.clone(), t: 12, what }); if (PINGS.length > 4) { scene.remove(PINGS[0].m); PINGS.shift(); }
  AUDIO.tone('ui', { f: 1200, dur: 0.08, vol: 0.2 }); toast(`Marked: ${what}`);
}
function updatePings(dt) { for (let i = PINGS.length - 1; i >= 0; i--) { const p = PINGS[i]; p.t -= dt; p.m.rotation.y += dt * 2; p.m.position.y = p.pos.y + 2 + Math.sin(MATCH.time * 3) * 0.3; if (p.t <= 0) { scene.remove(p.m); PINGS.splice(i, 1); } } }

// ---------------------------------------------------------------------------
// Match flow
// ---------------------------------------------------------------------------
function onEliminated(t, src) {
  MATCH.elimOrder.push(t);
  if (t === PLAYER) { const place = teamsAlive().has(PLAYER.team) ? null : teamsAlive().size + 1; setTimeout(() => { if (MATCH && MATCH.phase !== 'ended' && !PLAYER.alive) { if (MATCH.mode.team > 1 && teamsAlive().has(PLAYER.team)) { showSpectatePrompt(); } else finishMatch(false, place); } }, 1800); CAM.specTarget = src && src.alive ? src : null; }
  if (!MATCH.training) { const ta = teamsAlive(); if (ta.size <= 1 && MATCH.phase === 'live') { const winTeam = [...ta][0]; setTimeout(() => { if (PLAYER && MATCH) finishMatch(winTeam === PLAYER.team, winTeam === PLAYER.team ? 1 : null); }, 1500); } }
}
function dummyDown(d, src) {
  feed(`${nameTag(src)} dropped ${esc(d.name)} <span class="muted">(training — doesn't count)</span>`, true);
  FX.burst(d.pos.x, d.pos.y + 1, d.pos.z, 30, { col: 0xffd24a, speed: 4, life: 0.8, size: 0.4 });
  d.invuln = 1.5; setTimeout(() => { d.hp = MATCH.dummyHp; d.shield = MATCH.dummyShield; }, 1500);
}
function finishMatch(victory, place) {
  if (!MATCH || MATCH.phase === 'ended') return; MATCH.phase = 'ended';
  const P = PLAYER, st = P.stats, ta = teamsAlive();
  const placement = victory ? 1 : place || (P.alive ? 1 : ta.size + 1);
  const survived = ((P.deathT ?? MATCH.time) - (MATCH.liveAt || 0));
  const X = CONFIG.xp, C = CONFIG.credits;
  const xp = Math.round(X.playedMatch + st.elims * X.perElim + Math.max(0, survived) / 60 * X.survivalPerMin + st.damage * X.perDamage + (placement === 1 ? X.win : placement <= 10 ? X.top10 : placement <= 25 ? X.top25 : 0) + MATCH.bonusXP);
  const credits = st.elims * C.perElim + (placement === 1 ? C.win : placement <= 10 ? C.top10 : placement <= 25 ? C.top25 : 0);
  const levelBefore = SAVE.level();
  const chStats = Object.assign({}, st, { top10: placement <= 10 ? 1 : 0, distance: Math.round(st.distance) });
  SAVE.addXP(xp); SAVE.addCredits(credits, `Match reward (#${placement})`);
  const doneCh = SAVE.progressChallenges(chStats);
  const c = SAVE.data.career; c.matches++; if (placement === 1) c.wins++; if (placement <= 10) c.top10++; c.elims += st.elims; c.botElims += st.botElims; if (!P.alive) c.deaths++;
  c.damage += st.damage; c.built += st.built; c.destroyed += st.destroyed; c.mats += st.mats; c.artifacts += st.artifacts; c.supers += st.supers; c.bosses += st.bosses; c.timeAlive += Math.max(0, survived); c.distance += st.distance;
  if (c.wins >= 1) SAVE.grantVault('wins1'); if (c.wins >= 10) SAVE.grantVault('wins10'); if (c.elims >= 100) SAVE.grantVault('elims100');
  SAVE.data.history.unshift({ t: Date.now(), mode: MATCH.mode.name + ' ' + MATCH.mode.sub, place: placement, elims: st.elims, xp, credits }); SAVE.data.history.length = Math.min(SAVE.data.history.length, 20);
  SAVE.save();
  AUDIO.jingle(placement === 1);
  showResults({ victory: placement === 1, placement, xp, credits, survived, levelBefore, levelAfter: SAVE.level(), challenges: doneCh });
}
function leaveMatch() { endMatchCleanup(); MATCH = null; showMenu(); }
function endMatchCleanup() {
  for (const a of [...ACTORS]) removeActor(a); PLAYER = null; CAM.specTarget = null;
  for (const p of [...PROJ]) { scene.remove(p.mesh); } PROJ.length = 0; WAVES.length = 0; VORTICES.length = 0;
  for (const s of SUPERS) scene.remove(s.warn, s.fill); SUPERS.length = 0; for (const p of SUPER_PROPS) scene.remove(p.mesh); SUPER_PROPS.length = 0;
  for (const p of PINGS) scene.remove(p.m); PINGS.length = 0; ARTS.length = 0;
  clearLoot(); clearVehicles(); clearWildlife(); clearNPCs(); clearDrops(); BUILD.hideGhost();
  VANGUARD.visible = false; STORM_MESH.visible = false; NEXT_RING.visible = false; AUDIO.stopLoops();
  $('#trainPanel').classList.add('hidden'); $('#scope').classList.add('hidden'); $('#vignette').style.opacity = 0;
  if (document.pointerLockElement) document.exitPointerLock();
}
function updateMatch(dt) {
  if (!MATCH || MATCH.paused) return;
  MATCH.time += dt;
  if (MATCH.plane) updatePlane(dt);
  if (!MATCH.awakened && MATCH.liveAt != null && MATCH.time - MATCH.liveAt >= (MATCH.mode.chaos ? 10 : CONFIG.elementAwakenDelay)) { MATCH.awakened = true; awakenArtifacts(); }
  updatePlayer(dt);
  for (const a of ACTORS) {
    if (a.isBot && a.alive) botUpdate(a, dt);
    if (a.alive) tickActorTimers(a, dt);
    if (a.dummy && a.alive) { a.vel.set(0, 0, 0); }
    if (a.state === 'downed' && a.alive) { a.downHp -= dt * 3; if (a.reviver && a.reviveT > 0) { } if (a.downHp <= 0) eliminate(a, a.downBy, { kind: 'bleed' }); if (!teamsAlive().has(a.team) || teamAliveCount(a.team, a) === 0) eliminate(a, a.downBy, {}); }
    if (MATCH.infinite && a === PLAYER) { for (const k in a.ammo) a.ammo[k] = 999; for (const k in a.mats) a.mats[k] = 999; }
    syncModel(a, dt);
  }
  updateProjectiles(dt); updateAbilities(dt); updateSupers(dt); updateZone(dt);
  BUILD.update(dt); updateVehicles(dt); updateWildlife(dt); updateNPCs(dt); updateDrops(dt); updateDoors(dt); updatePings(dt);
  updateLootVisuals(dt, MATCH.time); cullEnvironment(dt); updateCollapses(dt); updateArtifacts(dt, MATCH.time); updateEventFX(dt);
  // prop wobble when harvested
}
// expose helpers used by other modules
Object.defineProperty(window, '__BP', { value: { get MATCH() { return MATCH; }, get PLAYER() { return PLAYER; }, ACTORS, CONFIG, WEAPONS, ELEMENTS, BUILD, ARTS, PICKUPS, startMatch, finishMatch, step: (n, dt = 1 / 30) => { for (let i = 0; i < n; i++) { if (!MATCH || MATCH.phase === 'ended') break; updateMatch(dt); } }, get MATCHT() { return MATCH && MATCH.time; }, run: (src) => eval(src), useAbility, useSuper, eliminate, damageActor, SAVE, SET, COSMETICS, PASSES }, configurable: true });
