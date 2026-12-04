const BULLET_STRUCT = 1.7; // how hard bullets hit structures
// ============================================================================
// 05-combat — particles, tracers, debris, projectiles, hitscan, explosions,
// damage to players and to structures (with material-specific destruction).
// ============================================================================
const ACTORS = [];
const FX = {};
// ----- particles -----
(() => {
  const N = 7000, g = new THREE.BufferGeometry();
  const pos = new Float32Array(N * 3), col = new Float32Array(N * 3), size = new Float32Array(N), alpha = new Float32Array(N);
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.setAttribute('size', new THREE.BufferAttribute(size, 1)); g.setAttribute('alpha', new THREE.BufferAttribute(alpha, 1));
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: 'attribute float size; attribute float alpha; attribute vec3 color; varying vec3 vC; varying float vA; void main(){ vC=color; vA=alpha; vec4 mv=modelViewMatrix*vec4(position,1.); gl_PointSize = size*300./max(1.,-mv.z); gl_Position=projectionMatrix*mv; }',
    fragmentShader: 'varying vec3 vC; varying float vA; void main(){ vec2 c=gl_PointCoord-.5; float d=length(c); if(d>.5) discard; gl_FragColor=vec4(vC, vA*(1.-d*2.)); }',
  });
  const pts = new THREE.Points(g, mat); pts.frustumCulled = false; scene.add(pts);
  // second, non-additive system for dust/smoke/debris specks
  const g2 = g.clone(); const pos2 = new Float32Array(N * 3), col2 = new Float32Array(N * 3), size2 = new Float32Array(N), al2 = new Float32Array(N);
  g2.setAttribute('position', new THREE.BufferAttribute(pos2, 3)); g2.setAttribute('color', new THREE.BufferAttribute(col2, 3)); g2.setAttribute('size', new THREE.BufferAttribute(size2, 1)); g2.setAttribute('alpha', new THREE.BufferAttribute(al2, 1));
  const mat2 = mat.clone(); mat2.blending = THREE.NormalBlending; const pts2 = new THREE.Points(g2, mat2); pts2.frustumCulled = false; scene.add(pts2);
  const sys = [{ g, pos, col, size, alpha, p: [] , N}, { g: g2, pos: pos2, col: col2, size: size2, alpha: al2, p: [], N }];
  FX.emit = (x, y, z, o = {}) => {
    const s = sys[o.solid ? 1 : 0]; if (s.p.length >= N) s.p.shift();
    const c = o.col instanceof THREE.Color ? o.col : _fxc.set(o.col ?? 0xffaa33);
    const sp = o.speed ?? 4;
    s.p.push({ x, y, z, vx: (o.vx ?? 0) + rand(-sp, sp), vy: (o.vy ?? 0) + rand(-sp, sp) * (o.flat ? 0.2 : 1), vz: (o.vz ?? 0) + rand(-sp, sp), life: o.life ?? 0.6, max: o.life ?? 0.6, size: o.size ?? 0.4, grow: o.grow ?? 0, r: c.r, gg: c.g, b: c.b, grav: o.grav ?? 0, drag: o.drag ?? 1.5 });
  };
  FX.burst = (x, y, z, n, o) => { const q = GFXQ.q.particles; for (let i = 0; i < Math.ceil(n * q); i++) FX.emit(x, y, z, o); };
  FX.updateParticles = (dt) => {
    for (const s of sys) {
      let w = 0;
      for (let i = 0; i < s.p.length; i++) {
        const p = s.p[i]; p.life -= dt; if (p.life <= 0) continue;
        const dr = Math.exp(-p.drag * dt); p.vx *= dr; p.vy = p.vy * dr - p.grav * dt; p.vz *= dr;
        p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.size += p.grow * dt;
        s.p[w++] = p; const k = w - 1, a = p.life / p.max;
        s.pos[k * 3] = p.x; s.pos[k * 3 + 1] = p.y; s.pos[k * 3 + 2] = p.z; s.col[k * 3] = p.r; s.col[k * 3 + 1] = p.gg; s.col[k * 3 + 2] = p.b; s.size[k] = p.size; s.alpha[k] = Math.min(1, a * 1.6);
      }
      s.p.length = w; s.g.setDrawRange(0, w);
      for (const k of ['position', 'color', 'size', 'alpha']) s.g.attributes[k].needsUpdate = true;
    }
  };
})();
const _fxc = new THREE.Color();
// ----- tracers -----
(() => {
  const N = 300, g = new THREE.BufferGeometry(), pos = new Float32Array(N * 6), col = new Float32Array(N * 6);
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const lines = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
  lines.frustumCulled = false; scene.add(lines); const list = [];
  FX.tracer = (a, b, hex = 0xffe0a0, life = 0.07) => { if (list.length >= N) list.shift(); const c = new THREE.Color(hex); list.push({ a: a.clone(), b: b.clone(), life, max: life, c }); };
  FX.updateTracers = (dt) => {
    let w = 0;
    for (const t of list) { t.life -= dt; if (t.life <= 0) continue; list[w++] = t; const k = (w - 1) * 6, f = t.life / t.max;
      pos.set([t.a.x, t.a.y, t.a.z, t.b.x, t.b.y, t.b.z], k); col.set([t.c.r * f * 0.3, t.c.g * f * 0.3, t.c.b * f * 0.3, t.c.r * f, t.c.g * f, t.c.b * f], k); }
    list.length = w; g.setDrawRange(0, w * 2); g.attributes.position.needsUpdate = true; g.attributes.color.needsUpdate = true;
  };
})();
// ----- debris chunks (instanced) -----
(() => {
  const N = 160, im = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ roughness: 0.8, flatShading: true }), N);
  im.castShadow = true; im.instanceMatrix.setUsage(THREE.DynamicDrawUsage); im.frustumCulled = false; scene.add(im);
  const list = [], c = new THREE.Color(), m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), s = new THREE.Vector3(), p = new THREE.Vector3();
  for (let i = 0; i < N; i++) { im.setColorAt(i, c.set(0xffffff)); im.setMatrixAt(i, m.makeScale(0, 0, 0)); }
  let next = 0;
  FX.debris = (x, y, z, hex, n, sz = 0.35, spd = 6) => {
    for (let i = 0; i < n; i++) { const k = next++ % N; list[k] = { x: x + rand(-0.5, 0.5), y: y + rand(-0.5, 0.5), z: z + rand(-0.5, 0.5), vx: rand(-spd, spd), vy: rand(2, spd * 1.4), vz: rand(-spd, spd), rx: rand(0, 6), ry: rand(0, 6), s: sz * rand(0.5, 1.4), life: rand(1.2, 2.2) }; im.setColorAt(k, c.set(hex).multiplyScalar(rand(0.7, 1.1))); }
    im.instanceColor.needsUpdate = true;
  };
  FX.updateDebris = (dt) => {
    for (let k = 0; k < N; k++) { const d = list[k]; if (!d) continue;
      d.life -= dt; if (d.life <= 0) { im.setMatrixAt(k, m.makeScale(0, 0, 0)); list[k] = null; continue; }
      d.vy -= 22 * dt; d.x += d.vx * dt; d.y += d.vy * dt; d.z += d.vz * dt; d.rx += d.vx * dt; d.ry += d.vz * dt;
      const gy = H(d.x, d.z) + d.s / 2; if (d.y < gy) { d.y = gy; d.vy *= -0.3; d.vx *= 0.6; d.vz *= 0.6; }
      const sc = d.s * Math.min(1, d.life * 2); m.compose(p.set(d.x, d.y, d.z), q.setFromEuler(e.set(d.rx, d.ry, 0)), s.set(sc, sc, sc)); im.setMatrixAt(k, m); }
    im.instanceMatrix.needsUpdate = true;
  };
})();
// ----- shock rings / flashes -----
const RINGS = [];
function shockRing(pos, radius, hex, life = 0.6, thick = 1) {
  const m = new THREE.Mesh(geo('ringG', () => { const g = new THREE.RingGeometry(0.85, 1, 48); g.rotateX(-Math.PI / 2); return g; }), new THREE.MeshBasicMaterial({ color: hex, transparent: true, opacity: 0.9, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false }));
  m.position.copy(pos); m.position.y += 0.3; scene.add(m); RINGS.push({ m, r: radius, life, max: life });
}
function flashSphere(pos, radius, hex, life = 0.35) {
  const m = new THREE.Mesh(geo('flashS', () => new THREE.SphereGeometry(1, 16, 12)), new THREE.MeshBasicMaterial({ color: hex, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false }));
  m.position.copy(pos); scene.add(m); RINGS.push({ m, r: radius, life, max: life, sphere: true });
}
function updateRings(dt) {
  for (let i = RINGS.length - 1; i >= 0; i--) { const r = RINGS[i]; r.life -= dt; const f = 1 - r.life / r.max;
    if (r.life <= 0) { scene.remove(r.m); r.m.material.dispose(); RINGS.splice(i, 1); continue; }
    const s = r.r * (r.sphere ? 0.4 + f * 0.6 : f); r.m.scale.set(s, s, s); r.m.material.opacity = (1 - f) * 0.9; }
}
// ----- damage numbers -----
const DMGN = [];
function damageNumber(pos, n, kind) {
  if (!SET.data.game.damageNumbers) return;
  const el = document.createElement('div'); el.className = 'dn ' + (kind || ''); el.textContent = Math.round(n); $('#dmgNums').appendChild(el);
  DMGN.push({ el, pos: pos.clone().add(new THREE.Vector3(rand(-0.4, 0.4), 0.5, rand(-0.4, 0.4))), life: 0.8 });
}
const _proj = new THREE.Vector3();
function updateDamageNumbers(dt) {
  for (let i = DMGN.length - 1; i >= 0; i--) { const d = DMGN[i]; d.life -= dt; d.pos.y += dt * 1.6;
    if (d.life <= 0) { d.el.remove(); DMGN.splice(i, 1); continue; }
    _proj.copy(d.pos).project(camera); if (_proj.z > 1) { d.el.style.display = 'none'; continue; }
    d.el.style.display = ''; d.el.style.left = ((_proj.x + 1) / 2 * innerWidth) + 'px'; d.el.style.top = ((1 - _proj.y) / 2 * innerHeight) + 'px'; d.el.style.opacity = Math.min(1, d.life * 3); }
}

// ---------------------------------------------------------------------------
// Ray vs players
// ---------------------------------------------------------------------------
const _v1 = new THREE.Vector3(), _v2 = new THREE.Vector3(), _v3 = new THREE.Vector3();
function hitSpheres(a) { // [y offset, radius, isHead]
  if (a.state === 'downed') return [[0.35, 0.5, false], [0.6, 0.3, true]];
  if (a.state === 'vehicle') return [[0.9, 0.55, false], [1.5, 0.28, true]];
  if (a.crouch) return [[0.5, 0.45, false], [0.95, 0.42, false], [1.35, 0.27, true]];
  return [[0.5, 0.42, false], [1.0, 0.45, false], [1.45, 0.38, false], [1.86, 0.27, true]];
}
function raySphere(ox, oy, oz, dx, dy, dz, cx, cy, cz, r) {
  const lx = cx - ox, ly = cy - oy, lz = cz - oz, tca = lx * dx + ly * dy + lz * dz; if (tca < 0) return -1;
  const d2 = lx * lx + ly * ly + lz * lz - tca * tca; if (d2 > r * r) return -1; return tca - Math.sqrt(r * r - d2);
}
function rayActors(o, d, maxT, shooter, ignoreSet) {
  let best = maxT, hit = null, head = false;
  for (const a of ACTORS) {
    if (!a.alive || a === shooter || a.state === 'plane' || (ignoreSet && ignoreSet.has(a))) continue;
    if (shooter && a.team === shooter.team && shooter.team != null) continue;
    const px = a.pos.x - o.x, pz = a.pos.z - o.z; const along = px * d.x + pz * d.z;
    if (along < -2 || along > best + 2) continue;
    const perp2 = px * px + pz * pz - along * along / Math.max(1e-6, d.x * d.x + d.z * d.z); if (perp2 > 4) continue;
    for (const [oy, r, h] of hitSpheres(a)) { const t = raySphere(o.x, o.y, o.z, d.x, d.y, d.z, a.pos.x, a.pos.y + oy, a.pos.z, r); if (t >= 0 && t < best) { best = t; hit = a; head = h; } }
  }
  return hit ? { a: hit, t: best, head } : null;
}

// ---------------------------------------------------------------------------
// Firing
// ---------------------------------------------------------------------------
const _su = new THREE.Vector3(), _sv = new THREE.Vector3(), _UP = new THREE.Vector3(0, 1, 0);
function fireHitscan(shooter, item, origin, dir, spread, aimedHit, visFrom) {
  const w = WEAPONS[item.wid], dmg = weaponDamage(item) * exoticShotMult(shooter, item), pellets = w.pellets || 1, xHits = new Map(); let xEnd = null;
  let anyHit = false;
  for (let i = 0; i < pellets; i++) {
    const d = _v1.copy(dir);
    if (spread > 0) { // a point in a disc of radius `spread` across the line of fire
      _su.crossVectors(dir, Math.abs(dir.y) > 0.95 ? _v3.set(1, 0, 0) : _UP).normalize(); _sv.crossVectors(_su, dir).normalize();
      let ang, rr; if (pellets > 1) { const ring = i === 0 ? 0 : i % 2 ? 0.55 : 1; ang = i / pellets * Math.PI * 2 + rand(-0.25, 0.25); rr = ring * rand(0.8, 1.0); } else { ang = rand(0, Math.PI * 2); rr = Math.sqrt(Math.random()) * Math.random() ** 0.35; }
      d.addScaledVector(_su, Math.cos(ang) * rr * spread).addScaledVector(_sv, Math.sin(ang) * rr * spread).normalize(); }
    if (aimedHit === false && i === 0) { /* bot deliberate miss already encoded in dir */ }
    const range = w.range;
    const panes = [], wh = raycastWorld(origin, d, range, { skip: c => c.ref && c.ref.owner === shooter && c.ref.building, panes });
    const ah = rayActors(origin, d, wh ? wh.t : range, shooter); if (panes.length) shatterPanes(panes, ah ? ah.t : wh ? wh.t : range, shooter);
    const an = ANIMALS.length ? rayAnimals(origin, d, ah ? ah.t : wh ? wh.t : range) : null;
    if (an) { hurtAnimal(an.an, dmg, shooter); FX.tracer(_v3.copy(origin).addScaledVector(d, 0.6), _v2.copy(origin).addScaledVector(d, an.t), 0xffe0a0); continue; }
    const endT = ah ? ah.t : wh ? wh.t : range;
    const end = _v2.copy(origin).addScaledVector(d, endT);
    if (i < 3) FX.tracer(visFrom ? _v3.copy(visFrom) : _v3.copy(origin).addScaledVector(d, 0.6), end, w.beam ? 0x6af0ff : w.tracer || w.tint || 0xffe0a0, w.beam ? 0.12 : 0.07);
    const fall = clamp(1 - Math.max(0, endT - range * 0.5) / (range * 0.5) * 0.4, 0.6, 1);
    if (ah) {
      anyHit = true; xHits.set(ah.a, (xHits.get(ah.a) || 0) + 1); xEnd = end.clone(); const head = ah.head; const amt = dmg * fall * (head ? w.head : 1);
      damageActor(ah.a, amt, shooter, { head, weapon: w.name, slow: w.slow, kind: 'bullet', from: origin });
      FX.burst(end.x, end.y, end.z, 4, { col: 0xff4040, speed: 3, life: 0.3, size: 0.25, solid: true });
    } else if (wh) {
      FX.burst(end.x, end.y, end.z, 5, { col: wh.c ? MAT_COLORS[wh.c.mat] || 0xcccccc : 0x8a7a5a, speed: 3, life: 0.4, size: 0.3, solid: true, grav: 9 });
      if (wh.c && wh.c.ref) damageRef(wh.c.ref, dmg * (w.structMult || 1) * BULLET_STRUCT * (w.cat === 'shotgun' ? 0.75 : 1) * (wh.c.ref.tower ? TOWER_BULLET : 1), shooter, false, end); // bullets chew through walls, floors and buildings
    }
  }
  exoticAfterShot(shooter, item, xHits, xEnd || origin.clone().addScaledVector(dir, 20)); return anyHit;
}
const PROJ = [];
const TOWER_BULLET = 0.12; // a skyscraper's frame shrugs off gunfire: bullets break its windows, explosives bring storeys down
const PROJ_LOOK = {
  void: { col: 0x2a0a4a, size: 0.55, trail: 0x8a4aff, glow: 0xb07aff },
  tempest: { col: 0xc8f8ff, size: 0.4, trail: 0x3af0ff, glow: 0x3af0ff },
  rocket: { col: 0xffd0a0, size: 0.22, trail: 0x999999, glow: 0xff8a3a, solid: true },
  gear: { col: 0x3aff8a, size: 0.5, trail: 0x3aff8a, glow: 0x3aff8a, gear: true },
  pulse: { col: 0x8af0ff, size: 0.45, trail: 0x4ad0ff, glow: 0x4ad0ff },
  bolt: { col: 0xd0d0d0, size: 0.12, trail: 0xffffff, glow: 0xffffff },
  grenade: { col: 0x6a6a3a, size: 0.25, trail: 0x777777, glow: 0xffaa33, solid: true },
  pumpkin: { col: 0xff8c1a, size: 0.35, trail: 0xff6a00, glow: 0xff6a00 },
  hexbolt: { col: 0x9b4dff, size: 0.14, trail: 0x9b4dff, glow: 0x9b4dff },
  star: { col: 0xffe07a, size: 0.16, trail: 0xffe07a, glow: 0xffe07a },
  snow: { col: 0xffffff, size: 0.35, trail: 0xdff6ff, glow: 0xbfefff },
  ember: { col: 0xffb040, size: 0.45, trail: 0xff5a10, glow: 0xff6a1a },
  stone: { col: 0x6a6a5a, size: 0.5, trail: 0xb0a080, glow: 0x7fd65a, rock: true },
  wind: { col: 0xe8fbff, size: 0.5, trail: 0xbff6ff, glow: 0xbff6ff, crescent: true },
  water: { col: 0x3ab0ff, size: 0.5, trail: 0x6ad0ff, glow: 0x2fa8ff },
  wraith: { col: 0x8a3dff, size: 0.45, trail: 0x5a1a9a, glow: 0xb07aff },
  frost: { col: 0xdff6ff, size: 0.42, trail: 0xffffff, glow: 0x9ff3ff, crystal: true },
  spark: { col: 0xf2f6ff, size: 0.3, trail: 0x9fb8ff, glow: 0xb08aff, streak: true },
  blast_fire: { col: 0xffa030, size: 0.9, trail: 0xff4a10, glow: 0xff6a1a },
  blast_air: { col: 0xffffff, size: 0.5, trail: 0xbff6ff, glow: 0xbff6ff },
  blast_aurora: { col: 0xbff4ff, size: 0.55, trail: 0xffffff, glow: 0x9ff3ff, crystal: true },
  grasp: { col: 0x6a2dbf, size: 0.6, trail: 0x9b4dff, glow: 0x9b4dff },
};
function projMesh(kind, size) {
  const L = PROJ_LOOK[kind] || PROJ_LOOK.pulse;
  let g;
  if (L.rock) g = geo('pRock', () => new THREE.DodecahedronGeometry(1, 0));
  else if (L.crystal) g = geo('pCrystal', () => { const q = new THREE.OctahedronGeometry(1, 0); q.scale(0.6, 0.6, 1.6); return q; });
  else if (L.streak) g = geo('pStreak', () => { const q = new THREE.CylinderGeometry(0.25, 0.25, 6, 6); q.rotateX(Math.PI / 2); return q; });
  else if (L.crescent) g = geo('pCres', () => { const q = new THREE.TorusGeometry(1, 0.18, 6, 16, Math.PI); q.rotateX(Math.PI / 2); return q; });
  else if (L.gear) g = geo('pGear', () => { const q = gearGeo(1, 10, 0.32, 'p').clone(); q.rotateZ(Math.PI / 2); return q; });
  else g = geo('pSph', () => new THREE.SphereGeometry(1, 12, 10));
  const m = new THREE.Mesh(g, L.gear ? getMat(0x2a8a50, { metal: 0.7, rough: 0.3, emissive: 0x3aff8a, ei: 0.5 }) : L.rock ? getMat(L.col, { flat: true, emissive: L.glow, ei: 0.25 }) : new THREE.MeshBasicMaterial({ color: L.col }));
  m.scale.setScalar(size || L.size); scene.add(m); return m;
}
function spawnProjectile(o) { // {owner, pos, vel, grav, dmg, aoe, struct, kind, knock, slow, burn, elem, life, pierce, root, onHit}
  o.mesh = projMesh(o.kind, o.size); o.mesh.position.copy(o.pos); o.life = o.life ?? 4; o.hitSet = new Set(); o.prev = o.pos.clone(); PROJ.push(o); return o;
}
function updateProjectiles(dt) {
  for (let i = PROJ.length - 1; i >= 0; i--) {
    const p = PROJ[i]; p.life -= dt;
    p.prev.copy(p.pos); p.vel.y -= (p.grav || 0) * dt; p.pos.addScaledVector(p.vel, dt);
    const seg = _v1.subVectors(p.pos, p.prev), len = seg.length(); seg.divideScalar(len || 1);
    p.mesh.position.copy(p.pos); p.mesh.lookAt(_v3.copy(p.pos).add(p.vel)); if (p.kind === 'water' || p.kind === 'wraith') p.mesh.rotation.z += dt * 10;
    const L = PROJ_LOOK[p.kind] || PROJ_LOOK.pulse;
    FX.emit(p.pos.x, p.pos.y, p.pos.z, { col: L.trail, speed: 0.6, life: 0.35, size: (p.size || L.size) * 1.2, solid: !!L.solid, grow: 0.5 });
    if (p.kind === 'ember' || p.kind === 'blast_fire') FX.emit(p.pos.x, p.pos.y, p.pos.z, { col: 0xffd060, speed: 1.5, life: 0.5, size: 0.15, vy: 1 });
    let done = p.life <= 0;
    const panes = [], wh = raycastWorld(p.prev, seg, len, { skip: c => c.ref && c.ref.owner === p.owner && c.ref.building && p.age < 0.15, panes });
    const ah = rayActors(p.prev, seg, wh ? wh.t : len, p.owner, p.hitSet); if (panes.length) shatterPanes(panes, ah ? ah.t : wh ? wh.t : len, p.owner);
    p.age = (p.age || 0) + dt;
    if (ah) {
      const hp = _v2.copy(p.prev).addScaledVector(seg, ah.t);
      if (p.root) ah.a.rootT = Math.max(ah.a.rootT || 0, p.root);
      damageActor(ah.a, p.dmg * (ah.head && p.headMult ? p.headMult : 1), p.owner, { head: ah.head, weapon: p.name, elem: p.elem, kind: 'proj', slow: p.slow, burn: p.burn, knock: p.knock ? _v3.copy(seg).multiplyScalar(p.knock) : null, from: p.prev });
      sparkChain(p, ah.a);
      if (p.pierce) p.hitSet.add(ah.a); else { p.pos.copy(hp); done = true; }
      if (p.item) exoticImpact(p, hp);
      if (p.aoe && !p.pierce) explode(hp, p.aoe, p.dmg * 0.5, p.owner, { struct: p.struct, knock: p.knock, elem: p.elem, slow: p.slow, burn: p.burn, col: L.glow, skip: ah.a, name: p.name });
    } else if (wh) {
      const hp = _v2.copy(p.prev).addScaledVector(seg, Math.max(0, wh.t - 0.05)); p.pos.copy(hp); done = true; if (p.item) exoticImpact(p, hp);
      if (wh.c && wh.c.ref && !p.aoe) damageRef(wh.c.ref, (p.struct ? p.dmg * p.struct : p.dmg) * (wh.c.ref.tower ? TOWER_BULLET : 1), p.owner, false, hp);
      if (p.aoe) explode(hp, p.aoe, p.dmg, p.owner, { struct: p.struct, knock: p.knock, elem: p.elem, slow: p.slow, burn: p.burn, col: L.glow, name: p.name });
      else FX.burst(hp.x, hp.y, hp.z, 10, { col: L.trail, speed: 4, life: 0.5, size: 0.35 });
    }
    if (done) { if (p.life <= 0 && p.aoe) explode(p.pos, p.aoe, p.dmg, p.owner, { struct: p.struct, knock: p.knock, elem: p.elem, col: L.glow, name: p.name }); p.onEnd && p.onEnd(p); scene.remove(p.mesh); if (p.mesh.material.isMeshBasicMaterial) p.mesh.material.dispose(); PROJ.splice(i, 1); }
  }
}
function explode(pos, radius, dmg, src, o = {}) {
  const col = o.col ?? 0xff8a3a;
  FX.burst(pos.x, pos.y, pos.z, 40, { col, speed: radius * 1.6, life: 0.7, size: 0.9, grow: 1 });
  FX.burst(pos.x, pos.y, pos.z, radius > 12 ? 6 : 18, { col: radius > 12 ? 0x9a9a9a : 0x5a5a5a, speed: radius, life: 1.2, size: 1.2, grow: 1.2, solid: true, drag: 2 });
  flashSphere(pos, radius, col, 0.35); shockRing(pos, radius * 1.2, col, 0.5); AUDIO.boom(pos, clamp(radius / 6, 0.6, 2));
  if (PLAYER && PLAYER.alive && SET.data.acc.shake) addShake(clamp(1 - PLAYER.pos.distanceTo(pos) / (radius * 5), 0, 1) * 0.6);
  // players
  for (const a of ACTORS) {
    if (!a.alive || a === o.skip || a.state === 'plane') continue;
    const d = _v1.set(a.pos.x - pos.x, a.pos.y + actorK(a) - pos.y, a.pos.z - pos.z), dl = Math.max(0, d.length() - 0.42 * (actorK(a) - 1)); if (dl > radius) continue;
    if (src && a.team === src.team && a !== src) continue;
    if (a === src && !o.selfHit) continue;
    // walls between the blast and the target absorb it
    const dir = _v2.copy(d).divideScalar(dl || 1); const wh = raycastWorld(pos, dir, dl, { noTerrain: true });
    if (wh && wh.c && wh.c.ref && wh.t < dl - 0.6) continue;
    const f = 1 - (dl / radius) * 0.55;
    damageActor(a, dmg * f, src, { weapon: o.name, elem: o.elem, kind: 'aoe', slow: o.slow, burn: o.burn, knock: o.knock ? _v3.copy(dir).multiplyScalar(o.knock * f).setY(Math.max(4, o.knock * 0.5)) : null, lift: o.lift, from: pos });
  }
  // structures
  if (o.struct) {
    const list = queryColliders(pos.x - radius, pos.z - radius, pos.x + radius, pos.z + radius, _qc).slice();
    const near = new Map(); // one hit per structure piece (a tower floor has many colliders), from its nearest part
    for (const c of list) {
      if (!c.ref) continue; const cx = (c.x0 + c.x1) / 2, cy = (c.y0 + c.y1) / 2, cz = (c.z0 + c.z1) / 2;
      const dl = Math.hypot(cx - pos.x, (cy - pos.y) * 0.7, cz - pos.z); if (dl > radius + 1.5) continue;
      if (!near.has(c.ref) || near.get(c.ref) > dl) near.set(c.ref, dl);
    }
    for (const [ref, dl] of near) damageRef(ref, o.struct * (1 - clamp(dl / (radius + 1.5), 0, 1) * 0.5), src, false, null);
  }
}

// ---------------------------------------------------------------------------
// Damage to players
// ---------------------------------------------------------------------------
function damageActor(t, amount, src, info = {}) {
  if (!t.alive || amount <= 0 || t.invuln > 0) return 0;
  if (NET.live && !NET.applying && !netOwns(t)) { if (src && src !== t && src.team === t.team && t.team != null) return 0; return netRemoteHit(t, amount, src, info); } // online: the owner applies it
  if (src && src !== t && src.team === t.team && t.team != null) return 0;
  if (MATCH && MATCH.phase !== 'live' && !MATCH.training) return 0;
  if (MATCH && MATCH.training && MATCH.immortal && t === PLAYER) { if (src && src !== t) hurtFlash(Math.min(amount, 20) * 0.3); return 0; } // Playground: immortal
  amount = elementalDefense(t, amount, src, info); amount = wardAbsorb(t, amount); if (t.voltar) amount = voltarDefense(t, amount); if (t.dmgLog) t.dmgLog.push({ t: MATCH.time, n: amount }); if (amount <= 0) return 0;
  amount = Math.round(amount);
  let dealt = 0;
  if (t.state === 'downed') { t.downHp -= amount; dealt = amount; if (t.downHp <= 0) eliminate(t, src, info); }
  else {
    const sh = Math.min(t.shield, amount); t.shield -= sh; const rest = amount - sh; const hp = Math.min(t.hp, rest); t.hp -= hp; dealt = sh + hp;
    if (sh > 0 && t.shield <= 0 && src === PLAYER) AUDIO.shieldBreak();
    if (src === PLAYER || t === PLAYER) { /* feedback below */ }
    if (src === PLAYER && t !== PLAYER) { damageNumber(_v1.copy(t.pos).setY(t.pos.y + 1.9 * actorK(t)), amount, info.head ? 'hd' : sh > rest ? 'sh' : ''); hitMarker(info.head); }
    if (t === PLAYER) { hurtFlash(amount); if (SET.data.pad.vibration) padRumble(0.3, 120); }
    if (t.hp <= 0) {
      if (MATCH && MATCH.mode.team > 1 && t.state !== 'vehicle' && MATCH.teamAliveCount(t.team, t) > 0 && !t.isBoss && !t.dummy) downActor(t, src);
      else if (t.dummy) { t.hp = 0; MATCH.dummyDown(t, src); }
      else eliminate(t, src, info);
    }
  }
  if (src && src !== t) { src.stats.damage += dealt; t.stats.taken += dealt; if (!t.isBot || !src.isBot) { } }
  t.lastHit = { by: src, t: MATCH ? MATCH.time : 0, from: info.from ? info.from.clone() : null };
  if (info.slow) { t.slowT = 2; t.slowAmt = Math.max(t.slowAmt || 0, info.slow); }
  if (info.burn) { t.burnT = 3; t.burnDps = info.burn; t.burnSrc = src; }
  if (info.knock && t.state !== 'vehicle') { t.vel.add(info.knock); t.onGround = false; t.knockT = 0.4; }
  if (info.lift) { t.vel.y = Math.max(t.vel.y, info.lift); t.onGround = false; t.knockT = 0.6; }
  if (t.isBot) botOnDamaged(t, src);
  return dealt;
}
function downActor(t, src) {
  t.state = 'downed'; t.hp = 0; t.shield = 0; t.downHp = 100; t.downBy = src; t.reviveT = 0; netOnDown(t, src);
  if (t.vehicle) exitVehicle(t);
  feed(`${nameTag(src)} knocked ${nameTag(t)}`, src === PLAYER || t === PLAYER);
  if (t === PLAYER) announce('KNOCKED DOWN', 'A teammate can revive you — hold on!');
}
function revive(t) { if (netOnRevive(t)) return; t.state = 'ground'; t.hp = 30; t.shield = 0; t.downHp = 0; feed(`${nameTag(t)} was revived`, t === PLAYER); }
function eliminate(t, src, info = {}) {
  if (!t.alive) return;
  if (NET.live && !NET.applying && !netOwns(t)) return; // online: only the owner eliminates; everyone else hears it
  netOnElim(t, src, info);
  if (MATCH.killLog) MATCH.killLog.push({ v: t.name, by: src ? src.name : null, kind: info.kind || '', w: info.weapon || '', t: Math.round(MATCH.time), hpb: t.hp, bs: src && src.bot ? src.bot.state + (src.bot.target === t ? '>T' : '') + (src.bot.alertT > 0 ? ' alert' : '') : '' });
  t.alive = false; t.hp = 0; t.shield = 0; t.state = 'dead'; t.deathT = MATCH.time; t.placement = MATCH.aliveCount() + 1;
  if (t.vehicle) exitVehicle(t);
  const how = info.weapon ? ` <span class="muted">(${esc(info.weapon)})</span>` : '';
  if (src && src !== t) {
    exoticOnElim(src, info); src.stats.elims++; if (t.isBot) src.stats.botElims++; else src.stats.humanElims++;
    if (src.element) { src.superCharge = Math.min(CONFIG.superElims, src.superCharge + 1); if (src === PLAYER && src.superCharge === CONFIG.superElims && src.superCd <= 0) announce('ELEMENTAL SUPREMACY READY!', `Press ${keyName('super')} to unleash ${ELEMENTS[src.element.id].super.name}`, 3); }
    if (t.isBoss) { src.stats.bosses++; }
    feed(`${nameTag(src)} eliminated ${nameTag(t)}${how}`, src === PLAYER || t === PLAYER);
  } else feed(`${nameTag(t)} was eliminated${info.kind === 'storm' ? ' by the storm' : info.kind === 'fall' ? ' by a fall' : ''}`, t === PLAYER);
  if (!(MATCH.training && t === PLAYER) && !(NET.live && NET.applying)) dropAll(t); // online: the owner's drops arrive as pickups // in the Playground you keep your kit and respawn
  if (t.isBoss) bossDefeated(t, src);
  MATCH.onEliminated(t, src);
}
function nameTag(a) { if (!a) return 'The storm'; return `<b>${esc(a.name)}</b>${a.isBot ? '<span class="botTag">BOT</span>' : ''}`; }
function healActor(a, hp, hpCap, sh, shCap) {
  let gained = 0;
  if (hp) { const n = Math.max(0, Math.min(hp, (hpCap ?? 100) - a.hp)); a.hp += n; gained += n; }
  if (sh) { const n = Math.max(0, Math.min(sh, (shCap ?? 100) - a.shield)); a.shield += n; gained += n; }
  a.stats.healed += gained; return gained;
}

// ---------------------------------------------------------------------------
// Damage to structures (environment, player builds, trees & rocks)
// ---------------------------------------------------------------------------
function damageRef(ref, dmg, src, harvest, at) {
  if (!ref || !ref.alive || dmg <= 0) return;
  if (ref.indestructible) return;
  netOnPieceDamage(ref, dmg, src);
  ref.hp -= dmg;
  if (ref.vehicle) { if (pos0(ref)) FX.burst(ref.pos.x, ref.pos.y + 1, ref.pos.z, 4, { col: 0xffd070, speed: 4, life: 0.3, size: 0.2 }); if (ref.hp <= 0) destroyVehicle(ref, src); return; }
  const pos = at || ref.pos || (ref.mesh ? ref.mesh.position : null);
  if (harvest && src && pos) {
    const per = CONFIG.harvest.perHit[ref.mat === 'glass' ? 'stone' : ref.mat === 'ice' ? 'stone' : ref.mat] || 5;
    if (!ref.building && ref.mat !== 'glass') { const m = ref.mat === 'ice' ? 'stone' : ref.mat; src.mats[m] = Math.min(999, src.mats[m] + per); src.stats.mats += per; if (src === PLAYER) toastMat(m, per); }
    AUDIO.harvest(ref.mat, pos);
  }
  if (pos) { if (ref.building && ref.mat === 'metal') FX.burst(pos.x, pos.y, pos.z, 7, { col: pick([0xffe08a, 0xffffff]), speed: 6, life: 0.25, size: 0.1, grav: 12 }); else if (ref.building && ref.mat === 'stone') { FX.burst(pos.x, pos.y, pos.z, 5, { col: 0xb04a32, speed: 3, life: 0.6, size: 0.3, solid: true, grav: 12 }); FX.burst(pos.x, pos.y, pos.z, 3, { col: 0xd8ccb8, speed: 1, life: 0.8, size: 0.6, grow: 1.4, drag: 3 }); } else FX.burst(pos.x, pos.y, pos.z, 5, { col: ref.building && ref.mat === 'wood' ? 0xb07a40 : MAT_COLORS[ref.mat] || 0xaaaaaa, speed: 3, life: 0.5, size: ref.building ? 0.22 : 0.3, solid: true, grav: 10 }); }
  if (ref.prop) { if (ref.hp <= 0) destroyProp(ref, src); else wobbleProp(ref); return; }
  if (ref.mesh && !ref.door) { const r = ref.hp / ref.maxHp; const base = ref.hex ?? MAT_COLORS[ref.mat]; ref.mesh.material = surfaceMat(new THREE.Color(base).multiplyScalar(r > 0.6 ? 1 : r > 0.3 ? 0.8 : 0.62).getHex(), ref.surf || SURF_OF[ref.mat] || 'plain'); if (ref.building) { ref.hitT = 0.15; } }
  if (ref.hp <= 0) destroyPiece(ref, src);
}
function pos0(r) { return !!r.pos; }
function wobbleProp(p) { p.wob = 0.35; WOBBLE.add(p); }
function destroyProp(p, src) {
  p.alive = false; removeCollider(p.collider); hideProp(p);
  FX.debris(p.x, p.y + 2, p.z, PROP_KINDS[p.kind].rock ? 0x8a8a84 : 0x6a4a2a, 10, 0.5); AUDIO.break(p.mat, p.pos);
  if (src) src.stats.destroyed++;
}
const COLLAPSING = [];
function finishCollapse(c, i) { const o = c.o; (o.parent || scene).remove(o); o.rotation.copy(c.r0); o.position.y = c.y0; o.scale.copy(c.s0); if (o.isMesh && o.parent !== null) { } if (o.isMesh) { o.matrixAutoUpdate = false; o.updateMatrix(); } if (c.deco) { WORLD.dynRoot.remove(c.deco); c.deco.position.copy(c.dp); c.deco.rotation.copy(c.dr); } COLLAPSING.splice(i, 1); }
function updateCollapses(dt) {
  for (let i = COLLAPSING.length - 1; i >= 0; i--) {
    const c = COLLAPSING[i]; c.t += dt; const f = c.t / 0.55, o = c.o;
    if (!o.matrixAutoUpdate) o.matrixAutoUpdate = true;
    o.rotation[c.ax] = c.dir * f * f * 0.9; o.position.y = c.y0 - f * f * 2.2; o.scale.set(c.s0.x * (1 - f * 0.35), c.s0.y * (1 - f * 0.5), c.s0.z * (1 - f * 0.35));
    if (c.deco) { c.deco.position.y -= dt * f * 6; c.deco.rotation[c.ax] += dt * c.dir * 1.5; }
    if (f >= 1) finishCollapse(c, i);
  }
}
function destroyPiece(p, src, silent) {
  if (!p.alive) return; p.alive = false; removeCollider(p.collider); if (p.extraCols) p.extraCols.forEach(removeCollider); if (p.pane) { paneBroken(p); return; } if (p.tower) towerFloorDestroyed(p);
  const pos = p.mesh ? p.mesh.getWorldPosition(new THREE.Vector3()) : p.pos;
  // the solid part is gone at once (gameplay); the model tips, sinks and crumbles for a moment
  const vis = p.pivot || p.mesh;
  if (vis && !silent && vis.parent) COLLAPSING.push({ o: vis, t: 0, ax: Math.random() < 0.5 ? 'x' : 'z', dir: Math.random() < 0.5 ? -1 : 1, y0: vis.position.y, s0: vis.scale.clone(), r0: vis.rotation.clone(), deco: p.deco || null, dp: p.deco ? p.deco.position.clone() : null, dr: p.deco ? p.deco.rotation.clone() : null });
  else if (vis) (vis.parent || scene).remove(vis);
  if (p.deco && (silent || !vis)) WORLD.dynRoot.remove(p.deco);
  WORLD.pieces.delete(p.id);
  if (!silent) {
    const col = p.hex ?? MAT_COLORS[p.mat];
    FX.debris(pos.x, pos.y, pos.z, col, p.mat === 'glass' ? 6 : 12, p.mat === 'glass' ? 0.2 : 0.45);
    if (p.mat === 'wood') FX.burst(pos.x, pos.y, pos.z, 16, { col: 0xc89a5a, speed: 5, life: 0.8, size: 0.25, solid: true, grav: 12 });
    if (p.mat === 'stone') FX.burst(pos.x, pos.y, pos.z, 22, { col: 0x9a9a92, speed: 4, life: 1.4, size: 1.1, grow: 1, solid: true, drag: 2 });
    if (p.mat === 'metal') FX.burst(pos.x, pos.y, pos.z, 20, { col: 0xffd070, speed: 8, life: 0.5, size: 0.18, grav: 15 });
    if (p.mat === 'ice') FX.burst(pos.x, pos.y, pos.z, 20, { col: 0xdff6ff, speed: 6, life: 0.7, size: 0.25, grav: 12 });
    AUDIO.break(p.mat, pos);
  }
  if (src) src.stats.destroyed++;
  if (p.group && p.group.roof && p.group.roof.alive) { const alive = p.group.parts.filter(q => q.alive && q !== p.group.roof).length; if (alive <= p.group.walls * 0.35) setTimeout(() => destroyPiece(p.group.roof, null), 250); }
  if (p.building) BUILD.onDestroyed(p);
}
