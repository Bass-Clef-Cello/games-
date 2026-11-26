// ============================================================================
// 11c-bomber — the Vanguard: an original four-engine propeller bomber that
// carries everyone across the map (it replaced the Skybus, and is about twice
// its size). Riders stand in a lit cabin amidships, seen through a band of
// windows; they leave by a rear belly ramp. It keeps the Skybus's interface
// (userData.bus = the cabin, slots, doorPos, outPos, props, beacon, lamp), so
// cameras, riders and the jump all work unchanged. Livery is the game's own:
// polished aluminium with orange and blue — no real-world markings.
// ============================================================================
function buildBomber() {
  const g = new THREE.Group(), ship = new THREE.Group(); g.add(ship);
  const alu = getMat(0xc9ced4, { metal: 0.75, rough: 0.32 }), dark = getMat(0x2a2f36, { metal: 0.6, rough: 0.4 }), orange = getMat(0xffb020, { emissive: 0xffb020, ei: 0.08 }), blue = getMat(0x2f6fd0, { metal: 0.3, rough: 0.4 });
  const M = (geo2, m, x = 0, y = 0, z = 0, parent = ship) => { const o = new THREE.Mesh(geo2, m); o.position.set(x, y, z); parent.add(o); return o; };
  const Rf = 4.6, axisZ = q => { q.rotateX(Math.PI / 2); return q; };
  // fuselage: solid nose and tail sections, and an open-sided cabin section with a window band
  const sideOf = (r, len, t0, tl, mat) => { const q = axisZ(new THREE.CylinderGeometry(r, r, len, 40, 1, true, t0, tl)); const o = new THREE.Mesh(q, mat); return o; };
  M(axisZ(new THREE.CylinderGeometry(Rf, Rf, 30, 40, 1, true)), alu, 0, 0, -17).material.side = THREE.DoubleSide;   // forward fuselage (z -32..-2)
  const a = Math.acos(1.6 / Rf), bb = Math.acos(0.4 / Rf), cabZ = 6, cabL = 16; // cabin section z -2..14
  const cabMat = getMat(0xc9ced4, { metal: 0.75, rough: 0.32 }); cabMat.side = THREE.DoubleSide;
  for (const [t0, tl] of [[Math.PI - a, 2 * a], [-bb, 2 * bb]]) { const o = sideOf(Rf, cabL, t0, tl, cabMat); o.position.z = cabZ; ship.add(o); }
  const glass = new THREE.MeshStandardMaterial({ color: 0x9fd0ff, transparent: true, opacity: 0.2, roughness: 0.05, metalness: 0.3, depthWrite: false, side: THREE.DoubleSide });
  for (const [t0, tl] of [[bb, Math.PI - a - bb], [Math.PI + a, Math.PI - a - bb]]) { const o = sideOf(Rf, cabL, t0, tl, glass); o.position.z = cabZ; o.renderOrder = 6; ship.add(o); }
  for (let i = 0; i <= 8; i++) for (const s of [-1, 1]) { const f = M(new THREE.BoxGeometry(0.25, 2.1, 0.3), dark, s * (Rf - 0.05), 0.6, -2 + i * 2); } // window frames
  const tail = axisZ(new THREE.CylinderGeometry(Rf, 1.3, 20, 32, 1, true)); tail.rotateX(Math.PI); M(tail, alu, 0, 0.9, 24).material.side = THREE.DoubleSide; // tapering tail cone (z 14..34)
  M(new THREE.SphereGeometry(1.32, 16, 10), alu, 0, 0.9, 34);
  // glazed nose: a glass dome with framing ribs
  const nose = M(new THREE.SphereGeometry(Rf, 32, 18, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x8fc8ee, transparent: true, opacity: 0.55, roughness: 0.05, metalness: 0.4 }), 0, 0, -32); nose.rotation.x = -Math.PI / 2;
  for (let i = 0; i < 6; i++) { const r = M(new THREE.TorusGeometry(Rf * Math.sin((i + 1) / 7 * Math.PI / 2) + 0.03, 0.06, 4, 32), dark, 0, 0, -32 - Rf * Math.cos((i + 1) / 7 * Math.PI / 2)); }
  for (let i = 0; i < 6; i++) { const r = M(new THREE.TorusGeometry(Rf + 0.02, 0.07, 4, 24, Math.PI / 2), dark, 0, 0, -32); r.rotation.set(0, Math.PI / 2, i / 6 * Math.PI * 2); }
  // livery: an orange cheat line, a blue belly, panel lines
  for (const s of [-1, 1]) M(new THREE.BoxGeometry(0.1, 0.5, 46), orange, s * (Rf + 0.02), -0.9, -6);
  for (let i = 0; i < 12; i++) M(axisZ(new THREE.TorusGeometry(Rf + 0.01, 0.03, 4, 40)), dark, 0, 0, -30 + i * 2.6 * (i < 11 ? 1 : 0.5)).rotation.x = 0;
  // wings: long, straight-tapered, with four engines
  const wingShape = new THREE.Shape(); wingShape.moveTo(0, -6.5); wingShape.lineTo(52, -2.6); wingShape.lineTo(52, 1.2); wingShape.lineTo(0, 5.5); wingShape.lineTo(-52, 1.2); wingShape.lineTo(-52, -2.6); wingShape.lineTo(0, -6.5);
  const wg = new THREE.ExtrudeGeometry(wingShape, { depth: 1.1, bevelEnabled: true, bevelSize: 0.35, bevelThickness: 0.35, bevelSegments: 2 }); wg.rotateX(Math.PI / 2); wg.translate(0, 0.5, 0);
  M(wg, alu, 0, 1.6, -9.5);
  for (const s of [-1, 1]) { M(new THREE.BoxGeometry(3, 1.3, 4), orange, s * 51, 1.6, -10.1); const nav = M(new THREE.SphereGeometry(0.5, 8, 6), getMat(s < 0 ? 0xff3a3a : 0x3aff6a, { emissive: s < 0 ? 0xff3a3a : 0x3aff6a, ei: 2.5 }), s * 52.6, 1.6, -10.1); }
  g.userData.props = [];
  for (const x of [-34, -16, 16, 34]) {
    const nac = M(axisZ(new THREE.CylinderGeometry(1.9, 1.5, 11, 20)), alu, x, 1.1, -14.5); const cowl = M(axisZ(new THREE.CylinderGeometry(2.05, 2.05, 2.2, 24)), dark, x, 1.1, -19.9);
    M(new THREE.CylinderGeometry(0.5, 0.5, 2.4, 8), dark, x + 1.2, -0.6, -16.5).rotation.z = 0.4; // exhaust stack
    const hub = new THREE.Group(); hub.position.set(x, 1.1, -21.3); ship.add(hub); g.userData.props.push(hub);
    M(new THREE.SphereGeometry(0.75, 12, 8), orange, 0, 0, -0.3, hub).scale.z = 1.6;
    for (let k = 0; k < 4; k++) { const bl = M(new THREE.BoxGeometry(0.7, 7.4, 0.18), dark, 0, 0, 0, hub); bl.geometry.translate(0, 3.7, 0); bl.rotation.z = k / 4 * Math.PI * 2; bl.rotation.y = 0.25; const tip = M(new THREE.BoxGeometry(0.72, 0.6, 0.2), orange, 0, 0, 0, hub); tip.geometry.translate(0, 7.1, 0); tip.rotation.copy(bl.rotation); }
  }
  // tail: a tall rounded fin in blue with an orange chevron, and wide stabilisers
  const fin = new THREE.Shape(); fin.moveTo(0, 0); fin.lineTo(11, 0); fin.quadraticCurveTo(12, 9, 9.5, 16); fin.quadraticCurveTo(7.5, 18, 5.5, 16.5); fin.lineTo(0, 0);
  const fg = new THREE.ExtrudeGeometry(fin, { depth: 0.7, bevelEnabled: true, bevelSize: 0.2, bevelThickness: 0.2, bevelSegments: 2 }); fg.translate(0, 0, -0.35); fg.rotateY(-Math.PI / 2); M(fg, blue, 0, 2.6, 23);
  for (const s of [-1, 1]) { const ch = M(new THREE.BoxGeometry(0.12, 1.2, 5), orange, s * 0.5, 11, 30); ch.rotation.x = 0.6; const ch2 = M(new THREE.BoxGeometry(0.12, 1.2, 5), orange, s * 0.5, 11, 30); ch2.rotation.x = -0.6; ch2.position.y = 8.4; }
  const stab = new THREE.Shape(); stab.moveTo(0, -3); stab.lineTo(17, -1); stab.lineTo(17, 2); stab.lineTo(0, 4); stab.lineTo(-17, 2); stab.lineTo(-17, -1); stab.lineTo(0, -3);
  const sg = new THREE.ExtrudeGeometry(stab, { depth: 0.5, bevelEnabled: true, bevelSize: 0.15, bevelThickness: 0.15 }); sg.rotateX(Math.PI / 2); M(sg, alu, 0, 1.9, 29);
  // gun-turret-shaped observation blisters (decor only) and the flashing beacon
  M(new THREE.SphereGeometry(1.5, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), glass, 0, Rf - 0.4, -20);
  const beacon = M(new THREE.SphereGeometry(0.45, 8, 6), getMat(0xffffff, { emissive: 0xffffff, ei: 2 }), 0, Rf + 0.3, 2); g.userData.beacon = beacon;
  // the cabin: same layout the riders and cameras already know (floor, seats, rails, warm lights)
  const bus = new THREE.Group(); bus.position.set(0, -2.45, cabZ); ship.add(bus); g.userData.bus = bus;
  const L = 13, W = 3.6, P = (geo2, m, x, y, z) => M(geo2, m, x, y, z, bus);
  P(new THREE.BoxGeometry(6.4, 0.12, L + 2.4), getMat(0x4a4a52, { rough: 0.9 }), 0, 1.32, 0);
  for (let i = 0; i < 6; i++) for (const s of [-1, 1]) { P(new THREE.BoxGeometry(0.6, 0.5, 0.9), getMat(0x2f5a9a), s * (W / 2 + 0.6), 1.63, -L / 2 + 1.6 + i * 1.7); P(new THREE.BoxGeometry(0.12, 0.8, 0.9), getMat(0x2f5a9a), s * (W / 2 + 0.85), 2.05, -L / 2 + 1.6 + i * 1.7); }
  for (const s of [-1, 1]) { const rail = P(new THREE.CylinderGeometry(0.03, 0.03, L, 6), getMat(0xc8ccd0, { metal: 0.9, rough: 0.2 }), s * 0.7, 3.9, 0); rail.rotation.x = Math.PI / 2; }
  const lamp = new THREE.PointLight(0xffd8a0, 22, 18, 1.6); lamp.position.set(0, 4.5, 0); bus.add(lamp); g.userData.lamp = lamp;
  for (let i = 0; i < 4; i++) P(new THREE.BoxGeometry(0.6, 0.05, 1.4), getMat(0xfff2d8, { emissive: 0xffe8c0, ei: 1.2 }), 0, 5.6, -L / 2 + 2 + i * 3);
  // rear belly ramp (hinged at its front edge) — riders walk aft and drop out through it
  const ramp = new THREE.Group(); ramp.position.set(0, -Rf + 0.5, cabZ + cabL / 2); ship.add(ramp); M(new THREE.BoxGeometry(3.4, 0.25, 6), dark, 0, 0, 3, ramp); g.userData.ramp = ramp;
  g.userData.slots = []; for (let i = 0; i < 16; i++) { const row = Math.floor(i / 2), s = i % 2 ? 1 : -1; g.userData.slots.push({ p: new THREE.Vector3(s * 0.9 + rand(-0.1, 0.1), 1.38, -L / 2 + 1.6 + row * 1.45), yaw: s > 0 ? -Math.PI / 2 + rand(-0.6, 0.6) : Math.PI / 2 + rand(-0.6, 0.6) }); }
  g.userData.doorPos = new THREE.Vector3(0, 1.38, L / 2 + 0.6); g.userData.outPos = new THREE.Vector3(0, -3.5, L / 2 + 4.5);
  g.userData.ship = ship; g.userData.cables = []; g.userData.bomber = true; g.userData.door = null;
  g.traverse(o => { if (o.isMesh) { o.castShadow = false; o.receiveShadow = false; } });
  g.visible = false; scene.add(g); return g;
}
