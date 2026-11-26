// ============================================================================
// 12-input — keyboard & mouse, gamepads (Xbox / PlayStation / standard) via the
// Gamepad API, Builder-Pro-style default layout, full remapping.
// ============================================================================
const PAD_BTN = ['A / Cross', 'B / Circle', 'X / Square', 'Y / Triangle', 'LB / L1', 'RB / R1', 'LT / L2', 'RT / R2', 'View / Touchpad', 'Menu / Options', 'L3', 'R3', 'D-pad Up', 'D-pad Down', 'D-pad Left', 'D-pad Right'];
const PAD_SHORT = ['A', 'B', 'X', 'Y', 'LB', 'RB', 'LT', 'RT', 'View', 'Menu', 'L3', 'R3', '↑', '↓', '←', '→'];
const DEFAULT_PAD = { jump: 0, build: 1, interact: 2, harvest: 3, ability1: 4, ability2: 5, aim: 6, fire: 7, map: 8, pause: 9, sprint: 10, crouch: 11, ability3: 12, superEmote: 13, prevWeapon: 14, nextWeapon: 15, padWall: 7, padRamp: 6, padFloor: 4, padRoof: 5 };
const PAD_LABEL = { jump: 'Jump', build: 'Build mode / confirm', interact: 'Interact / reload', harvest: 'Harvesting tool', ability1: 'Elemental ability 1', ability2: 'Elemental ability 2', aim: 'Aim', fire: 'Fire / M1', map: 'World map', pause: 'Pause', sprint: 'Sprint', crouch: 'Crouch / slide', ability3: 'Elemental ability 3', superEmote: 'Super (tap) / emote (hold)', prevWeapon: 'Previous weapon', nextWeapon: 'Next weapon', padWall: 'Build: wall', padRamp: 'Build: ramp', padFloor: 'Build: floor', padRoof: 'Build: roof' };
const INPUT = {
  keys: new Set(), mouse: new Set(), tapKeys: new Set(), tapMouse: new Set(), wheel: 0, _wheel: 0, cur: new Map(), prev: new Map(), lookX: 0, lookY: 0, pad: null, padActive: false, padBuild: false, padPrev: [], dHold: 0, padSprint: false, rebinding: null,
  binds() { return SET.data.binds; }, padBinds() { return Object.assign({}, DEFAULT_PAD, SET.data.pad.binds || {}); },
  down(a) { return !!this.cur.get(a); }, pressed(a) { return !!this.cur.get(a) && !this.prev.get(a); },
  moveAxis() {
    let x = 0, y = 0; const b = this.binds();
    if (this.keys.has(b.forward)) y += 1; if (this.keys.has(b.back)) y -= 1; if (this.keys.has(b.right)) x += 1; if (this.keys.has(b.left)) x -= 1;
    if (this.padMove) { x += this.padMove.x; y += this.padMove.y; }
    const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; } return { x, y };
  },
  poll(dt) {
    this.prev = this.cur; this.cur = new Map(); const b = this.binds(), inBuild = PLAYER && PLAYER.mode === 'build';
    for (const act in b) { if (['wall', 'floor', 'ramp', 'roof', 'material', 'rotate'].includes(act) && !inBuild) continue; if (['slot1', 'slot2', 'slot3', 'slot4', 'element', 'reload'].includes(act) && inBuild) continue; if (this.keys.has(b[act]) || this.tapKeys.has(b[act])) this.cur.set(act, true); }
    // taps that went down and up between two frames still count as one press
    const m = (i) => this.mouse.has(i) || this.tapMouse.has(i);
    if (m(0)) this.cur.set('fire', true); if (m(2)) this.cur.set('aim', true); if (m(1)) this.cur.set('ping', true);
    this.tapKeys.clear(); this.tapMouse.clear();
    this.wheel = this._wheel; this._wheel = 0;
    this.pollPad(dt);
  },
  pollPad(dt) {
    const pads = navigator.getGamepads ? [...navigator.getGamepads()].filter(Boolean) : []; const p = pads[0];
    if (!p) { if (this.pad) { this.pad = null; this.padMove = null; toast('Controller disconnected'); } return; }
    if (!this.pad) toast(`Controller connected: ${p.id.split('(')[0].trim()}`); this.pad = p;
    const S = SET.data.pad, B = this.padBinds(), btn = i => p.buttons[i] && (p.buttons[i].value > (i === 6 || i === 7 ? S.dzT : 0.5) || p.buttons[i].pressed);
    const dz = (v, d) => Math.abs(v) < d ? 0 : Math.sign(v) * (Math.abs(v) - d) / (1 - d);
    const curve = v => S.curve === 'linear' ? v : Math.sign(v) * Math.abs(v) ** 2;
    const lx = dz(p.axes[0] || 0, S.dzL), ly = dz(p.axes[1] || 0, S.dzL), rx = dz(p.axes[2] || 0, S.dzR), ry = dz(p.axes[3] || 0, S.dzR);
    const any = Math.abs(lx) + Math.abs(ly) + Math.abs(rx) + Math.abs(ry) > 0 || p.buttons.some(b => b.pressed);
    if (any) this.padActive = true;
    this.padMove = { x: lx, y: -ly };
    if (PLAYER && PLAYER.alive && MATCH && !MATCH.paused) {
      const inBuild = PLAYER.mode === 'build', ads = PLAYER.ads;
      const sens = (ads ? S.adsSens : inBuild ? S.buildSens : 1) * 2.8 * dt;
      PLAYER.yaw -= curve(rx) * S.sensX * sens; PLAYER.pitch = clamp(PLAYER.pitch - curve(ry) * S.sensY * sens * (S.invert ? -1 : 1), -1.45, 1.45);
    }
    const inBuild = PLAYER && PLAYER.mode === 'build'; this.padBuild = inBuild;
    const map = (act) => btn(B[act]);
    const set = (act, v) => { if (v) this.cur.set(act, true); };
    set('jump', map('jump')); set('build', map('build')); set('harvest', map('harvest')); set('map', map('map')); set('crouch', map('crouch'));
    if (inBuild) { set('padWall', map('padWall')); set('padRamp', map('padRamp')); set('padFloor', map('padFloor')); set('padRoof', map('padRoof')); }
    else { set('fire', map('fire')); set('aim', map('aim')); set('ability1', map('ability1')); set('ability2', map('ability2')); }
    set('ability3', map('ability3')); set('prevWeapon', map('prevWeapon')); set('nextWeapon', map('nextWeapon'));
    // X: interact when something is in reach, otherwise reload
    if (map('interact')) set(PC.interact ? 'interact' : 'reload', true);
    // L3 toggles sprint on the pad
    const l3 = map('sprint'), l3p = l3 && !this.padPrev[B.sprint]; if (l3p) this.padSprint = !this.padSprint; if (this.padMove.y < 0.2) this.padSprint = false; set('sprint', this.padSprint);
    // D-pad down: tap = super, hold = emote wheel
    if (map('superEmote')) { this.dHold += dt; if (this.dHold > 0.35 && !this.dHeldFired) { this.dHeldFired = true; set('emote', true); } } else { if (this.dHold > 0 && this.dHold <= 0.35) set('super', true); this.dHold = 0; this.dHeldFired = false; }
    if (map('pause') && !this.padPrev[B.pause]) togglePause();
    this.padPrev = p.buttons.map(b => b.pressed);
  },
};
function padRumble(intensity, ms) { const p = INPUT.pad; if (!p || !SET.data.pad.vibration || !p.vibrationActuator) return; try { p.vibrationActuator.playEffect('dual-rumble', { duration: ms, strongMagnitude: intensity, weakMagnitude: intensity * 0.6 }); } catch (e) { } }
function keyLabel(code) { if (!code) return '—'; return code.replace(/^Key/, '').replace(/^Digit/, '').replace('ShiftLeft', 'Shift').replace('ControlLeft', 'Ctrl').replace('AltLeft', 'Alt').replace('Space', 'Space').replace('Arrow', ''); }
function keyName(act) {
  if (INPUT.padActive && INPUT.pad) { const B = INPUT.padBinds(); const m = { interact: 'interact', jump: 'jump', ability1: 'ability1', ability2: 'ability2', ability3: 'ability3', super: 'superEmote', harvest: 'harvest', build: 'build', forward: null, back: null }[act]; if (m) return PAD_SHORT[B[m]]; if (act === 'forward' || act === 'back') return 'Left stick'; }
  return keyLabel(SET.data.binds[act]);
}
addEventListener('keydown', e => {
  if (INPUT.rebinding) { e.preventDefault(); const act = INPUT.rebinding; INPUT.rebinding = null; if (e.code !== 'Escape') { SET.data.binds[act] = e.code; SET.save(); } renderSettings && renderSettings('controls'); return; }
  if (e.code === 'Tab' || e.code === 'Space') e.preventDefault();
  if (e.code === 'Escape') { if ($('#inv') && !$('#inv').classList.contains('hidden')) { toggleInventory(false); return; } if (!$('#bigmap').classList.contains('hidden')) { toggleMap(); return; } if (!$('#wheel').classList.contains('hidden')) { toggleEmoteWheel(); return; } if (MATCH && MATCH.phase !== 'ended') togglePause(); else if (MATCH && MATCH.phase === 'ended') leaveMatch(); else closeOverlay(); return; }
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
  const g = SET.data.game, s = 0.0022 * g.sens * (PLAYER.ads ? g.adsSens : 1);
  PLAYER.yaw -= e.movementX * s; PLAYER.pitch = clamp(PLAYER.pitch - e.movementY * s * (g.invertY ? -1 : 1), -1.45, 1.45);
});
document.addEventListener('pointerlockchange', () => { if (!document.pointerLockElement && MATCH && !MATCH.paused && MATCH.phase !== 'ended' && $('#bigmap').classList.contains('hidden') && $('#wheel').classList.contains('hidden') && (!$('#inv') || $('#inv').classList.contains('hidden')) && !MATCH.training) togglePause(true); });
addEventListener('gamepadconnected', () => { INPUT.padActive = true; });
