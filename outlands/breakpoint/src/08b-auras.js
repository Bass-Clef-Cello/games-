// ============================================================================
// 08b-auras — elemental powers as forces around the body, not things in the hand.
//   Fire       flames licking along the forearms and shoulders, embers, heat
//   Water      rings of flowing water orbiting the chest, floating droplets;
//              Tidal Barrier wraps the wielder in a rotating sphere of water
//   Air        wind spirals climbing the legs and torso, air trails
//   Earth      stone fragments orbiting the body, dust at the feet
//   Electricity arcs crawling over the body and between the hands
// Plus the new ability types: Tidal Barrier (absorbs damage), Wind Burst (a
// gust and a dash), Chain Lightning, Static Field and Voltaic Dash, a cast pose
// for every ability, and distinct sounds per element.
// ============================================================================
const AURA_U = { uTime: ART.uTime };
function flameMaterial(c1, c2) {
  return new THREE.ShaderMaterial({
    uniforms: { uTime: ART.uTime, uA: { value: new THREE.Color(c1) }, uB: { value: new THREE.Color(c2) }, uK: { value: 1 } },
    vertexShader: `uniform float uTime; varying vec2 vU; varying float vN; void main() { vU = uv; vec3 p = position; float n = sin(p.y * 18.0 - uTime * 14.0 + position.x * 30.0) * 0.5 + sin(p.y * 31.0 - uTime * 21.0) * 0.3; p.xz *= 1.0 + n * 0.35 * uv.y; p.x += sin(uTime * 9.0 + p.y * 12.0) * 0.03 * uv.y; vN = n; gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0); }`,
    fragmentShader: `uniform vec3 uA; uniform vec3 uB; uniform float uK; varying vec2 vU; varying float vN; void main() { float a = (1.0 - vU.y) * (0.75 + vN * 0.25); vec3 c = mix(uA, uB, vU.y + vN * 0.2); gl_FragColor = vec4(c * 1.15, clamp(a, 0.0, 1.0) * uK); }`,
    transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
  });
}
function streamMaterial(hex, speed = 2, add = true, alpha = 0.7) { // flowing stripes along a ring or ribbon
  return new THREE.ShaderMaterial({
    uniforms: { uTime: ART.uTime, uC: { value: new THREE.Color(hex) }, uK: { value: 1 }, uS: { value: speed }, uA: { value: alpha } },
    vertexShader: `varying vec2 vU; void main() { vU = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `uniform float uTime; uniform vec3 uC; uniform float uK; uniform float uS; uniform float uA; varying vec2 vU; void main() { float s = sin(vU.x * 40.0 - uTime * uS * 6.0) * 0.5 + 0.5; float e = sin(vU.y * 3.14159); float a = (0.35 + s * 0.65) * e * uA * uK; gl_FragColor = vec4(mix(uC, vec3(1.0), s * 0.45), a); }`,
    transparent: true, blending: add ? THREE.AdditiveBlending : THREE.NormalBlending, depthWrite: false, side: THREE.DoubleSide,
  });
}
function bubbleMaterial(hex) { // the Tidal Barrier: a fresnel shell of moving water
  return new THREE.ShaderMaterial({
    uniforms: { uTime: ART.uTime, uC: { value: new THREE.Color(hex) }, uK: { value: 1 }, uHit: { value: 0 } },
    vertexShader: `uniform float uTime; varying vec3 vN; varying vec3 vV; varying vec3 vP; void main() { vec3 p = position; p += normal * sin(position.y * 9.0 + uTime * 5.0 + position.x * 7.0) * 0.03; vP = position; vec4 mv = modelViewMatrix * vec4(p, 1.0); vN = normalize(normalMatrix * normal); vV = -mv.xyz; gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `uniform float uTime; uniform vec3 uC; uniform float uK; uniform float uHit; varying vec3 vN; varying vec3 vV; varying vec3 vP; void main() { float f = pow(1.0 - abs(dot(normalize(vN), normalize(vV))), 2.2); float flow = sin(atan(vP.z, vP.x) * 8.0 + vP.y * 6.0 - uTime * 4.0) * 0.5 + 0.5; float a = (0.12 + f * 0.75 + flow * 0.12) * uK + uHit * 0.5; gl_FragColor = vec4(mix(uC, vec3(0.85, 0.97, 1.0), f * 0.6 + flow * 0.2 + uHit), clamp(a, 0.0, 0.95)); }`,
    transparent: true, depthWrite: false, side: THREE.DoubleSide,
  });
}
const AURA_MATS = {};
const auraMat = (k, f) => AURA_MATS[k] || (AURA_MATS[k] = f());
function buildAura(a, id) {
  const R = a.rig, g = { id, parts: [], spin: [], arcs: null, rocks: [], k: 0 }, add = (m, parent, spin) => { m.renderOrder = 4; parent.add(m); g.parts.push(m); if (spin) g.spin.push([m, spin]); return m; };
  const flame = () => geo('auraFlame', () => { const q = new THREE.ConeGeometry(0.09, 0.42, 8, 4, true); q.translate(0, 0.21, 0); return q; });
  if (id === 'fire') {
    const fm = auraMat('fire', () => flameMaterial(0xffa030, 0xd81a00));
    for (const A of R.arms) { for (const y of [-0.06, -0.15, -0.24]) { const f = add(new THREE.Mesh(flame(), fm), A.el); f.position.set(rand(-0.02, 0.02), y, rand(-0.02, 0.02)); f.rotation.set(Math.PI + rand(-0.3, 0.3), rand(0, 6), rand(-0.3, 0.3)); f.scale.setScalar(rand(0.8, 1.2)); } const s = add(new THREE.Mesh(flame(), fm), A.sh); s.position.set(A.side * 0.04, 0.06, 0); s.scale.set(1.3, 1.4, 1.3); }
    for (const x of [-0.12, 0, 0.12]) { const f = add(new THREE.Mesh(flame(), fm), R.torso); f.position.set(x, 0.56, -0.12); f.scale.set(1.2, 1.2 + Math.abs(x) * 2, 1.2); }
  } else if (id === 'water' || id === 'spectral' || id === 'aurora') {
    const col = id === 'water' ? 0x4ab8ff : id === 'spectral' ? 0xa070ff : 0x9ff3ff, rm = auraMat('ring' + id, () => streamMaterial(col, 1.5, false, 0.8));
    for (let i = 0; i < 2; i++) { const r = add(new THREE.Mesh(geo('auraRing', () => new THREE.TorusGeometry(0.58, 0.028, 6, 48)), rm), R.torso, i ? -2.2 : 1.6); r.position.y = 0.25 + i * 0.18; r.rotation.set(Math.PI / 2 + (i ? 0.35 : -0.3), 0, 0); }
    const dm = auraMat('drop' + id, () => new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.75, depthWrite: false }));
    const holder = add(new THREE.Group(), R.torso, 1.1); holder.position.y = 0.3; for (let i = 0; i < 7; i++) { const d = new THREE.Mesh(geo('auraDrop', () => new THREE.SphereGeometry(0.035, 8, 6)), dm); const an = i / 7 * 6.28; d.position.set(Math.cos(an) * 0.7, Math.sin(i * 2.1) * 0.25, Math.sin(an) * 0.7); holder.add(d); }
  } else if (id === 'air') {
    const wm = auraMat('wind', () => streamMaterial(0xdff9ff, 3, true, 0.75));
    for (let i = 0; i < 2; i++) {
      const g2 = geo('auraHelix' + i, () => { const pts = []; for (let k = 0; k <= 60; k++) { const t = k / 60, an = t * Math.PI * 4 + i * Math.PI, r = 0.42 + Math.sin(t * Math.PI) * 0.12; pts.push(new THREE.Vector3(Math.cos(an) * r, -0.95 + t * 1.55, Math.sin(an) * r)); } return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 90, 0.014, 4); });
      add(new THREE.Mesh(g2, wm), R.hips, i ? 4.5 : 3.5);
    }
  } else if (id === 'earth') {
    const em = getMat(0x8a7a5a, { flat: true, emissive: 0x3a6a2a, ei: 0.35 }), holder = add(new THREE.Group(), R.hips, 0.9); holder.position.y = 0.35;
    for (let i = 0; i < 6; i++) { const r = new THREE.Mesh(geo('auraRock', () => new THREE.DodecahedronGeometry(0.09, 0)), em); const an = i / 6 * 6.28; r.position.set(Math.cos(an) * 0.78, Math.sin(i * 1.7) * 0.3, Math.sin(an) * 0.78); r.scale.setScalar(rand(0.8, 1.5)); holder.add(r); g.rocks.push(r); }
  } else if (id === 'lightning') {
    const lm = auraMat('arc', () => new THREE.LineBasicMaterial({ color: 0xbfd8ff, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false }));
    const geoA = new THREE.BufferGeometry(); geoA.setAttribute('position', new THREE.BufferAttribute(new Float32Array(10 * 6 * 2 * 3), 3));
    g.arcs = add(new THREE.LineSegments(geoA, lm), R.torso); g.arcs.frustumCulled = false; g.arcT = 0;
  }
  a.aura = g; return g;
}
function removeAura(a) { if (!a.aura) return; for (const m of a.aura.parts) m.parent && m.parent.remove(m); if (a.aura.bubble) a.aura.bubble.parent && a.aura.bubble.parent.remove(a.aura.bubble); a.aura = null; }
const _av = new THREE.Vector3();
function updateAuras(dt) {
  const cp = camera.position, t = ART.uTime.value;
  for (const a of ACTORS) {
    const id = a.element && a.alive ? a.element.id : null;
    if (!id) { if (a.aura) removeAura(a); continue; }
    if (!a.aura || a.aura.id !== id) { removeAura(a); buildAura(a, id); }
    const g = a.aura, far = a.pos.distanceToSquared(cp) > 90 * 90 || !a.model.visible, target = a.mode === 'element' ? 1 : 0.45;
    g.k = lerp(g.k, target + (a.castT > 0 ? 0.8 : 0), Math.min(1, dt * 8));
    for (const m of g.parts) m.visible = !far;
    if (far) continue;
    for (const [m, s] of g.spin) m.rotation.y += s * dt * (0.6 + g.k * 0.6);
    for (const m of g.parts) if (m.material && m.material.uniforms && m.material.uniforms.uK) m.material.uniforms.uK.value = g.k; else if (m.isMesh && id !== 'earth' && m.material.opacity !== undefined && m.material.transparent) m.material.opacity = 0.75 * g.k;
    if (id === 'earth') g.rocks.forEach((r, i) => { r.rotation.x += dt * 2; r.position.y = Math.sin(t * 2 + i) * 0.25 + (g.k - 0.5) * 0.2; });
    if (id === 'fire' && Math.random() < dt * 14 * g.k) { const A = pick(a.rig.arms); A.el.getWorldPosition(_av); FX.emit(_av.x, _av.y - 0.1, _av.z, { col: pick([0xffb040, 0xff6a1a, 0xffe08a]), speed: 0.6, vy: 1.8, life: 0.6, size: 0.12, grav: -1 }); if (Math.random() < 0.3) FX.emit(_av.x, _av.y + 0.3, _av.z, { col: 0x3a3a3a, speed: 0.3, vy: 1.2, life: 1.2, size: 0.4, grow: 1.5 }); }
    if (id === 'earth' && a.state === 'ground' && Math.random() < dt * 5 * g.k) FX.emit(a.pos.x + rand(-0.6, 0.6), a.pos.y + 0.05, a.pos.z + rand(-0.6, 0.6), { col: 0x9a8a6a, speed: 0.4, vy: 0.4, life: 0.8, size: 0.35, grow: 1.4, solid: true, drag: 3 });
    if (id === 'air' && Math.hypot(a.vel.x, a.vel.z) > 6 && Math.random() < dt * 18) FX.emit(a.pos.x + rand(-0.3, 0.3), a.pos.y + rand(0.3, 1.6), a.pos.z + rand(-0.3, 0.3), { col: 0xeafcff, speed: 0.2, life: 0.45, size: 0.18, vx: -a.vel.x * 0.15, vz: -a.vel.z * 0.15 });
    if (id === 'lightning' && g.arcs) { // arcs crawl over the body, redrawn many times a second
      g.arcT -= dt; if (g.arcT <= 0) { g.arcT = 0.05; const P = g.arcs.geometry.attributes.position.array; let o = 0; const n = Math.round(4 + g.k * 6);
        for (let k = 0; k < 10; k++) { let x = rand(-0.25, 0.25), y = rand(0, 0.62), z = rand(-0.16, 0.16); const ex = k < 2 ? (k ? 1 : -1) * 0.55 : rand(-0.35, 0.35), ey = k < 2 ? rand(0.1, 0.5) : rand(-0.2, 0.7), ez = rand(-0.2, 0.2);
          for (let s = 0; s < 6; s++) { const f = (s + 1) / 6, nx = lerp(x, ex, 1 / (6 - s)) + rand(-0.06, 0.06), ny = lerp(y, ey, 1 / (6 - s)) + rand(-0.06, 0.06), nz = lerp(z, ez, 1 / (6 - s)) + rand(-0.06, 0.06); if (k < n) { P[o++] = x; P[o++] = y; P[o++] = z; P[o++] = nx; P[o++] = ny; P[o++] = nz; } else { for (let q = 0; q < 6; q++) P[o++] = 0; } x = nx; y = ny; z = nz; } }
        g.arcs.geometry.attributes.position.needsUpdate = true; g.arcs.material.color.setHSL(0.62 + Math.random() * 0.12, 0.9, 0.8); }
      if (Math.random() < dt * 6 * g.k) { a.rig.arms[1].el.getWorldPosition(_av); FX.emit(_av.x, _av.y - 0.2, _av.z, { col: pick([0xbfd8ff, 0xffffff, 0xb08aff]), speed: 4, life: 0.15, size: 0.08 }); }
    }
    // the Tidal Barrier sphere
    if (a.barrier > 0) {
      if (!g.bubble) { g.bubble = new THREE.Mesh(geo('bubble', () => new THREE.SphereGeometry(1.35, 32, 20)), bubbleMaterial(0x3ab0ff)); g.bubble.position.y = 1.05; a.rig.root.add(g.bubble); g.bubble.renderOrder = 5; g.bubbleR = 0.01; }
      const u = g.bubble.material.uniforms; u.uK.value = 0.35 + 0.65 * clamp(a.barrier / a.barrierMax, 0, 1); u.uHit.value = Math.max(0, u.uHit.value - dt * 3);
      g.bubbleR = Math.min(1, g.bubbleR + dt * 5); g.bubble.scale.setScalar((1 - Math.pow(1 - g.bubbleR, 3)) * (1 + Math.sin(t * 6) * 0.02)); g.bubble.rotation.y += dt * 1.2; g.bubble.visible = !far;
      a.barrierT -= dt; if (a.barrierT <= 0) breakBarrier(a, false);
    } else if (g.bubble) { g.bubble.parent && g.bubble.parent.remove(g.bubble); g.bubble = null; }
  }
}
// --- damage absorption & passives (called from damageActor)
function elementalDefense(t, amount, src, info) {
  if (t.element && t.element.id === 'earth') amount *= 0.9; // Earth: stone-hardened skin
  if (t.barrier > 0 && amount > 0) {
    const ab = Math.min(t.barrier, amount); t.barrier -= ab; amount -= ab;
    if (t.aura && t.aura.bubble) t.aura.bubble.material.uniforms.uHit.value = 1;
    const from = info && info.from ? info.from : src ? src.pos : null, d = from ? _av.copy(from).sub(t.pos).setY(0).normalize() : _av.set(0, 0, 1);
    FX.burst(t.pos.x + d.x * 1.3, t.pos.y + 1.1, t.pos.z + d.z * 1.3, Math.min(24, 6 + ab * 0.4), { col: pick([0x9fe0ff, 0xffffff, 0x4ab8ff]), speed: 4, vy: 2, life: 0.6, size: 0.25, grav: 10 });
    AUDIO.noise('elemental', { dur: 0.25, vol: 0.3, f: 900, fEnd: 400, type: 'bandpass', q: 2, pos: t === PLAYER ? null : t.pos });
    if (t.barrier <= 0) breakBarrier(t, true);
  }
  return amount;
}
function breakBarrier(a, broken) {
  a.barrier = 0; FX.burst(a.pos.x, a.pos.y + 1.1, a.pos.z, 50, { col: pick([0x9fe0ff, 0x4ab8ff, 0xffffff]), speed: 6, vy: 3, life: 0.9, size: 0.3, grav: 12 });
  AUDIO.noise('elemental', { dur: 0.6, vol: 0.4, f: 1400, fEnd: 300, type: 'bandpass', pos: a === PLAYER ? null : a.pos }); if (a === PLAYER && broken) toast('Tidal Barrier broken');
}

// --- the new ability types
const BOLTS = [], FIELDS = [];
function boltLine(from, to, col = 0xcfe2ff, life = 0.22, jag = 0.9) {
  const pts = [], n = Math.max(4, Math.round(from.distanceTo(to) / 1.6)); for (let i = 0; i <= n; i++) { const p = from.clone().lerp(to, i / n); if (i && i < n) p.add(new THREE.Vector3(rand(-jag, jag), rand(-jag, jag), rand(-jag, jag))); pts.push(p.x, p.y, p.z); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
  const m = new THREE.Line(g, new THREE.LineBasicMaterial({ color: col, transparent: true, opacity: 1, blending: THREE.AdditiveBlending, depthWrite: false })); scene.add(m); BOLTS.push({ m, life, max: life });
}
function chainLightning(a, ab, h, dir) {
  let from = h.clone(), dmg = ab.dmg; const hit = new Set();
  const first = rayActors(h, dir, ab.range, a, hit); let target = first ? first.a : null;
  if (!target) { let best = null, bs = 0.985; for (const t of ACTORS) { if (!t.alive || t === a || (t.team === a.team && a.team != null) || t.state === 'plane') continue; const v = _av.copy(t.pos).setY(t.pos.y + 1).sub(h); const d = v.length(); if (d > ab.range) continue; const c = v.normalize().dot(dir); if (c > bs) { bs = c; best = t; } } target = best; }
  if (!target) { const wh = raycastWorld(h, dir, ab.range, {}); const end = h.clone().addScaledVector(dir, wh ? wh.t : ab.range); boltLine(from, end); FX.burst(end.x, end.y, end.z, 14, { col: 0xcfe2ff, speed: 5, life: 0.3, size: 0.18 }); if (wh && wh.c && wh.c.ref) damageRef(wh.c.ref, ab.struct, a, false, end); return; }
  for (let j = 0; j <= ab.jumps && target; j++) {
    const to = target.pos.clone().setY(target.pos.y + 1.1); boltLine(from, to); hit.add(target);
    damageActor(target, dmg, a, { weapon: ab.name, elem: 'lightning', kind: 'aoe', from });
    target.rootT = Math.max(target.rootT || 0, 0.25); FX.burst(to.x, to.y, to.z, 16, { col: pick([0xcfe2ff, 0xffffff, 0xb08aff]), speed: 5, life: 0.3, size: 0.18 });
    from = to; dmg *= 0.75; let nx = null, nd = ab.jumpR; for (const t of ACTORS) { if (!t.alive || hit.has(t) || t === a || (t.team === a.team && a.team != null) || t.state === 'plane') continue; const d = t.pos.distanceTo(target.pos); if (d < nd) { nd = d; nx = t; } } target = nx;
  }
}
function castNewAbility(a, ab, e, h, dir, flat, aim) {
  switch (ab.type) {
    case 'shield': { // Tidal Barrier
      a.barrier = a.barrierMax = ab.absorb; a.barrierT = ab.life; if (a.aura) { if (a.aura.bubble) a.aura.bubble.parent.remove(a.aura.bubble); a.aura.bubble = null; }
      for (let i = 0; i < 30; i++) { const an = i / 30 * 6.28; FX.emit(a.pos.x + Math.cos(an) * 2.2, a.pos.y + 0.2, a.pos.z + Math.sin(an) * 2.2, { col: pick([0x4ab8ff, 0x9fe0ff]), vx: -Math.cos(an) * 3, vz: -Math.sin(an) * 3, vy: 4, speed: 0.3, life: 0.6, size: 0.3, grav: 6 }); }
      shockRing(a.pos, 3, 0x4ab8ff, 0.5); return true;
    }
    case 'windburst': { // gather, a ring of wind bursts outwards, then a dash where you look
      const c = a.pos.clone().setY(a.pos.y + 1);
      for (const t of ACTORS) { if (!t.alive || t === a || (t.team === a.team && a.team != null) || t.state === 'plane') continue; const d = t.pos.distanceTo(a.pos); if (d > ab.radius) continue; const k = _av.subVectors(t.pos, a.pos).setY(0).normalize().multiplyScalar(ab.knock).setY(6); damageActor(t, ab.dmg, a, { weapon: ab.name, elem: 'air', kind: 'aoe', knock: k.clone() }); }
      shockRing(a.pos, ab.radius, 0xdff9ff, 0.5); FX.burst(c.x, c.y, c.z, 36, { col: pick([0xffffff, 0xdff9ff, 0xbff6ff]), speed: 10, life: 0.4, size: 0.4 });
      const d = flat.clone(); a.vel.x = d.x * ab.dash; a.vel.z = d.z * ab.dash; a.vel.y = Math.max(a.vel.y, ab.up); a.onGround = false; a.knockT = 0.65; a.windDash = 1.1; // a long, floaty, wind-carried leap
      for (let k = 0; k < 3; k++) setTimeout(() => { if (a.alive) shockRing(a.pos, 3 + k, 0xdff9ff, 0.35); }, 120 * k + 80); return true;
    }
    case 'chain': chainLightning(a, ab, h, dir); return true;
    case 'field': { const at = groundPoint(aim, a, 28); FIELDS.push({ owner: a, pos: at, ab, life: ab.life, tick: 0, stunned: new Set(), arcT: 0 }); shockRing(at, ab.radius, 0x9fb8ff, 0.6); return true; }
    case 'bolt': { // Voltaic Dash: become lightning for an instant, damaging everyone in the path
      const o = new THREE.Vector3(a.pos.x, a.pos.y + 1, a.pos.z), wh = raycastWorld(o, flat, ab.dist, { coarse: true }), dist = wh ? Math.max(0, wh.t - 1) : ab.dist, end = o.clone().addScaledVector(flat, dist);
      for (const t of ACTORS) { if (!t.alive || t === a || (t.team === a.team && a.team != null) || t.state === 'plane') continue; const p = t.pos.clone().setY(t.pos.y + 1); const s = clamp(_av.subVectors(p, o).dot(flat), 0, dist); if (p.distanceTo(o.clone().addScaledVector(flat, s)) < ab.width) { damageActor(t, ab.dmg, a, { weapon: ab.name, elem: 'lightning', kind: 'aoe' }); t.rootT = Math.max(t.rootT || 0, 0.4); } }
      boltLine(o, end, 0xe8f0ff, 0.3, 0.5); boltLine(o, end, 0xb08aff, 0.3, 0.9); a.pos.addScaledVector(flat, dist); a.pos.y = groundAt(a.pos.x, a.pos.z, a.pos.y + 3); a.invuln = 0.3;
      FX.burst(end.x, end.y, end.z, 26, { col: pick([0xcfe2ff, 0xffffff, 0xb08aff]), speed: 6, life: 0.35, size: 0.2 }); return true;
    }
  }
  return false;
}
function updateNewAbilities(dt) {
  for (let i = BOLTS.length - 1; i >= 0; i--) { const b = BOLTS[i]; b.life -= dt; b.m.material.opacity = Math.max(0, b.life / b.max); if (b.life <= 0) { scene.remove(b.m); b.m.geometry.dispose(); b.m.material.dispose(); BOLTS.splice(i, 1); } }
  for (let i = FIELDS.length - 1; i >= 0; i--) {
    const F = FIELDS[i], ab = F.ab; F.life -= dt; F.tick -= dt; F.arcT -= dt;
    if (F.arcT <= 0) { F.arcT = 0.12; for (let k = 0; k < 2; k++) { const an = rand(0, 6.28), an2 = an + rand(0.5, 2), r = ab.radius; boltLine(new THREE.Vector3(F.pos.x + Math.cos(an) * r, F.pos.y + 0.3, F.pos.z + Math.sin(an) * r), new THREE.Vector3(F.pos.x + Math.cos(an2) * r * rand(0.2, 1), F.pos.y + rand(1, 3.5), F.pos.z + Math.sin(an2) * r * rand(0.2, 1)), 0xa8c0ff, 0.15, 0.4); } }
    for (const t of ACTORS) {
      if (!t.alive || t === F.owner || (t.team === F.owner.team && F.owner.team != null) || t.state === 'plane' || t.state === 'vehicle') continue;
      if (Math.hypot(t.pos.x - F.pos.x, t.pos.z - F.pos.z) > ab.radius || Math.abs(t.pos.y - F.pos.y) > 6) continue;
      t.slowT = 0.5; t.slowAmt = Math.max(t.slowAmt || 0, ab.slow);
      if (!F.stunned.has(t)) { F.stunned.add(t); t.rootT = Math.max(t.rootT || 0, ab.stun); boltLine(F.pos.clone().setY(F.pos.y + 3), t.pos.clone().setY(t.pos.y + 1), 0xffffff, 0.2, 0.5); }
      if (F.tick <= 0) damageActor(t, ab.dmg, F.owner, { weapon: ab.name, elem: 'lightning', kind: 'aoe' });
    }
    if (F.tick <= 0) F.tick = 1;
    if (F.life <= 0) FIELDS.splice(i, 1);
  }
}
// arc-bolt hits jump once to a nearby enemy
function sparkChain(p, hitActor) {
  if (p.kind !== 'spark' || p.chained) return; p.chained = true; let nx = null, nd = 9;
  for (const t of ACTORS) { if (!t.alive || t === hitActor || t === p.owner || (t.team === p.owner.team && p.owner.team != null) || t.state === 'plane') continue; const d = t.pos.distanceTo(hitActor.pos); if (d < nd) { nd = d; nx = t; } }
  if (!nx) return; boltLine(hitActor.pos.clone().setY(hitActor.pos.y + 1.1), nx.pos.clone().setY(nx.pos.y + 1.1), 0xcfe2ff, 0.18, 0.5); damageActor(nx, p.dmg * 0.5, p.owner, { weapon: p.name, elem: 'lightning', kind: 'proj' });
}
// a cast pose per ability: push with both palms, raise both arms, cross and open, lunge
const CAST_POSE = { blast: 'push', wave: 'push', burst: 'raise', barrier: 'cross', shield: 'cross', vortex: 'push', dash: 'lunge', grasp: 'push', slam: 'raise', windburst: 'lunge', chain: 'point', field: 'raise', bolt: 'lunge' };
