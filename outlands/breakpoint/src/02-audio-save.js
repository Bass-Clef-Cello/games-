// ============================================================================
// 02 — Synthesised audio (no audio files needed) and the local save system.
// ============================================================================
const AUDIO = {
  ctx: null, master: null, buses: {}, noiseBuf: null, listener: new THREE.Vector3(), loops: {},
  init() {
    if (this.ctx) return;
    try { this.ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return; }
    const c = this.ctx;
    this.master = c.createGain(); this.master.connect(c.destination);
    for (const b of ['music', 'sfx', 'weapons', 'elemental', 'footsteps', 'vehicles', 'ambient', 'ui']) { const g = c.createGain(); g.connect(this.master); this.buses[b] = g; }
    const len = c.sampleRate * 1.5; this.noiseBuf = c.createBuffer(1, len, c.sampleRate);
    const d = this.noiseBuf.getChannelData(0); for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    this.applyVolumes();
  },
  applyVolumes() {
    if (!this.ctx) return; const s = SET.data.audio;
    this.master.gain.value = s.master;
    for (const k in this.buses) this.buses[k].gain.value = s[k] ?? 1;
  },
  resume() { if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume(); },
  gainAt(pos) {
    if (!pos) return 1;
    const d = this.listener.distanceTo(pos);
    return clamp(1 - d / 220, 0, 1) ** 1.6;
  },
  noise(bus, { dur = 0.2, vol = 0.5, f = 1200, q = 0.8, type = 'lowpass', fEnd = null, pos = null, attack = 0.002 } = {}) {
    if (!this.ctx) return; const g0 = this.gainAt(pos) * vol; if (g0 < 0.01) return;
    const c = this.ctx, t = c.currentTime, src = c.createBufferSource(); src.buffer = this.noiseBuf;
    const fl = c.createBiquadFilter(); fl.type = type; fl.frequency.setValueAtTime(f, t); fl.Q.value = q;
    if (fEnd) fl.frequency.exponentialRampToValueAtTime(Math.max(30, fEnd), t + dur);
    const g = c.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(g0, t + attack); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(fl); fl.connect(g); g.connect(this.buses[bus]); src.start(t, Math.random()); src.stop(t + dur + 0.05);
  },
  tone(bus, { f = 440, fEnd = null, dur = 0.15, vol = 0.3, type = 'sine', pos = null, delay = 0 } = {}) {
    if (!this.ctx) return; const g0 = this.gainAt(pos) * vol; if (g0 < 0.01) return;
    const c = this.ctx, t = c.currentTime + delay, o = c.createOscillator(); o.type = type; o.frequency.setValueAtTime(f, t);
    if (fEnd) o.frequency.exponentialRampToValueAtTime(Math.max(20, fEnd), t + dur);
    const g = c.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(g0, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(this.buses[bus]); o.start(t); o.stop(t + dur + 0.05);
  },
  shot(w, pos) {
    const c = w.cat;
    if (w.exotic) { const f = { solar: 520, rift: 300, aegis: 660, arc: 1400, thermal: 820, seismic: 90, cryo: 1800, focus: 980, mark: 240, rebound: 360, celestial: 1250, gravity: 70, storm: 1100, ember: 440 }[w.exotic.fx] || 600; this.tone('weapons', { f, fEnd: f * 0.5, dur: 0.16, vol: 0.14, type: 'sawtooth', pos }); this.tone('weapons', { f: f * 1.5, fEnd: f * 2, dur: 0.1, vol: 0.08, type: 'sine', pos, delay: 0.02 }); }
    if (c === 'melee') return this.noise('weapons', { dur: 0.12, vol: 0.25, f: 2500, fEnd: 600, type: 'bandpass', pos });
    if (w.beam) { this.tone('weapons', { f: 900, fEnd: 300, dur: 0.12, vol: 0.2, type: 'sawtooth', pos }); return; }
    if (w.proj) { this.noise('weapons', { dur: 0.35, vol: 0.4, f: 700, fEnd: 200, pos }); return; }
    const p = { ar: [1800, 0.14, 0.45], smg: [2600, 0.09, 0.35], shotgun: [900, 0.32, 0.7], sniper: [1200, 0.5, 0.8], pistol: [2200, 0.12, 0.4] }[c] || [1500, 0.15, 0.4];
    this.noise('weapons', { dur: p[1], vol: p[2], f: p[0], fEnd: p[0] * 0.25, pos });
    this.tone('weapons', { f: 140, fEnd: 50, dur: p[1], vol: p[2] * 0.5, type: 'triangle', pos });
  },
  boom(pos, big = 1) { this.noise('sfx', { dur: 0.9 * big, vol: 0.8, f: 500, fEnd: 60, pos }); this.tone('sfx', { f: 70, fEnd: 30, dur: 0.7 * big, vol: 0.6, type: 'sine', pos }); },
  hit(head) { this.tone('ui', { f: head ? 1400 : 950, dur: 0.07, vol: 0.25, type: 'square' }); },
  shieldBreak() { this.tone('ui', { f: 1800, fEnd: 400, dur: 0.25, vol: 0.25, type: 'triangle' }); },
  pickup() { this.tone('ui', { f: 660, dur: 0.06, vol: 0.2 }); this.tone('ui', { f: 990, dur: 0.08, vol: 0.2, delay: 0.05 }); },
  build(pos, mat = 'wood') { // each material sounds like itself: a woody knock, a gritty brick thud, a ringing metal clank
    if (mat === 'metal') { this.tone('sfx', { f: 1650, fEnd: 1500, dur: 0.18, vol: 0.18, type: 'triangle', pos }); this.tone('sfx', { f: 2470, dur: 0.12, vol: 0.12, type: 'sine', pos, delay: 0.02 }); this.noise('sfx', { dur: 0.06, vol: 0.25, f: 4000, type: 'highpass', pos }); }
    else if (mat === 'stone') { this.noise('sfx', { dur: 0.22, vol: 0.4, f: 380, type: 'lowpass', pos }); this.noise('sfx', { dur: 0.1, vol: 0.2, f: 2400, type: 'bandpass', q: 2, pos }); }
    else { this.noise('sfx', { dur: 0.1, vol: 0.32, f: 900, type: 'bandpass', q: 1.6, pos }); this.tone('sfx', { f: 180, fEnd: 120, dur: 0.1, vol: 0.2, type: 'sine', pos }); }
  },
  break(mat, pos) {
    const f = mat === 'wood' ? 900 : mat === 'stone' ? 500 : mat === 'ice' ? 3000 : 2600;
    this.noise('sfx', { dur: 0.45, vol: 0.45, f, fEnd: f * 0.3, type: 'bandpass', q: 1.5, pos });
    if (mat === 'metal') this.tone('sfx', { f: 1200, fEnd: 700, dur: 0.3, vol: 0.15, type: 'square', pos });
  },
  harvest(mat, pos) { this.noise('sfx', { dur: 0.08, vol: 0.35, f: mat === 'wood' ? 700 : mat === 'stone' ? 400 : 3000, type: 'bandpass', q: 3, pos }); },
  element(id, kind, pos) { // every element has its own voice
    const e = ELEMENTS[id]; if (!e) return; const big = kind === 'super' ? 2.6 : kind === 'ability' ? 1 : 0.35;
    if (id === 'fire') { this.noise('elemental', { dur: 0.5 * big + 0.1, vol: 0.35 + 0.25 * big, f: 900, fEnd: 160, type: 'lowpass', pos }); this.noise('elemental', { dur: 0.25 * big, vol: 0.2, f: 3000, type: 'highpass', pos }); if (kind !== 'm1') this.tone('elemental', { f: 90, fEnd: 45, dur: 0.6 * big, vol: 0.35, type: 'sawtooth', pos }); }
    else if (id === 'water') { this.noise('elemental', { dur: 0.6 * big + 0.15, vol: 0.4, f: 500, fEnd: 1400, type: 'bandpass', q: 1.5, pos }); this.tone('elemental', { f: 300, fEnd: 700, dur: 0.18, vol: 0.12, type: 'sine', pos }); this.tone('elemental', { f: 420, fEnd: 900, dur: 0.15, vol: 0.1, type: 'sine', pos, delay: 0.08 }); }
    else if (id === 'air') { this.noise('elemental', { dur: 0.45 * big + 0.15, vol: 0.4, f: 400, fEnd: 3200, type: 'bandpass', q: 0.8, pos }); if (kind !== 'm1') this.noise('elemental', { dur: 0.7 * big, vol: 0.25, f: 2600, fEnd: 500, type: 'bandpass', q: 1.2, pos }); }
    else if (id === 'earth') { this.noise('elemental', { dur: 0.5 * big + 0.1, vol: 0.5, f: 260, fEnd: 60, type: 'lowpass', pos }); this.tone('elemental', { f: 55, fEnd: 35, dur: 0.6 * big + 0.2, vol: 0.45, type: 'sine', pos }); if (kind !== 'm1') this.noise('elemental', { dur: 0.4, vol: 0.2, f: 1500, type: 'bandpass', q: 3, pos }); }
    else if (id === 'lightning') { for (let i = 0; i < (kind === 'm1' ? 2 : 6); i++) this.tone('elemental', { f: 2400 + Math.random() * 2000, fEnd: 200, dur: 0.05, vol: 0.18, type: 'square', pos, delay: i * 0.03 }); this.noise('elemental', { dur: 0.3 * big + 0.05, vol: 0.35, f: 5000, fEnd: 800, type: 'highpass', pos }); if (kind !== 'm1') this.tone('elemental', { f: 110, fEnd: 60, dur: 0.5, vol: 0.25, type: 'sawtooth', pos }); }
    else { const base = { spectral: 220, aurora: 1400 }[id] || 500; this.noise('elemental', { dur: 0.7 * big, vol: 0.5, f: base * 4, fEnd: base / 2, type: 'bandpass', pos }); this.tone('elemental', { f: base * 2, fEnd: base / 2, dur: 0.5, vol: 0.25, type: 'triangle', pos }); }
  },
  ui() { this.tone('ui', { f: 520, dur: 0.05, vol: 0.12, type: 'triangle' }); },
  jingle(win) { const n = win ? [523, 659, 784, 1046] : [392, 330, 262]; n.forEach((f, i) => this.tone('music', { f, dur: 0.35, vol: 0.25, type: 'triangle', delay: i * 0.16 })); },
  alert() { this.tone('ui', { f: 880, dur: 0.12, vol: 0.2, type: 'square' }); this.tone('ui', { f: 660, dur: 0.12, vol: 0.2, type: 'square', delay: 0.15 }); },
  loop(name, bus, freq, vol, type = 'sawtooth') { // continuous hum (plane, storm, vehicle)
    if (!this.ctx) return null; if (this.loops[name]) return this.loops[name];
    const c = this.ctx, o = c.createOscillator(), f = c.createBiquadFilter(), g = c.createGain();
    o.type = type; o.frequency.value = freq; f.type = 'lowpass'; f.frequency.value = freq * 4; g.gain.value = 0;
    o.connect(f); f.connect(g); g.connect(this.buses[bus]); o.start();
    return (this.loops[name] = { o, f, g, base: vol });
  },
  setLoop(name, vol, freq) { const l = this.loops[name]; if (!l) return; l.g.gain.setTargetAtTime(vol, this.ctx.currentTime, 0.1); if (freq) l.o.frequency.setTargetAtTime(freq, this.ctx.currentTime, 0.1); },
  stopLoops() { for (const k in this.loops) { try { this.loops[k].o.stop(); } catch (e) { } } this.loops = {}; },
};

// ---------------------------------------------------------------------------
// SETTINGS — every value here is read by a real system.
// ---------------------------------------------------------------------------
const DEFAULT_BINDS = {
  forward: 'KeyW', back: 'KeyS', left: 'KeyA', right: 'KeyD', jump: 'Space', sprint: 'ShiftLeft', crouch: 'KeyC',
  interact: 'KeyE', reload: 'KeyR', harvest: 'KeyF', build: 'KeyQ', ability1: 'KeyZ', ability2: 'KeyX', ability3: 'KeyV',
  super: 'KeyT', emote: 'KeyB', map: 'KeyM', inventory: 'KeyI', ping: 'KeyG', slot1: 'Digit1', slot2: 'Digit2', slot3: 'Digit3', slot4: 'Digit4',
  slot5: 'Digit5', element: 'Digit6', material: 'Tab', rotate: 'KeyR', wall: 'Digit1', floor: 'Digit2', ramp: 'Digit3', roof: 'Digit4', edit: 'KeyG', comms: 'KeyJ',
};
const BIND_LABEL = { edit: 'Edit structure (build mode)', comms: 'Team communication', inventory: 'Inventory', forward: 'Move forward', back: 'Move back', left: 'Move left', right: 'Move right', jump: 'Jump', sprint: 'Sprint', crouch: 'Crouch / slide', interact: 'Interact / pick up / revive', reload: 'Reload', harvest: 'Harvesting tool', build: 'Build mode', ability1: 'Elemental ability 1', ability2: 'Elemental ability 2', ability3: 'Elemental ability 3', super: 'Super Attack', emote: 'Emote wheel', map: 'World map', ping: 'Ping / marker', slot1: 'Slot 1', slot2: 'Slot 2', slot3: 'Slot 3', slot4: 'Slot 4', slot5: 'Slot 5', element: 'Elemental power (M1)', material: 'Build: change material', rotate: 'Build: rotate', wall: 'Build: wall', floor: 'Build: floor', ramp: 'Build: ramp', roof: 'Build: roof' };
function gfxPresetValues(id) { const Q = QUALITY[id]; return { preset: id, shadows: Q.shadows, renderScale: Q.renderScale, viewDist: Q.viewDist, fpsCap: 0, effects: Q.particles >= 1 ? 'high' : Q.particles >= 0.7 ? 'medium' : 'low', grass: Q.grass }; }
const PAD_DEFAULTS_SAVE = { v: 2, preset: 'builderpro', custom: null, layouts: [], lookX: 43, lookY: 43, adsX: 15, adsY: 15, buildMult: 2.1, editMult: 2.2, dzL: 5, dzR: 5, curve: 'exponential', aimAssist: 100, vibration: false, autoRun: true, turbo: true, buildImmediate: true, editHold: 0.10, slideHold: 0.15, invert: false, icons: 'auto' };
const SET = {
  key: 'outlands_bp_settings_v1',
  defaults() {
    return {
      game: { sprintMode: 'hold', crouchToggle: false, autoPickup: true, sens: 1.0, adsSens: 0.7, invertY: false, fov: 75, damageNumbers: true, hitMarkers: true, buildPreview: true, emoteHold: true, eventOverride: 'auto' },
      gfx: gfxPresetValues(/CrOS|Android|iPhone|iPad/.test(navigator.userAgent) ? 'performance' : 'balanced'),
      audio: { master: 0.8, music: 0.6, sfx: 0.9, weapons: 0.9, elemental: 0.9, footsteps: 0.7, vehicles: 0.8, ambient: 0.6, ui: 0.8 },
      pad: JSON.parse(JSON.stringify(PAD_DEFAULTS_SAVE)),
      acc: { colorblind: 'none', subtitles: true, textScale: 1, hudScale: 1, shake: true, flash: true, highContrast: false, audioVis: false },
      binds: Object.assign({}, DEFAULT_BINDS),
    };
  },
  data: null,
  load() {
    let d = null; try { d = JSON.parse(localStorage.getItem(this.key)); } catch (e) { }
    const def = this.defaults(); this.data = def; if (d && d.pad && d.pad.v !== 2) delete d.pad; // controller settings from before the v2 controller system start fresh
    if (d) for (const k in def) if (d[k] && typeof d[k] === 'object') Object.assign(def[k], d[k]);
    if (!QUALITY[def.gfx.preset]) Object.assign(def.gfx, gfxPresetValues({ low: 'performance', medium: 'balanced' }[def.gfx.preset] || 'balanced'));
    if (def.gfx.grass == null) def.gfx.grass = QUALITY[def.gfx.preset].grass;
    this.apply();
  },
  save() { try { localStorage.setItem(this.key, JSON.stringify(this.data)); } catch (e) { } this.apply(); if (typeof netSaveSoon === 'function') netSaveSoon(); },
  apply() {
    const a = this.data.acc, root = document.documentElement;
    root.style.setProperty('--text-scale', a.textScale); root.style.setProperty('--hud-scale', a.hudScale);
    document.body.classList.remove('cb-deut', 'cb-prot', 'cb-trit'); if (a.colorblind !== 'none') document.body.classList.add('cb-' + a.colorblind);
    document.body.classList.toggle('hc', !!a.highContrast);
    AUDIO.applyVolumes();
    if (typeof applyGraphics === 'function') applyGraphics();
  },
};

// ---------------------------------------------------------------------------
// PROFILE — local account: level, XP, Credits, ownership, passes, challenges,
// career statistics. (Online accounts need a server; see README.)
// ---------------------------------------------------------------------------
const SAVE = {
  key: 'outlands_bp_profile_v1', data: null, ok: true,
  fresh() {
    return {
      v: 1, id: 'local-' + Math.random().toString(36).slice(2, 10), name: 'Frontier' + randi(1000, 9999), created: Date.now(),
      xp: 0, credits: 1000, owned: {}, ledger: [],
      equipped: { skin: 'recruit', back: 'b_pack', glider: 'g_wing', wrap: 'w_none', emotes: ['e_wave', 'e_salute', 'e_laugh', 'e_wave'], sprays: ['s_gg', 's_gg'], banner: 'ban_default' },
      presets: [null, null, null],
      season: { start: Date.now(), passXP: 0, claimed: { outbreak: 0, elemental: 0 } },
      challenges: { day: '', daily: [], week: '', weekly: [] },
      career: { matches: 0, wins: 0, top10: 0, elims: 0, botElims: 0, deaths: 0, damage: 0, built: 0, destroyed: 0, mats: 0, artifacts: 0, supers: 0, bosses: 0, timeAlive: 0, distance: 0 },
      history: [], flags: {},
    };
  },
  load() {
    let d = null; try { d = JSON.parse(localStorage.getItem(this.key)); } catch (e) { this.ok = false; }
    const f = this.fresh();
    if (d && d.v === 1) { for (const k in f) if (d[k] === undefined) d[k] = f[k]; for (const k in f.career) if (d.career[k] === undefined) d.career[k] = 0; for (const k in f.equipped) if (d.equipped[k] === undefined) d.equipped[k] = f.equipped[k]; this.data = d; }
    else this.data = f;
    // defaults are always owned
    for (const id in COSMETICS) if (COSMETICS[id].src === 'default') this.data.owned[id] = 1;
    if (!this.data.flags.firstLaunch) { this.data.flags.firstLaunch = 1; this.grantVault('firstLaunch', true); }
    this.ensureChallenges(); this.syncPass(true); this.save();
  },
  save() { if (this.data) this.data.savedAt = Date.now(); try { localStorage.setItem(this.key, JSON.stringify(this.data)); this.ok = true; } catch (e) { this.ok = false; } if (typeof netSaveSoon === 'function') netSaveSoon(); return this.ok; },
  level() { return Math.floor(this.data.xp / 2500) + 1; },
  levelProgress() { return (this.data.xp % 2500) / 2500; },
  owns(id) { return !!this.data.owned[id]; },
  grant(id, quiet) {
    const it = COSMETICS[id]; if (!it) return;
    if (it.type === 'credits') { this.addCredits(it.amount, 'Pass reward: ' + it.name); return; }
    if (this.data.owned[id]) return; this.data.owned[id] = Date.now();
    if (!quiet) toast(`Unlocked ${TYPE_NAME[it.type]}: ${it.name}`);
  },
  addCredits(n, why) { this.data.credits += n; this.data.ledger.unshift({ t: Date.now(), n, why }); this.data.ledger.length = Math.min(this.data.ledger.length, 60); },
  spend(n, why) { if (this.data.credits < n) return false; this.data.credits -= n; this.data.ledger.unshift({ t: Date.now(), n: -n, why }); return true; },
  grantVault(key, quiet) { for (const v of VAULT) if (v.grant === key) this.grant(v.id, quiet); },
  passTier(pid) { const c = CONFIG.passes[pid]; return Math.min(c.tiers, Math.floor(this.data.season.passXP / c.xpPerTier)); },
  syncPass(quiet) { // grant every reached tier exactly once
    for (const pid of ['outbreak', 'elemental']) {
      const reached = this.passTier(pid);
      while (this.data.season.claimed[pid] < reached) { const t = ++this.data.season.claimed[pid]; this.grant(PASSES[pid].tiers[t - 1].item, quiet); if (!quiet) toast(`${PASSES[pid].name} — Tier ${t} reached`); }
    }
  },
  addXP(n) { this.data.xp += n; this.data.season.passXP += n; this.syncPass(false); },
  ensureChallenges() {
    const c = this.data.challenges, day = utcDayKey(), week = utcWeekKey();
    const make = (seed, count, weekly) => { const r = mulberry32(hashStr(seed)); const pool = [...CHALLENGE_POOL]; const out = []; for (let i = 0; i < count; i++) { const p = pool.splice(Math.floor(r() * pool.length), 1)[0]; const ni = weekly ? 2 : Math.floor(r() * 2); const range = weekly ? CONFIG.credits.weekly : CONFIG.credits.daily; out.push({ id: p.id, stat: p.stat, text: p.text.replace('{n}', p.n[ni]), goal: p.n[ni], prog: 0, done: false, reward: Math.round(lerp(range[0], range[1], r()) / 25) * 25, xp: weekly ? 3000 : 1000 }); } return out; };
    if (c.day !== day) { c.day = day; c.daily = make('d' + day + this.data.id, 3, false); }
    if (c.week !== week) { c.week = week; c.weekly = make(week + this.data.id, 3, true); }
  },
  progressChallenges(stats) { // stats from one match
    this.ensureChallenges(); const done = [];
    for (const ch of [...this.data.challenges.daily, ...this.data.challenges.weekly]) {
      if (ch.done) continue; ch.prog = Math.min(ch.goal, ch.prog + (stats[ch.stat] || 0));
      if (ch.prog >= ch.goal) { ch.done = true; this.addCredits(ch.reward, 'Challenge: ' + ch.text); this.addXP(ch.xp); done.push(ch); }
    }
    return done;
  },
};
