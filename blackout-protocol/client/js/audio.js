// Fully synthesized audio: positional sound effects, ambient drones, a
// proximity heartbeat and layered music that crossfades with game state.
const midi = n => 440 * Math.pow(2, (n - 69) / 12);

export class Sound {
  constructor() {
    this.ctx = null; this.vol = { master: 0.8, music: 0.6, sfx: 0.9 };
    this.listener = { x: 0, y: 0, z: 0, yaw: 0 };
    this.layers = {}; this.want = {}; this.state = 'menu';
    this.beatAt = 0; this.stepIdx = 0; this.nextNote = 0; this.hb = 0; this.hbNext = 0;
    this.theme = 'lab';
  }
  unlock() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    const c = this.ctx = new AC();
    this.master = c.createGain(); this.master.connect(c.destination);
    const comp = c.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 4; comp.connect(this.master);
    this.out = comp;
    this.musicBus = c.createGain(); this.musicBus.connect(comp);
    this.sfxBus = c.createGain(); this.sfxBus.connect(comp);
    // shared reverb for a cavernous feel
    this.verb = c.createConvolver(); this.verb.buffer = this.impulse(2.4); const vg = c.createGain(); vg.gain.value = 0.35; this.verb.connect(vg); vg.connect(comp);
    this.noiseBuf = this.makeNoise(2);
    for (const k of ['drone', 'wind', 'lobby', 'chase', 'escape', 'tension']) { const g = c.createGain(); g.gain.value = 0; g.connect(this.musicBus); this.layers[k] = g; this.want[k] = 0; }
    this.startDrone(); this.startWind();
    this.applyVol();
  }
  applyVol() { if (!this.ctx) return; this.master.gain.value = this.vol.master; this.musicBus.gain.value = this.vol.music; this.sfxBus.gain.value = this.vol.sfx; }
  impulse(sec) {
    const c = this.ctx, n = c.sampleRate * sec, b = c.createBuffer(2, n, c.sampleRate);
    for (let ch = 0; ch < 2; ch++) { const d = b.getChannelData(ch); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 3); }
    return b;
  }
  makeNoise(sec) { const c = this.ctx, n = c.sampleRate * sec, b = c.createBuffer(1, n, c.sampleRate), d = b.getChannelData(0); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1; return b; }

  // ---------- spatial helper ----------
  spatial(o) {
    const c = this.ctx;
    const g = c.createGain(); let gain = o.vol ?? 1;
    const p = c.createStereoPanner ? c.createStereoPanner() : null;
    if (o.x != null) {
      const L = this.listener, dx = o.x - L.x, dz = o.z - L.z, dy = (o.y ?? L.y) - L.y;
      const d = Math.hypot(dx, dz, dy * 1.5);
      const range = o.range || 28;
      gain *= Math.max(0, 1 - d / range) ** 1.6;
      if (Math.abs(dy) > 2.5) gain *= 0.45; // other floor: muffled
      if (p) { const rx = Math.cos(L.yaw) * dx - Math.sin(L.yaw) * dz; p.pan.value = Math.max(-0.85, Math.min(0.85, rx / Math.max(3, d))); }
    }
    g.gain.value = gain;
    if (p) { g.connect(p); p.connect(this.sfxBus); } else g.connect(this.sfxBus);
    if (o.wet !== false && gain > 0.02) { const w = c.createGain(); w.gain.value = o.wet ?? 0.3; g.connect(w); w.connect(this.verb); }
    return gain > 0.005 ? g : null;
  }
  osc(type, f0, f1, t0, dur, peak, dest, attack = 0.005) {
    const c = this.ctx, o = c.createOscillator(), g = c.createGain();
    o.type = type; o.frequency.setValueAtTime(f0, t0); if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(1, f1), t0 + dur);
    g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(peak, t0 + attack); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g); g.connect(dest); o.start(t0); o.stop(t0 + dur + 0.05);
    return o;
  }
  noise(t0, dur, peak, dest, ftype = 'bandpass', f0 = 1000, f1 = f0, q = 1, attack = 0.003) {
    const c = this.ctx, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    s.buffer = this.noiseBuf; s.loop = true;
    f.type = ftype; f.frequency.setValueAtTime(f0, t0); if (f1 !== f0) f.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t0 + dur); f.Q.value = q;
    g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(peak, t0 + attack); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    s.connect(f); f.connect(g); g.connect(dest); s.start(t0, Math.random()); s.stop(t0 + dur + 0.05);
  }

  // ---------- sound effects ----------
  play(name, o = {}) {
    if (!this.ctx || this.ctx.state !== 'running') return;
    const d = this.spatial(o); if (!d) return;
    const t = this.ctx.currentTime + 0.005, R = Math.random;
    switch (name) {
      case 'step': { // surface varies by theme
        const th = o.surface || this.theme;
        const f = { lab: 2200, airport: 1800, prison: 1400, school: 1600, underground: 900, liminal: 700, lobby: 2000, vent: 3000 }[th] || 1500;
        this.noise(t, 0.08, 0.5 * (o.soft ? 0.4 : 1), d, 'bandpass', f * (0.85 + R() * 0.3), f * 0.6, 1.4);
        this.osc('sine', 120 + R() * 30, 60, t, 0.06, 0.25, d);
        if (th === 'underground') this.noise(t + 0.02, 0.06, 0.2, d, 'highpass', 4000, 4000, 1); // grating rattle
        if (th === 'vent') this.osc('triangle', 300 + R() * 200, 200, t, 0.12, 0.15, d);
        break;
      }
      case 'hstep': this.osc('sine', 70, 35, t, 0.25, 0.9, d); this.noise(t, 0.18, 0.5, d, 'lowpass', 500, 120, 1); this.osc('square', 45, 30, t, 0.12, 0.08, d); break;
      case 'jump': this.noise(t, 0.12, 0.25, d, 'bandpass', 900, 2000, 1); break;
      case 'djump': this.osc('sine', 500, 1100, t, 0.18, 0.2, d); this.noise(t, 0.2, 0.2, d, 'highpass', 3000, 6000, 1); break;
      case 'land': this.noise(t, 0.12, 0.6, d, 'lowpass', 900, 200, 1); this.osc('sine', 90, 50, t, 0.1, 0.4, d); break;
      case 'type': for (let i = 0; i < 3; i++) this.noise(t + i * 0.045 + R() * 0.02, 0.025, 0.25, d, 'bandpass', 3500 + R() * 2500, 3000, 4); break;
      case 'scOk': this.osc('sine', 880, 880, t, 0.12, 0.35, d); this.osc('sine', 1320, 1320, t + 0.08, 0.2, 0.3, d); break;
      case 'scFail':
        this.osc('square', 140, 120, t, 0.5, 0.35, d); this.osc('sawtooth', 147, 110, t, 0.5, 0.2, d);
        for (let i = 0; i < 3; i++) this.osc('square', 1200, 900, t + 0.5 + i * 0.28, 0.2, 0.18, d);
        break;
      case 'compDone': [0, 4, 7, 12, 16].forEach((n, i) => this.osc('triangle', midi(72 + n), midi(72 + n), t + i * 0.07, 0.5, 0.25, d)); this.noise(t, 0.6, 0.1, d, 'highpass', 6000, 9000, 1); break;
      case 'powered':
        this.osc('sawtooth', 55, 110, t, 2.4, 0.4, d, 0.6); this.osc('sawtooth', 82, 165, t, 2.4, 0.3, d, 0.6);
        for (let i = 0; i < 4; i++) { this.osc('square', 660, 880, t + 2 + i * 0.9, 0.45, 0.2, d); this.osc('square', 880, 660, t + 2.45 + i * 0.9, 0.45, 0.2, d); }
        break;
      case 'doorOpen': this.noise(t, 0.5, 0.35, d, 'bandpass', 400, 1400, 6, 0.05); this.osc('sawtooth', 180, 260, t, 0.45, 0.06, d, 0.1); this.osc('sine', 80, 60, t + 0.45, 0.12, 0.4, d); break;
      case 'doorClose': this.noise(t, 0.35, 0.3, d, 'bandpass', 1200, 400, 6, 0.04); this.osc('sine', 90, 45, t + 0.32, 0.2, 0.8, d); this.noise(t + 0.32, 0.1, 0.4, d, 'lowpass', 600, 200, 1); break;
      case 'locker': this.osc('square', 220, 160, t, 0.08, 0.2, d); this.noise(t, 0.3, 0.5, d, 'bandpass', 1800, 900, 5); this.osc('triangle', 520, 515, t, 0.6, 0.12, d); this.osc('triangle', 784, 780, t, 0.5, 0.08, d); break;
      case 'lockerBang': for (let i = 0; i < 3; i++) { this.noise(t + i * 0.12, 0.25, 0.7, d, 'bandpass', 900, 500, 4); this.osc('triangle', 300, 200, t + i * 0.12, 0.3, 0.2, d); } break;
      case 'vent': this.noise(t, 0.25, 0.25, d, 'bandpass', 2500 + R() * 1500, 1500, 8); this.osc('triangle', 600 + R() * 400, 500, t, 0.2, 0.08, d); break;
      case 'vault': this.noise(t, 0.35, 0.45, d, 'bandpass', 600, 2400, 1.5, 0.05); this.noise(t + 0.3, 0.1, 0.4, d, 'lowpass', 700, 200, 1); break;
      case 'swing': this.noise(t, 0.3, 0.6, d, 'bandpass', 500, 3000, 2, 0.08); break;
      case 'hit':
        this.osc('sine', 160, 40, t, 0.4, 1, d); this.noise(t, 0.3, 0.8, d, 'lowpass', 3000, 300, 1);
        this.osc('sawtooth', 900, 300, t + 0.05, 0.5, 0.2, d); this.osc('sine', 1400, 600, t + 0.05, 0.6, 0.15, d);
        break;
      case 'bind': this.osc('sawtooth', 300, 1200, t, 0.4, 0.15, d); this.noise(t, 0.4, 0.25, d, 'highpass', 3000, 8000, 1); break;
      case 'podClose':
        this.noise(t, 0.8, 0.45, d, 'highpass', 2000, 6000, 0.7, 0.02); // hiss
        this.osc('sine', 70, 40, t + 0.6, 0.4, 0.9, d); this.osc('square', 140, 70, t + 0.6, 0.15, 0.2, d);
        [0, 3, 7].forEach((n, i) => this.osc('sine', midi(60 + n), midi(60 + n), t + 0.9 + i * 0.1, 0.4, 0.15, d));
        break;
      case 'podOpen': this.noise(t, 0.9, 0.4, d, 'highpass', 6000, 1500, 0.7, 0.02); [12, 7, 4, 0].forEach((n, i) => this.osc('sine', midi(64 + n), midi(64 + n), t + i * 0.08, 0.3, 0.15, d)); break;
      case 'freeze': this.noise(t, 1.4, 0.4, d, 'bandpass', 8000, 2000, 2, 0.4); this.osc('sine', 2000, 120, t, 1.5, 0.2, d, 0.2); this.osc('triangle', 220, 55, t + 1, 0.8, 0.3, d); break;
      case 'rescue': [0, 4, 7, 11, 14].forEach((n, i) => this.osc('triangle', midi(67 + n), midi(67 + n), t + i * 0.06, 0.45, 0.2, d)); break;
      case 'wriggle': this.noise(t, 0.4, 0.4, d, 'bandpass', 700, 1600, 3); this.osc('sawtooth', 200, 400, t, 0.3, 0.1, d); break;
      case 'exitWork': this.osc('square', 100 + R() * 20, 95, t, 0.15, 0.08, d); this.noise(t, 0.12, 0.12, d, 'bandpass', 600, 500, 3); break;
      case 'exitOpen':
        this.noise(t, 2.5, 0.5, d, 'lowpass', 300, 1200, 1, 0.3); this.osc('sawtooth', 40, 60, t, 2.4, 0.4, d, 0.3);
        for (let i = 0; i < 6; i++) this.osc('square', i % 2 ? 784 : 1047, i % 2 ? 784 : 1047, t + 0.3 + i * 0.35, 0.3, 0.2, d);
        break;
      case 'escape': this.noise(t, 1.2, 0.5, d, 'bandpass', 300, 5000, 1, 0.1); [0, 7, 12, 19, 24].forEach((n, i) => this.osc('sine', midi(60 + n), midi(60 + n), t + 0.1 * i, 0.9, 0.2, d)); break;
      case 'roar': this.osc('sawtooth', 110, 60, t, 1.2, 0.5, d, 0.1); this.osc('sawtooth', 116, 58, t, 1.2, 0.4, d, 0.1); this.noise(t, 1.1, 0.6, d, 'bandpass', 500, 200, 2, 0.1); break;
      case 'runner': this.noise(t, 0.7, 0.4, d, 'bandpass', 300, 3000, 2, 0.02); this.osc('sawtooth', 80, 320, t, 0.6, 0.25, d); break;
      case 'stalker': this.osc('sine', 300, 60, t, 1.4, 0.3, d, 0.1); this.noise(t, 1.2, 0.2, d, 'lowpass', 2000, 100, 1, 0.1); break;
      case 'seer': for (let i = 0; i < 5; i++) this.osc('sine', midi(84 - i * 5), midi(84 - i * 5), t + i * 0.07, 1.0, 0.15, d); this.noise(t, 1.2, 0.2, d, 'highpass', 9000, 3000, 1, 0.3); break;
      case 'ready': this.osc('sine', 660, 660, t, 0.2, 0.2, d); break;
      case 'tick': this.osc('square', 1500, 1500, t, 0.04, 0.12, d); break;
      case 'go': this.osc('sawtooth', 220, 440, t, 0.9, 0.3, d, 0.05); this.osc('square', 330, 660, t, 0.9, 0.2, d, 0.05); this.noise(t, 0.9, 0.3, d, 'bandpass', 200, 2000, 1, 0.05); break;
      case 'release': // hunter gate slams open
        this.osc('sine', 50, 30, t, 1.5, 1, d); this.noise(t, 1.2, 0.6, d, 'lowpass', 1500, 100, 1); this.osc('sawtooth', 55, 52, t, 2, 0.3, d, 0.2); this.osc('sawtooth', 58, 55, t, 2, 0.3, d, 0.2);
        break;
      case 'ui': this.osc('sine', 1200, 1200, t, 0.05, 0.15, d); break;
      case 'uiHover': this.osc('sine', 1800, 1800, t, 0.03, 0.05, d); break;
      case 'buy': [0, 7, 12, 16].forEach((n, i) => this.osc('triangle', midi(79 + n), midi(79 + n), t + i * 0.05, 0.3, 0.2, d)); break;
      case 'error': this.osc('square', 220, 180, t, 0.2, 0.15, d); break;
      case 'levelup': [0, 4, 7, 12, 7, 12, 16, 19, 24].forEach((n, i) => this.osc('triangle', midi(67 + n), midi(67 + n), t + i * 0.08, 0.5, 0.18, d)); break;
      case 'victory': [[60, 64, 67], [65, 69, 72], [67, 71, 74], [72, 76, 79]].forEach((ch, i) => ch.forEach(n => { this.osc('sawtooth', midi(n), midi(n), t + i * 0.45, 0.9, 0.08, d, 0.05); this.osc('triangle', midi(n), midi(n), t + i * 0.45, 1.2, 0.12, d, 0.02); })); break;
      case 'defeat': [[57, 60, 64], [53, 57, 60], [52, 55, 59], [45, 52, 57]].forEach((ch, i) => ch.forEach(n => { this.osc('sawtooth', midi(n), midi(n) * 0.99, t + i * 0.7, 1.4, 0.07, d, 0.2); this.osc('sine', midi(n - 12), midi(n - 12), t + i * 0.7, 1.6, 0.12, d, 0.1); })); break;
      case 'alarm': for (let i = 0; i < 4; i++) { this.osc('square', 950, 700, t + i * 0.4, 0.35, 0.18, d); } break;
      case 'chat': this.osc('sine', 1000, 1300, t, 0.08, 0.1, d); break;
    }
  }

  // ---------- continuous layers ----------
  startDrone() {
    const c = this.ctx, g = this.layers.drone;
    const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 380; f.Q.value = 2; f.connect(g);
    this.droneOsc = [];
    for (const [r, det] of [[1, -6], [1, 7], [1.5, 0], [0.5, 3]]) { const o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.value = 55 * r; o.detune.value = det; const og = c.createGain(); og.gain.value = 0.08; o.connect(og); og.connect(f); o.start(); this.droneOsc.push([o, r]); }
    const lfo = c.createOscillator(); lfo.frequency.value = 0.07; const lg = c.createGain(); lg.gain.value = 160; lfo.connect(lg); lg.connect(f.frequency); lfo.start();
    this.droneF = f;
  }
  startWind() {
    const c = this.ctx, s = c.createBufferSource(); s.buffer = this.noiseBuf; s.loop = true;
    const f = c.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 500; f.Q.value = 0.7;
    const lfo = c.createOscillator(); lfo.frequency.value = 0.11; const lg = c.createGain(); lg.gain.value = 300; lfo.connect(lg); lg.connect(f.frequency); lfo.start();
    const g = c.createGain(); g.gain.value = 0.25; s.connect(f); f.connect(g); g.connect(this.layers.wind); s.start();
  }
  setTheme(theme) {
    this.theme = theme;
    if (!this.ctx) return;
    const root = { lab: 55, airport: 49, prison: 46.25, school: 51.9, underground: 41.2, liminal: 58.3, lobby: 65.4 }[theme] || 55;
    for (const [o, r] of this.droneOsc) o.frequency.setTargetAtTime(root * r, this.ctx.currentTime, 2);
    this.droneF.frequency.setTargetAtTime(theme === 'liminal' ? 900 : theme === 'underground' ? 260 : 380, this.ctx.currentTime, 2);
    this.root = root;
  }
  // state: menu | lobby | match ; info: { chase 0..1, escape bool, threat 0..1 (hunter distance), hunter bool, ended }
  setMood(state, info = {}) {
    this.state = state; this.info = info;
    const W = this.want;
    for (const k in W) W[k] = 0;
    if (state === 'menu' || state === 'lobby') { W.lobby = 0.5; W.drone = 0.08; }
    else if (state === 'match') {
      W.drone = 0.35; W.wind = info.theme === 'underground' || info.theme === 'prison' ? 0.4 : 0.22;
      W.tension = info.ended ? 0 : 0.18 + (info.threat || 0) * 0.3;
      W.chase = info.ended ? 0 : info.chase || 0;
      W.escape = info.ended ? 0 : info.escape ? 0.55 : 0;
      if (info.stalked) { W.chase *= 0.2; W.tension *= 0.4; } // stalker hides the hunter's music cues
      if (info.ended) { W.drone = 0.15; }
    }
  }
  update(dt) {
    if (!this.ctx || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    for (const k in this.layers) this.layers[k].gain.setTargetAtTime(this.want[k] || 0, now, k === 'chase' ? 0.6 : 1.4);
    // sequencer, 16th-note grid, look-ahead scheduling
    const bpm = this.want.chase > 0.1 ? 148 : this.want.escape > 0.1 ? 132 : this.state === 'match' ? 70 : 84;
    const sixteenth = 60 / bpm / 4;
    if (this.nextNote < now) this.nextNote = now + 0.05;
    while (this.nextNote < now + 0.15) { this.schedule(this.stepIdx, this.nextNote, sixteenth); this.nextNote += sixteenth; this.stepIdx = (this.stepIdx + 1) % 64; }
    // heartbeat (survivors) driven by hunter proximity
    const th = this.info?.threat || 0, hbOn = this.state === 'match' && this.info?.survivor && th > 0.05 && !this.info?.ended && !this.info?.stalked;
    if (hbOn && now >= this.hbNext) {
      const rate = 0.95 - th * 0.55; // seconds between beats
      const v = 0.25 + th * 0.75;
      this.osc('sine', 62, 40, now + 0.01, 0.16, v, this.musicBus); this.osc('sine', 58, 38, now + 0.2, 0.18, v * 0.7, this.musicBus);
      this.hbNext = now + rate;
    }
  }
  schedule(i, t, s) {
    const L = this.layers, R = this.root || 55;
    const q = i % 16;
    // lobby: gentle minor arps
    if (this.want.lobby > 0.01) {
      const prog = [[57, 60, 64, 69], [53, 57, 60, 65], [48, 52, 55, 60], [55, 59, 62, 67]][Math.floor(i / 16) % 4];
      if (i % 2 === 0) this.osc('triangle', midi(prog[(i / 2) % 4] + 12), midi(prog[(i / 2) % 4] + 12), t, s * 3, 0.06, L.lobby, 0.01);
      if (q === 0) for (const n of prog) this.osc('sine', midi(n), midi(n), t, s * 16, 0.05, L.lobby, 0.4);
    }
    // tension: sparse dissonant plinks and low pulses
    if (this.want.tension > 0.01) {
      if (q === 0) this.osc('sine', R * 2, R * 2, t, s * 8, 0.25, L.tension, 0.05);
      if (Math.random() < 0.06) { const n = [0, 1, 6, 7, 11][Math.floor(Math.random() * 5)]; this.osc('triangle', R * 8 * Math.pow(2, n / 12), R * 8 * Math.pow(2, n / 12), t, 1.2, 0.05, L.tension, 0.01); }
    }
    // chase: driving bass ostinato + kick + hats
    if (this.want.chase > 0.01) {
      const pat = [0, 0, 12, 0, 1, 0, 12, 0, 0, 0, 12, 0, 3, 1, 12, 0];
      this.osc('sawtooth', R * 2 * Math.pow(2, pat[q] / 12), R * 2 * Math.pow(2, pat[q] / 12), t, s * 0.9, 0.18, L.chase, 0.005);
      if (q % 4 === 0) this.osc('sine', 120, 40, t, 0.18, 0.7, L.chase);
      if (q % 2 === 1) this.noise(t, 0.04, 0.12, L.chase, 'highpass', 8000, 8000, 1);
      if (q === 4 || q === 12) this.noise(t, 0.12, 0.3, L.chase, 'bandpass', 1800, 1200, 1);
    }
    // escape: urgent rising arpeggio and siren swell
    if (this.want.escape > 0.01) {
      const bar = Math.floor(i / 16) % 2;
      const arp = [0, 3, 7, 10, 12, 10, 7, 3];
      if (i % 2 === 0) this.osc('square', R * 4 * Math.pow(2, (arp[(i / 2) % 8] + bar * 2) / 12), R * 4 * Math.pow(2, (arp[(i / 2) % 8] + bar * 2) / 12), t, s * 1.6, 0.05, L.escape, 0.005);
      if (q % 4 === 0) this.osc('sine', 100, 45, t, 0.16, 0.5, L.escape);
      if (q === 0 && i % 32 === 0) this.osc('sawtooth', R * 8, R * 12, t, s * 16, 0.04, L.escape, 0.5);
    }
  }
}
