// ============================================================================
// 10b-weather — dynamic weather and a living world.
// Weather drifts between clear, cloudy, windy, rain, thunderstorms, fog and
// morning mist over a match, always easing in and out. What falls depends on
// where you are: rain turns to snow (and storms to blizzards) in the
// snowfields, to blowing sand in the desert, and the volcanic wastes rain ash.
// Fog never closes in below a fair distance, and bots see less through it too.
// Also here: grass that parts around runners, birds over every biome, wet
// ground in the rain, lightning (it likes Thunder Ridge's spire) and an
// ambient soundscape per biome.
// ============================================================================
const W_STATES = {
  clear:   { rain: 0, fog: 0, wind: 0.2, cloud: 0.1, storm: 0, w: 3 },
  cloudy:  { rain: 0, fog: 0.12, wind: 0.35, cloud: 0.7, storm: 0, w: 2.5 },
  windy:   { rain: 0, fog: 0.05, wind: 1, cloud: 0.45, storm: 0, w: 1.6 },
  rain:    { rain: 0.75, fog: 0.3, wind: 0.5, cloud: 0.85, storm: 0, w: 1.8 },
  thunder: { rain: 1, fog: 0.4, wind: 0.85, cloud: 1, storm: 1, w: 1.1 },
  fog:     { rain: 0, fog: 0.85, wind: 0.08, cloud: 0.6, storm: 0, w: 1 },
  mist:    { rain: 0, fog: 0.55, wind: 0.05, cloud: 0.25, storm: 0, w: 0 },
};
const W_NAMES = { clear: 'Clear skies', cloudy: 'Overcast', windy: 'Strong winds', rain: 'Rain', thunder: 'Thunderstorm', fog: 'Fog', mist: 'Morning mist' };
const WEATHER = { name: 'clear', cur: { ...W_STATES.clear }, local: { rain: 0, snow: 0, sand: 0, ash: 0, fog: 0, fogCol: new THREE.Color(), wind: 0.2 }, timer: 90, flash: 0, wet: 0, nextBolt: 8, bolts: [], base: null, sys: null, forced: null };
const _wc = new THREE.Color(), _wc2 = new THREE.Color();

// --- falling particles that live in a box around the camera (moved entirely on the GPU)
function precipSystem(kind) {
  const N = { rain: 2600, snow: 2400, sand: 2200, ash: 1200 }[kind], box = { rain: [70, 45, 70], snow: [60, 35, 60], sand: [80, 26, 80], ash: [70, 40, 70] }[kind], lines = kind === 'rain';
  const P = new Float32Array(N * (lines ? 2 : 1) * 3), S = new Float32Array(N * (lines ? 2 : 1) * 4), R = mulberry32(kind.length * 31);
  for (let i = 0; i < N; i++) { const s = [R(), R(), R(), R()]; for (let k = 0; k < (lines ? 2 : 1); k++) { const j = i * (lines ? 2 : 1) + k; S.set(s, j * 4); P[j * 3 + 1] = k; } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('seed', new THREE.BufferAttribute(S, 4));
  const col = { rain: 0xcfe4ff, snow: 0xffffff, sand: 0xd8b07a, ash: 0x4a4440 }[kind];
  const m = new THREE.ShaderMaterial({
    uniforms: { uTime: ART.uTime, uCam: { value: new THREE.Vector3() }, uAmt: { value: 0 }, uWind: { value: new THREE.Vector2(1, 0.3) }, uCol: { value: new THREE.Color(col) }, uBox: { value: new THREE.Vector3(...box) }, uPx: { value: 1 } },
    vertexShader: `attribute vec4 seed; uniform float uTime; uniform vec3 uCam; uniform float uAmt; uniform vec2 uWind; uniform vec3 uBox; uniform float uPx; varying float vA;
      void main() {
        float kind = ${{ rain: '0.0', snow: '1.0', sand: '2.0', ash: '3.0' }[kind]};
        float fall = kind < 0.5 ? 26.0 : kind < 1.5 ? 2.2 + seed.w * 1.2 : kind < 2.5 ? 0.6 : 1.0;
        vec3 drift = vec3(uWind.x, 0.0, uWind.y) * (kind < 0.5 ? 4.0 : kind < 1.5 ? 3.0 : kind < 2.5 ? 22.0 : 2.0);
        vec3 p = seed.xyz * uBox + vec3(0.0, -fall, 0.0) * uTime * (1.0 / uBox.y) * uBox.y + drift * uTime;
        if (kind > 0.5 && kind < 1.5) p.xz += vec2(sin(uTime * 1.3 + seed.w * 20.0), cos(uTime * 1.1 + seed.w * 17.0)) * 0.6;
        if (kind > 1.5 && kind < 2.5) p.y += sin(uTime * 2.0 + seed.x * 30.0) * 1.5;
        vec3 rel = mod(p - uCam + uBox * 0.5, uBox) - uBox * 0.5;
        vec3 wp = uCam + rel;
        if (kind < 0.5) wp += normalize(vec3(-drift.x, fall, -drift.z)) * position.y * 0.9;
        float edge = 1.0 - smoothstep(0.35, 0.5, max(abs(rel.x) / uBox.x, abs(rel.z) / uBox.z));
        vA = step(seed.w, uAmt) * edge;
        vec4 mv = viewMatrix * vec4(wp, 1.0); gl_Position = projectionMatrix * mv;
        gl_PointSize = (kind < 1.5 ? 0.22 : kind < 2.5 ? 1.6 : 0.3) * uPx * 300.0 / -mv.z;
      }`,
    fragmentShader: `uniform vec3 uCol; varying float vA; void main() { if (vA < 0.01) discard; ${lines ? 'float a = 0.55;' : 'vec2 q = gl_PointCoord - 0.5; float a = smoothstep(0.5, 0.15, length(q)) * ' + (kind === 'sand' ? '0.22' : '0.9') + ';'} gl_FragColor = vec4(uCol, a * vA); }`,
    transparent: true, depthWrite: false,
  });
  const o = lines ? new THREE.LineSegments(g, m) : new THREE.Points(g, m); o.frustumCulled = false; o.renderOrder = 3; scene.add(o); o.visible = false; return o;
}
function weatherInit() {
  if (!WEATHER.sys) WEATHER.sys = { rain: precipSystem('rain'), snow: precipSystem('snow'), sand: precipSystem('sand'), ash: precipSystem('ash') };
  WEATHER.base = { hemi: hemi.intensity, sun: sun.intensity, top: skyUni.top.value.clone(), mid: skyUni.mid.value.clone(), bot: skyUni.bot.value.clone(), cloud: SKYART.meshes[0] ? SKYART.meshes[0].material.color.clone() : new THREE.Color(1, 1, 1), terr: new THREE.Color(1, 1, 1) };
  const start = WEATHER.forced || (Math.random() < 0.3 ? 'mist' : Math.random() < 0.55 ? 'clear' : 'cloudy');
  WEATHER.name = start; Object.assign(WEATHER.cur, W_STATES[start]); WEATHER.timer = rand(70, 120); WEATHER.wet = W_STATES[start].rain; WEATHER.flash = 0;
}
function pickWeather() {
  if (WEATHER.forced) return WEATHER.forced; let tot = 0; for (const k in W_STATES) if (k !== WEATHER.name) tot += W_STATES[k].w;
  let u = Math.random() * tot; for (const k in W_STATES) { if (k === WEATHER.name) continue; if ((u -= W_STATES[k].w) <= 0) return k; } return 'clear';
}
function setWeather(name) { if (!W_STATES[name]) return; WEATHER.name = name; WEATHER.timer = rand(80, 140); if (MATCH && MATCH.phase === 'live' && !MATCH.training) toast('Weather: ' + W_NAMES[name]); }
function updateWeather(dt) {
  if (!MATCH || !WEATHER.base) return;
  const W = WEATHER, C = W.cur, T = W_STATES[W.name], k = Math.min(1, dt / 14);
  if (!MATCH.training) { W.timer -= dt; if (W.timer <= 0) setWeather(pickWeather()); }
  for (const key of ['rain', 'fog', 'wind', 'cloud', 'storm']) C[key] += (T[key] - C[key]) * k;
  // what this looks like where the camera is
  const cp = camera.position, bio = biomeAt(cp.x, cp.z), L = W.local, kl = Math.min(1, dt / 3), snowy = bio === 'snow', sandy = bio === 'desert', ashy = bio === 'volcanic';
  const tRain = snowy || sandy ? 0 : C.rain, tSnow = snowy ? Math.max(C.rain, C.cloud * 0.35) * (1 + C.storm * 0.6) : 0, tSand = sandy ? clamp(Math.max(C.wind - 0.45, 0) * 2 + C.storm * 0.6 + C.rain * 0.4, 0, 1) : 0, tAsh = ashy ? 0.35 + C.rain * 0.5 : 0;
  L.rain += (tRain - L.rain) * kl; L.snow += (tSnow - L.snow) * kl; L.sand += (tSand - L.sand) * kl; L.ash += (tAsh - L.ash) * kl; L.wind = C.wind + C.storm * 0.3 + L.sand * 0.5;
  const tFog = clamp(C.fog + (snowy ? C.storm * 0.4 + C.rain * 0.25 : 0) + L.sand * 0.55 + (bio === 'swamp' ? 0.35 : 0) + L.ash * 0.15, 0, 0.92); L.fog += (tFog - L.fog) * kl;
  _wc.set(0xc8ccd2); if (snowy) _wc.set(0xe8eef4); if (L.sand > 0.2) _wc.lerp(_wc2.set(0xd8a868), clamp(L.sand * 1.2, 0, 1)); if (bio === 'swamp') _wc.lerp(_wc2.set(0x9aa888), 0.6); if (ashy) _wc.lerp(_wc2.set(0x6a605a), 0.6);
  L.fogCol.lerp(_wc, kl);
  // particles
  const sys = W.sys, alt = cp.y - H(cp.x, cp.z), px = renderer.getPixelRatio() * innerHeight / 900;
  for (const [key, amt] of [['rain', L.rain], ['snow', L.snow], ['sand', L.sand], ['ash', L.ash]]) { const o = sys[key], u = o.material.uniforms, a = amt * (1 - smooth(90, 150, alt)) * /* fades out as you climb above it, no pop */ Math.min(1, GFXQ.q.particles * 1.4); o.visible = a > 0.01; u.uAmt.value = a; u.uCam.value.copy(cp); u.uPx.value = px; u.uWind.value.set(Math.cos(0.6) * L.wind, Math.sin(0.6) * L.wind); }
  // wind in the trees and grass
  ART.uWind.value = GFXQ.q.sway ? 1 + L.wind * 1.8 : 0;
  // sky, light, clouds and wet ground
  const B = W.base, dark = C.cloud * 0.35 + C.storm * 0.25;
  W.flash = Math.max(0, W.flash - dt * 5);
  hemi.intensity = B.hemi * (1 - dark * 0.55) + W.flash * 2.2; sun.intensity = B.sun * (1 - C.cloud * 0.6 - C.storm * 0.25) + W.flash * 1.5;
  _wc2.set(0x6a7078); skyUni.top.value.copy(B.top).lerp(_wc2, dark * 1.4); skyUni.mid.value.copy(B.mid).lerp(L.fogCol, Math.min(1, dark + L.fog * 0.6)); skyUni.bot.value.copy(B.bot).lerp(L.fogCol, Math.min(1, dark + L.fog * 0.7));
  { const sk = MATCH ? MATCH.stormK || 0 : 0; if (sk > 0.001) { // trapped in the storm: the daylight dies, the sky goes black-violet
      hemi.intensity *= 1 - sk * 0.62; sun.intensity *= 1 - sk * 0.85; hemi.color.copy(WORLD.baseHemi || hemi.color).lerp(_wc2.set(0x7a3dcc), sk * 0.8);
      skyUni.top.value.lerp(_wc2.set(0x0a0214), sk); skyUni.mid.value.lerp(_wc2.set(0x2a0a4a), sk); skyUni.bot.value.lerp(_wc2.set(0x3a1060), sk); }
    else if (WORLD.baseHemi) hemi.color.copy(WORLD.baseHemi); }
  if (SKYART.meshes[0]) SKYART.meshes[0].material.color.copy(B.cloud).lerp(_wc2.set(0x5a6068), C.cloud * 0.25 + C.storm * 0.45);
  if (SKYART.meshes[0] && MATCH && MATCH.stormK > 0.001) SKYART.meshes[0].material.color.lerp(_wc2.set(0x1e0a30), MATCH.stormK * 0.9); // storm clouds go black-violet
  W.wet += ((L.rain > 0.2 ? 1 : 0) - W.wet) * dt / (L.rain > 0.2 ? 25 : 60);
  if (TERRAIN.mat) TERRAIN.mat.color.setScalar(1 - W.wet * 0.22);
  // fog: weather and biome close it in (never below a fair distance); from high up the whole map shows through a soft haze
  { // one place sets the fog: the weather's fog first, then the storm blended on top (no pop at the storm's edge)
    const vd = GFXQ.q.viewDist, far0 = Math.max(160, vd * (1 - L.fog * 0.62)), hi = smooth(50, 220, alt), wfar = lerp(far0, Math.max(vd, 2400), hi), sk = MATCH.stormK || 0;
    const wnear = lerp(far0 * 0.22 * (1 - L.fog * 0.6), 500, hi), far = lerp(wfar, 95, sk);
    scene.fog.far = far; scene.fog.near = lerp(wnear, 4, sk);
    if (SKY.t <= 0) { scene.fog.color.copy(WORLD.baseFog || scene.fog.color).lerp(L.fogCol, Math.min(1, L.fog * 0.9 + dark * 0.5) * (1 - hi * 0.6)); if (sk > 0.001) scene.fog.color.lerp(_stormC, sk * 0.92); }
    const cf = Math.max(vd * 2.2, 1400, far * 1.25); if (Math.abs(camera.far - cf) > 50) { camera.far = cf; camera.updateProjectionMatrix(); sky.scale.setScalar(camera.far * 0.85 / 1800); }
  }
  // rain splashes near the player
  if (L.rain > 0.3 && alt < 30 && Math.random() < L.rain * GFXQ.q.particles) for (let i = 0; i < 3; i++) { const x = cp.x + rand(-14, 14), z = cp.z + rand(-14, 14), y = Math.max(H(x, z), waterAt(x, z)); FX.emit(x, y + 0.05, z, { col: 0xe8f4ff, speed: 0.8, vy: 1.6, life: 0.35, size: 0.12, grav: 9, solid: false }); }
  // lightning
  if (C.storm > 0.5) { W.nextBolt -= dt; if (W.nextBolt <= 0) { W.nextBolt = rand(5, 14) / C.storm; lightningBolt(); } }
  for (let i = W.bolts.length - 1; i >= 0; i--) { const b = W.bolts[i]; b.t -= dt; b.mesh.material.opacity = Math.max(0, b.t / 0.35); if (b.t <= 0) { scene.remove(b.mesh); b.mesh.geometry.dispose(); W.bolts.splice(i, 1); } }
  updateAmbience(dt, bio, alt);
}
function lightningBolt() {
  const cp = camera.position, spire = WORLD.spire && Math.random() < 0.35 && Math.hypot(WORLD.spire.x - cp.x, WORLD.spire.z - cp.z) < 900;
  const a = rand(0, 6.28), d = rand(160, 600), tx = spire ? WORLD.spire.x : cp.x + Math.cos(a) * d, tz = spire ? WORLD.spire.z : cp.z + Math.sin(a) * d, ty = spire ? WORLD.spire.y : H(tx, tz);
  const pts = []; let x = tx + rand(-40, 40), z = tz + rand(-40, 40); for (let y = 320; y > ty; y -= rand(12, 24)) { pts.push(x, y, z); x += rand(-9, 9) + (tx - x) * 0.12; z += rand(-9, 9) + (tz - z) * 0.12; } pts.push(tx, ty, tz);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
  const m = new THREE.Line(g, new THREE.LineBasicMaterial({ color: 0xeaf4ff, transparent: true, opacity: 1, fog: false })); scene.add(m); WEATHER.bolts.push({ mesh: m, t: 0.35 }); WEATHER.flash = 1;
  const dist = Math.hypot(tx - cp.x, tz - cp.z); setTimeout(() => AUDIO.noise('ambient', { dur: 2.2, vol: clamp(0.6 - dist / 1500, 0.15, 0.6), f: 260, fEnd: 50 }), Math.min(3000, dist / 340 * 1000));
}
// ambient sound: wind and rain beds, plus each biome's own voices
function noiseLoop(name, bus, type, f, q = 0.7) {
  if (!AUDIO.ctx) return null; if (AUDIO.loops[name]) return AUDIO.loops[name];
  const c = AUDIO.ctx, src = c.createBufferSource(), flt = c.createBiquadFilter(), g = c.createGain(); src.buffer = AUDIO.noiseBuf; src.loop = true; flt.type = type; flt.frequency.value = f; flt.Q.value = q; g.gain.value = 0;
  src.connect(flt); flt.connect(g); g.connect(AUDIO.buses[bus]); src.start(); return (AUDIO.loops[name] = { o: src, f: flt, g, base: 0 });
}
function updateAmbience(dt, bio, alt) {
  if (!AUDIO.ctx) return; const L = WEATHER.local;
  noiseLoop('wWind', 'ambient', 'bandpass', 420, 0.6); noiseLoop('wRain', 'ambient', 'highpass', 2600, 0.5); noiseLoop('wWater', 'ambient', 'lowpass', 700, 0.4);
  const t = AUDIO.ctx.currentTime, windV = clamp(0.03 + L.wind * 0.12 + L.sand * 0.15 + (alt > 60 ? 0.12 : 0), 0, 0.35);
  AUDIO.loops.wWind.g.gain.setTargetAtTime(windV, t, 0.5); AUDIO.loops.wWind.f.frequency.setTargetAtTime(300 + L.wind * 300 + Math.sin(ART.uTime.value * 0.4) * 80, t, 0.5);
  AUDIO.loops.wRain.g.gain.setTargetAtTime(clamp((L.rain + L.snow * 0.2) * 0.14, 0, 0.16), t, 0.5);
  const cp = camera.position; let wv = 0; for (const W of WATERFALLS) { const d = Math.hypot(W.x - cp.x, W.z - cp.z); wv = Math.max(wv, clamp(1 - d / 140, 0, 1) * 0.22); }
  const wl = waterAt(cp.x, cp.z); if (wl > WORLD.water + 0.3 && alt < 20) wv = Math.max(wv, 0.08); if (H(cp.x, cp.z) < 2 && alt < 25) wv = Math.max(wv, 0.06);
  AUDIO.loops.wWater.g.gain.setTargetAtTime(wv, t, 0.6);
  // occasional calls: birds in green places, frogs in the swamp, howling gusts in the snow, rumbles in the volcanic wastes
  WEATHER.callT = (WEATHER.callT ?? 2) - dt; if (WEATHER.callT > 0 || alt > 40 || L.rain > 0.6) return; WEATHER.callT = rand(1.5, 5);
  if (bio === 'grass' || bio === 'tropical' || bio === 'jungle' || bio === 'autumn') { const f = rand(1800, 3400) * (bio === 'jungle' ? 0.8 : 1); for (let i = 0; i < (bio === 'jungle' ? 4 : 2); i++) AUDIO.tone('ambient', { f: f * rand(0.9, 1.15), fEnd: f * rand(1.1, 1.4), dur: 0.09, vol: 0.035, type: 'sine', delay: i * 0.13 }); }
  else if (bio === 'swamp') { AUDIO.tone('ambient', { f: rand(120, 180), fEnd: rand(90, 120), dur: 0.18, vol: 0.06, type: 'square' }); AUDIO.tone('ambient', { f: rand(120, 180), dur: 0.12, vol: 0.05, type: 'square', delay: 0.25 }); }
  else if (bio === 'snow') AUDIO.noise('ambient', { dur: 2.5, vol: 0.06, f: rand(500, 900), fEnd: rand(250, 400), type: 'bandpass', q: 4 });
  else if (bio === 'volcanic') AUDIO.tone('ambient', { f: 45, fEnd: 30, dur: 1.6, vol: 0.09, type: 'sine' });
  else if (bio === 'desert') AUDIO.noise('ambient', { dur: 1.8, vol: 0.05, f: 900, fEnd: 500, type: 'bandpass', q: 2 });
}

// --- grass parts around anyone running through it
ART.uPush = { value: Array.from({ length: 6 }, () => new THREE.Vector4(0, -999, 0, 0)) };
function updateGrassPush() {
  const P = ART.uPush.value, cp = camera.position; let n = 0;
  if (PLAYER && PLAYER.alive) P[n++].set(PLAYER.pos.x, PLAYER.pos.y, PLAYER.pos.z, 1);
  for (const a of ACTORS) { if (n >= 6) break; if (a === PLAYER || !a.alive || a.state !== 'ground') continue; if (Math.abs(a.pos.x - cp.x) > 30 || Math.abs(a.pos.z - cp.z) > 30) continue; P[n++].set(a.pos.x, a.pos.y, a.pos.z, 1); }
  for (; n < 6; n++) P[n].set(0, -999, 0, 0);
}

// --- birds: flocks wheel over every biome
function spawnBirdFlocks() {
  for (let i = 0; i < 14; i++) {
    const a = rand(0, 6.28), r = rand(150, 950) * WS, cx = Math.cos(a) * r, cz = Math.sin(a) * r; if (H(cx, cz) < 1) continue;
    for (let k = 0; k < 5; k++) ANIMALS.push({ type: 'bird', T: ANIMAL_TYPES.bird, pos: new THREE.Vector3(cx + rand(-8, 8), H(cx, cz) + 30, cz + rand(-8, 8)), home: new THREE.Vector3(cx + rand(-10, 10), 0, cz + rand(-10, 10)), yaw: rand(0, 6.28), hp: 10, alive: true, state: 'wander', t: rand(0, 3), atkT: 0, mesh: animalMesh('bird') });
  }
}
