// ============================================================================
// 03e-minis — four small boss locations dropped into open ground between the
// major POIs (each listed in POIS with `mini`, so they get their own flattened
// plot, a name on the map in orange and a boss). Built at design scale like
// every other location and doubled with the rest of the world.
//   Ironwatch Outpost (Commander Hale)  · Frostfang Keep (Ragnar)
//   Gloamwatch Ruins (Morrow)           · Mirefang Camp (Vexa)
// ============================================================================
const MINI_COL = '#ff9a32';
WORLD.miniSpots = {}; WORLD.miniFires = []; WORLD.miniWater = [];
// lower the terrain inside a rectangle (crypts, swamp channels); the terrain mesh is built later from the same field
function digRect(x0, z0, x1, z1, y) {
  const n = WORLD.n, r = WORLD.res, gh = WORLD.gh;
  for (let j = Math.max(0, Math.ceil((z0 + gh) / r)); j <= Math.min(n - 1, Math.floor((z1 + gh) / r)); j++)
    for (let i = Math.max(0, Math.ceil((x0 + gh) / r)); i <= Math.min(n - 1, Math.floor((x1 + gh) / r)); i++) WORLD.hf[j * n + i] = Math.min(WORLD.hf[j * n + i], y);
}
const mbox = (x, y, z, w, h, d, hex, o) => sbox(x, y, z, w, h, d, hex, Object.assign({ mat: 'stone' }, o));
const mcyl = (r0, r1, h, x, y, z, hex, o = {}) => sgeo(new THREE.CylinderGeometry(r0, r1, h, o.seg || 8), x, y, z, hex, o);
// steps from ground level `y0` up to `y1`, running along +x or +z from (x, z); each step is solid down to the ground
function steps(x, z, y0, y1, dir, width, hex, run = 0.6) {
  const n = Math.max(1, Math.round((y1 - y0) / 0.46)), rise = (y1 - y0) / n;
  for (let k = 0; k < n; k++) { const top = y0 + rise * (k + 1), along = (n - 1 - k) * run + run / 2, cx = dir === 'x' ? x + along : dir === '-x' ? x - along : x, cz = dir === 'z' ? z + along : dir === '-z' ? z - along : z, g = Math.min(y0, H(cx, cz)) - 0.3;
    mbox(cx, g, cz, dir.endsWith('x') ? run : width, top - g, dir.endsWith('x') ? width : run, hex, { mat: 'wood' }); }
  return n * run;
}
// a low perimeter barrier: segments along a straight line, skipping gaps
function barrier(x0, z0, x1, z1, y, gaps, make) {
  const L = Math.hypot(x1 - x0, z1 - z0), n = Math.round(L / 2);
  for (let i = 0; i < n; i++) { const t = (i + 0.5) / n, x = lerp(x0, x1, t), z = lerp(z0, z1, t); if (gaps.some(([gx, gz, gr]) => Math.hypot(x - gx, z - gz) < gr)) continue; make(x, z, x1 - x0 !== 0, L / n); }
}

Object.assign(GEN, {
  // --- IRONWATCH OUTPOST: a fortified military base on a grassy hill ------------------------------------------
  ironwatch(p) {
    const cx = p.x, cz = p.z, y = p.ph, S = 17, olive = 0x4e5a3c, olive2 = 0x5d6a48, char = 0x2e3230, tan = 0xa89870;
    claimFootprint(cx - S - 1, cz - S - 1, cx - S + 1, cz + S + 1); claimFootprint(cx + S - 1, cz - S - 1, cx + S + 1, cz + S + 1); claimFootprint(cx - S, cz - S - 1, cx + S, cz - S + 1); claimFootprint(cx - S, cz + S - 1, cx + S, cz + S + 1);
    // HESCO / sandbag perimeter with two gates
    const bag = (x, z, alongX, len) => { const g = H(x, z); mbox(x, g - 0.3, z, alongX ? len - 0.08 : 1.1, 1.45, alongX ? 1.1 : len - 0.08, tan, { mat: 'stone' });
      mcyl(0.34, 0.34, alongX ? len - 0.1 : 1.0, x, g + 1.2, z, 0x9a8a62, alongX ? { rz: Math.PI / 2, seg: 6 } : { rx: Math.PI / 2, seg: 6 });
      for (const s of [-1, 1]) mbox(x + (alongX ? s * (len / 2 - 0.05) : 0), g - 0.3, z + (alongX ? 0 : s * (len / 2 - 0.05)), alongX ? 0.06 : 1.16, 1.5, alongX ? 1.16 : 0.06, 0x6a6656, { collide: false }); };
    barrier(cx - S, cz - S, cx + S, cz - S, y, [], bag); barrier(cx - S, cz + S, cx + S, cz + S, y, [[cx, cz + S, 3]], bag);
    barrier(cx - S, cz - S, cx - S, cz + S, y, [], bag); barrier(cx + S, cz - S, cx + S, cz + S, y, [[cx + S, cz, 3]], bag);
    // zig-zag sandbag lines inside, as cover
    for (const [x0, z0, x1, z1] of [[-9, 2, -3, 2], [-3, 2, -3, 6], [3, -2, 9, -2], [9, -2, 9, 3], [-6, 11, 0, 11]]) barrier(cx + x0, cz + z0, cx + x1, cz + z1, y, [], bag);
    // command building and barracks
    house(cx - 9, cz - 8, 9, 7, 3.2, { mat: 'metal', hex: olive, roofHex: char, windows: true, chest: 1, doorSide: 2 });
    mbox(cx - 9, y + 3.25, cz - 8, 1.4, 0.5, 1.4, char, { collide: false }); mcyl(0.06, 0.06, 5, cx - 9.5, y + 5.8, cz - 8.5, 0x888888, { collide: false });
    mbox(cx - 7.5, y + 1.6, cz - 4.44, 0.9, 0.9, 0.06, 0xd8b440, { collide: false, emissive: 0x6a5010 }); // commander's insignia over the door
    house(cx + 8, cz + 9, 11, 5, 2.8, { mat: 'metal', hex: olive2, roofHex: 0x3e4636, windows: true, doorSide: 0 });
    // communications tower: four-legged lattice, a platform of olive containers and a mast with dishes
    { const tx = cx + 5, tz = cz - 8, hh = 16, a = 1.4;
      for (const [dx, dz] of [[-a, -a], [a, -a], [-a, a], [a, a]]) mbox(tx + dx, H(tx + dx, tz + dz) - 0.3, tz + dz, 0.22, hh + 0.3, 0.22, 0x7a7e78, { mat: 'metal' });
      for (let k = 0; k < 4; k++) { const yy = y + 2 + k * 3.8, L = Math.hypot(2 * a, 3.8), an = Math.atan2(3.8, 2 * a);
        for (const s of [-1, 1]) { sgeo(new THREE.BoxGeometry(L, 0.1, 0.1), tx, yy, tz + s * a, 0x7a7e78, { rz: an }); sgeo(new THREE.BoxGeometry(L, 0.1, 0.1), tx, yy, tz + s * a, 0x7a7e78, { rz: -an }); sgeo(new THREE.BoxGeometry(0.1, 0.1, L), tx + s * a, yy, tz, 0x7a7e78, { rx: an }); sgeo(new THREE.BoxGeometry(0.1, 0.1, L), tx + s * a, yy, tz, 0x7a7e78, { rx: -an }); } }
      mbox(tx, y + 8, tz, 4.2, 0.3, 4.2, 0x5a5e58, { mat: 'metal' }); mbox(tx - 0.4, y + 8.3, tz, 3.4, 1.8, 2.2, olive, { mat: 'metal' }); mbox(tx + 0.6, y + 10.1, tz + 0.3, 2.6, 1.6, 2.0, olive2, { mat: 'metal' });
      mcyl(0.08, 0.1, 10, tx, y + hh + 5, tz, 0xaaaaaa, { collide: false }); for (const [h, s] of [[y + 17, 1], [y + 19, -1]]) { mbox(tx + s * 0.5, h, tz, 0.5, 1.2, 0.12, 0xdddddd, { collide: false }); sgeo(new THREE.CylinderGeometry(0.5, 0.2, 0.25, 12), tx - s * 0.4, h + 0.6, tz + 0.3, 0xcccccc, { rx: Math.PI / 2 }); }
      sgeo(new THREE.SphereGeometry(0.18, 8, 6), tx, y + hh + 10.1, tz, 0xff2a2a, { emissive: 0xff2a2a, ei: 2 });
      mbox(tx + 2.4, y, tz + 2.6, 2.4, 1.2, 1.6, 0x3a3e3a, { mat: 'metal' }); /* generator */ }
    // two watchtowers on the corners with stairs, rails and a roof
    for (const [dx, dz, sd] of [[-13, 13, 'x'], [13, -13, '-x']]) {
      const tx = cx + dx, tz = cz + dz, ph = y + 4.5, a = 1.5;
      for (const [ax, az] of [[-a, -a], [a, -a], [-a, a], [a, a]]) { mbox(tx + ax, H(tx + ax, tz + az) - 0.3, tz + az, 0.24, ph - H(tx + ax, tz + az) + 0.3, 0.24, 0x6a5a40, { mat: 'wood' }); mbox(tx + ax, ph + 0.3, tz + az, 0.18, 2.4, 0.18, 0x6a5a40, { collide: false }); }
      mbox(tx, ph - 0.3, tz, 3.4, 0.3, 3.4, 0x7a6a4a, { mat: 'wood' }); mbox(tx, ph + 2.7, tz, 3.8, 0.25, 3.8, olive, { collide: false });
      for (const s of [-1, 1]) { mbox(tx, ph, tz + s * 1.65, 3.4, 1.0, 0.12, olive2, { mat: 'wood' }); if (!(sd === 'x' && s === 1) && !(sd === '-x' && s === -1)) mbox(tx + s * 1.65, ph, tz, 0.12, 1.0, 3.4, olive2, { mat: 'wood' }); }
      steps(tx + (sd === 'x' ? a + 0.2 : -a - 0.2), tz, H(tx, tz), ph, sd, 1.4, 0x6a5a40);
      WORLD.lootSpots.push(new THREE.Vector3(tx, ph + 0.4, tz));
    }
    // crates, a flag, floodlights
    for (const [dx, dz] of [[-13, -2], [-12, -3.6], [2, 13], [11, 1], [-2, -13]]) mbox(cx + dx, y, cz + dz, 1.3, 1.1, 1.3, olive, { mat: 'wood' });
    mcyl(0.07, 0.07, 9, cx - 3, y + 4.5, cz - 1, 0xcccccc, { collide: false }); mbox(cx - 2.1, y + 7.4, cz - 1, 1.8, 1.0, 0.04, 0x3e5a2e, { collide: false }); mbox(cx - 2.1, y + 7.75, cz - 0.97, 0.5, 0.3, 0.04, 0xd8b440, { collide: false });
    for (const [dx, dz] of [[-16, -16], [16, 16]]) { mcyl(0.08, 0.08, 5, cx + dx, y + 2.5, cz + dz, 0x555555, { collide: false }); mbox(cx + dx, y + 5, cz + dz, 0.8, 0.5, 0.4, 0x222222, { collide: false }); mbox(cx + dx, y + 5.05, cz + dz + 0.22, 0.65, 0.35, 0.02, 0xfff4c8, { collide: false, emissive: 0xfff4c8, ei: 1.5 }); }
    WORLD.chestSpots.push(new THREE.Vector3(cx + 11, y + 0.3, cz - 6)); lootAround(p, 7, 15);
    scatter('rock', cx, cz, p.r + 16, 8, 0.5, 1.1, p.r);
    WORLD.miniSpots.hale = new THREE.Vector3(cx + 1, y + 0.1, cz + 4);
  },
  // --- FROSTFANG KEEP: a palisade fort in the snowfields ---------------------------------------------------
  frostfang(p) {
    const cx = p.x, cz = p.z, y = p.ph, R = 17, log = 0x5a4128, tip = 0x3e2e1c, stone = 0x7a7a80;
    // the palisade: sharpened logs round a circle, open to the east, with round shields hung on the inside
    for (let k = 0, n = Math.round(2 * Math.PI * R / 0.74); k < n; k++) {
      const an = k / n * Math.PI * 2; if (Math.abs(Math.atan2(Math.sin(an), Math.cos(an))) < 0.2) continue;
      const x = cx + Math.cos(an) * R, z = cz + Math.sin(an) * R, g = H(x, z), h = 4 + Math.sin(k * 7.3) * 0.35;
      mcyl(0.34, 0.38, h, x, g - 0.3 + h / 2, z, k % 2 ? log : 0x4e3822, { collide: false, seg: 7 }); mcyl(0.0, 0.36, 0.8, x, g - 0.3 + h + 0.4, z, tip, { collide: false, seg: 7 });
      if (k % 9 === 4) { const sx = cx + Math.cos(an) * (R - 0.45), sz = cz + Math.sin(an) * (R - 0.45); sgeo(new THREE.CylinderGeometry(0.62, 0.62, 0.08, 14), sx, g + 2.4, sz, [0x8a2a22, 0x2a4a7a, 0xb08a2a][k % 3], { rz: Math.PI / 2, ry: -an }); sgeo(new THREE.SphereGeometry(0.15, 8, 6), cx + Math.cos(an) * (R - 0.55), g + 2.4, cz + Math.sin(an) * (R - 0.55), 0x9a9a9a, { metal: 0.7 }); }
    }
    for (let k = 0, n = 72; k < n; k++) { const a0 = k / n * Math.PI * 2, a1 = (k + 1) / n * Math.PI * 2, am = (a0 + a1) / 2; if (Math.abs(Math.atan2(Math.sin(am), Math.cos(am))) < 0.21) continue;
      const x0 = cx + Math.cos(a0) * R, z0 = cz + Math.sin(a0) * R, x1 = cx + Math.cos(a1) * R, z1 = cz + Math.sin(a1) * R, g = Math.min(H(x0, z0), H(x1, z1));
      boxCollider(Math.min(x0, x1) - 0.35, g - 0.5, Math.min(z0, z1) - 0.35, Math.max(x0, x1) + 0.35, g + 4.3, Math.max(z0, z1) + 0.35, null, { mat: 'wood', indestructible: true }); }
    // stone gate towers with braziers
    for (const s of [-1, 1]) { const an = s * 0.3, x = cx + Math.cos(an) * R, z = cz + Math.sin(an) * R, g = H(x, z);
      mcyl(2.0, 2.2, 7.5, x, g - 0.3 + 3.75, z, stone, { seg: 10, collide: false }); boxCollider(x - 1.8, g - 0.5, z - 1.8, x + 1.8, g + 7.2, z + 1.8, null, { mat: 'stone', indestructible: true });
      mcyl(2.15, 2.15, 0.35, x, g + 7.3, z, 0xf2f6fa, { seg: 10, collide: false }); for (let c = 0; c < 6; c++) { const ca = c / 6 * Math.PI * 2; mbox(x + Math.cos(ca) * 1.8, g + 7.2, z + Math.sin(ca) * 1.8, 0.7, 0.8, 0.7, stone, { collide: false }); }
      const bx = cx + Math.cos(an) * (R - 3.2), bz = cz + Math.sin(an) * (R - 3.2) + s * 0.6; mcyl(0.12, 0.12, 2.6, bx, H(bx, bz) + 1.3, bz, 0x3a2a1a); mcyl(0.55, 0.3, 0.5, bx, H(bx, bz) + 2.8, bz, 0x3a3a3a, { collide: false }); WORLD.miniFires.push(new THREE.Vector3(bx, H(bx, bz) + 3.1, bz)); sgeo(new THREE.ConeGeometry(0.4, 0.9, 7), bx, H(bx, bz) + 3.4, bz, 0xff8a2a, { emissive: 0xff7a1a, ei: 2.2 }); }
    // the longhouse, two huts
    house(cx - 4, cz, 13, 8, 3, { mat: 'wood', hex: 0x5a3e26, pitch: 3.8, pitchHex: 0x3a2c1e, chest: 1, doorSide: 0 });
    for (const s of [-1, 1]) for (const r of [-1, 1]) sgeo(new THREE.BoxGeometry(0.22, 3.2, 0.3), cx - 4 + s * 6.6, y + 6.3, cz + r * 0.7, 0x3a2a18, { rz: 0, rx: r * 0.55 }); // crossed gable beams
    house(cx + 3, cz - 9, 6, 6, 2.8, { mat: 'wood', hex: 0x6a4a2e, pitch: 2.6, pitchHex: 0x4a3a26, doorSide: 1 });
    house(cx + 3, cz + 9, 6, 6, 2.8, { mat: 'wood', hex: 0x6a4a2e, pitch: 2.6, pitchHex: 0x4a3a26, doorSide: 3 });
    // fire pit
    { const fx = cx + 8, fz = cz, g = H(fx, fz); for (let k = 0; k < 10; k++) { const a = k / 10 * Math.PI * 2; sgeo(new THREE.DodecahedronGeometry(0.42, 0), fx + Math.cos(a) * 1.4, g + 0.15, fz + Math.sin(a) * 1.4, 0x6a6a70); }
      for (const r of [0, 1.2, 2.2]) sgeo(new THREE.CylinderGeometry(0.16, 0.16, 2.0, 6), fx, g + 0.3, fz, 0x3a2614, { rz: Math.PI / 2, ry: r });
      sgeo(new THREE.ConeGeometry(0.75, 1.6, 8), fx, g + 1.0, fz, 0xff7a1a, { emissive: 0xff6a10, ei: 2.4 }); sgeo(new THREE.ConeGeometry(0.4, 1.1, 8), fx, g + 1.0, fz, 0xffd86a, { emissive: 0xffc040, ei: 2.6 });
      WORLD.miniFires.push(new THREE.Vector3(fx, g + 1.2, fz)); boxCollider(fx - 1.6, g - 0.3, fz - 1.6, fx + 1.6, g + 0.5, fz + 1.6, null, { mat: 'stone', indestructible: true }); }
    // weapon racks: axes and spears leaning on a frame
    for (const [dx, dz] of [[-4, 5.6], [-4, -5.6]]) { const x = cx + dx, z = cz + dz, g = H(x, z);
      for (const s of [-1, 1]) mcyl(0.08, 0.08, 1.8, x + s * 1.3, g + 0.9, z, 0x4a3420); mbox(x, g + 1.5, z, 2.8, 0.12, 0.12, 0x4a3420, { collide: false });
      for (let i = 0; i < 4; i++) { const ix = x - 0.9 + i * 0.6; sgeo(new THREE.CylinderGeometry(0.035, 0.035, 1.7, 5), ix, g + 0.85, z + 0.12, 0x6a4a2a, { rx: -0.2 }); if (i % 2) sgeo(new THREE.ConeGeometry(0.07, 0.3, 5), ix, g + 1.85, z + 0.3, 0xb8c0c8, { metal: 0.7, rx: -0.2 }); else mbox(ix + 0.12, g + 1.4, z + 0.25, 0.3, 0.35, 0.04, 0xb8c0c8, { collide: false, metal: 0.7 }); } }
    // banners and an antler totem by the gate
    for (const s of [-1, 1]) { const x = cx + 6, z = cz + s * 6.5; mcyl(0.08, 0.08, 6, x, H(x, z) + 3, z, 0x3a2a18, { collide: false }); mbox(x + 0.5, H(x, z) + 3.6, z, 1.0, 2.2, 0.05, s > 0 ? 0x8a1e1a : 0x1a1a1a, { collide: false }); }
    { const x = cx + R + 3, z = cz + 4, g = H(x, z); mcyl(0.12, 0.15, 3, x, g + 1.5, z, 0x5a4a34); for (const s of [-1, 1]) sgeo(new THREE.CylinderGeometry(0.04, 0.06, 1.0, 5), x + s * 0.4, g + 3.2, z, 0xe8e0d0, { rz: -s * 0.8 }); sgeo(new THREE.SphereGeometry(0.22, 8, 6), x, g + 3.05, z, 0xe8e0d0); }
    scatter('snowpine', cx, cz, p.r + 30, 16, 0.9, 1.3, R + 4); scatter('rock', cx, cz, p.r + 26, 6, 0.6, 1.2, R + 3);
    lootAround({ x: cx, z: cz }, 6, 12); WORLD.chestSpots.push(new THREE.Vector3(cx + 2, y + 0.3, cz + 13.5));
    claimFootprint(cx - R - 1.5, cz - R - 1.5, cx + R + 1.5, cz + R + 1.5);
    WORLD.miniSpots.ragnar = new THREE.Vector3(cx + 4, y + 0.1, cz + 3);
  },
  // --- GLOAMWATCH RUINS: an abandoned castle with a crypt under the courtyard ---------------------------------
  gloamwatch(p) {
    const cx = p.x, cz = p.z, y = p.ph, S = 14, st = 0x8a857a, st2 = 0x75716a, moss = 0x4f6a34;
    // crypt: dig a pit under the courtyard, wall it, roof it with flagstones and leave a stair hatch
    const fy = y - 3.4, roofY = y + 0.3;
    digRect(cx - 7, cz - 6, cx + 7, cz + 6, fy);
    for (const [x0, z0, x1, z1] of [[-3.9, -3.0, 3.9, -2.8], [-3.9, 2.8, 3.9, 3.0], [-3.9, -3.0, -3.7, 3.0], [3.7, -3.0, 3.9, 3.0]]) mbox(cx + (x0 + x1) / 2, fy - 0.5, cz + (z0 + z1) / 2, x1 - x0, roofY - fy + 0.5, z1 - z0, st2);
    for (const [x0, z0, x1, z1] of [[-8, -7, 8, -2.8], [-8, 2.8, 8, 7], [-8, -2.8, 1.2, 2.8], [3.6, -2.8, 8, 2.8]]) mbox(cx + (x0 + x1) / 2, y - 0.6, cz + (z0 + z1) / 2, x1 - x0, 0.9, z1 - z0, 0x9a9488);
    mbox(cx, fy - 0.3, cz, 7.4, 0.32, 5.6, 0x5a564e, { collide: false });
    { const n = 8, rise = (roofY - fy) / n, run = 5.6 / n; for (let k = 0; k < n; k++) { const top = roofY - rise * (k + 1); mbox(cx + 2.4, fy - 0.3, cz - 2.8 + run * (k + 0.5), 2.3, top - fy + 0.3, run, st2); } }
    for (const [dx, dz] of [[-2.6, -1.2], [-2.6, 1.2]]) { mbox(cx + dx, fy, cz + dz, 1.8, 0.8, 0.9, 0x6a665e); mbox(cx + dx, fy + 0.8, cz + dz, 1.9, 0.15, 1.0, 0x5a564e, { collide: false }); }
    mbox(cx - 0.4, fy, cz, 0.9, 1.0, 1.4, 0x4a4640); sgeo(new THREE.OctahedronGeometry(0.28, 0), cx - 0.4, fy + 1.35, cz, 0xffd86a, { emissive: 0xffb830, ei: 2 });
    for (const [dx, dz] of [[-3.5, -2.6], [-3.5, 2.6], [1, -2.6], [1, 2.6]]) sgeo(new THREE.CylinderGeometry(0.05, 0.05, 0.25, 6), cx + dx, fy + 0.15, cz + dz, 0xfff0c0, { emissive: 0xffd880, ei: 2 });
    WORLD.chestSpots.push(Object.assign(new THREE.Vector3(cx - 0.6, fy + 0.3, cz - 2.0), { hidden: true })); WORLD.lootSpots.push(new THREE.Vector3(cx - 2.6, fy + 0.4, cz), new THREE.Vector3(cx + 0.6, fy + 0.4, cz + 1.8));
    // courtyard flagstones around the crypt roof
    mbox(cx, y - 0.25, cz, 2 * S - 2, 0.3, 2 * S - 2, 0x8f8a80, { collide: false });
    // broken curtain walls, gate arch to the west
    const wall = (x, z, alongX, len) => { if (Math.abs(x - (cx - S)) < 0.1 && Math.abs(z - cz) < 3) return; const k = Math.abs(Math.sin(x * 3.1 + z * 1.7)); if (k > 0.82) return;
      const h = 2.2 + k * 3.8, g = H(x, z); envPiece(x, g - 0.3, z, alongX ? len - 0.05 : 1.3, h, alongX ? 1.3 : len - 0.05, 'stone', k > 0.5 ? st : st2, { hp: 520 });
      if (k > 0.35) mbox(x, g - 0.3 + h, z, alongX ? len * 0.7 : 1.35, 0.14, alongX ? 1.35 : len * 0.7, moss, { collide: false }); };
    barrier(cx - S, cz - S, cx + S, cz - S, y, [[cx + S - 2, cz - S, 4]], wall); barrier(cx - S, cz + S, cx + S, cz + S, y, [], wall);
    barrier(cx - S, cz - S, cx - S, cz + S, y, [[cx - S, cz, 2.6]], wall); barrier(cx + S, cz - S, cx + S, cz + S, y, [[cx + S, cz - S + 2, 4]], wall);
    for (const s of [-1, 1]) mbox(cx - S, H(cx - S, cz + s * 2.4) - 0.3, cz + s * 2.4, 1.6, 6.4, 1.6, st2);
    sgeo(new THREE.TorusGeometry(2.4, 0.7, 6, 12, Math.PI), cx - S, y + 6.0, cz, st, { ry: Math.PI / 2 }); boxCollider(cx - S - 0.8, y + 6.0, cz - 3.2, cx - S + 0.8, y + 8.2, cz + 3.2, null, { mat: 'stone', indestructible: true });
    // the old keep tower in the north-east corner, top broken off
    { const tx = cx + S - 3.5, tz = cz - S + 3.5, a = 3.2;
      for (const [dx, dz, w, d, h] of [[0, -a, 6.6, 1.2, 9], [0, a, 6.6, 1.2, 7.5], [-a, 0, 1.2, 6.6, 8.2], [a, 0, 1.2, 6.6, 10]]) { if (dz === a) { for (const s of [-1, 1]) mbox(tx + s * 2.2, y - 0.3, tz + a, 2.2, h, 1.2, st); mbox(tx, y + 3.2, tz + a, 2.2, h - 3.5, 1.2, st); } else mbox(tx + dx, y - 0.3, tz + dz, w, h, d, st); }
      for (let i = 0; i < 5; i++) mbox(tx - 2.6 + i * 1.3, y + 9.6 - (i % 2) * 1.2, tz - a, 0.9, 1.0, 1.2, st2, { collide: false });
      WORLD.chestSpots.push(new THREE.Vector3(tx + 1.4, y + 0.3, tz - 1.4)); WORLD.lootSpots.push(new THREE.Vector3(tx, y + 0.4, tz)); claimFootprint(tx - a - 1, tz - a - 1, tx + a + 1, tz + a + 1); }
    // ancient chamber and a collapsed one
    house(cx - 8, cz + 8, 7, 5.5, 3, { mat: 'stone', hex: 0x7a766c, doorSide: 0 });
    for (const [dx, dz, w, d, h] of [[6, 9.5, 5, 1, 3], [8.6, 7.5, 1, 4, 2.2], [3.6, 7, 1, 3, 1.4]]) envPiece(cx + dx, y - 0.3, cz + dz, w, h, d, 'stone', st2, { hp: 400 });
    // broken columns (some toppled)
    for (const [dx, dz, h] of [[-10, -9, 4.2], [-5, -9, 2.4], [5, 9.5, 3.4], [10, 1, 1.6], [-10.5, 1, 3.8]]) { mcyl(0.5, 0.55, h, cx + dx, y + h / 2 - 0.2, cz + dz, st, { seg: 10 }); boxCollider(cx + dx - 0.5, y - 0.3, cz + dz - 0.5, cx + dx + 0.5, y + h, cz + dz + 0.5, null, { mat: 'stone', indestructible: true }); }
    mcyl(0.5, 0.5, 4, cx + 9, y + 0.35, cz - 8, st, { seg: 10, rz: Math.PI / 2, ry: 0.5 });
    // ivy and the overgrown hillside
    for (let i = 0; i < 10; i++) { const a = rand(0, 6.28), d = rand(S + 2, S + 12), x = cx + Math.cos(a) * d, z = cz + Math.sin(a) * d; sgeo(new THREE.DodecahedronGeometry(rand(0.4, 1.1), 0), x, H(x, z), z, 0x8a8478); }
    scatter('oak', cx, cz, p.r + 26, 8, 0.8, 1.2, S + 5); scatter('rock', cx, cz, p.r + 20, 6, 0.5, 1.1, S + 3);
    lootAround({ x: cx, z: cz }, 5, 12);
    claimFootprint(cx - S + 1, cz - S + 1, cx + S - 1, cz + S - 1);
    WORLD.miniSpots.morrow = new THREE.Vector3(cx - 4, y + 0.1, cz - 10);
  },
  // --- MIREFANG CAMP: shacks on stilts over swamp channels ---------------------------------------------------
  mirefang(p) {
    const cx = p.x, cz = p.z, y = p.ph, deck = y + 2.4, plank = 0x6a5a40, rust = 0x7a5e44, wood = 0x5a4a34;
    // two crossing water channels (shallow enough to wade)
    for (const [x0, z0, x1, z1] of [[cx - 26, cz - 3.5, cx + 26, cz + 3.5], [cx + 2.5, cz - 26, cx + 9.5, cz + 26]]) { digRect(x0, z0, x1, z1, y - 1.1); WORLD.miniWater.push([x0 + 1, z0 + 1, x1 - 1, z1 - 1, y - 0.35]); }
    for (const [x0, z0, x1, z1, wy] of WORLD.miniWater) { const g = new THREE.PlaneGeometry(x1 - x0, z1 - z0); g.rotateX(-Math.PI / 2); sgeo(g, (x0 + x1) / 2, wy, (z0 + z1) / 2, 0x2e3a22, { opacity: 0.86, rough: 0.15 });
      for (let i = 0; i < 10; i++) { const lx = rand(x0, x1), lz = rand(z0, z1); sgeo(new THREE.CylinderGeometry(rand(0.25, 0.5), 0.3, 0.03, 8), lx, wy + 0.03, lz, 0x4e7a2e); } }
    // stilt shacks with rusty corrugated roofs
    const huts = [[-13, -13], [-13, 13], [18, -13]];
    for (const [dx, dz] of huts) { const x = cx + dx, z = cz + dz;
      house(x, z, 7, 6, 3.0, { mat: 'wood', hex: pick([0x6a5a42, 0x5e5038, 0x72604a]), pitch: 1.3, pitchHex: rust, y: deck, doorSide: 0 });
      for (const [ax, az] of [[-3, -2.6], [3, -2.6], [-3, 2.6], [3, 2.6], [0, -2.6], [0, 2.6]]) mbox(x + ax, H(x + ax, z + az) - 0.6, z + az, 0.3, deck - H(x + ax, z + az) - 0.05, 0.3, wood, { mat: 'wood' });
      envPiece(x, deck - 0.3, z + 4.2, 7, 0.3, 2.4, 'wood', plank, { hp: 220 });
      steps(x - 3.2, z + 4.2, H(x - 3.2, z + 4.2), deck, '-x', 1.3, plank, 0.55); }
    // boardwalks between the shacks (some under arched corrugated canopies) and out to the lookout
    const walk = (x0, z0, x1, z1, covered) => { const L = Math.hypot(x1 - x0, z1 - z0), alongX = Math.abs(x1 - x0) > Math.abs(z1 - z0), n = Math.ceil(L / 3);
      for (let i = 0; i < n; i++) { const t0 = i / n, t1 = (i + 1) / n, mx = lerp(x0, x1, (t0 + t1) / 2), mz = lerp(z0, z1, (t0 + t1) / 2), len = L / n + 0.05;
        envPiece(mx, deck - 0.3, mz, alongX ? len : 2.4, 0.3, alongX ? 2.4 : len, 'wood', i % 2 ? plank : 0x5e5038, { hp: 200 });
        for (const s of [-1, 1]) { const px = mx + (alongX ? 0 : s * 1.1), pz = mz + (alongX ? s * 1.1 : 0); mbox(px, H(px, pz) - 0.6, pz, 0.22, deck - H(px, pz) + 0.3, 0.22, wood, { mat: 'wood' }); mbox(px, deck, pz, alongX ? len : 0.08, 0.9, alongX ? 0.08 : len, wood, { collide: false }); }
        if (covered && i % 1 === 0) { sgeo(new THREE.CylinderGeometry(1.45, 1.45, len - 0.3, 10, 1, true, 0, Math.PI), mx, deck + 2.3, mz, rust, alongX ? { rz: Math.PI / 2, rx: 0, side: THREE.DoubleSide } : { rx: Math.PI / 2, ry: Math.PI / 2, side: THREE.DoubleSide });
          for (const s of [-1, 1]) mbox(mx + (alongX ? 0 : s * 1.35), deck, mz + (alongX ? s * 1.35 : 0), 0.12, 2.3, 0.12, wood, { collide: false }); } } };
    walk(cx - 13, cz - 8.6, cx - 13, cz + 9.4, true); walk(cx - 9.3, cz - 13, cx + 14.3, cz - 13, false); walk(cx - 9.3, cz + 13, cx + 15, cz + 13, true);
    // lookout platform
    { const tx = cx + 18, tz = cz + 13, top = y + 6.5, a = 1.8;
      for (const [ax, az] of [[-a, -a], [a, -a], [-a, a], [a, a]]) { mbox(tx + ax, H(tx + ax, tz + az) - 0.6, tz + az, 0.3, top - H(tx + ax, tz + az) + 0.6, 0.3, wood, { mat: 'wood' }); mbox(tx + ax, top, tz + az, 0.18, 2.4, 0.18, wood, { collide: false }); }
      mbox(tx, top - 0.3, tz, 4, 0.3, 4, plank, { mat: 'wood' }); sgeo(new THREE.ConeGeometry(3.2, 1.2, 4), tx, top + 2.9, tz, rust, { ry: Math.PI / 4 });
      for (const s of [-1, 1]) { mbox(tx, top, tz + s * 1.95, 4, 1.0, 0.12, wood, { mat: 'wood' }); mbox(tx + s * 1.95, top, tz, 0.12, 1.0, 4, wood, { mat: 'wood' }); }
      steps(tx - 2.2, tz - 0.4, deck, top, '-x', 1.2, plank, 0.5); mbox(tx - 4.8, deck - 0.3, tz - 0.4, 2.0, 0.3, 2.4, plank, { mat: 'wood' });
      WORLD.lootSpots.push(new THREE.Vector3(tx, top + 0.4, tz)); }
    // concealed supply containers in the reeds, crates under tarps
    WORLD.chestSpots.push(Object.assign(new THREE.Vector3(cx - 21, H(cx - 21, cz + 7) + 0.3, cz + 7), { hidden: true }), Object.assign(new THREE.Vector3(cx + 14, H(cx + 14, cz + 6) + 0.3, cz + 6), { hidden: true }));
    for (const [dx, dz] of [[-21, 7], [14, 6], [-4, 18], [20, -4]]) { for (let i = 0; i < 14; i++) { const x = cx + dx + rand(-2.2, 2.2), z = cz + dz + rand(-2.2, 2.2), h = rand(1.2, 2.4); sgeo(new THREE.ConeGeometry(0.08, h, 4), x, H(x, z) + h / 2, z, pick([0x6a7a3a, 0x8a8a4a, 0x5a6a2e])); } }
    for (const [dx, dz] of [[-4, 18], [20, -4]]) { mbox(cx + dx, H(cx + dx, cz + dz) - 0.1, cz + dz, 1.5, 1.0, 1.1, 0x5a4a30, { mat: 'wood' }); mbox(cx + dx, H(cx + dx, cz + dz) + 0.9, cz + dz, 1.7, 0.08, 1.3, 0x3e4a2e, { collide: false }); }
    for (const [dx, dz] of huts) WORLD.lootSpots.push(new THREE.Vector3(cx + dx + 1.5, deck + 0.4, cz + dz - 1), new THREE.Vector3(cx + dx, deck + 0.4, cz + dz + 4.2));
    // swamp trees and dead snags round the edge
    scatter('willow', cx, cz, p.r + 30, 12, 0.9, 1.3, p.r - 2); scatter('dead', cx, cz, p.r + 24, 6, 0.8, 1.2, p.r - 4);
    WORLD.miniSpots.vexa = new THREE.Vector3(cx - 4, y + 0.1, cz - 8);
  },
});

// --- the orange labels: world marker floating over each mini location -------------------------------------
const MINI_MARK = { list: [] };
function miniLabelTex(text) {
  const c = document.createElement('canvas'); c.width = 512; c.height = 96; const g = c.getContext('2d');
  g.font = 'italic 800 40px Barlow, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.lineWidth = 8; g.strokeStyle = 'rgba(20,10,0,.85)'; g.strokeText(text.toUpperCase(), 256, 48); g.fillStyle = MINI_COL; g.fillText(text.toUpperCase(), 256, 48);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
function buildMiniMarkers() {
  for (const m of MINI_MARK.list) scene.remove(m.s); MINI_MARK.list = [];
  for (const p of POIS) { if (!p.mini) continue;
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: miniLabelTex(p.name), transparent: true, depthTest: false, depthWrite: false, fog: false, sizeAttenuation: false }));
    s.scale.set(0.2, 0.0375, 1); s.renderOrder = 999; s.position.set(p.x, p.ph + 30, p.z); scene.add(s); MINI_MARK.list.push({ s, p }); }
}
function updateMiniMarkers() {
  const cp = camera.position, on = MATCH && PLAYER && PLAYER.state !== 'plane' && !MATCH.training;
  for (const m of MINI_MARK.list) { const d = Math.hypot(cp.x - m.p.x, cp.z - m.p.z), b = MINIS_BY_POI[m.p.name], alive = b && b.alive;
    m.s.visible = !!on && d > m.p.r * 1.2 && d < 1400; m.s.material.opacity = clamp((d - m.p.r * 1.2) / 60, 0, 1) * (alive ? 1 : 0.55); }
}
const MINIS_BY_POI = {};
