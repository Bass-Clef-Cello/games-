// ============================================================================
// 13c-tutorial — a step-by-step tutorial. Each step names the real key bound
// to the action (rebinds included), waits until you actually do it, then moves
// on. Finishing every step returns you to the lobby. The old free-roam
// Training Grounds is now the Playground mode.
// ============================================================================
const kb = act => `<span class="kbd">${keyName(act)}</span>`;
const TUT = { i: 0, t: 0, done: false, wait: 0, d: {}, extra: [] };
const TUT_STEPS = [
  { title: 'Look around', text: () => `Move the mouse to look around. (Click the game first if the mouse isn't captured.)`, prog: d => `${Math.min(100, Math.round(d.look / 3 * 100))}%`, start: d => { d.look = 0; d.yaw = PLAYER.yaw; d.pitch = PLAYER.pitch; },
    check: (a, d) => { d.look += Math.abs(angDiff(d.yaw, a.yaw)) + Math.abs(a.pitch - d.pitch); d.yaw = a.yaw; d.pitch = a.pitch; return d.look > 3; } },
  { title: 'Move', text: () => `Walk with ${kb('forward')} ${kb('left')} ${kb('back')} ${kb('right')}.`, prog: d => `${Math.min(10, Math.round(d.dist))} / 10 m`, start: d => { d.dist = 0; d.p = PLAYER.pos.clone(); },
    check: (a, d) => { d.dist += Math.hypot(a.pos.x - d.p.x, a.pos.z - d.p.z); d.p.copy(a.pos); return d.dist >= 10; } },
  { title: 'Sprint', text: () => `Hold ${kb('sprint')} while moving to sprint. Sprinting uses stamina (the thin bar under your health).`, prog: d => `${Math.min(1.5, d.t).toFixed(1)} / 1.5 s`, start: d => { d.t = 0; }, check: (a, d, dt) => { if (a.sprinting && Math.hypot(a.vel.x, a.vel.z) > 6) d.t += dt; return d.t >= 1.5; } },
  { title: 'Jump', text: () => `Press ${kb('jump')} to jump.`, check: a => !a.onGround && a.vel.y > 4 && a.state === 'ground' },
  { title: 'Crouch and slide', text: () => `Press ${kb('crouch')} to crouch. Press it while sprinting to slide.`, check: a => a.crouch || a.slide },
  { title: 'Harvest materials', text: () => `Press ${kb('harvest')} to take out your harvesting tool, then hold <span class="kbd">Left click</span> to hit the wooden crates and collect wood.`, prog: () => `${PLAYER.mats.wood} / 30 wood`,
    start: () => { const a = PLAYER; a.mats.wood = 0; MATCH.infinite = false; for (let k = -1; k <= 1; k++) { const x = a.pos.x - Math.sin(a.yaw) * 6 + Math.cos(a.yaw) * k * 2.4, z = a.pos.z - Math.cos(a.yaw) * 6 - Math.sin(a.yaw) * k * 2.4; TUT.extra.push(envPiece(x, groundAt(x, z, 999), z, 1.6, 1.6, 1.6, 'wood', 0xb8874a, { hp: 260 })); } },
    check: a => a.mats.wood >= 30 },
  { title: 'Build a wall', text: () => `Press ${kb('build')} for build mode, ${kb('wall')} for a wall, then <span class="kbd">Left click</span> to place it. The blue preview shows where it goes.`, start: () => { const a = PLAYER; a.mats.wood = Math.max(a.mats.wood, 120); a.mats.stone = 60; a.mats.metal = 30; },
    check: a => BUILD.list.some(p => p.owner === a && p.type === 'wall') },
  { title: 'Build a ramp and climb it', text: () => `Press ${kb('ramp')} for a ramp, place it, and walk up it. Hold <span class="kbd">Left click</span> while moving to build quickly.`, check: a => a.groundRef && a.groundRef.building && a.groundRef.type === 'ramp' },
  { title: 'Floors, roofs and materials', text: () => `Place a floor ${kb('floor')} or roof ${kb('roof')}. Press ${kb('material')} to switch between wood, brick and metal (stronger, but slower to build), and place a brick or metal piece.`, check: a => BUILD.list.some(p => p.owner === a && (p.type === 'floor' || p.type === 'roof')) && BUILD.list.some(p => p.owner === a && p.mat !== 'wood') },
  { title: 'Open a chest', text: () => `Press ${kb('build')} to leave build mode. A chest has appeared nearby (follow the gold glow). Look at it and press ${kb('interact')}.`,
    start: d => { const a = PLAYER, x = a.pos.x - Math.sin(a.yaw + 0.6) * 9, z = a.pos.z - Math.cos(a.yaw + 0.6) * 9; d.ch = { pos: new THREE.Vector3(x, groundAt(x, z, 999), z), opened: false, rot: a.yaw }; CHESTS.push(d.ch); }, check: (a, d) => d.ch.opened },
  { title: 'Pick up a weapon', text: () => `Walk over the weapon that came out and press ${kb('interact')} to pick it up. Ammo and materials are picked up automatically.`, check: a => a.slots.some(s => s && s.kind === 'weapon') },
  { title: 'Shoot the target dummies', text: () => `Select your weapon with ${kb('slot1')}–${kb('slot5')} or the mouse wheel, then <span class="kbd">Left click</span> to fire at the target dummies ahead.`, prog: () => `${Math.round(Math.min(100, PLAYER.stats.damage - TUT.d.dmg0))} / 100 damage`,
    start: d => { d.dmg0 = PLAYER.stats.damage; const a = PLAYER; ACTORS.filter(t => t.dummy).forEach((t, i) => { const x = a.pos.x - Math.sin(a.yaw) * 14 + Math.cos(a.yaw) * (i - 2) * 3, z = a.pos.z - Math.cos(a.yaw) * 14 - Math.sin(a.yaw) * (i - 2) * 3; t.pos.set(x, groundAt(x, z, 999), z); t.home = t.pos.clone(); }); for (const t in a.ammo) a.ammo[t] = Math.max(a.ammo[t], 90); },
    check: (a, d) => a.stats.damage - d.dmg0 >= 100 },
  { title: 'Aim down sights', text: () => `Hold <span class="kbd">Right click</span> to aim down sights. Your shots get far more accurate.`, prog: d => `${Math.min(1, d.t).toFixed(1)} / 1 s`, start: d => { d.t = 0; }, check: (a, d, dt) => { if (a.ads) d.t += dt; return d.t >= 1; } },
  { title: 'Reload', text: () => `Press ${kb('reload')} to reload your weapon.`, start: () => { for (const s of PLAYER.slots) if (s && s.kind === 'weapon' && WEAPONS[s.wid].mag > 1) s.mag = Math.floor(WEAPONS[s.wid].mag / 2); }, check: a => a.reloadT > 0 },
  { title: 'Heal your shield', text: () => `You've been given Shield Cells and your shield is empty. Select them with their number key, then hold <span class="kbd">Left click</span> to use them.`,
    start: () => { const a = PLAYER, i = a.slots.indexOf(null); a.slots[i >= 0 ? i : 4] = { kind: 'heal', hid: 'shieldcell', count: 3 }; a.shield = 0; }, check: a => a.shield > 0 },
  { title: 'Open your inventory', text: () => `Press ${kb('inventory')} to open your inventory: inspect your weapons' stats, compare them, rearrange or drop items. Close it with ${kb('inventory')} or <span class="kbd">Esc</span>.`, check: (a, d) => { const inv = invRoot(); if (!inv.classList.contains('hidden')) d.open = true; return d.open && inv.classList.contains('hidden'); } },
  { title: 'Check the map', text: () => `Press ${kb('map')} to open the map. In a match it shows the storm, the flight path and your squad. Click to place a marker, then close it with ${kb('map')} or <span class="kbd">Esc</span>.`, check: (a, d) => { if (!$('#bigmap').classList.contains('hidden')) d.open = true; return d.open && $('#bigmap').classList.contains('hidden'); } },
  { title: 'Use an elemental power', text: () => `A Fire artifact has appeared in front of you. Pick it up with ${kb('interact')}, then use an ability with ${kb('ability1')}, ${kb('ability2')} or ${kb('ability3')}. <span class="kbd">Left click</span> fires its basic attack.`,
    start: () => { const a = PLAYER; ARTS.length = 0; a.element = null; placeArtifact('fire', new THREE.Vector3(a.pos.x - Math.sin(a.yaw) * 4, a.pos.y, a.pos.z - Math.cos(a.yaw) * 4), false); }, check: a => a.element && a.abCd.some(c => c > 0) },
];
function tutorialStart() {
  TUT.i = 0; TUT.done = false; TUT.wait = 0; TUT.extra = []; $('#trainPanel').classList.add('hidden');
  let el = $('#tutPanel'); if (!el) { el = document.createElement('div'); el.id = 'tutPanel'; $('#hud').appendChild(el); }
  el.classList.remove('hidden'); tutorialEnter();
}
function tutorialEnter() { const S = TUT_STEPS[TUT.i]; TUT.d = {}; if (S.start) S.start(TUT.d); tutorialRender(); }
function tutorialRender(ok = false) {
  const el = $('#tutPanel'); if (!el) return; const S = TUT_STEPS[TUT.i], n = TUT_STEPS.length;
  el.innerHTML = TUT.done ? `<div class="tpH">TUTORIAL COMPLETE</div><div class="tpT">You know the basics!</div><p>Returning you to the lobby…</p>`
    : `<div class="tpH">STEP ${TUT.i + 1} OF ${n}${ok ? ' · <b class="ok">DONE ✓</b>' : ''}</div><div class="tpT">${S.title}</div><p>${S.text()}</p>${S.prog ? `<div class="tpP">${S.prog(TUT.d)}</div>` : ''}<div class="tpBar"><i style="width:${(TUT.i + (ok ? 1 : 0)) / n * 100}%"></i></div><button class="mini" id="tutSkip">Skip step</button> <button class="mini" id="tutQuit">Leave tutorial</button>`;
  el.classList.toggle('ok', !!ok);
  const sk = $('#tutSkip'); if (sk) sk.onclick = () => tutorialNext(); const q = $('#tutQuit'); if (q) q.onclick = () => leaveMatch();
}
function tutorialNext() { if (TUT.done) return; TUT.i++; if (TUT.i >= TUT_STEPS.length) return tutorialFinish(); tutorialEnter(); }
function tutorialFinish() {
  TUT.done = true; tutorialRender(); announce('TUTORIAL COMPLETE', 'Head to the lobby and press PLAY when you are ready', 3.5); AUDIO.jingle(true);
  SAVE.data.flags.tutorialDone = true; SAVE.save();
  setTimeout(() => { if (MATCH && MATCH.mode.tutorial) leaveMatch(); }, 3800);
}
function updateTutorial(dt) {
  if (!MATCH || !MATCH.mode.tutorial || TUT.done || !PLAYER) return; const S = TUT_STEPS[TUT.i];
  if (TUT.wait > 0) { TUT.wait -= dt; if (TUT.wait <= 0) tutorialNext(); return; }
  if (S.check(PLAYER, TUT.d, dt)) { TUT.wait = 1.1; tutorialRender(true); AUDIO.tone('ui', { f: 880, dur: 0.12, vol: 0.2, type: 'triangle' }); AUDIO.tone('ui', { f: 1320, dur: 0.18, vol: 0.18, type: 'triangle', delay: 0.1 }); return; }
  TUT.rt = (TUT.rt || 0) - dt; if (TUT.rt <= 0 && S.prog) { TUT.rt = 0.2; const p = $('#tutPanel .tpP'); if (p) p.innerHTML = S.prog(TUT.d); }
}
function tutorialCleanup() { for (const p of TUT.extra) if (p.alive) destroyPiece(p, null, true); TUT.extra = []; const el = $('#tutPanel'); if (el) el.classList.add('hidden'); }
