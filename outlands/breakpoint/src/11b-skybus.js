// ============================================================================
// 11b-skybus — the Vanguard Skybus: a full-size coach cabin hung on cables
// beneath a twin-engine airship. It crosses the whole map on a new random
// route every match (the route is drawn on the map). Players ride inside,
// visible through big windows, idling, with their own outfits; the camera can
// sit in the cabin or orbit outside (toggle with Rotate), look anywhere, and
// watch the world (biomes, rivers, weather, clouds) slide by below. Jumping
// walks you to the rear door, you leap out, and the camera eases into the
// skydive. Engines, propellers, wind and a short intro theme play on board.
// ============================================================================
function buildSkybus() {
  const g = new THREE.Group(), white = 0xf2f4f6, orange = 0xffb020, blue = 0x2f86ff, dark = 0x2a3038, P = (geo2, hex, o = {}) => { const m = part(geo2, hex, o); return m; };
  // --- the airship
  const ship = new THREE.Group(); ship.position.y = 15; g.add(ship); g.userData.ship = ship;
  const env = P(new THREE.SphereGeometry(7, 32, 20), white, { rough: 0.55 }); env.scale.set(1, 0.92, 2.7); ship.add(env);
  for (const s of [-1, 1]) { const band = P(new THREE.SphereGeometry(7.04, 32, 4, s > 0 ? 0.25 : Math.PI + 0.25, 0.22, 0.9, 1.4), blue); band.scale.copy(env.scale); ship.add(band); }
  const stripe = P(new THREE.TorusGeometry(7.05, 0.32, 6, 40), orange, { emissive: orange, ei: 0.15 }); stripe.rotation.y = Math.PI / 2; stripe.scale.set(1, 0.92, 2.7); ship.add(stripe);
  for (const [rx, rz] of [[0, 0], [Math.PI / 2, 0], [Math.PI, 0], [-Math.PI / 2, 0]]) { const fin = P(geo('sbFin', () => { const sh = new THREE.Shape(); sh.moveTo(0, 0); sh.lineTo(0, 5.5); sh.lineTo(-4.5, 6.5); sh.lineTo(-7, 0); return new THREE.ExtrudeGeometry(sh, { depth: 0.3, bevelEnabled: false }); }), rx % Math.PI === 0 ? blue : white); const holder = new THREE.Group(); holder.position.z = 15; holder.rotation.z = rx; fin.rotation.y = -Math.PI / 2; fin.position.set(0, 3.2, -1); holder.add(fin); ship.add(holder); }
  const keel = P(new THREE.BoxGeometry(1.4, 1, 18), dark, { metal: 0.6, rough: 0.35 }); keel.position.y = -6.6; ship.add(keel);
  g.userData.props = [];
  for (const s of [-1, 1]) {
    const pylon = P(new THREE.BoxGeometry(5, 0.5, 1.2), dark, { metal: 0.6 }); pylon.position.set(s * 8.5, -4.5, -2); ship.add(pylon);
    const pod = P(new THREE.CylinderGeometry(1.3, 1.1, 5, 16), 0x8a949e, { metal: 0.75, rough: 0.3 }); pod.rotation.x = Math.PI / 2; pod.position.set(s * 11, -4.5, -2); ship.add(pod);
    const cowl = P(new THREE.TorusGeometry(1.35, 0.18, 8, 20), orange); cowl.position.set(s * 11, -4.5, -4.5); ship.add(cowl);
    const hub = new THREE.Group(); hub.position.set(s * 11, -4.5, -4.7); ship.add(hub); g.userData.props.push(hub);
    for (let i = 0; i < 3; i++) { const b = P(geo('sbBlade', () => { const q = new THREE.BoxGeometry(0.35, 2.6, 0.08); q.translate(0, 1.3, 0); return q; }), 0x222222); b.rotation.z = i / 3 * Math.PI * 2; b.rotation.y = 0.3; hub.add(b); }
    const nav = P(geo('sbNav', () => new THREE.SphereGeometry(0.35, 8, 6)), s < 0 ? 0xff3a3a : 0x3aff6a, { emissive: s < 0 ? 0xff3a3a : 0x3aff6a, ei: 2.5 }); nav.position.set(s * 13.2, -4.5, -2); ship.add(nav);
  }
  const beacon = P(geo('sbBeacon', () => new THREE.SphereGeometry(0.45, 8, 6)), 0xffffff, { emissive: 0xffffff, ei: 2 }); beacon.position.set(0, 6.6, 0); ship.add(beacon); g.userData.beacon = beacon;
  // --- the coach, swinging gently on its cables
  const bus = new THREE.Group(); g.add(bus); g.userData.bus = bus;
  const L = 13, W = 3.6, Hh = 3.4;
  const shell = (w, h, d, r) => { const sh = new THREE.Shape(); sh.moveTo(-w / 2 + r, -h / 2); sh.lineTo(w / 2 - r, -h / 2); sh.quadraticCurveTo(w / 2, -h / 2, w / 2, -h / 2 + r); sh.lineTo(w / 2, h / 2 - r); sh.quadraticCurveTo(w / 2, h / 2, w / 2 - r, h / 2); sh.lineTo(-w / 2 + r, h / 2); sh.quadraticCurveTo(-w / 2, h / 2, -w / 2, h / 2 - r); sh.lineTo(-w / 2, -h / 2 + r); sh.quadraticCurveTo(-w / 2, -h / 2, -w / 2 + r, -h / 2); const q = new THREE.ExtrudeGeometry(sh, { depth: d, bevelEnabled: true, bevelSize: 0.25, bevelThickness: 0.3, bevelSegments: 3, curveSegments: 6 }); q.translate(0, 0, -d / 2); return q; };
  // lower body, roof and pillars, leaving a tall band of windows open
  const lower = P(new THREE.BoxGeometry(W, 1.3, L), 0xe8ecef, { rough: 0.45 }); lower.position.y = 0.65; bus.add(lower);
  const skirt = P(new THREE.BoxGeometry(W + 0.06, 0.32, L + 0.06), orange, { emissive: orange, ei: 0.08 }); skirt.position.y = 1.05; bus.add(skirt);
  const roof = P(shell(W, 0.7, L, 0.3), 0xf2f4f6, { rough: 0.4 }); roof.position.y = Hh - 0.15; bus.add(roof);
  const roofStripe = P(new THREE.BoxGeometry(W * 0.5, 0.06, L * 0.95), blue); roofStripe.position.y = Hh + 0.3; bus.add(roofStripe);
  for (let i = 0; i <= 6; i++) for (const s of [-1, 1]) { const pil = P(geo('sbPil', () => new THREE.BoxGeometry(0.16, 2.1, 0.2)), dark, { metal: 0.5, rough: 0.3 }); pil.position.set(s * (W / 2 - 0.05), 2.35, -L / 2 + 0.3 + i * (L - 0.6) / 6); bus.add(pil); }
  const glass = new THREE.MeshStandardMaterial({ color: 0x9fd0ff, transparent: true, opacity: 0.18, roughness: 0.05, metalness: 0.2, envMapIntensity: 1.2, depthWrite: false, side: THREE.DoubleSide });
  for (const s of [-1, 1]) { const gl = new THREE.Mesh(new THREE.PlaneGeometry(L - 0.4, 2.0), glass); gl.rotation.y = s * Math.PI / 2; gl.position.set(s * (W / 2 - 0.02), 2.35, 0); gl.renderOrder = 6; bus.add(gl); }
  const front = new THREE.Mesh(new THREE.PlaneGeometry(W - 0.3, 2.0), glass); front.position.set(0, 2.35, -L / 2 - 0.02); front.rotation.y = Math.PI; bus.add(front);
  const back = P(new THREE.BoxGeometry(W, 2.1, 0.15), 0xe8ecef); back.position.set(0, 2.35, L / 2 - 0.05); bus.add(back);
  // the rear door: a panel that slides up
  const door = P(new THREE.BoxGeometry(1.6, 2.6, 0.12), orange); door.position.set(0, 1.6, L / 2 + 0.05); bus.add(door); g.userData.door = door;
  const sign = P(new THREE.BoxGeometry(2.6, 0.45, 0.1), 0x111418, { emissive: 0xffb020, ei: 0.0 }); sign.position.set(0, Hh - 0.25, -L / 2 - 0.12); bus.add(sign);
  for (const s of [-1, 1]) { const hl = P(geo('sbHead', () => new THREE.CylinderGeometry(0.22, 0.22, 0.12, 12)), 0xfff6d8, { emissive: 0xfff2c0, ei: 1.5 }); hl.rotation.x = Math.PI / 2; hl.position.set(s * 1.2, 0.85, -L / 2 - 0.08); bus.add(hl); const tl = P(geo('sbTail', () => new THREE.BoxGeometry(0.3, 0.5, 0.08)), 0xff2a2a, { emissive: 0xff2a2a, ei: 1.4 }); tl.position.set(s * 1.4, 1.1, L / 2 + 0.06); bus.add(tl); }
  for (const z of [-L * 0.32, L * 0.32]) for (const s of [-1, 1]) { const wh = P(geo('sbWheel', () => new THREE.CylinderGeometry(0.55, 0.55, 0.45, 18)), 0x1a1a1a); wh.rotation.z = Math.PI / 2; wh.position.set(s * (W / 2), 0.1, z); bus.add(wh); const hub = P(geo('sbHub', () => new THREE.CylinderGeometry(0.28, 0.28, 0.47, 10)), 0xc8ccd0, { metal: 0.8, rough: 0.25 }); hub.rotation.z = Math.PI / 2; hub.position.copy(wh.position); bus.add(hub); }
  const rack = P(new THREE.BoxGeometry(W * 0.7, 0.18, L * 0.5), dark, { metal: 0.6 }); rack.position.set(0, Hh + 0.42, 0); bus.add(rack);
  // interior: floor, seats along the walls, grab rails and warm lights
  const floor = P(new THREE.BoxGeometry(W - 0.2, 0.12, L - 0.4), 0x4a4a52, { rough: 0.9 }); floor.position.y = 1.32; bus.add(floor);
  for (let i = 0; i < 6; i++) for (const s of [-1, 1]) { const seat = P(geo('sbSeat', () => new THREE.BoxGeometry(0.6, 0.5, 0.9)), 0x2f5a9a); seat.position.set(s * (W / 2 - 0.45), 1.63, -L / 2 + 1.6 + i * 1.7); bus.add(seat); const sb = P(geo('sbSeatB', () => new THREE.BoxGeometry(0.12, 0.8, 0.9)), 0x2f5a9a); sb.position.set(s * (W / 2 - 0.2), 2.05, seat.position.z); bus.add(sb); }
  for (const s of [-1, 1]) { const rail = P(new THREE.CylinderGeometry(0.03, 0.03, L - 1, 6), 0xc8ccd0, { metal: 0.9, rough: 0.2 }); rail.rotation.x = Math.PI / 2; rail.position.set(s * 0.7, Hh - 0.5, 0); bus.add(rail); }
  const lamp = new THREE.PointLight(0xffd8a0, 14, 14, 1.6); lamp.position.set(0, Hh - 0.6, 0); bus.add(lamp); g.userData.lamp = lamp;
  for (let i = 0; i < 4; i++) { const strip = P(geo('sbStrip', () => new THREE.BoxGeometry(0.5, 0.04, 1.2)), 0xfff2d8, { emissive: 0xffe8c0, ei: 1.2 }); strip.position.set(0, Hh - 0.42, -L / 2 + 2 + i * 3); bus.add(strip); }
  // cables from the keel to the roof corners
  const cables = []; for (const [x, z] of [[-1.5, -5.5], [1.5, -5.5], [-1.5, 5.5], [1.5, 5.5], [0, -2], [0, 2]]) { const c = new THREE.Mesh(geo('sbCable', () => { const q = new THREE.CylinderGeometry(0.05, 0.05, 1, 5); q.translate(0, 0.5, 0); return q; }), getMat(0x30343a, { metal: 0.8 })); g.add(c); cables.push({ c, x, z }); }
  g.userData.cables = cables;
  // standing spots for riders (bus space), facing the windows or each other
  g.userData.slots = []; for (let i = 0; i < 16; i++) { const row = Math.floor(i / 2), s = i % 2 ? 1 : -1; g.userData.slots.push({ p: new THREE.Vector3(s * 0.55 + rand(-0.1, 0.1), 1.38, -L / 2 + 1.6 + row * 1.45), yaw: s > 0 ? -Math.PI / 2 + rand(-0.6, 0.6) : Math.PI / 2 + rand(-0.6, 0.6) }); }
  g.userData.doorPos = new THREE.Vector3(0, 1.38, L / 2 - 0.3); g.userData.outPos = new THREE.Vector3(0, 0.6, L / 2 + 2.2);
  g.traverse(m => { if (m.isMesh) { m.castShadow = false; m.receiveShadow = false; } });
  g.visible = false; scene.add(g); return g;
}
const SKYBUS = { view: 'cabin', camYaw: 0, camPitch: -0.1, riders: new Map(), music: null, clouds: [], sway: 0 };
const _bv = new THREE.Vector3(), _bq = new THREE.Quaternion(), _bw2 = new THREE.Vector3();
function skybusStart() {
  SKYBUS.riders.clear(); SKYBUS.view = 'pov'; SKYBUS.camYaw = 0; SKYBUS.camPitch = -0.15; SKYBUS.busYaw = Math.atan2(MATCH.plane.dir.x, MATCH.plane.dir.z) + Math.PI;
  PLAYER.yaw = Math.atan2(-MATCH.plane.dir.x, -MATCH.plane.dir.z); PLAYER.pitch = -0.2; // start behind and above the Skybus, looking ahead over the map
  // the player rides first; then as many others as fit inside, in their outfits
  const order = [PLAYER, ...ACTORS.filter(a => a !== PLAYER && a.state === 'plane')]; order.slice(0, 16).forEach((a, i) => SKYBUS.riders.set(a, i));
  // a bank of clouds along the route at cruising height, to fly through (and fall through after jumping)
  for (const c of SKYBUS.clouds) scene.remove(c); SKYBUS.clouds = []; const v = MATCH.plane, tex = cloudPuffTexture();
  for (let i = 0; i < 42; i++) { const t = rand(0, 1), side = rand(-140, 140), p = v.start.clone().lerp(v.end, t).add(new THREE.Vector3(-v.dir.z * side, rand(-45, 25), v.dir.x * side)); const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, opacity: 0.85, depthWrite: false, fog: false, color: 0xffffff })); s.position.copy(p); s.scale.setScalar(rand(50, 110)); s.userData.base = s.scale.x; scene.add(s); SKYBUS.clouds.push(s); }
  skybusMusic(true);
}
let _puff = null;
function cloudPuffTexture() { if (_puff) return _puff; const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'); for (let i = 0; i < 14; i++) { const x = 64 + rand(-28, 28), y = 64 + rand(-18, 18), r = rand(22, 44), gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, 'rgba(255,255,255,0.55)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 128, 128); } return (_puff = new THREE.CanvasTexture(c)); }
function skybusMusic(on) { // a short, bright intro theme on loop while aboard
  if (SKYBUS.music) { clearInterval(SKYBUS.music); SKYBUS.music = null; } if (!on || !AUDIO.ctx) return;
  const prog = [[392, 494, 587], [330, 415, 494], [349, 440, 523], [392, 494, 587]]; let bar = 0;
  const play = () => { const ch = prog[bar++ % 4]; ch.forEach((f, i) => AUDIO.tone('music', { f: f / 2, dur: 1.6, vol: 0.06, type: 'triangle', delay: i * 0.02 })); for (let k = 0; k < 8; k++) AUDIO.tone('music', { f: ch[k % 3] * (k % 4 === 3 ? 2 : 1), dur: 0.16, vol: 0.05, type: 'sine', delay: k * 0.2 }); AUDIO.tone('music', { f: ch[0] / 4, dur: 0.3, vol: 0.09, type: 'sine' }); AUDIO.tone('music', { f: ch[0] / 4, dur: 0.3, vol: 0.07, type: 'sine', delay: 0.8 }); };
  play(); SKYBUS.music = setInterval(() => { if (!MATCH || !PLAYER || PLAYER.state !== 'plane') { skybusMusic(false); return; } play(); }, 1600);
}
function updateSkybus(dt) { // called from updatePlane
  const g = VANGUARD, v = MATCH.plane, t = ART.uTime.value, U = g.userData;
  for (const h of U.props) h.rotation.z += dt * (U.bomber ? 22 : 30); U.beacon.material.emissiveIntensity = Math.sin(t * 6) > 0.6 ? 3 : 0.2;
  // the coach swings like a pendulum under the airship, more in wind
  const wind = WEATHER.cur ? WEATHER.cur.wind : 0.3; SKYBUS.sway = Math.sin(t * 0.9) * 0.035 * (1 + wind) + Math.sin(t * 2.3) * 0.01;
  if (U.bomber) { U.ship.position.y = Math.sin(t * 0.5) * 0.6; U.ship.rotation.set(Math.sin(t * 0.37) * 0.012, 0, SKYBUS.sway * 0.6); } // the plane rides gentle turbulence
  else { U.bus.rotation.set(Math.sin(t * 0.7) * 0.015, 0, SKYBUS.sway); U.bus.position.set(Math.sin(t * 0.9) * 0.4 * (1 + wind), Math.sin(t * 1.3) * 0.15, 0); U.ship.position.y = 15 + Math.sin(t * 0.5) * 0.4; U.ship.rotation.z = -SKYBUS.sway * 0.3; }
  for (const cb of U.cables) { const top = _bv.set(cb.x * 1.3, U.ship.position.y - 6.6, cb.z * 1.1), bot = _bw2.set(cb.x, 3.6, cb.z); U.bus.localToWorld(bot); g.worldToLocal(bot); cb.c.position.copy(bot); const d = top.clone().sub(bot); cb.c.scale.set(1, d.length(), 1); cb.c.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()); }
  const doorsOpen = v.t >= v.doorsAt; if (U.ramp) U.ramp.rotation.x = lerp(U.ramp.rotation.x, doorsOpen ? -0.75 : 0, dt * 2); else U.door.position.y = lerp(U.door.position.y, doorsOpen ? 3.2 : 1.6, dt * 3); U.lamp.intensity = 14;
  // clouds fade as you get close so flying through one is a soft white-out, not a hard edge
  const cp = camera.position; for (const c of SKYBUS.clouds) { const d = c.position.distanceTo(cp), s = c.userData.base; c.material.opacity = 0.85 * clamp((d - s * 0.12) / (s * 0.5), 0.12, 1); c.visible = d < 1400; }
  if (!VANGUARD.visible && SKYBUS.clouds.length && PLAYER.state !== 'fall' && PLAYER.state !== 'glide' && PLAYER.state !== 'plane') { for (const c of SKYBUS.clouds) scene.remove(c); SKYBUS.clouds = []; }
}
// riders stand inside, idling; the player can be walking to the door
function syncBusRider(a, dt) {
  const g = VANGUARD, U = g.userData, i = SKYBUS.riders.get(a), m = a.model;
  if (i === undefined || !g.visible) { m.visible = false; return; }
  const slot = U.slots[i]; let lp = slot.p, yaw = slot.yaw, st = { speed: 0, state: 'idle' };
  if (a.busExit != null) { // walking to the rear door, then the leap
    const k = clamp(a.busExit / 0.7, 0, 1); lp = _bv.copy(slot.p).lerp(U.doorPos, k); yaw = 0; st = { speed: 3.5, state: 'run', fwd: 1, side: 0 };
  }
  _bw2.copy(lp); U.bus.localToWorld(_bw2); m.position.copy(_bw2); m.rotation.set(0, SKYBUS.busYaw + yaw + Math.PI, 0); m.visible = true;
  if (a.rig) { setCharLOD(a.rig, camera.position.distanceTo(m.position) < 25 ? 0 : 2); animateRig(a.rig, st, dt); a.rig.weapon.visible = false; }
  a.pos.copy(_bw2);
}
function skybusBeginExit(a) { if (a.busExit != null) return; a.busExit = 0; if (a === PLAYER) AUDIO.noise('sfx', { dur: 0.3, vol: 0.2, f: 600, type: 'bandpass' }); }
function skybusTickExit(a, dt) { // returns true when the rider leaves the coach
  if (a.busExit == null) return false; a.busExit += dt; if (a.busExit < 0.75) return false;
  a.busExit = null; SKYBUS.riders.delete(a); return true;
}
// the camera aboard: in the cabin behind your own shoulder, or circling outside; free look in both
function skybusCamera(a, dt) {
  const g = VANGUARD, U = g.userData, I = INPUT;
  if (I.pressed('rotate') || I.pressed('aim')) SKYBUS.view = { pov: 'cabin', cabin: 'outside', outside: 'pov' }[SKYBUS.view]; // far third-person -> cabin -> close outside orbit
  SKYBUS.camYaw = a.yaw; SKYBUS.camPitch = clamp(a.pitch, -1.2, 0.9);
  const want = new THREE.Vector3(), look = new THREE.Vector3();
  let fov = SET.data.game.fov;
  if (SKYBUS.view === 'pov') { // third person, pulled far back: the whole Skybus small in frame with the map spread out below; the mouse swings the camera around it
    const yaw = a.yaw, el = clamp(0.42 - clamp(a.pitch, -1.45, 0.9) * 0.55, 0.08, 1.25), d = U.bomber ? 190 : 95;
    want.set(g.position.x + Math.sin(yaw) * Math.cos(el) * d, g.position.y + 8 + Math.sin(el) * d, g.position.z + Math.cos(yaw) * Math.cos(el) * d);
    look.set(g.position.x - Math.sin(yaw) * 40, g.position.y - 10, g.position.z - Math.cos(yaw) * 40); fov = Math.max(SET.data.game.fov, 90);
  } else if (SKYBUS.view === 'cabin') {
    const i = SKYBUS.riders.get(a) ?? 0, slot = U.slots[i];
    const base = a.busExit != null ? _bv.copy(slot.p).lerp(U.doorPos, clamp(a.busExit / 0.7, 0, 1)) : _bv.copy(slot.p);
    const yawL = SKYBUS.camYaw - SKYBUS.busYaw, dir = new THREE.Vector3(-Math.sin(yawL), 0, -Math.cos(yawL));
    want.copy(base).add(new THREE.Vector3(0, 1.32, 0)).addScaledVector(dir, a.busExit != null ? -1.5 : -1.0); want.x = clamp(want.x, U.bomber ? -2.6 : -1.35, U.bomber ? 2.6 : 1.35); want.z = clamp(want.z, -6.1, U.bomber ? 7 : 6.3); want.y = Math.min(want.y, U.bomber ? 4.6 : 2.78);
    look.copy(want).add(new THREE.Vector3(dir.x, Math.sin(SKYBUS.camPitch), dir.z));
    U.bus.localToWorld(want); U.bus.localToWorld(look);
  } else {
    const d = U.bomber ? 85 : 34, yaw = SKYBUS.camYaw; want.set(g.position.x + Math.sin(yaw) * d * Math.cos(SKYBUS.camPitch), g.position.y + 8 - Math.sin(SKYBUS.camPitch) * d, g.position.z + Math.cos(yaw) * d * Math.cos(SKYBUS.camPitch)); look.copy(g.position).y += 6;
  }
  if (SKYBUS.view === 'pov') camera.position.lerp(want, Math.min(1, dt * 5)); else camera.position.lerp(want, Math.min(1, dt * (SKYBUS.view === 'cabin' ? 14 : 4))); camera.lookAt(look);
  camera.fov = lerp(camera.fov, fov, Math.min(1, dt * 6)); camera.near = 0.05; camera.updateProjectionMatrix();
}
// smooth hand-off from one camera to another (bus door -> skydive)
const CAMBLEND = { t: 0, max: 0.9, pos: new THREE.Vector3(), quat: new THREE.Quaternion() };
function cameraBlendStart(dur = 0.9) { CAMBLEND.t = CAMBLEND.max = dur; CAMBLEND.pos.copy(camera.position); CAMBLEND.quat.copy(camera.quaternion); }
function cameraBlendApply(dt) { if (CAMBLEND.t <= 0) return; CAMBLEND.t -= dt; const k = 1 - Math.max(0, CAMBLEND.t) / CAMBLEND.max, e = k * k * (3 - 2 * k); camera.position.lerpVectors(CAMBLEND.pos, camera.position, e); camera.quaternion.slerpQuaternions(CAMBLEND.quat, camera.quaternion, e); }
// skydiving: streaks of wind rush past, thicker the faster you fall
function skydiveFx(a, dt) {
  if (a !== PLAYER || (a.state !== 'fall' && a.state !== 'glide')) return; const q = GFXQ.q.particles, sp = a.vel.length();
  if (Math.random() < dt * (a.state === 'fall' ? 40 : 14) * q) { const c = camera.position, d = new THREE.Vector3(rand(-6, 6), rand(-8, 2), rand(-6, 6)); FX.emit(c.x + d.x, c.y + d.y, c.z + d.z, { col: 0xffffff, speed: 0.1, vy: Math.min(30, sp) * 0.9, life: 0.35, size: 0.06 }); }
}
