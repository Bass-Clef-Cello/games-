// ---------------------------------------------------------------------------
// Motion-captured clips (Mixamo): running, swimming, treading water and dying.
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
// ease the rig toward the sampled pose; legsOnly keeps the upper body (aiming, building) to the hand-made animation
function applyClip(R, w, o = {}) {
  if (w <= 0.001) return; const rel = (obj, p, c) => { _aqa.copy(_aq[p]).invert().multiply(_aq[c]); obj.quaternion.slerp(_aqa, w); };
  const base = 1 + (R.hipOff || 0), hp = R.hips.position;
  hp.y = lerp(hp.y, base + (_apos.y + (o.yOff || 0)) * base, w);
  if (o.rootXZ) { hp.x = lerp(hp.x, _apos.x * base, w); hp.z = lerp(hp.z, _apos.z * base, w); }
  if (!o.legsOnly) {
    R.hips.quaternion.slerp(_aq[0], w); rel(R.torso, 0, 1); rel(R.neck, 1, 2); rel(R.head, 2, 3);
    if (!o.keepArms) { rel(R.arms[1].sh, 1, 4); rel(R.arms[1].el, 4, 5); rel(R.arms[0].sh, 1, 6); rel(R.arms[0].el, 6, 7); }
  }
  rel(R.legs[1].hp, 0, 8); rel(R.legs[1].kn, 8, 9); rel(R.legs[1].ft, 9, 10);
  rel(R.legs[0].hp, 0, 11); rel(R.legs[0].kn, 11, 12); rel(R.legs[0].ft, 12, 13);
}
const _animBase = animateRig;
animateRig = function (R, s, dt) {
  const apX = R.apX || 0; if (apX && R.arms) for (const A of R.arms) A.sh.rotation.z -= A.side * apX; // (builds with wide hips hold their arms a little further out)
  _animBase(R, s, dt);
  if (apX && R.arms) for (const A of R.arms) A.sh.rotation.z += A.side * apX;
  const C = animClips(), A = R.anim; if (!C.run || !R.arms || !R.legs || !A || s.state === 'emote') return;
  const st = s.state, sp = s.speed || 0, k = Math.min(1, dt * 8);
  { const hp = R.hips.position; hp.x = lerp(hp.x, 0, k); hp.z = lerp(hp.z, 0, k); } // (the dying clip moves the pelvis; standing up again brings it home)
  // running and sprinting (walking stays hand-made); the clip's stride is locked to the feet's travel
  const runT = (st === 'run' || st === 'sprint') && !s.crouch && !s.slide ? smooth(2.6, 5.2, sp) : 0;
  A.wRun = lerp(A.wRun || 0, runT, k);
  if (A.wRun > 0.01) {
    sampleClip(C.run, (A.phase || 0) / (Math.PI * 2) * C.run.dur);
    const busy = s.aim === 'gun' || s.aim === 'cast' || s.aim === 'heal' || s.aim === 'melee' || s.building || (s.castT || 0) > 0;
    applyClip(R, A.wRun, { legsOnly: busy });
    if (busy) applyClip(R, A.wRun * 0.35, { keepArms: true }); // a little of the run's body bounce under the weapon
  }
  // in the water: treading when still, swimming strokes when moving
  A.wSwim = lerp(A.wSwim || 0, st === 'swim' ? 1 : 0, k);
  if (A.wSwim > 0.01 && C.swim && C.tread) {
    A.swimMix = lerp(A.swimMix || 0, sp > 1.2 ? 1 : 0, Math.min(1, dt * 3)); A.swimT = (A.swimT || 0) + dt * (A.swimMix > 0.5 ? 0.75 + sp / 12 : 1);
    sampleClip(C.tread, A.swimT); applyClip(R, A.wSwim);
    if (A.swimMix > 0.01) { sampleClip(C.swim, A.swimT); applyClip(R, A.wSwim * A.swimMix, { yOff: 0.47 }); }
  }
};
// eliminated: the dying clip plays out (falls, then lies still); returns false when there's no clip
function deathPose(R, t, dt) {
  const C = animClips().die; if (!C || !R || !R.arms) return false;
  sampleClip(C, t * 1.25); applyClip(R, Math.min(1, dt * 12 + (t < 0.05 ? 0.3 : 0)) , { rootXZ: true });
  if (R.weapon) R.weapon.visible = t < 0.4;
  return true;
}
