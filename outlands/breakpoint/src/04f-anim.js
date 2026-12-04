// ---------------------------------------------------------------------------
// Motion-captured clips. Mixamo: running, swimming, treading water and dying. Quaternius Universal Animation
// Library (CC0): idle, walking, jogging, sprinting, crouching, jumping, landing, rolling, driving, kneeling,
// melee strikes, spellcasting, reloading, opening/picking up, flinching, talking and dancing.
// Each clip was baked to model-space targets for the game's joints (hips,
// torso, neck, head, both arms and legs); they're blended over the hand-made
// animation, so turning, aiming and hit reactions still layer on top.
// joints: 0 hips 1 chest 2 neck 3 head 4 L arm 5 L forearm 6 R arm 7 R forearm
//         8 L thigh 9 L shin 10 L foot 11 R thigh 12 R shin 13 R foot
// ---------------------------------------------------------------------------
const ANIM = { clips: null };
const _aq = Array.from({ length: 14 }, () => new THREE.Quaternion()), _aqa = new THREE.Quaternion(), _aqb = new THREE.Quaternion(), _apos = new THREE.Vector3();
function animClips() {
  if (ANIM.clips) return ANIM.clips;
  ANIM.clips = typeof ASSETS !== 'undefined' && ASSETS.clips && typeof ASSETS.clips === 'object' ? ASSETS.clips : {};
  return ANIM.clips;
}
// pose of a clip at time t (seconds) into _aq / _apos
function sampleClip(C, t) {
  const F = C.frames, n = C.loop ? F.length - 1 : F.length; let f = t * C.fps;
  if (C.loop) { f %= n; if (f < 0) f += n; } else f = clamp(f, 0, n - 1);
  const i = Math.floor(f), j = C.loop ? (i + 1) % n : Math.min(n - 1, i + 1), u = f - i, A = F[i], B = F[j];
  _apos.set(lerp(A[0], B[0], u), lerp(A[1], B[1], u), lerp(A[2], B[2], u));
  for (let k = 0; k < 14; k++) { _aqa.fromArray(A, 3 + k * 4); _aqb.fromArray(B, 3 + k * 4); if (_aqa.dot(_aqb) < 0) _aqb.set(-_aqb.x, -_aqb.y, -_aqb.z, -_aqb.w); _aq[k].slerpQuaternions(_aqa, _aqb, u); }
}
// ease the rig toward the sampled pose. Parts: legsOnly keeps the upper body to the hand-made animation (aiming, building);
// keepArms leaves the arms; upper drives only the chest, neck, head and arms (the legs keep walking); spine only the chest, neck and head
function applyClip(R, w, o = {}) {
  if (w <= 0.001) return; const rel = (obj, p, c) => { _aqa.copy(_aq[p]).invert().multiply(_aq[c]); obj.quaternion.slerp(_aqa, w); };
  const base = 1 + (R.hipOff || 0), hp = R.hips.position, legs = !o.upper && !o.spine && !o.armsOnly;
  if (legs) { hp.y = lerp(hp.y, base + (_apos.y + (o.yOff || 0)) * base, w);
    if (o.rootXZ) { hp.x = lerp(hp.x, _apos.x * base, w); hp.z = lerp(hp.z, _apos.z * base, w); } }
  if (!o.legsOnly) {
    if (legs) R.hips.quaternion.slerp(_aq[0], w);
    if (!o.armsOnly) { rel(R.torso, 0, 1); rel(R.neck, 1, 2); rel(R.head, 2, 3); }
    if (!o.keepArms && !o.spine) { rel(R.arms[1].sh, 1, 4); rel(R.arms[1].el, 4, 5); rel(R.arms[0].sh, 1, 6); rel(R.arms[0].el, 6, 7);
      if (R.apX) for (const A of R.arms) A.sh.rotation.z += A.side * R.apX * w; } // (wide-hipped builds hold their arms a little further out)
  }
  if (legs) { rel(R.legs[1].hp, 0, 8); rel(R.legs[1].kn, 8, 9); rel(R.legs[1].ft, 9, 10);
    rel(R.legs[0].hp, 0, 11); rel(R.legs[0].kn, 11, 12); rel(R.legs[0].ft, 12, 13); }
}
// play clip `name` at time t (seconds, or a 0..1 fraction of the clip with frac) and blend it in
function playClip(R, name, t, w, o) { const C = animClips()[name]; if (!C || w <= 0.001) return false; sampleClip(C, o && o.frac ? t * C.dur : t); applyClip(R, w, o); return true; }
// a looping clip between a and b seconds (after playing in from the start once)
const clipWin = (t, a, b) => t < b ? t : a + ((t - b) % (b - a));
const _yq = new THREE.Quaternion(), _yAx = new THREE.Vector3(0, 1, 0);
const _animBase = animateRig;
animateRig = function (R, s, dt) {
  const apX = R.apX || 0; if (apX && R.arms) for (const A of R.arms) A.sh.rotation.z -= A.side * apX;
  _animBase(R, s, dt);
  if (apX && R.arms) for (const A of R.arms) A.sh.rotation.z += A.side * apX;
  const C = animClips(), A = R.anim; if (!C.run || !R.arms || !R.legs || !A) return;
  const st = s.state, sp = s.speed || 0, k = Math.min(1, dt * 8), ease = (key, v, r = 8) => (A[key] = lerp(A[key] || 0, v, Math.min(1, dt * r)));
  // emotes with a captured dance
  if (st === 'emote') { if (A.emote === 'groove' && C.dance) playClip(R, 'dance', A.t - A.emoteT0, 1); return; }
  { const hp = R.hips.position; hp.x = lerp(hp.x, 0, k); hp.z = lerp(hp.z, 0, k); } // (the dying clip moves the pelvis; standing up again brings it home)
  const busy = s.aim === 'gun' || s.aim === 'cast' || s.aim === 'heal' || s.aim === 'melee' || s.building || (s.castT || 0) > 0 || (s.reload || 0) > 0 || !!s.interact;
  // --- on the ground: idle, walk, jog, run and sprint (crouched: crouch idle and crouch walk); the stride is locked to the feet's travel
  const grounded = (st === 'idle' || st === 'run' || st === 'sprint' || st === 'crouch') && !s.slide && !s.reviving;
  const G = ease('wGround', grounded ? 1 : 0, 10), cr = A.cr || 0;
  if (G > 0.01) {
    const ph = (A.phase || 0) / (Math.PI * 2) - (C.run.off || 0), back = (s.fwd ?? 1) < -0.25;
    const cyc = n => { const c = C[n]; if (!c) return 0; let u = (back ? -ph : ph) + (c.off || 0); u -= Math.floor(u); return u * c.dur; };
    const m1 = smooth(0.25, 1.3, sp), m2 = smooth(2.2, 3.6, sp), m3 = smooth(4.2, 5.6, sp), spr = ease('wSpr', st === 'sprint' ? 1 : 0, 6);
    const lo = { legsOnly: busy }, walkN = R.formal && C.walkF ? 'walkF' : 'walk';
    A.idleT = (A.idleT || 0) + dt;
    if (s.talk && C.talk) playClip(R, 'talk', A.idleT, G, lo); else playClip(R, 'idle', A.idleT, G, lo);
    { const st0 = G * (1 - m1) * (1 - cr); if (st0 > 0.01 && !s.talk) for (const L of R.legs) { // standing still: feet at a natural width, knees nearly straight (the clip's ready stance is wide)
        L.hp.rotation.z = lerp(L.hp.rotation.z, L.side * LP, 0.7 * st0); L.hp.rotation.x *= 1 - 0.55 * st0; L.kn.rotation.x *= 1 - 0.45 * st0; L.ft.rotation.z *= 1 - 0.7 * st0; }
      if (st0 > 0.01 && !busy && !s.talk) { R.hips.rotation.x *= 1 - 0.6 * st0; R.torso.rotation.x *= 1 - 0.6 * st0; R.neck.rotation.x *= 1 - 0.4 * st0; } } // (and upright)
    playClip(R, walkN, cyc(walkN), G * m1, lo); playClip(R, 'jog', cyc('jog'), G * m2, lo);
    playClip(R, 'run', cyc('run'), G * m3, lo); playClip(R, 'sprint', cyc('sprint'), G * m3 * spr, lo);
    if (cr > 0.01) { playClip(R, 'cIdle', A.idleT, G * cr, lo); playClip(R, 'cWalk', cyc('cWalk'), G * cr * m1, lo); }
    if (busy && m2 > 0.01) playClip(R, 'run', cyc('run'), G * m2 * 0.3, { keepArms: true }); // a little of the stride's body bounce under the weapon
    // moving sideways or backwards: the legs point where the body travels, the chest keeps facing the aim
    const dy = (A.dYaw || 0) * m1 * G; if (Math.abs(dy) > 0.01 && !busy) { R.hips.quaternion.premultiply(_yq.setFromAxisAngle(_yAx, dy)); R.torso.quaternion.premultiply(_yq.setFromAxisAngle(_yAx, -dy * 0.85)); }
  }
  // --- jumping: take-off, the airborne loop, and the landing (a roll after a long drop)
  const air = st === 'air'; A.airT = air ? (A.airT || 0) + dt : 0;
  if (air) A.vyLow = Math.min(A.vyLow || 0, s.vy || 0);
  const wAir = ease('wAir', air ? 1 : 0, 12);
  if (wAir > 0.01 && C.jStart) { playClip(R, 'jStart', clamp(0.12 + A.airT * 1.1, 0.12, 1.3), wAir, { legsOnly: busy }); playClip(R, 'jLoop', A.airT, wAir * smooth(0.35, 0.8, A.airT), { legsOnly: busy }); }
  if (A.wasAir2 && !air && grounded) { const hard = -(A.vyLow || 0); A.landC = 0; A.landHard = hard; A.rollC = hard > 17 && sp > 2.5 && !busy ? 0 : -1; }
  A.wasAir2 = air; if (!air && !A.wasAir2) A.vyLow = 0;
  if (A.rollC >= 0 && C.roll) { A.rollC += dt; const u = A.rollC * 1.25; if (u > C.roll.dur) A.rollC = -1; else playClip(R, 'roll', u, Math.min(1, A.rollC * 10) * (1 - smooth(C.roll.dur - 0.25, C.roll.dur, u))); }
  else if (A.landC != null && A.landC < 0.75 && C.jLand) { A.landC += dt; const kk = clamp(((A.landHard || 0) - 3) / 14, 0.25, 1); playClip(R, 'jLand', 0.04 + A.landC * 1.1, kk * (1 - smooth(0.45, 0.75, A.landC)) * Math.min(1, A.landC * 20), { legsOnly: busy }); }
  // --- in the water: treading when still, swimming strokes when moving
  A.wSwim = lerp(A.wSwim || 0, st === 'swim' ? 1 : 0, k);
  if (A.wSwim > 0.01 && C.swim && C.tread) {
    A.swimMix = lerp(A.swimMix || 0, sp > 1.2 ? 1 : 0, Math.min(1, dt * 3)); A.swimT = (A.swimT || 0) + dt * (A.swimMix > 0.5 ? 0.75 + sp / 12 : 1);
    sampleClip(C.tread, A.swimT); applyClip(R, A.wSwim);
    if (A.swimMix > 0.01) { sampleClip(C.swim, A.swimT); applyClip(R, A.wSwim * A.swimMix, { yOff: 0.47 }); }
  }
  // --- driving
  const wDrv = ease('wDrive', st === 'drive' ? 1 : 0, 10); if (wDrv > 0.01) playClip(R, 'drive', A.t, wDrv, { yOff: 0.11 });
  // --- kneeling: reviving a teammate, or patching up with a med item while standing still
  const kneel = !!s.reviving || (s.aim === 'heal' && sp < 0.6 && grounded);
  if (kneel) A.fixT = (A.fixT || 0) + dt; else if ((A.wFix || 0) < 0.02) A.fixT = 0;
  const wFix = ease('wFix', kneel ? 1 : 0, 6); if (wFix > 0.01) playClip(R, 'fix', clipWin(0.25 + (A.fixT || 0) * 1.3, 1.0, 4.1), wFix);
  if (s.aim === 'heal' && !kneel) playClip(R, 'fix', clipWin(1 + (A.t % 3), 1.0, 4.1), 0.7, { armsOnly: true }); // (bandaging on the move)
  // --- hands: melee swings, casting, reloading, opening and picking things up
  if (s.aim === 'melee' && s.swing > 0) { // heavy tools: the overhead slash; light weapons alternate slash and straight strike
    const sw = s.swing, cross = !s.heavy && s.swingDir === 1 && C.cross; const t = cross ? lerp(0.1, 0.62, sw) : lerp(0.05, 0.72, sw);
    playClip(R, cross ? 'cross' : 'sword', t, Math.min(1, sw * 8) * (1 - smooth(0.85, 1, sw)), { upper: sp > 0.6 || !grounded });
  }
  if ((s.castT || 0) > 0 && C.spShoot) playClip(R, 'spShoot', clamp(1 - s.castT / 0.45, 0, 1) * C.spShoot.dur, Math.min(1, s.castT * 6) * 0.85, { upper: true });
  else if (s.aim === 'cast' && C.spIdle) playClip(R, 'spIdle', A.t, 0.5, { upper: true });
  if ((s.reload || 0) > 0 && C.reload) playClip(R, 'reload', s.reload, smooth(0, 0.12, s.reload) * (1 - smooth(0.88, 1, s.reload)), { upper: true, frac: true });
  if (s.interact) { const n = s.interactKind === 'pickup' ? 'pickup' : 'interact', p = s.interact; playClip(R, n, p, Math.min(1, p * 8) * (1 - smooth(0.8, 1, p)), { upper: sp > 0.6 || !grounded, frac: true }); }
  // --- taking a hit: the chest and head snap back (on top of everything else)
  if ((s.hurt || 0) > 0 && C.hitC) { if (!A.hurtOn) { A.hurtOn = true; A.hitN = Math.random() < 0.5 ? 'hitC' : 'hitH'; } playClip(R, A.hitN, 0.35 - s.hurt, 0.85 * Math.min(1, s.hurt * 6), { spine: true }); }
  else A.hurtOn = false;
};
// eliminated: the dying clip plays out (falls, then lies still); returns false when there's no clip
function deathPose(R, t, dt) {
  const C = animClips().die; if (!C || !R || !R.arms) return false;
  sampleClip(C, t * 1.25); applyClip(R, Math.min(1, dt * 12 + (t < 0.05 ? 0.3 : 0)) , { rootXZ: true });
  if (R.weapon) R.weapon.visible = t < 0.4;
  return true;
}
