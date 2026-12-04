// ============================================================================
// 12-input — keyboard & mouse, and a full controller system (Xbox, PlayStation
// and other standard-mapping pads through the Gamepad API).
//   • four layouts: Builder Pro (default), Combat Pro, Quick Builder, Custom
//   • separate input contexts — combat, build, edit and menu — so a button
//     never does two things at once, and buttons held across a context change
//     are ignored until released
//   • tap / hold pairs (B: build / edit, D-pad down: Super / emotes), the
//     LB + RB chord for Elemental ability 3, auto-run, slide on hold
//   • look / ADS / build / edit sensitivity, deadzones, response curves,
//     aim assist, vibration, saved layouts, remapping with conflict checks
// ============================================================================
const PAD_NAMES = {
  xbox: ['A', 'B', 'X', 'Y', 'LB', 'RB', 'LT', 'RT', 'View', 'Menu', 'L3', 'R3', 'D-pad Up', 'D-pad Down', 'D-pad Left', 'D-pad Right'],
  ps: ['Cross', 'Circle', 'Square', 'Triangle', 'L1', 'R1', 'L2', 'R2', 'Touchpad', 'Options', 'L3', 'R3', 'D-pad Up', 'D-pad Down', 'D-pad Left', 'D-pad Right'],
};
const PAD_GLYPH = { xbox: ['A', 'B', 'X', 'Y', 'LB', 'RB', 'LT', 'RT', '⧉', '☰', 'L3', 'R3', '↑', '↓', '←', '→'], ps: ['✕', '○', '□', '△', 'L1', 'R1', 'L2', 'R2', '▭', '≡', 'L3', 'R3', '↑', '↓', '←', '→'] };
const PAD_FACE_COL = { xbox: ['#3fbf4f', '#e5433b', '#2f86ff', '#f0b51e'], ps: ['#7aa8ff', '#ff6a6a', '#e58ad8', '#3fd1a0'] };
// actions per context: [id, label, kind]. kind: press | tap (fires on release before the hold time) | hold (fires once held)
const PAD_ACTIONS = {
  combat: [['fire', 'Primary attack / elemental M1', 'press'], ['aim', 'Aim (ADS)', 'press'], ['jump', 'Jump', 'press'], ['build', 'Enter building mode', 'tap'], ['edit', 'Edit structure', 'hold'],
    ['interact', 'Reload / interact', 'press'], ['switchWeapon', 'Switch weapon', 'press'], ['ability1', 'Elemental ability 1', 'press'], ['ability2', 'Elemental ability 2', 'press'], ['ability3', 'Elemental ability 3', 'press'],
    ['super', 'Elemental Super Attack', 'tap'], ['emote', 'Emote wheel', 'hold'], ['inventory', 'Inventory', 'press'], ['ping', 'Ping', 'press'], ['comms', 'Team communication', 'press'],
    ['map', 'Map', 'press'], ['pause', 'Pause', 'press'], ['sprint', 'Sprint (double-tap: auto-run)', 'press'], ['crouch', 'Crouch (hold while sprinting: slide)', 'press']],
  build: [['wall', 'Wall', 'press'], ['ramp', 'Ramp', 'press'], ['floor', 'Floor', 'press'], ['roof', 'Roof', 'press'], ['place', 'Place selected piece', 'press'], ['nextPiece', 'Next piece', 'press'], ['prevPiece', 'Previous piece', 'press'],
    ['rotate', 'Rotate piece', 'press'], ['material', 'Change building material', 'press'], ['exitBuild', 'Leave building mode', 'tap'], ['edit', 'Edit structure', 'hold'], ['jump', 'Jump', 'press'], ['switchWeapon', 'Back to weapons', 'press'],
    ['interact', 'Interact', 'press'], ['inventory', 'Inventory', 'press'], ['ping', 'Ping', 'press'], ['map', 'Map', 'press'], ['pause', 'Pause', 'press'], ['sprint', 'Sprint', 'press'], ['crouch', 'Crouch', 'press']],
  edit: [['editSelect', 'Select tiles (release to confirm edit)', 'press'], ['editReset', 'Reset edit', 'press'], ['editCancel', 'Leave edit', 'tap'], ['jump', 'Jump', 'press'], ['map', 'Map', 'press'], ['pause', 'Pause', 'press']],
};
const PAD_CTX_NAME = { combat: 'Combat', build: 'Building', edit: 'Editing' };
const CHORD_LBRB = [4, 5];
function padPreset(id) {
  const combat = { fire: 7, aim: 6, jump: 0, build: 1, edit: 1, interact: 2, switchWeapon: 3, ability1: 4, ability2: 5, ability3: CHORD_LBRB, super: 13, emote: 13, inventory: 12, ping: 14, comms: 15, map: 8, pause: 9, sprint: 10, crouch: 11 };
  const build = { wall: 7, ramp: 6, floor: 5, roof: 4, place: -1, nextPiece: -1, prevPiece: -1, rotate: 11, material: 15, exitBuild: 1, edit: 1, jump: 0, switchWeapon: 3, interact: 2, inventory: 12, ping: 14, map: 8, pause: 9, sprint: 10, crouch: -1 };
  const edit = { editSelect: 7, editReset: 11, editCancel: 1, jump: 0, map: 8, pause: 9 };
  if (id === 'combatpro') { // crouch on B, build / edit on R3, bumpers cycle pieces
    Object.assign(combat, { build: 11, edit: 11, crouch: 1 });
    Object.assign(build, { wall: -1, floor: -1, roof: -1, ramp: 6, place: 7, nextPiece: 5, prevPiece: 4, rotate: 14, ping: 13, exitBuild: 11, edit: 11, crouch: 1 });
    Object.assign(edit, { editReset: 1, editCancel: 11 });
  } else if (id === 'quickbuilder') { // pieces on the D-pad and Square/X, RT places
    Object.assign(build, { wall: 12, ramp: 14, floor: 13, roof: 2, place: 7, nextPiece: 5, prevPiece: 4, material: 15, interact: -1, inventory: -1, ping: -1 });
  }
  return { combat, build, edit };
}
const PAD_PRESETS = [['builderpro', 'Builder Pro'], ['combatpro', 'Combat Pro'], ['quickbuilder', 'Quick Builder'], ['custom', 'Custom']];
const PAD_DEFAULTS = PAD_DEFAULTS_SAVE;
function padSettings() { const S = SET.data.pad; if (S.v !== 2) { for (const k in S) delete S[k]; Object.assign(S, JSON.parse(JSON.stringify(PAD_DEFAULTS))); } return S; }
function padLayout() { const S = padSettings(); return S.preset === 'custom' && S.custom ? S.custom : padPreset(S.preset); }
function padStyle() { const S = padSettings(); if (S.icons !== 'auto') return S.icons; const id = (INPUT.pad && INPUT.pad.id || INPUT.lastPadId || '').toLowerCase(); if (/xbox|xinput|045e/.test(id)) return 'xbox'; return /054c|playstation|dualsense|dualshock|^wireless controller|ps[345]/.test(id) ? 'ps' : 'xbox'; }
function padBtnName(b, style = padStyle()) { if (Array.isArray(b)) return b.map(x => PAD_NAMES[style][x]).join(' + '); return b < 0 || b == null ? 'Unbound' : PAD_NAMES[style][b]; }
function padGlyph(b, style = padStyle()) { if (Array.isArray(b)) return b.map(x => PAD_GLYPH[style][x]).join('+'); return b < 0 || b == null ? '—' : PAD_GLYPH[style][b]; }
// conflicts: two actions on one button in one context, unless one is a tap and the other a hold
function padConflicts(L) {
  const out = [];
  for (const ctx in PAD_ACTIONS) {
    const kinds = Object.fromEntries(PAD_ACTIONS[ctx].map(a => [a[0], a[2]])), m = L[ctx] || {}, ids = Object.keys(kinds);
    for (let i = 0; i < ids.length; i++) for (let j = i + 1; j < ids.length; j++) {
      const a = m[ids[i]], b = m[ids[j]]; if (a == null || b == null || a < 0 || b < 0) continue;
      if (Array.isArray(a) || Array.isArray(b)) { if (Array.isArray(a) && Array.isArray(b) && a.join() === b.join()) out.push({ ctx, a: ids[i], b: ids[j] }); continue; }
      if (a !== b) continue; const ka = kinds[ids[i]], kb = kinds[ids[j]];
      if ((ka === 'tap' && kb === 'hold') || (ka === 'hold' && kb === 'tap')) continue;
      out.push({ ctx, a: ids[i], b: ids[j] });
    }
  }
  return out;
}

const INPUT = {
  keys: new Set(), mouse: new Set(), tapKeys: new Set(), tapMouse: new Set(), wheel: 0, _wheel: 0, cur: new Map(), prev: new Map(), lookX: 0, lookY: 0,
  pad: null, padIndex: -1, padActive: false, padPrev: [], held: {}, latch: new Set(), ctx: 'menu', chord: null, padSprint: false, autoRun: false, l3Last: -9, crouchOn: false, r3T: -1,
  rebinding: null, padRebind: null, padMove: null, assist: null, disconnectedMid: false, lastPadId: '', time: 0,
  binds() { return SET.data.binds; },
  padBinds() { return padLayout().combat; }, // back-compat for callers
  down(a) { return !!this.cur.get(a); }, pressed(a) { return !!this.cur.get(a) && !this.prev.get(a); },
  moveAxis() {
    let x = 0, y = 0; const b = this.binds();
    if (this.keys.has(b.forward)) y += 1; if (this.keys.has(b.back)) y -= 1; if (this.keys.has(b.right)) x += 1; if (this.keys.has(b.left)) x -= 1;
    if (this.padMove) { x += this.padMove.x; y += this.padMove.y; }
    const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; } return { x, y };
  },
  gameCtx() { // which context the player is in right now
    if (!MATCH || !PLAYER || MATCH.paused || MATCH.phase === 'ended' || !$('#menu').classList.contains('hidden') || anyPanelOpen() || !$('#overlay').classList.contains('hidden')) return 'menu';
    if (PLAYER.editing) return 'edit'; if (PLAYER.mode === 'build') return 'build'; return 'combat';
  },
  poll(dt) {
    this.time += dt; this.prev = this.cur; this.cur = new Map(); const b = this.binds(), P = PLAYER, ctx = this.gameCtx();
    const buildOnly = ['wall', 'floor', 'ramp', 'roof', 'material', 'rotate', 'edit'], combatOnly = ['slot1', 'slot2', 'slot3', 'slot4', 'slot5', 'element', 'reload', 'ping', 'comms'];
    if (ctx === 'edit') { // keyboard edit: LMB selects, R resets, the edit key leaves (confirming)
      if (this.keys.has(b.reload) || this.tapKeys.has(b.reload)) this.cur.set('editReset', true);
      if (this.tapKeys.has(b.edit)) this.cur.set('editConfirm', true);
      for (const act of ['jump', 'map', 'forward', 'back', 'left', 'right', 'sprint', 'crouch']) if (this.keys.has(b[act]) || this.tapKeys.has(b[act])) this.cur.set(act, true);
      if (this.mouse.has(0) || this.tapMouse.has(0)) this.cur.set('editSelect', true);
    } else if (ctx !== 'menu' || (MATCH && !MATCH.paused && MATCH.phase !== 'ended')) {
      for (const act in b) {
        if (buildOnly.includes(act) && ctx !== 'build') continue; if (combatOnly.includes(act) && ctx === 'build') continue;
        if (this.keys.has(b[act]) || this.tapKeys.has(b[act])) this.cur.set(act, true);
      }
      if (ctx !== 'menu') { const m = (i) => this.mouse.has(i) || this.tapMouse.has(i); if (m(0)) this.cur.set('fire', true); if (m(2)) this.cur.set('aim', true); if (m(1)) this.cur.set('ping', true); }
    }
    this.tapKeys.clear(); this.tapMouse.clear();
    this.wheel = this._wheel; this._wheel = 0;
    this.pollPad(dt, ctx);
  },
  findPad() {
    const pads = navigator.getGamepads ? [...navigator.getGamepads()].filter(p => p && p.connected !== false) : [];
    if (!pads.length) return null; let p = pads.find(q => q.index === this.padIndex);
    // switch to another pad the moment it is used
    for (const q of pads) if (q !== p && q.buttons.some(b => b.pressed) ) { p = q; break; }
    return p || pads[0];
  },
  pollPad(dt, ctx) {
    const p = this.findPad();
    if (!p) { if (this.pad) this.lostPad(); return; }
    if (!this.pad || this.padIndex !== p.index) { toast(`Controller connected: ${esc(p.id.split('(')[0].trim() || 'Gamepad')}`); this.latch = new Set(p.buttons.map((b, i) => b.pressed ? i : -1).filter(i => i >= 0)); this.held = {}; if (this.disconnectedMid) { this.disconnectedMid = false; toast('Controller reconnected — press Menu / Options to resume'); } }
    this.pad = p; this.padIndex = p.index; this.lastPadId = p.id;
    const S = padSettings(), L = padLayout(), dzL = S.dzL / 100, dzR = S.dzR / 100;
    const pressed = p.buttons.map((b, i) => !!b && (b.pressed || b.value > (i === 6 || i === 7 ? 0.12 : 0.5)));
    // rebinding capture (settings screen)
    if (this.padRebind) { this.captureRebind(pressed); this.padPrev = pressed; return; }
    const dz = (v, d) => Math.abs(v) < d ? 0 : Math.sign(v) * (Math.abs(v) - d) / (1 - d);
    const curve = v => S.curve === 'linear' ? v : S.curve === 'smooth' ? Math.sign(v) * Math.abs(v) ** 1.6 : Math.sign(v) * Math.abs(v) ** 2.3;
    let lx = dz(p.axes[0] || 0, dzL), ly = dz(p.axes[1] || 0, dzL); const rx = dz(p.axes[2] || 0, dzR), ry = dz(p.axes[3] || 0, dzR);
    if (Math.hypot(lx, ly) + Math.hypot(rx, ry) > 0 || pressed.some(Boolean)) this.padActive = true;
    // context change: anything held stays inert until released (no lobby → game or build → combat bleed-through)
    if (ctx !== this.ctx) { this.latch = new Set(pressed.map((v, i) => v ? i : -1).filter(i => i >= 0)); this.held = {}; this.chord = null; this.ctx = ctx; this.r3T = -1; }
    for (const i of [...this.latch]) if (!pressed[i]) this.latch.delete(i);
    const live = pressed.map((v, i) => v && !this.latch.has(i)), was = this.padPrev.map((v, i) => v && !this.latch.has(i));
    for (let i = 0; i < live.length; i++) { if (live[i]) { if (!this.held[i]) this.held[i] = { t: 0, fired: false }; else this.held[i].t += dt; } }
    const ended = []; for (const i in this.held) if (!live[i]) { ended.push([+i, this.held[i]]); delete this.held[i]; }
    this.padPrev = pressed;
    if (ctx === 'menu') { this.padMove = null; UINAV.pad(p, live, was, lx, ly, rx, ry, dt); return; }
    // movement & auto-run
    if (this.autoRun) { if (ly > 0.35 || !PLAYER || PLAYER.state !== 'ground') this.autoRun = false; else if (Math.hypot(lx, ly) < 0.3) ly = -1; }
    this.padMove = { x: lx, y: -ly };
    // look
    if (PLAYER && PLAYER.alive && !MATCH.paused) {
      const ads = PLAYER.ads && ctx === 'combat', mult = ctx === 'build' ? S.buildMult : ctx === 'edit' ? S.editMult : 1;
      let kx = (ads ? S.adsX : S.lookX) / 100 * 7 * mult, ky = (ads ? S.adsY : S.lookY) / 100 * 5 * mult;
      const as = ctx === 'combat' ? aimAssist(dt, rx, ry, ads, S.aimAssist / 100) : 1; kx *= as; ky *= as;
      PLAYER.yaw -= curve(rx) * kx * dt; PLAYER.pitch = clamp(PLAYER.pitch - curve(ry) * ky * dt * (S.invert ? -1 : 1), -1.45, 1.45);
    }
    const map = L[ctx] || {}, kinds = Object.fromEntries(PAD_ACTIONS[ctx].map(a => [a[0], a[2]]));
    const out = (act) => this.cur.set(act, true), holdT = (act) => act === 'edit' ? S.editHold : act === 'emote' ? 0.3 : 0.25;
    // chords (LB + RB): a bumper waits a moment for its partner before it counts as a single press
    const chords = Object.entries(map).filter(([, v]) => Array.isArray(v));
    const consumed = new Set();
    for (const [act, [a, b]] of chords) {
      const ha = this.held[a], hb = this.held[b];
      if (ha && hb && !ha.chordDone && !hb.chordDone && !ha.lateSent && !hb.lateSent) { ha.chordDone = hb.chordDone = true; ha.fired = hb.fired = true; out(act); }
      if ((ha && ha.chordDone) || (hb && hb.chordDone)) { consumed.add(a); consumed.add(b); }
    }
    const chordBtns = new Set(chords.flatMap(([, v]) => v));
    for (const act in map) {
      const btn = map[act]; if (Array.isArray(btn) || btn == null || btn < 0) continue; if (consumed.has(btn)) continue;
      const h = this.held[btn], kind = kinds[act] || 'press', partner = Object.entries(map).find(([o, v]) => o !== act && v === btn && (kinds[o] === 'tap' || kinds[o] === 'hold'));
      if (kind === 'press') {
        if (!h) continue;
        if (chordBtns.has(btn) && !h.chordDone) { if (h.t < 0.09) continue; if (!h.lateSent) { h.lateSent = true; out(act); continue; } } // single bumper after the chord window
        out(act);
      } else if (kind === 'hold') { if (h && !h.fired && h.t >= holdT(act) && (act !== 'edit' || editTarget(PLAYER))) { h.fired = true; out(act); } } // edit only takes the hold when something can be edited
      else if (kind === 'tap') {
        if (!partner) { if (h && h.t === 0) out(act); continue; } // tap with no hold partner fires on press
        const e = ended.find(([i]) => i === btn); if (e && !e[1].fired && (e[1].t < holdT(partner[0]) || partner[0] === 'edit')) out(act);
      }
    }
    // translate pad actions into game actions
    const D = (a) => this.cur.get(a);
    if (ctx === 'combat' || ctx === 'build') {
      if (D('interact')) { if (PC.interact) this.cur.set('interact', true); else { this.cur.delete('interact'); this.cur.set('reload', true); } }
      // L3: sprint toggle; double-tap: auto-run
      if (D('sprint') && !this.prev.get('padL3')) { if (S.autoRun && this.time - this.l3Last < 0.32) { this.autoRun = !this.autoRun; toast(this.autoRun ? 'Auto-run on' : 'Auto-run off'); } else this.padSprint = !this.padSprint; this.l3Last = this.time; this.crouchOn = false; }
      if (D('sprint')) this.cur.set('padL3', true); this.cur.delete('sprint');
      if (this.padMove.y < 0.2 && !this.autoRun) this.padSprint = false; if (this.padSprint || this.autoRun) this.cur.set('sprint', true);
      // R3: tap crouch (toggle); hold while sprinting: slide
      if (D('crouch')) { if (this.r3T < 0) { this.r3T = 0; if (!this.padSprint) { this.crouchOn = !this.crouchOn; this.r3T = 99; } } else this.r3T += dt; }
      else { if (this.r3T >= 0 && this.r3T < S.slideHold) { this.crouchOn = !this.crouchOn; this.padSprint = false; } this.r3T = -1; }
      this.cur.delete('crouch'); if (this.crouchOn || (this.r3T >= S.slideHold && this.r3T < 90)) this.cur.set('crouch', true);
      if (this.r3T >= S.slideHold && this.r3T < 90) this.crouchOn = false;
    }
    if (ctx === 'build') { if (D('exitBuild')) this.cur.set('build', true); }
    if (D('edit')) this.cur.set('editHold', true);
    if (D('pause') && !this.prev.get('pause')) togglePause();
    this.cur.set('padCtx:' + ctx, true);
  },
  captureRebind(pressed) {
    const R = this.padRebind; const now = pressed.map((v, i) => v && !this.padPrev[i] ? i : -1).filter(i => i >= 0);
    if (!R.first) { if (now.length) { R.first = now[0]; R.t = performance.now(); if (now.length > 1) { this.finishRebind([now[0], now[1]]); } } return; }
    if (now.length && now[0] !== R.first && R.chordOk && performance.now() - R.t < 150) { this.finishRebind([R.first, now[0]].sort((a, b) => a - b)); return; }
    if (performance.now() - R.t > 160 || !pressed[R.first]) this.finishRebind(R.first);
  },
  finishRebind(btn) { const R = this.padRebind; this.padRebind = null; padSetBinding(R.ctx, R.act, btn); this.latch = new Set(this.padPrev.map((v, i) => v ? i : -1).filter(i => i >= 0)); if (typeof renderSettings === 'function') renderSettings('pad'); },
  lostPad() {
    const wasActive = this.padActive; this.pad = null; this.padIndex = -1; this.padMove = null; this.held = {}; this.cur = new Map(); this.padSprint = false; this.autoRun = false; this.crouchOn = false;
    toast('Controller disconnected'); this.padActive = false;
    if (wasActive && MATCH && !MATCH.paused && MATCH.phase !== 'ended' && $('#menu').classList.contains('hidden')) { this.disconnectedMid = true; togglePause(true); const o = $('#overlay .box'); if (o) o.insertAdjacentHTML('afterbegin', '<div class="pad-lost">🎮 Controller disconnected — reconnect it, or carry on with mouse and keyboard.</div>'); }
  },
};
function padSetBinding(ctx, act, btn) {
  const S = padSettings(); if (S.preset !== 'custom' || !S.custom) { S.custom = JSON.parse(JSON.stringify(padLayout())); S.preset = 'custom'; }
  S.custom[ctx][act] = btn; SET.save();
}
// --- aim assist: slows the look near a target and gently follows it; a fresh ADS snaps partway on ---------------
const _aaV = new THREE.Vector3();
function aimAssist(dt, rx, ry, ads, k) {
  INPUT.assist = null; if (k <= 0 || !PLAYER || PLAYER.mode === 'build') return 1;
  const cp = camera.position, yaw = PLAYER.yaw, pitch = PLAYER.pitch, fx = -Math.sin(yaw) * Math.cos(pitch), fy = Math.sin(pitch), fz = -Math.cos(yaw) * Math.cos(pitch);
  let best = null, bd = 1e9; const cone = (ads ? 0.16 : 0.11);
  for (const t of ACTORS) {
    if (t === PLAYER || !t.alive || (t.team === PLAYER.team && !t.dummy) || t.state === 'plane') continue;
    _aaV.set(t.pos.x - cp.x, t.pos.y + 1.25 - cp.y, t.pos.z - cp.z); const d = _aaV.length(); if (d > 110 || d < 1) continue;
    const ang = Math.acos(clamp((_aaV.x * fx + _aaV.y * fy + _aaV.z * fz) / d, -1, 1)); if (ang > cone) continue;
    const score = ang + d * 0.0015; if (score < bd) { const h = raycastWorld(cp, _aaV.clone().divideScalar(d), d - 0.8, { skip: c => c.ref && c.ref.building && c.ref.owner === PLAYER }); if (h && h.t < d - 1.2) continue; bd = score; best = { t, d }; }
  }
  if (!best) { INPUT.aaWasAds = ads; return 1; }
  const t = best.t; _aaV.set(t.pos.x - cp.x, t.pos.y + 1.25 - cp.y, t.pos.z - cp.z);
  const wantYaw = Math.atan2(-_aaV.x, -_aaV.z), wantPitch = Math.atan2(_aaV.y, Math.hypot(_aaV.x, _aaV.z));
  let dy = wantYaw - yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); const dp = wantPitch - pitch;
  const moving = Math.abs(rx) + Math.abs(ry) > 0.05 || (INPUT.padMove && Math.hypot(INPUT.padMove.x, INPUT.padMove.y) > 0.2);
  let pull = (ads ? 3.2 : moving ? 1.4 : 0) * k * dt; if (ads && !INPUT.aaWasAds) pull = 0.6 * k; // ADS snap
  pull = Math.min(1, pull); PLAYER.yaw += dy * pull; PLAYER.pitch += dp * pull; INPUT.aaWasAds = ads;
  INPUT.assist = { target: t, strength: k };
  return 1 - 0.38 * k; // slowdown while on target
}
function padRumble(intensity, ms) { const p = INPUT.pad; if (!p || !padSettings().vibration || !INPUT.padActive || !p.vibrationActuator) return; try { p.vibrationActuator.playEffect('dual-rumble', { duration: ms, strongMagnitude: intensity, weakMagnitude: intensity * 0.6 }); } catch (e) { } }
function keyLabel(code) { if (!code) return '—'; return code.replace(/^Key/, '').replace(/^Digit/, '').replace('ShiftLeft', 'Shift').replace('ControlLeft', 'Ctrl').replace('AltLeft', 'Alt').replace('Space', 'Space').replace('Arrow', ''); }
function keyName(act) {
  if (INPUT.padActive && INPUT.pad) {
    const L = padLayout(), ctx = PLAYER && PLAYER.mode === 'build' && L.build[act] != null ? 'build' : 'combat';
    const alias = { reload: 'interact', harvest: 'switchWeapon', element: 'switchWeapon', forward: null, back: null, left: null, right: null, material: 'material', rotate: 'rotate', emote: 'emote' }[act];
    const id = alias === undefined ? act : alias; if (id === null) return 'Left stick';
    const b = (L[ctx] && L[ctx][id] != null ? L[ctx][id] : L.build[id] ?? L.edit[id]); if (b == null) return keyLabel(SET.data.binds[act]);
    return padGlyph(b) + (act === 'super' ? ' (tap)' : act === 'emote' ? ' (hold)' : act === 'edit' ? ' (hold)' : '');
  }
  return keyLabel(SET.data.binds[act]);
}
// any in-game panel that should take the mouse / controller instead of the game
function anyPanelOpen() { for (const id of ['#inv', '#bigmap', '#wheel', '#elevPanel', '#commsPanel']) { const e = $(id); if (e && !e.classList.contains('hidden')) return true; } return false; }
function closeTopPanel() {
  const vis = id => { const e = $(id); return e && !e.classList.contains('hidden'); };
  if (vis('#elevPanel')) { elevPanel(null); return true; } if (vis('#commsPanel')) { commsPanel(false); return true; }
  if (vis('#inv')) { toggleInventory(false); return true; } if (vis('#bigmap')) { toggleMap(); return true; } if (vis('#wheel')) { toggleEmoteWheel(); return true; }
  return false;
}
addEventListener('keydown', e => {
  if (INPUT.rebinding) { e.preventDefault(); const act = INPUT.rebinding; INPUT.rebinding = null; if (e.code !== 'Escape') { SET.data.binds[act] = e.code; SET.save(); } renderSettings && renderSettings('controls'); return; }
  if (e.code === 'Tab' || e.code === 'Space') e.preventDefault();
  if (e.code === 'Escape') { if (INPUT.padRebind) { INPUT.padRebind = null; renderSettings('pad'); return; } if (LOBBY_MM.on) { lobbyMatchmake(false); return; } if (PLAYER && PLAYER.editing) { editEnd(PLAYER, false); return; } if (closeTopPanel()) return; if (MATCH && MATCH.phase !== 'ended') togglePause(); else if (MATCH && MATCH.phase === 'ended') leaveMatch(); else closeOverlay(); return; }
  if (UINAV.keyboard(e)) return;
  if (!e.repeat) INPUT.tapKeys.add(e.code); INPUT.keys.add(e.code); INPUT.padActive = false; AUDIO.init(); AUDIO.resume();
});
addEventListener('keyup', e => INPUT.keys.delete(e.code));
addEventListener('blur', () => { INPUT.keys.clear(); INPUT.mouse.clear(); });
renderer.domElement.addEventListener('mousedown', e => {
  AUDIO.init(); AUDIO.resume();
  if (MATCH && !MATCH.paused && MATCH.phase !== 'ended' && document.pointerLockElement !== renderer.domElement) { renderer.domElement.requestPointerLock(); return; }
  INPUT.mouse.add(e.button); INPUT.tapMouse.add(e.button); INPUT.padActive = false;
});
addEventListener('mouseup', e => INPUT.mouse.delete(e.button));
addEventListener('contextmenu', e => { if (MATCH) e.preventDefault(); });
addEventListener('wheel', e => { if (document.pointerLockElement) INPUT._wheel += Math.sign(e.deltaY); }, { passive: true });
addEventListener('mousemove', e => {
  if (document.pointerLockElement !== renderer.domElement || !PLAYER || !MATCH || MATCH.paused) return;
  const g = SET.data.game, s = 0.0022 * g.sens * (PLAYER.ads ? g.adsSens : 1) * (PLAYER.editing ? 1.2 : 1);
  PLAYER.yaw -= e.movementX * s; PLAYER.pitch = clamp(PLAYER.pitch - e.movementY * s * (g.invertY ? -1 : 1), -1.45, 1.45);
});
document.addEventListener('pointerlockchange', () => { if (!document.pointerLockElement && MATCH && !MATCH.paused && MATCH.phase !== 'ended' && !anyPanelOpen() && !MATCH.training && !INPUT.padActive) togglePause(true); });
addEventListener('gamepadconnected', () => { INPUT.padActive = true; });
addEventListener('gamepaddisconnected', e => { if (INPUT.pad && e.gamepad && e.gamepad.index === INPUT.padIndex) INPUT.lostPad(); });

// ---------------------------------------------------------------------------
// Controller navigation for every menu: lobby, locker, shop, passes, quests,
// settings, the pause menu and in-game panels. D-pad / left stick move focus,
// A / Cross confirms, B / Circle goes back, LB / RB switch tabs, the right stick
// turns the character preview and the triggers zoom it.
// ---------------------------------------------------------------------------
const UINAV = {
  el: null, rep: 0, dirPrev: null,
  root() { // the top-most visible surface that owns focus
    for (const id of ['#elevPanel', '#commsPanel', '#mmPanel', '#overlay', '#inv', '#wheel', '#bigmap', '#menu']) { const e = $(id); if (e && !e.classList.contains('hidden')) return e; }
    return null;
  },
  items(root) {
    if (!root) return []; return [...root.querySelectorAll('button, [data-nav], input, select, .card, .lk-card, [data-tab], [data-slot], [data-i], a[href]')]
      .filter(e => { if (e.disabled) return false; const r = e.getBoundingClientRect(); return r.width > 2 && r.height > 2 && r.bottom > 0 && r.top < innerHeight && getComputedStyle(e).visibility !== 'hidden'; });
  },
  set(el) { if (this.el) this.el.classList.remove('padfocus'); this.el = el; if (el) { el.classList.add('padfocus'); el.scrollIntoView({ block: 'nearest', inline: 'nearest' }); } },
  focusFirst(root) { const it = this.items(root); this.set(it.find(e => e.classList.contains('on') || e.classList.contains('primary')) || it[0] || null); },
  valid(root) { return this.el && root && root.contains(this.el) && this.items(root).includes(this.el); },
  move(dx, dy) {
    const root = this.root(), it = this.items(root); if (!it.length) return; if (!this.valid(root)) { this.focusFirst(root); return; }
    const r = this.el.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2; let best = null, bs = 1e9;
    for (const e of it) { if (e === this.el) continue; const q = e.getBoundingClientRect(), ex = q.left + q.width / 2, ey = q.top + q.height / 2, vx = ex - cx, vy = ey - cy; const along = vx * dx + vy * dy; if (along <= 4) continue; const across = Math.abs(vx * dy - vy * dx); const s = along + across * 2.2; if (s < bs) { bs = s; best = e; } }
    if (best) { this.set(best); AUDIO.tone && AUDIO.tone('ui', { f: 1500, dur: 0.02, vol: 0.05 }); }
  },
  activate() {
    const el = this.el; if (!el) return; AUDIO.init(); AUDIO.resume();
    if (el.tagName === 'INPUT' && el.type === 'checkbox') { el.checked = !el.checked; el.dispatchEvent(new Event('change')); return; }
    if (el.tagName === 'INPUT' && el.type === 'range') return; if (el.tagName === 'SELECT') { this.adjust(1); return; }
    if (el.tagName === 'INPUT') { el.focus(); return; }
    el.click(); setTimeout(() => { const root = this.root(); if (!this.valid(root)) this.focusFirst(root); }, 0);
  },
  adjust(s) { // left / right on sliders and selects
    const el = this.el; if (!el) return false;
    if (el.tagName === 'INPUT' && el.type === 'range') { const st = +el.step || 1; el.value = clamp(+el.value + st * s, +el.min, +el.max); el.dispatchEvent(new Event('input')); el.dispatchEvent(new Event('change')); return true; }
    if (el.tagName === 'SELECT') { el.selectedIndex = (el.selectedIndex + s + el.options.length) % el.options.length; el.dispatchEvent(new Event('change')); return true; }
    return false;
  },
  back() {
    if (INPUT.padRebind) { INPUT.padRebind = null; renderSettings('pad'); return; }
    if (LOBBY_MM.on) { lobbyMatchmake(false); return; }
    if (closeTopPanel()) return;
    if (MATCH && MATCH.paused && !$('#overlay').classList.contains('hidden')) { const b = $('#pBack') || $('#pResume'); if (b) b.click(); return; }
    if (MATCH && MATCH.phase === 'ended') return;
    if (!$('#menu').classList.contains('hidden')) { if (PLAY_OPEN.modes) { PLAY_OPEN.modes = false; renderTab(); return; } if (TAB !== 'play') { TAB = 'play'; LOBBY.preview = null; showMenu(); this.focusFirst(this.root()); } }
  },
  tab(s) { // LB / RB
    const sub = $$('#setHost [data-st]'); if (sub.length && TAB === 'settings' || ($('#overlay #setHost') && sub.length)) { const i = sub.findIndex(b => b.classList.contains('primary')); const n = sub[(i + s + sub.length) % sub.length]; n.click(); this.focusFirst(this.root()); return; }
    if ($('#menu').classList.contains('hidden') || !$('#overlay').classList.contains('hidden')) return;
    const ids = TABS.map(t => t[0]); const i = ids.indexOf(TAB); TAB = ids[(i + s + ids.length) % ids.length]; LOBBY.preview = null; AUDIO.ui(); showMenu(); this.focusFirst(this.root());
  },
  pad(p, live, was, lx, ly, rx, ry, dt) {
    const P = (i) => live[i] && !was[i], root = this.root();
    if (root && !this.valid(root) && !(document.activeElement && document.activeElement.tagName === 'INPUT' && document.activeElement.type === 'text')) this.focusFirst(root);
    // directional focus with repeat
    let dir = null; if (live[12] || ly < -0.6) dir = 'u'; else if (live[13] || ly > 0.6) dir = 'd'; else if (live[14] || lx < -0.6) dir = 'l'; else if (live[15] || lx > 0.6) dir = 'r';
    if (dir) { if (dir !== this.dirPrev) { this.rep = 0.38; this.go(dir); } else { this.rep -= dt; if (this.rep <= 0) { this.rep = 0.11; this.go(dir); } } } this.dirPrev = dir;
    if (P(0)) this.activate(); if (P(1)) this.back();
    const lobby = !$('#menu').classList.contains('hidden') && $('#overlay').classList.contains('hidden');
    if (P(4)) this.tab(-1); if (P(5)) this.tab(1);
    if (lobby) {
      if (P(3) && TAB === 'play' && $('#playBtn')) { $('#playBtn').click(); }            // Y: ready up / play
      if (P(2) && TAB === 'play' && $('#plToggle')) { $('#plToggle').click(); this.focusFirst(this.root()); } // X: party panel
      if (P(8)) { $('#setBtn').click(); this.focusFirst(this.root()); }                   // View: settings
      if (LOBBY.rig) { LOBBY.rig.root.rotation.y += rx * 3 * dt; const zt = (p.buttons[7]?.value || 0) - (p.buttons[6]?.value || 0); LOBBY.zoom = clamp((LOBBY.zoom || 1) + zt * 1.6 * dt, 1, 2.2); if (Math.abs(ry) > 0.2) LOBBY.zoom = clamp(LOBBY.zoom - ry * 1.2 * dt, 1, 2.2); }
    } else if (root && Math.abs(ry) > 0.2) { const sc = root.querySelector('.inv-body, .box, #tabBody') || root; sc.scrollTop += ry * 600 * dt; }
    if (P(9)) { if (MATCH && MATCH.phase !== 'ended' && !anyPanelOpen()) togglePause(); else if (anyPanelOpen()) closeTopPanel(); }
    // the in-game panels' own buttons close them again
    const L = padLayout().combat; if (MATCH && !MATCH.paused) { if (P(L.map) && !$('#bigmap').classList.contains('hidden')) toggleMap(); else if (P(L.inventory) && $('#inv') && !$('#inv').classList.contains('hidden')) toggleInventory(false); }
  },
  go(d) { if (this.el && (d === 'l' || d === 'r') && this.adjust(d === 'l' ? -1 : 1)) return; this.move(d === 'l' ? -1 : d === 'r' ? 1 : 0, d === 'u' ? -1 : d === 'd' ? 1 : 0); },
  keyboard(e) { // arrow keys / Enter drive the same navigation in menus and in-game panels
    if (!MATCH || MATCH.paused || anyPanelOpen()) {
      if (document.activeElement && ['INPUT', 'SELECT', 'TEXTAREA'].includes(document.activeElement.tagName) && document.activeElement.type !== 'range' && document.activeElement.type !== 'checkbox') return false;
      const m = { ArrowUp: 'u', ArrowDown: 'd', ArrowLeft: 'l', ArrowRight: 'r' }[e.code]; if (m) { e.preventDefault(); if (!this.valid(this.root())) this.focusFirst(this.root()); else this.go(m); return true; }
      if (e.code === 'Enter' && this.el && this.valid(this.root())) { e.preventDefault(); this.activate(); return true; }
    }
    return false;
  },
};
addEventListener('mousemove', () => { if (UINAV.el && !INPUT.padActive) UINAV.set(null); });
