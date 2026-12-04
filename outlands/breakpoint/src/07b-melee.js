// ============================================================================
// 07b-melee — melee that feels like melee. Every swing has a wind-up, a strike
// and a follow-through (the hit lands on the strike, not on the click), swings
// chain into a combo (forehand, backhand, overhead; heavy tools alternate
// overhead and forehand), a glowing trail follows the weapon's head through
// the arc, and hits throw sparks, chips or dust with a thud and a little shake.
// ============================================================================
const SWING = { dur: 0.42, strike: 0.13 }; // strike lands this long after the click
const SWING_COL = { harvester: 0xcfe8ff, knife: 0xffffff, eblade: 0x3af0ff, baton: 0xffd84a, hammer: 0xffa040, staff: 0xc08aff };
const SWING_REACH = { harvester: 0.62, knife: 0.55, eblade: 0.62, baton: 0.55, hammer: 0.78, staff: 0.9 };
function startSwing(a, w) {
  const heavy = w.tool || w.id === 'hammer', now = MATCH ? MATCH.time : 0;
  const chain = now - (a.lastSwingAt ?? -9) < SWING.dur + 0.45;
  a.swingDir = heavy ? (chain ? (a.swingDir === 2 ? 0 : 2) : 2) : chain ? ((a.swingDir ?? -1) + 1) % 3 : 0;
  a.lastSwingAt = now; a.swingDur = Math.min(SWING.dur, 0.92 / w.rate); a.swinging = a.swingDur; a.swingW = w.id;
  if (a === PLAYER || camera.position.distanceToSquared(a.pos) < 900) AUDIO.noise('sfx', { dur: 0.22, vol: a === PLAYER ? 0.22 : 0.12, f: 500, fEnd: 2200, type: 'bandpass', q: 1.4, pos: a === PLAYER ? null : a.pos }); // whoosh
}
// the glowing arc: a ribbon between the weapon's head and the hand, sampled every frame through the strike
const _st1 = new THREE.Vector3(), _st2 = new THREE.Vector3();
function swingTrailMat() {
  return new THREE.ShaderMaterial({
    uniforms: { uC: { value: new THREE.Color(0xffffff) } },
    vertexShader: `attribute float alpha; varying float vA; varying float vE; attribute float edge; void main() { vA = alpha; vE = edge; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `uniform vec3 uC; varying float vA; varying float vE; void main() { float a = clamp(vA * (0.25 + 0.75 * smoothstep(0.0, 0.7, vE)), 0.0, 1.0); gl_FragColor = vec4(mix(uC, vec3(1.0), vE * 0.5) * 1.3, a); }`,
    transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
  });
}
const TRAIL_N = 16;
function ensureTrail(a) {
  if (a.trail) return a.trail;
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(TRAIL_N * 2 * 3), 3)); g.setAttribute('alpha', new THREE.BufferAttribute(new Float32Array(TRAIL_N * 2), 1));
  const e = new Float32Array(TRAIL_N * 2); for (let i = 0; i < TRAIL_N; i++) { e[i * 2] = 1; e[i * 2 + 1] = 0; } g.setAttribute('edge', new THREE.BufferAttribute(e, 1));
  const I = []; for (let i = 0; i < TRAIL_N - 1; i++) { const k = i * 2; I.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); } g.setIndex(I);
  const m = new THREE.Mesh(g, swingTrailMat()); m.frustumCulled = false; m.renderOrder = 7; m.visible = false; scene.add(m);
  return (a.trail = { m, pts: [], fade: 0 });
}
function updateMeleeFx(dt) {
  for (const a of ACTORS) {
    // the hit lands on the strike frame
    if (a.meleePending) { a.meleePending.t -= dt; if (a.meleePending.t <= 0) { const P = a.meleePending; a.meleePending = null; if (a.alive) meleeStrike(a, P.w, P.aim); } }
    const near = a.alive && a.model && a.model.visible && camera.position.distanceToSquared(a.pos) < 70 * 70;
    if (!near) { if (a.trail) a.trail.m.visible = false; continue; }
    const swinging = a.swinging > 0 && a.swingW, f = swinging ? 1 - a.swinging / a.swingDur : 1;
    if (!swinging && !(a.trail && a.trail.pts.length)) continue;
    const T = ensureTrail(a);
    if (swinging && f > 0.22 && f < 0.8 && a.rig) {
      const reach = SWING_REACH[a.swingW] ?? 0.6; a.rig.weapon.updateMatrixWorld(true);
      a.rig.weapon.localToWorld(_st1.set(0, 0, reach)); a.rig.weapon.localToWorld(_st2.set(0, 0, reach * 0.35));
      T.pts.push({ tip: _st1.clone(), base: _st2.clone(), age: 0 }); if (T.pts.length > TRAIL_N) T.pts.shift();
      T.m.material.uniforms.uC.value.set(SWING_COL[a.swingW] ?? 0xffffff);
    }
    for (const p of T.pts) p.age += dt; while (T.pts.length && T.pts[0].age > 0.28) T.pts.shift();
    const P = T.m.geometry.attributes.position.array, A = T.m.geometry.attributes.alpha.array, n = T.pts.length;
    if (n < 2) { T.m.visible = false; continue; }
    for (let i = 0; i < TRAIL_N; i++) { const p = T.pts[Math.min(n - 1, Math.max(0, i - (TRAIL_N - n)))], k = i * 6; P[k] = p.tip.x; P[k + 1] = p.tip.y; P[k + 2] = p.tip.z; P[k + 3] = p.base.x; P[k + 4] = p.base.y; P[k + 5] = p.base.z; const al = i < TRAIL_N - n ? 0 : (1 - p.age / 0.28) * 1.4 * ((i - (TRAIL_N - n)) / Math.max(1, n - 1)); A[i * 2] = al; A[i * 2 + 1] = al; }
    T.m.geometry.attributes.position.needsUpdate = true; T.m.geometry.attributes.alpha.needsUpdate = true; T.m.visible = true;
  }
}
function meleeImpact(a, at, kind, w) { // sparks on metal, chips on stone, splinters on wood, a red burst on a player
  const q = GFXQ.q.particles, col = kind === 'actor' ? 0xff5050 : kind === 'metal' ? 0xffe08a : kind === 'stone' ? 0xc8c0b0 : kind === 'wood' ? 0xc89a5a : 0xd8d0c0;
  FX.burst(at.x, at.y, at.z, Math.round(14 * q) + 2, { col, speed: kind === 'metal' ? 7 : 4, life: 0.35, size: kind === 'metal' ? 0.1 : 0.22, grav: 10, solid: kind !== 'metal' });
  FX.burst(at.x, at.y, at.z, 6, { col: SWING_COL[w.id] ?? 0xffffff, speed: 2.5, life: 0.18, size: 0.5 });
  shockRing(at.clone().setY(at.y - 0.3), w.id === 'hammer' ? 2.6 : 1.4, SWING_COL[w.id] ?? 0xffffff, 0.22);
  if (a === PLAYER) { addShake(w.id === 'hammer' ? 0.35 : 0.14); if (SET.data.pad.vibration) padRumble(0.35, 80); }
  AUDIO.noise('sfx', { dur: kind === 'actor' ? 0.12 : 0.09, vol: 0.4, f: kind === 'metal' ? 2600 : kind === 'actor' ? 500 : 800, fEnd: 200, type: 'bandpass', q: 2, pos: a === PLAYER ? null : at });
  AUDIO.tone('sfx', { f: kind === 'actor' ? 110 : 90, fEnd: 50, dur: 0.12, vol: 0.25, type: 'sine', pos: a === PLAYER ? null : at });
}
