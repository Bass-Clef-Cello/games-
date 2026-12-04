// ============================================================================
// 11c-bomber — the Vanguard: a four-engine, high-wing transport that carries
// everyone across the map. Livery follows the Outlands: Breakpoint key art:
// charcoal and olive camouflage slashed with lime-green and violet stripes,
// glowing lime wingtip lights, violet engine glows and the Breakpoint crest on
// a tall swept fin. Riders stand in a lit cabin amidships (seen through a dark
// window band) and leave by the rear ramp under the upswept tail. It keeps the
// Skybus interface (userData.bus = the cabin, slots, doorPos, outPos, props,
// beacon, lamp, ramp), so cameras, riders and the jump work unchanged.
// ============================================================================
function bomberCamoTex(seed, w = 1024, h = 512, opt = {}) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'), R = mulberry32(seed);
  const e = document.createElement('canvas'); e.width = w; e.height = h; const ge = e.getContext('2d'); ge.fillStyle = '#000'; ge.fillRect(0, 0, w, h);
  g.fillStyle = '#1b1e21'; g.fillRect(0, 0, w, h);
  const blob = (col, n, s) => { for (let i = 0; i < n; i++) { const x = R() * w, y = R() * h, r = s * (0.5 + R()); g.fillStyle = col; g.beginPath(); for (let k = 0; k < 7; k++) { const a = k / 7 * Math.PI * 2, rr = r * (0.55 + R() * 0.6); g.lineTo(x + Math.cos(a) * rr * 1.6, y + Math.sin(a) * rr); } g.closePath(); g.fill(); } };
  blob('#2c3226', 16, 70); blob('#3a4429', 10, 56); blob('#24282c', 14, 48);
  // angular lime and violet slashes (the Breakpoint stripes)
  const slash = (col, glow, n, wd) => { for (let i = 0; i < n; i++) { const x = R() * w, y = R() * h, len = 160 + R() * 260, ang = -0.7 + R() * 0.25, t = wd * (0.6 + R() * 0.8); const pts = [[0, 0], [len, 0], [len - t * 1.6, t], [-t * 0.6, t]]; const draw = (gg, cc) => { gg.save(); gg.translate(x, y); gg.rotate(ang); gg.fillStyle = cc; gg.beginPath(); pts.forEach(([px, py]) => gg.lineTo(px, py)); gg.closePath(); gg.fill(); gg.restore(); }; draw(g, col); if (glow) draw(ge, glow); } };
  slash('#4a1d9e', '#1a0640', opt.violet ?? 4, 30); slash('#6b2fe0', '#24085a', 2, 16); slash('#86e61a', '#2a5206', opt.lime ?? 3, 22);
  // panel lines and rivets
  g.strokeStyle = 'rgba(0,0,0,.45)'; g.lineWidth = 2; for (let x = 0; x < w; x += 64) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke(); } for (let y = 0; y < h; y += 96) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); }
  g.fillStyle = 'rgba(255,255,255,.07)'; for (let x = 6; x < w; x += 64) for (let y = 4; y < h; y += 12) g.fillRect(x, y, 2, 2);
  const t = new THREE.CanvasTexture(c), te = new THREE.CanvasTexture(e); for (const q of [t, te]) { q.wrapS = q.wrapT = THREE.RepeatWrapping; q.anisotropy = 4; } t.colorSpace = te.colorSpace = THREE.SRGBColorSpace;
  return { t, te };
}
function bomberCrestTex() { // the Breakpoint crest: a jagged crown over a broken "M", in lime
  const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d');
  g.translate(128, 128); g.lineJoin = 'miter';
  const crown = [[-92, 60], [-104, -40], [-62, -4], [-40, -86], [-14, -20], [0, -100], [14, -20], [40, -86], [62, -4], [104, -40], [92, 60], [50, 84], [0, 40], [-50, 84]];
  g.fillStyle = '#9dff2a'; g.shadowColor = '#9dff2a'; g.shadowBlur = 16; g.beginPath(); crown.forEach(([x, y]) => g.lineTo(x, y)); g.closePath(); g.fill();
  g.shadowBlur = 0; g.fillStyle = '#16191c'; g.beginPath(); [[-60, 50], [-62, -6], [-28, 30], [0, -30], [28, 30], [62, -6], [60, 50], [36, 66], [26, 30], [0, 10], [-26, 30], [-36, 66]].forEach(([x, y]) => g.lineTo(x, y)); g.closePath(); g.fill();
  g.fillStyle = '#7a3dff'; g.beginPath(); [[-8, 36], [0, 18], [8, 36], [0, 58]].forEach(([x, y]) => g.lineTo(x, y)); g.closePath(); g.fill();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
function buildBomber() {
  const g = new THREE.Group(), ship = new THREE.Group(); g.add(ship);
  const camo = bomberCamoTex(7), camoW = bomberCamoTex(19, 1024, 512, { lime: 4, violet: 5 });
  const skin = (tex, rx = 1, ry = 1) => { const t = tex.t.clone(), te = tex.te.clone(); t.needsUpdate = te.needsUpdate = true; t.repeat.set(rx, ry); te.repeat.set(rx, ry); return new THREE.MeshStandardMaterial({ map: t, emissiveMap: te, emissive: 0xffffff, emissiveIntensity: 0.35, metalness: 0.4, roughness: 0.6 }); };
  const body = skin(camo, 1, 1); body.side = THREE.DoubleSide; const wingM = skin(camoW, 1 / 26, 1 / 14), tailM = skin(camo, 1 / 18, 1 / 18);
  const dark = getMat(0x16191c, { metal: 0.6, rough: 0.45 }), steel = getMat(0x3a4048, { metal: 0.8, rough: 0.35 }), violet = getMat(0x5a22c8, { emissive: 0x5a22c8, ei: 0.25 }), lime = getMat(0x9dff2a, { emissive: 0x9dff2a, ei: 2.2 }), vglow = getMat(0xa070ff, { emissive: 0x9a5cff, ei: 2.2 });
  const M = (geo2, m, x = 0, y = 0, z = 0, parent = ship) => { const o = new THREE.Mesh(geo2, m); o.position.set(x, y, z); parent.add(o); return o; };
  const Rf = 4.6, axisZ = q => { q.rotateX(Math.PI / 2); return q; }, sq = 1.06; // slightly tall, boxy-round section
  // fuselage: forward section, the cabin section (dark window band so riders still show), and an upswept tail
  const fwd = M(axisZ(new THREE.CylinderGeometry(Rf, Rf, 26, 40, 1, true)), body, 0, 0, -15); fwd.scale.y = sq;
  const a = Math.acos(1.6 / Rf), bb = Math.acos(0.4 / Rf), cabZ = 6, cabL = 16;
  const sideOf = (t0, tl, mat) => { const o = new THREE.Mesh(axisZ(new THREE.CylinderGeometry(Rf, Rf, cabL, 40, 1, true, t0, tl)), mat); o.position.z = cabZ; o.scale.y = sq; ship.add(o); return o; };
  sideOf(Math.PI - a, 2 * a, body); sideOf(-bb, 2 * bb, body); sideOf(-Math.PI / 2 - 0.4, 0.8, body);
  const glass = new THREE.MeshStandardMaterial({ color: 0x6a4ab0, transparent: true, opacity: 0.3, roughness: 0.05, metalness: 0.5, depthWrite: false, side: THREE.DoubleSide });
  for (const [t0, tl] of [[bb, Math.PI - a - bb], [Math.PI + a, Math.PI - a - bb]]) { const o = sideOf(t0, tl, glass); o.renderOrder = 6; }
  for (let i = 0; i <= 8; i++) for (const s of [-1, 1]) M(new THREE.BoxGeometry(0.25, 2.1, 0.3), dark, s * (Rf - 0.05), 0.6, -2 + i * 2);
  M(axisZ(new THREE.CylinderGeometry(Rf, Rf, 4, 40, 1, true)), body, 0, 0, -6.5).scale.y = sq; // join under the wing
  const tail = new THREE.CylinderGeometry(1.0, Rf, 22, 32, 6, true); tail.rotateX(Math.PI / 2); { const P = tail.attributes.position; for (let i = 0; i < P.count; i++) { const z = P.getZ(i), f = (z + 11) / 22; P.setY(i, P.getY(i) * sq + f * f * 2.6); } tail.computeVertexNormals(); }
  M(tail, body, 0, 0, 25);
  M(new THREE.SphereGeometry(1.05, 14, 10), body, 0, 2.6, 36.2);
  // blunt nose and stepped cockpit
  const nose = M(new THREE.SphereGeometry(Rf, 32, 18, 0, Math.PI * 2, 0, Math.PI / 2), body, 0, 0, -28); nose.rotation.x = -Math.PI / 2; nose.scale.set(1, 0.72, sq);
  M(new THREE.SphereGeometry(0.9, 12, 8), dark, 0, -0.6, -31.2).scale.set(1.3, 0.8, 0.6); // radome tip
  const cockpitG = new THREE.MeshStandardMaterial({ color: 0x120d22, roughness: 0.05, metalness: 0.9, emissive: 0x2a1060, emissiveIntensity: 0.4 });
  for (const [x, w, rot] of [[-1.15, 1.9, 0.25], [1.15, 1.9, -0.25], [-2.9, 1.5, 0.9], [2.9, 1.5, -0.9]]) { const p = M(new THREE.BoxGeometry(w, 1.0, 0.12), cockpitG, x, 2.3, -29.6 + Math.abs(x) * 0.45); p.rotation.set(-0.55, rot, 0); }
  for (const s of [-1, 1]) { const w2 = M(new THREE.BoxGeometry(0.1, 0.7, 1.2), cockpitG, s * 3.9, 2.0, -26.5); w2.rotation.y = s * 0.12; }
  // side sponsons (landing-gear fairings) with violet trim, and the wheels
  for (const s of [-1, 1]) { const sp = M(new THREE.BoxGeometry(1.8, 2.6, 14), body, s * (Rf - 0.2), -3.4, 2); sp.geometry.translate(0, 0, 0); M(new THREE.BoxGeometry(0.1, 0.5, 12), violet, s * (Rf + 0.72), -3.0, 2);
    for (const z of [-1.5, 4]) M(new THREE.CylinderGeometry(0.75, 0.75, 0.6, 16), dark, s * (Rf - 0.4), -4.9, z).rotation.z = Math.PI / 2; }
  M(new THREE.CylinderGeometry(0.55, 0.55, 0.5, 14), dark, 0, -4.6, -24).rotation.z = Math.PI / 2; M(new THREE.BoxGeometry(0.25, 1.4, 0.25), steel, 0, -3.9, -24);
  // high wing on top of the fuselage, tapered, with lime wingtip lights
  const ws = new THREE.Shape(); ws.moveTo(0, -5.2); ws.lineTo(52, -2.4); ws.lineTo(53.5, -1.2); ws.lineTo(53.5, 1.4); ws.lineTo(52, 2.0); ws.lineTo(0, 4.2); ws.lineTo(-52, 2.0); ws.lineTo(-53.5, 1.4); ws.lineTo(-53.5, -1.2); ws.lineTo(-52, -2.4); ws.lineTo(0, -5.2);
  const wg = new THREE.ExtrudeGeometry(ws, { depth: 1.4, bevelEnabled: true, bevelSize: 0.3, bevelThickness: 0.3, bevelSegments: 2 }); wg.rotateX(Math.PI / 2);
  M(wg, wingM, 0, Rf * sq + 1.1, -7);
  M(new THREE.BoxGeometry(7, 1.3, 9.5), body, 0, Rf * sq - 0.1, -7); // wing root fairing
  for (const s of [-1, 1]) { M(new THREE.SphereGeometry(0.8, 12, 8), lime, s * 54, Rf * sq + 0.4, -7.5); M(new THREE.BoxGeometry(0.4, 0.25, 2.6), lime, s * 53.6, Rf * sq + 0.25, -6.2); }
  g.userData.props = [];
  for (const x of [-35, -16, 16, 35]) {
    const ny = Rf * sq - 0.6, nac = M(axisZ(new THREE.CylinderGeometry(1.7, 1.4, 12, 20)), body, x, ny, -11.5);
    M(axisZ(new THREE.CylinderGeometry(1.95, 1.75, 3.2, 24)), dark, x, ny, -17.6); M(axisZ(new THREE.TorusGeometry(1.92, 0.12, 6, 28)), violet, x, ny, -16.1);
    M(new THREE.SphereGeometry(0.35, 8, 6), vglow, x, ny - 1.5, -12); M(new THREE.BoxGeometry(0.6, 0.6, 1.6), dark, x, ny + 1.4, -9).rotation.x = 0.2;
    const hub = new THREE.Group(); hub.position.set(x, ny, -19.4); ship.add(hub); g.userData.props.push(hub);
    M(new THREE.ConeGeometry(0.85, 1.9, 16), dark, 0, 0, -0.6, hub).rotation.x = -Math.PI / 2;
    for (let k = 0; k < 6; k++) { const bl = M(new THREE.BoxGeometry(0.55, 6.6, 0.16), dark, 0, 0, 0, hub); bl.geometry.translate(0, 3.3, 0); bl.rotation.z = k / 6 * Math.PI * 2; bl.rotation.y = 0.3; }
  }
  // tall swept fin with the crest, swept stabilisers, and the beacon on top
  const fin = new THREE.Shape(); fin.moveTo(-2, 0); fin.lineTo(13, 0); fin.lineTo(14.5, 15.5); fin.lineTo(10.2, 16.5); fin.lineTo(-2, 0);
  const fg = new THREE.ExtrudeGeometry(fin, { depth: 0.8, bevelEnabled: true, bevelSize: 0.2, bevelThickness: 0.2, bevelSegments: 2 }); fg.translate(0, 0, -0.4); fg.rotateY(-Math.PI / 2);
  M(fg, tailM, 0, 3.6, 20.5);
  const crest = new THREE.MeshBasicMaterial({ map: bomberCrestTex(), transparent: true, depthWrite: false, toneMapped: false });
  for (const s of [-1, 1]) { const q = M(new THREE.PlaneGeometry(6.4, 6.4), crest, s * 0.66, 11.2, 29.5); q.rotation.y = s * Math.PI / 2; }
  { const q = M(new THREE.PlaneGeometry(7.5, 7.5), crest, 0, Rf * sq + 1.48, -7.2); q.rotation.x = -Math.PI / 2; q.rotation.z = Math.PI; } // crest on top of the wing root
  for (const s of [-1, 1]) { const st = new THREE.Shape(); st.moveTo(0, -2.5); st.lineTo(15, 2.6); st.lineTo(15.5, 5.2); st.lineTo(0, 4.6); st.lineTo(0, -2.5);
    const sg = new THREE.ExtrudeGeometry(st, { depth: 0.45, bevelEnabled: true, bevelSize: 0.12, bevelThickness: 0.12 }); sg.rotateX(Math.PI / 2); if (s < 0) sg.scale(-1, 1, 1); M(sg, tailM, 0, 3.2, 28.5); }
  const beacon = M(new THREE.SphereGeometry(0.5, 10, 8), getMat(0x9dff2a, { emissive: 0x9dff2a, ei: 2 }), 0, 20.4, 34.6); g.userData.beacon = beacon;
  M(new THREE.SphereGeometry(0.3, 8, 6), vglow, 0, Rf * sq + 1.1, 3); M(new THREE.SphereGeometry(0.3, 8, 6), vglow, 0, -Rf * sq - 0.2, -8);
  // the cabin: same layout the riders and cameras already know (floor, seats, rails, warm lights)
  const bus = new THREE.Group(); bus.position.set(0, -2.45, cabZ); ship.add(bus); g.userData.bus = bus;
  const L = 13, W = 3.6, P = (geo2, m, x, y, z) => M(geo2, m, x, y, z, bus);
  P(new THREE.BoxGeometry(6.4, 0.12, L + 2.4), getMat(0x3a3a42, { rough: 0.9 }), 0, 1.32, 0);
  for (let i = 0; i < 6; i++) for (const s of [-1, 1]) { P(new THREE.BoxGeometry(0.6, 0.5, 0.9), getMat(0x4a2a8a), s * (W / 2 + 0.6), 1.63, -L / 2 + 1.6 + i * 1.7); P(new THREE.BoxGeometry(0.12, 0.8, 0.9), getMat(0x4a2a8a), s * (W / 2 + 0.85), 2.05, -L / 2 + 1.6 + i * 1.7); }
  for (const s of [-1, 1]) { const rail = P(new THREE.CylinderGeometry(0.03, 0.03, L, 6), getMat(0xc8ccd0, { metal: 0.9, rough: 0.2 }), s * 0.7, 3.9, 0); rail.rotation.x = Math.PI / 2; }
  const lamp = new THREE.PointLight(0xe0d0ff, 22, 18, 1.6); lamp.position.set(0, 4.5, 0); bus.add(lamp); g.userData.lamp = lamp;
  for (let i = 0; i < 4; i++) P(new THREE.BoxGeometry(0.6, 0.05, 1.4), getMat(0xf2ecff, { emissive: 0xe8dcff, ei: 1.2 }), 0, 5.6, -L / 2 + 2 + i * 3);
  for (const s of [-1, 1]) P(new THREE.BoxGeometry(0.05, 0.08, L), lime, s * 3.1, 1.4, 0); // lime floor strips
  // rear ramp under the upswept tail (hinged at its front edge) — riders walk aft and drop out through it
  const ramp = new THREE.Group(); ramp.position.set(0, -Rf + 0.5, cabZ + cabL / 2); ship.add(ramp); M(new THREE.BoxGeometry(3.4, 0.25, 6), dark, 0, 0, 3, ramp); M(new THREE.BoxGeometry(3.2, 0.05, 0.3), lime, 0, 0.15, 5.8, ramp); g.userData.ramp = ramp;
  g.userData.slots = []; for (let i = 0; i < 16; i++) { const row = Math.floor(i / 2), s = i % 2 ? 1 : -1; g.userData.slots.push({ p: new THREE.Vector3(s * 0.9 + rand(-0.1, 0.1), 1.38, -L / 2 + 1.6 + row * 1.45), yaw: s > 0 ? -Math.PI / 2 + rand(-0.6, 0.6) : Math.PI / 2 + rand(-0.6, 0.6) }); }
  g.userData.doorPos = new THREE.Vector3(0, 1.38, L / 2 + 0.6); g.userData.outPos = new THREE.Vector3(0, -3.5, L / 2 + 4.5);
  g.userData.ship = ship; g.userData.cables = []; g.userData.bomber = true; g.userData.door = null;
  g.traverse(o => { if (o.isMesh) { o.castShadow = false; o.receiveShadow = false; } });
  g.visible = false; scene.add(g); return g;
}
