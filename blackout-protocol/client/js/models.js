// Characters (rigged from primitives, animated procedurally so animation always
// matches real movement), props and interactive machines.
import * as THREE from 'three';
import { ITEM, DEFAULTS } from '/shared/cosmetics.js';
import { tex, ScreenTex, labelCanvas } from './textures.js';
import { SURVIVOR, HUNTER } from '/shared/constants.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
const lam = (c, o = {}) => new THREE.MeshLambertMaterial({ color: c, ...o });
const std = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.8, metalness: 0.1, ...o });

function box(w, h, d, mat, x = 0, y = 0, z = 0) { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); return m; }
function cap(r, len, mat, y = 0) { const m = new THREE.Mesh(new THREE.CapsuleGeometry(r, len, 4, 8), mat); m.position.y = y; return m; }
function sph(r, mat, x = 0, y = 0, z = 0) { const m = new THREE.Mesh(new THREE.SphereGeometry(r, 12, 10), mat); m.position.set(x, y, z); return m; }
function cyl(rt, rb, h, mat, x = 0, y = 0, z = 0, seg = 16) { const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), mat); m.position.set(x, y, z); return m; }
function pivot(parent, x, y, z) { const g = new THREE.Group(); g.position.set(x, y, z); parent.add(g); return g; }

// ===================================================== characters
export class Character {
  constructor(role, cos = {}) {
    this.role = role; this.cos = { ...DEFAULTS, ...cos };
    this.root = new THREE.Group();
    this.spin = pivot(this.root, 0, role === 'h' ? 1.25 : 0.92, 0);
    this.rig = pivot(this.spin, 0, role === 'h' ? -1.25 : -0.92, 0);
    this.mats = {};
    this.p = {}; // pivots
    this.cur = {}; this.phase = 0; this.t = 0; this.flip = 0; this.prevDj = 0; this.land = 0; this.prevG = 1;
    this.swingT = -9; this.roarT = -9; this.reachT = -9; this.lastYaw = 0; this.twist = 0;
    role === 'h' ? this.buildHunter() : this.buildSurvivor();
    this.root.traverse(o => { if (o.isMesh) { o.castShadow = true; o.userData.char = this; } });
  }
  applyColors() {
    const c = this.cos;
    if (this.role === 's') {
      const o = ITEM[c.outfit]?.data || ITEM.o_scrubs.data;
      this.mats.body.color.setHex(o.body); this.mats.legs.color.setHex(o.legs); this.mats.accent.color.setHex(o.accent);
      this.mats.skin.color.setHex(o.skin); this.mats.hair.color.setHex(o.hair);
      this.mats.glow.color.setHex(o.glow || o.accent); this.mats.glow.emissive.setHex(o.glow || 0x000000);
      this.p.capM.visible = !!o.cap; if (o.cap) this.mats.cap.color.setHex(o.cap);
      this.p.visor.visible = !!o.visor; this.p.lamp.visible = !!o.lamp;
      this.p.stripes.forEach(s => { s.visible = !!o.stripes; if (o.stripes) s.material.color.setHex(o.stripes); });
      this.glitch = !!o.glitch;
    } else {
      const h = ITEM[c.hunterSkin]?.data || ITEM.h_iron.data;
      this.mats.body.color.setHex(h.body); this.mats.plate.color.setHex(h.plate); this.mats.coat.color.setHex(h.coat);
      this.mats.eyes.color.setHex(h.eyes); this.mats.eyes.emissive.setHex(h.eyes);
      this.mats.glow.emissive.setHex(h.glow || 0x000000); this.mats.glow.color.setHex(h.glow || h.plate);
      this.p.halo.visible = !!h.halo;
    }
    const g = ITEM[c.gem]?.data || ITEM.g_quartz.data;
    this.gemData = g; this.mats.gem.color.setHex(g.color); this.mats.gem.emissive.setHex(g.color);
  }
  setCosmetics(cos) { this.cos = { ...DEFAULTS, ...cos }; this.applyColors(); }

  buildSurvivor() {
    const M = this.mats;
    M.body = lam(0x3d6f8f); M.legs = lam(0x2a3d4f); M.accent = lam(0xd0e4f0); M.skin = lam(0xe0b090); M.hair = lam(0x2a1a10);
    M.cap = lam(0x555555); M.glow = lam(0x000000, { emissive: 0x000000 }); M.gem = lam(0xffffff, { emissive: 0xffffff, emissiveIntensity: 1.2 });
    const P = this.p, R = this.rig;
    P.hips = pivot(R, 0, 0.92, 0);
    P.pelvis = box(0.32, 0.16, 0.2, M.legs, 0, 0.02, 0); P.hips.add(P.pelvis);
    P.torso = pivot(P.hips, 0, 0.08, 0);
    P.chest = box(0.36, 0.46, 0.22, M.body, 0, 0.24, 0); P.torso.add(P.chest);
    P.belt = box(0.37, 0.05, 0.23, M.accent, 0, 0.02, 0); P.torso.add(P.belt);
    P.stripes = [box(0.37, 0.04, 0.23, lam(0xffffff), 0, 0.16, 0), box(0.37, 0.04, 0.23, lam(0xffffff), 0, 0.34, 0)];
    P.stripes.forEach(s => P.torso.add(s));
    P.glowL = box(0.02, 0.44, 0.23, M.glow, 0.17, 0.24, 0); P.glowR = box(0.02, 0.44, 0.23, M.glow, -0.17, 0.24, 0); P.torso.add(P.glowL, P.glowR);
    P.backpack = box(0.26, 0.3, 0.1, M.accent, 0, 0.28, 0.15); P.torso.add(P.backpack);
    P.gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.07), M.gem); P.gem.position.set(0, 0.32, 0.22); P.torso.add(P.gem);
    P.neck = pivot(P.torso, 0, 0.5, 0);
    P.head = pivot(P.neck, 0, 0.04, 0);
    P.headM = sph(0.13, M.skin, 0, 0.12, 0); P.head.add(P.headM);
    P.hairM = new THREE.Mesh(new THREE.SphereGeometry(0.135, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.55), M.hair); P.hairM.position.set(0, 0.14, 0.01); P.head.add(P.hairM);
    P.capM = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.145, 0.08, 14), M.cap); P.capM.position.set(0, 0.23, 0); P.head.add(P.capM);
    P.lamp = sph(0.035, lam(0xfff0a0, { emissive: 0xfff0a0, emissiveIntensity: 2 }), 0, 0.24, -0.13); P.head.add(P.lamp);
    P.visor = box(0.24, 0.09, 0.05, lam(0x80d0ff, { emissive: 0x204060, transparent: true, opacity: 0.8 }), 0, 0.13, -0.12); P.head.add(P.visor);
    P.eyes = [sph(0.018, lam(0x111111), 0.045, 0.13, -0.12), sph(0.018, lam(0x111111), -0.045, 0.13, -0.12)]; P.eyes.forEach(e => P.head.add(e));
    for (const s of [1, -1]) {
      const k = s > 0 ? 'L' : 'R';
      P['sh' + k] = pivot(P.torso, 0.235 * s, 0.44, 0);
      P['sh' + k].add(cap(0.06, 0.18, M.body, -0.13));
      P['el' + k] = pivot(P['sh' + k], 0, -0.27, 0);
      P['el' + k].add(cap(0.055, 0.17, M.skin, -0.12));
      P['el' + k].add(sph(0.055, M.skin, 0, -0.27, 0));
      P['hip' + k] = pivot(P.hips, 0.1 * s, -0.04, 0);
      P['hip' + k].add(cap(0.085, 0.28, M.legs, -0.21));
      P['kn' + k] = pivot(P['hip' + k], 0, -0.43, 0);
      P['kn' + k].add(cap(0.075, 0.28, M.legs, -0.2));
      P['kn' + k].add(box(0.11, 0.08, 0.25, M.accent, 0, -0.44, -0.05));
    }
    // bindings shown while carried
    P.bind = new THREE.Group();
    const bm = new THREE.MeshBasicMaterial({ color: 0xff3030, transparent: true, opacity: 0.8 });
    for (let i = 0; i < 3; i++) { const t = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.02, 6, 24), bm); t.rotation.x = Math.PI / 2; t.position.y = 0.6 + i * 0.35; P.bind.add(t); }
    P.bind.visible = false; this.rig.add(P.bind);
    this.applyColors();
  }

  buildHunter() {
    const M = this.mats;
    M.body = std(0x2a2e34); M.plate = std(0x4a5058, { metalness: 0.6, roughness: 0.45 }); M.coat = lam(0x1a1c20);
    M.eyes = lam(0xff2a1a, { emissive: 0xff2a1a, emissiveIntensity: 2.5 }); M.glow = lam(0x000000, { emissive: 0x000000, emissiveIntensity: 1.5 });
    M.gem = lam(0xffffff, { emissive: 0xffffff, emissiveIntensity: 2 });
    const P = this.p, R = this.rig;
    P.hips = pivot(R, 0, 1.25, 0);
    P.hips.add(box(0.6, 0.3, 0.38, M.body, 0, 0, 0));
    P.coatM = box(0.66, 0.9, 0.08, M.coat, 0, -0.35, 0.22); P.hips.add(P.coatM);
    P.torso = pivot(P.hips, 0, 0.12, 0);
    P.chest = box(0.86, 0.78, 0.52, M.body, 0, 0.42, 0); P.torso.add(P.chest);
    P.torso.add(box(0.9, 0.3, 0.56, M.plate, 0, 0.62, 0));
    P.torso.add(box(0.5, 0.22, 0.1, M.glow, 0, 0.3, -0.27));
    P.gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.13), M.gem); P.gem.position.set(0, 0.5, -0.3); P.torso.add(P.gem);
    P.spines = [];
    for (let i = 0; i < 4; i++) { const s = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.3, 6), M.plate); s.position.set(0, 0.55 + i * 0.12 - 0.2, 0.3 - i * 0.01); s.rotation.x = 1.1; P.torso.add(s); P.spines.push(s); }
    P.neck = pivot(P.torso, 0, 0.86, -0.12);
    P.head = pivot(P.neck, 0, 0, 0);
    P.head.add(box(0.36, 0.38, 0.4, M.body, 0, 0.16, 0));
    P.head.add(box(0.4, 0.3, 0.08, M.plate, 0, 0.16, -0.22));
    for (const s of [1, -1]) {
      const horn = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.42, 6), M.plate); horn.position.set(0.17 * s, 0.4, 0.04); horn.rotation.z = -0.5 * s; horn.rotation.x = 0.4; P.head.add(horn);
      P.head.add(box(0.08, 0.03, 0.02, M.eyes, 0.09 * s, 0.2, -0.27));
    }
    P.halo = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.025, 8, 32), lam(0xd060ff, { emissive: 0xa040ff, emissiveIntensity: 2 })); P.halo.position.set(0, 0.62, 0.05); P.halo.rotation.x = Math.PI / 2; P.head.add(P.halo);
    for (const s of [1, -1]) {
      const k = s > 0 ? 'L' : 'R';
      P['sh' + k] = pivot(P.torso, 0.52 * s, 0.68, 0);
      P['sh' + k].add(sph(0.18, M.plate, 0, 0.02, 0));
      P['sh' + k].add(cap(0.12, 0.42, M.body, -0.3));
      P['el' + k] = pivot(P['sh' + k], 0, -0.6, 0);
      P['el' + k].add(cap(0.11, 0.4, M.body, -0.28));
      P['el' + k].add(box(0.22, 0.12, 0.2, M.plate, 0, -0.08, 0));
      for (let f = 0; f < 3; f++) { const cl = new THREE.Mesh(new THREE.ConeGeometry(0.03, 0.22, 5), M.plate); cl.position.set((f - 1) * 0.06, -0.66, -0.04); cl.rotation.x = Math.PI; P['el' + k].add(cl); }
      P['hip' + k] = pivot(P.hips, 0.2 * s, -0.08, 0);
      P['hip' + k].add(cap(0.15, 0.42, M.body, -0.3));
      P['kn' + k] = pivot(P['hip' + k], 0, -0.6, 0);
      P['kn' + k].add(cap(0.13, 0.4, M.coat, -0.28));
      P['kn' + k].add(box(0.22, 0.14, 0.36, M.plate, 0, -0.56, -0.06));
    }
    // tether rod in the right hand
    P.rod = new THREE.Group();
    P.rod.add(cyl(0.025, 0.025, 1.0, M.plate, 0, -0.5, 0, 6));
    P.rodTip = sph(0.06, lam(0xff3020, { emissive: 0xff3020, emissiveIntensity: 2 }), 0, -1.0, 0); P.rod.add(P.rodTip);
    P.rod.position.set(0, -0.62, -0.05); P.rod.rotation.x = -0.4; P.elR.add(P.rod);
    this.applyColors();
  }

  // s: { speed, vy, grounded, crouch, mode, dj, job, swingT, roarT, yaw, now, carry, hp, victory, reach }
  update(dt, s) {
    this.t += dt;
    const P = this.p, H = this.role === 'h';
    const T = { hipL: 0, hipR: 0, knL: 0.05, knR: 0.05, shLx: 0.1, shRx: 0.1, shLz: 0.08, shRz: -0.08, elL: -0.25, elR: -0.25,
      torso: 0.05, torsoY: 0, head: 0, hipsY: H ? 1.25 : 0.92, spinX: 0, spinZ: 0, spinY: 0, rigY: 0 };
    const speed = s.speed || 0;
    const runV = H ? HUNTER.run : SURVIVOR.run;
    const amp = Math.min(1.15, speed / runV);
    const stride = H ? 2.6 : (s.crouch ? 0.9 : 1.55);
    if (s.grounded) this.phase += speed * dt / stride * Math.PI;
    const ph = this.phase, sn = Math.sin(ph), cs = Math.cos(ph);
    // breathing idle
    const br = Math.sin(this.t * (H ? 1.6 : 2.2)) * 0.02;
    T.torso += br; T.shLz += br; T.shRz -= br;
    // landing squash and double-jump flip
    if (s.grounded && !this.prevG) this.land = Math.min(0.35, (s.landV || 0.4) * 0.4);
    this.prevG = s.grounded; this.land = Math.max(0, this.land - dt * 1.6);
    if (s.dj && !this.prevDj && !H) this.flip = 0.55;
    this.prevDj = s.dj;
    const mode = s.mode || 'free';
    if (mode === 'free' || mode === 'lobby' || mode === 'caged') {
      if (s.crouch && !H) { // crawl on hands and knees
        T.spinX = -1.25; T.hipsY = 0.55; T.rigY = -0.18;
        T.hipL = 1.5 + sn * 0.45 * Math.min(1, amp * 3); T.hipR = 1.5 - sn * 0.45 * Math.min(1, amp * 3); T.knL = 1.5; T.knR = 1.5;
        T.shLx = 1.6 - sn * 0.4 * Math.min(1, amp * 3); T.shRx = 1.6 + sn * 0.4 * Math.min(1, amp * 3); T.elL = -0.2; T.elR = -0.2; T.head = -0.9;
      } else if (!s.grounded) {
        T.hipL = 0.7; T.hipR = -0.15; T.knL = 1.1; T.knR = 0.5;
        T.shLx = s.vy > 0 ? -2.4 : -0.9; T.shRx = s.vy > 0 ? -2.2 : -0.7; T.shLz = 0.4; T.shRz = -0.4; T.elL = -0.5; T.elR = -0.5;
      } else {
        const a = amp;
        T.hipL = sn * 0.85 * a; T.hipR = -sn * 0.85 * a;
        T.knL = 0.08 + Math.max(0, -cs) * 1.25 * a; T.knR = 0.08 + Math.max(0, cs) * 1.25 * a;
        T.shLx = -sn * 0.9 * a + 0.1; T.shRx = sn * 0.9 * a + 0.1; T.elL = -0.25 - 0.9 * a; T.elR = -0.25 - 0.9 * a;
        T.hipsY += Math.abs(cs) * 0.07 * a - 0.04 * a; T.torso = 0.05 + 0.28 * a + br;
        if (H) { T.torso += 0.25; T.shLx += 0.2; T.shRx += 0.2; T.torso += Math.abs(sn) * 0.05 * a; }
      }
      T.hipsY -= this.land;
      if (this.land > 0) { T.knL += this.land * 3; T.knR += this.land * 3; T.hipL += this.land * 1.6; T.hipR += this.land * 1.6; }
      if (this.flip > 0) { this.flip = Math.max(0, this.flip - dt); T.spinX = -(1 - this.flip / 0.55) * Math.PI * 2; T.knL = T.knR = 1.6; T.hipL = T.hipR = 1.3; }
      // turning: torso and head lead the turn (hunter)
      if (H) { let dy = s.yaw - this.lastYaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); this.twist = damp(this.twist, Math.max(-0.5, Math.min(0.5, dy / Math.max(dt, 1e-3) * 0.08)), 8, dt); T.torsoY = this.twist; }
      this.lastYaw = s.yaw;
    } else if (mode === 'work') {
      if (s.job === 'hack') { T.shLx = -1.25; T.shRx = -1.25; T.elL = -0.55 + Math.sin(this.t * 22) * 0.08; T.elR = -0.55 + Math.cos(this.t * 19) * 0.08; T.shLz = -0.25; T.shRz = 0.25; T.torso = 0.25; T.head = 0.25; }
      else if (s.job === 'rescue') { T.shLx = -1.6; T.shRx = -1.6; T.elL = -0.1; T.elR = -0.1; T.torso = 0.35; T.hipL = 0.4; T.knL = 0.6; T.knR = 0.3; T.hipsY -= 0.06; }
      else { T.shRx = -1.4; T.elR = -0.2 + Math.sin(this.t * 8) * 0.1; T.torso = 0.15; T.shLx = -0.3; }
    } else if (mode === 'vault') {
      T.hipL = 1.4; T.hipR = 0.3; T.knL = 1.4; T.knR = 0.4; T.shLx = -1.2; T.shRx = -1.4; T.torso = 0.6;
    } else if (mode === 'downed') {
      T.spinX = -1.5; T.hipsY = 0.22; T.rigY = 0; T.shLz = 1.2 + Math.sin(this.t * 3) * 0.1; T.shRz = -1.2; T.hipL = 0.2; T.knL = 0.5; T.head = -0.2;
    } else if (mode === 'carried') {
      T.spinZ = 1.45; T.hipsY = 0.0; T.shLx = 0.2; T.shRx = 0.2; T.shLz = 0.1; T.shRz = -0.1; T.head = 0.5; T.knL = 0.3; T.knR = 0.4;
    } else if (mode === 'pod' || mode === 'out') {
      const frozen = mode === 'out';
      T.hipsY = 0.95 + (frozen ? 0 : Math.sin(this.t * 1.5) * 0.04); T.head = frozen ? 0.15 : 0.45; T.shLz = 0.15; T.shRz = -0.15; T.shLx = frozen ? -0.3 : 0.05; T.shRx = frozen ? -0.5 : 0.05; T.elL = frozen ? -1.2 : -0.1; T.elR = frozen ? -1.3 : -0.1; T.knL = 0.1; T.knR = 0.15;
    } else if (mode === 'busy') {
      T.shRx = -1.5; T.elR = -0.3; T.torso = 0.35; T.shLx = -0.6;
    } else if (mode === 'victory') {
      this.victory(T, s.victory);
    }
    // hunter overlays: swing, roar, carry pose
    if (H) {
      const sw = (s.now - (s.swingT || -9));
      if (sw >= 0 && sw < 0.45) { const k = sw / 0.45; T.shRx = -2.6 + k * 3.2; T.shRz = -0.4 + k * 0.6; T.elR = -0.3; T.torsoY = 0.5 - k * 0.9; }
      const rr = s.now - (s.roarT || -9);
      if (rr >= 0 && rr < 0.9) { T.shLz = 1.2; T.shRz = -1.2; T.shLx = -0.5; T.shRx = -0.5; T.head = -0.5; T.torso = -0.2; }
      if (s.carry) { T.shLx = -2.2; T.elL = -0.6; T.shLz = 0.25; }
      P.rodTip.material.emissiveIntensity = 1.5 + Math.sin(this.t * 6) * 0.8;
    }
    if (!H && s.reach && s.now - s.reach < 0.4) { T.shRx = -1.5; T.elR = -0.2; }
    // gem pulses and colour cycles
    const g = this.gemData;
    if (g) {
      this.mats.gem.emissiveIntensity = g.pulse ? 1.5 + Math.sin(this.t * 4) : 1.3;
      if (g.cycle) { this.mats.gem.emissive.setHSL((this.t * 0.2) % 1, 1, 0.6); this.mats.gem.color.copy(this.mats.gem.emissive); }
      P.gem.rotation.y += dt * 1.5;
    }
    if (this.glitch && this.mats.glow) this.mats.glow.emissiveIntensity = Math.random() < 0.1 ? 3 : 1;
    // smooth everything toward the targets so transitions never pop
    const k = 14, C = this.cur;
    for (const key in T) C[key] = damp(C[key] ?? T[key], T[key], key === 'spinX' && this.flip > 0 ? 60 : k, dt);
    P.hipL.rotation.x = C.hipL; P.hipR.rotation.x = C.hipR; P.knL.rotation.x = -C.knL; P.knR.rotation.x = -C.knR;
    P.shL.rotation.x = C.shLx; P.shR.rotation.x = C.shRx; P.shL.rotation.z = C.shLz; P.shR.rotation.z = C.shRz;
    P.elL.rotation.x = C.elL; P.elR.rotation.x = C.elR;
    P.torso.rotation.x = -C.torso; P.torso.rotation.y = C.torsoY; P.head.rotation.x = -C.head;
    P.hips.position.y = C.hipsY; this.rig.position.y = -(H ? 1.25 : 0.92) + C.rigY;
    this.spin.rotation.set(this.flip > 0 ? T.spinX : C.spinX, C.spinY, C.spinZ);
    if (P.bind) { P.bind.visible = mode === 'carried'; P.bind.rotation.y += dt * 3; }
  }
  victory(T, kind) {
    const t = this.t;
    switch (kind) {
      case 'salute': T.shRx = -2.3; T.shRz = 0.6; T.elR = -2.2; break;
      case 'flex': T.shLz = 1.5; T.shRz = -1.5; T.elL = -1.9 - Math.sin(t * 4) * 0.2; T.elR = -1.9 - Math.cos(t * 4) * 0.2; T.shLx = -0.3; T.shRx = -0.3; break;
      case 'spin': T.spinY = t * 6; T.shLz = 1.3; T.shRz = -1.3; break;
      case 'flip': { const k = (t % 1.6) / 1.6; T.spinX = k < 0.5 ? -k * 2 * Math.PI * 2 : 0; T.rigY = Math.sin(Math.min(1, k * 2) * Math.PI) * 0.8; T.knL = T.knR = k < 0.5 ? 1.5 : 0.1; T.hipL = T.hipR = k < 0.5 ? 1.2 : 0; break; }
      case 'levitate': T.rigY = 0.5 + Math.sin(t * 2) * 0.15; T.shLz = 0.9; T.shRz = -0.9; T.knL = 0.8; T.knR = 0.8; T.hipL = 0.8; T.hipR = 0.8; T.head = -0.2; break;
      case 'roar': T.shLz = 1.3; T.shRz = -1.3; T.shLx = -0.6; T.shRx = -0.6; T.head = -0.6; T.torso = -0.25; break;
      default: T.shRx = -2.6 + Math.sin(t * 8) * 0.25; T.shRz = 0.4 + Math.sin(t * 8) * 0.3; T.elR = -0.4;
    }
  }
  setFrost(k) { // 0..1 survivor freezing inside a cradle
    if (this.role !== 's') return;
    const base = ITEM[this.cos.outfit]?.data || ITEM.o_scrubs.data;
    const ice = new THREE.Color(0xbfe8ff);
    for (const [m, hex] of [[this.mats.body, base.body], [this.mats.legs, base.legs], [this.mats.skin, base.skin], [this.mats.hair, base.hair]]) {
      m.color.setHex(hex).lerp(ice, k); m.emissive?.setHex(0x000000);
      if (k > 0.01) { m.emissive = m.emissive || new THREE.Color(); m.emissive.setRGB(0.1 * k, 0.25 * k, 0.4 * k); }
    }
  }
  // see-through silhouette (Seer ability)
  setXray(on, color = 0xb050ff) {
    if (!!this.xray === on) return;
    if (on && !this.xray) {
      const mat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.55, depthTest: false, depthWrite: false });
      this.xrayMeshes = [];
      this.root.traverse(o => { if (o.isMesh && !o.userData.xr) { const c = new THREE.Mesh(o.geometry, mat); c.userData.xr = true; c.renderOrder = 999; o.add(c); this.xrayMeshes.push(c); } });
    } else if (!on && this.xrayMeshes) { this.xrayMeshes.forEach(m => m.parent?.remove(m)); this.xrayMeshes = null; }
    this.xray = on;
  }
}

// First-person hunter arms attached to the camera.
export class HunterArms {
  constructor(cos) {
    this.group = new THREE.Group();
    const h = ITEM[cos?.hunterSkin]?.data || ITEM.h_iron.data;
    const body = std(h.body, { emissive: h.body, emissiveIntensity: 0.35 }), plate = std(h.plate, { metalness: 0.6, roughness: 0.4, emissive: h.plate, emissiveIntensity: 0.25 });
    this.R = pivot(this.group, 0.42, -0.42, -0.35); this.L = pivot(this.group, -0.45, -0.45, -0.4);
    for (const [g, s] of [[this.R, 1], [this.L, -1]]) {
      const arm = cap(0.09, 0.45, body, 0); arm.rotation.x = -1.3; arm.position.set(0, -0.05, 0.1); g.add(arm);
      const gl = box(0.2, 0.12, 0.2, plate, 0, 0.05, -0.25); g.add(gl);
      for (let f = 0; f < 3; f++) { const cl = new THREE.Mesh(new THREE.ConeGeometry(0.025, 0.2, 5), plate); cl.position.set((f - 1) * 0.06, 0.05, -0.42); cl.rotation.x = -Math.PI / 2; g.add(cl); }
    }
    const rod = cyl(0.02, 0.02, 0.9, plate, 0, 0, 0, 6); rod.rotation.x = -1.2; rod.position.set(-0.02, 0.18, -0.5); this.R.add(rod);
    this.tip = sph(0.045, lam(0xff3020, { emissive: 0xff3020, emissiveIntensity: 2 }), -0.02, 0.343, -0.919); this.R.add(this.tip);
    this.group.traverse(o => { if (o.isMesh) { o.renderOrder = 10; o.material.depthTest = true; } });
    this.t = 0;
  }
  update(dt, s) {
    this.t += dt;
    const bob = Math.sin(this.t * (s.speed > 0.5 ? s.speed * 1.4 : 1.5)) * (s.speed > 0.5 ? 0.03 : 0.008);
    let rx = 0, ry = 0, rz = 0, lx = 0;
    const sw = s.now - (s.swingT || -9);
    if (sw >= 0 && sw < 0.45) { const k = sw / 0.45; rx = Math.sin(k * Math.PI) * 1.2; ry = 0.6 - k * 1.4; rz = -0.3 + k * 0.4; }
    if (s.carry) lx = 0.8;
    const rr = s.now - (s.roarT || -9);
    if (rr >= 0 && rr < 0.9) { lx = -0.6; rx = -0.5; }
    this.R.rotation.set(rx, ry, rz); this.R.position.y = -0.42 + bob; this.L.rotation.x = lx; this.L.position.y = -0.45 + bob * 0.8 + (s.carry ? 0.15 : 0);
    this.tip.material.emissiveIntensity = 1.5 + Math.sin(this.t * 6) * 0.8;
  }
}

// ===================================================== props
const PM = {}; // shared prop materials
function pm() {
  if (PM.metal) return PM;
  PM.metal = lam(0x8a929a, { map: tex('metal') }); PM.dark = lam(0x2a2e33); PM.wood = lam(0x9a7050, { map: tex('wood') });
  PM.fabric = lam(0x4a5a7a, { map: tex('fabric') }); PM.white = lam(0xd8dcdc); PM.red = lam(0x8a2a22); PM.green = lam(0x2f5a3a);
  PM.glass = lam(0x9ad0e0, { transparent: true, opacity: 0.35 }); PM.screen = lam(0x123048, { emissive: 0x0a3a5a, emissiveIntensity: 1 });
  PM.screenR = lam(0x401010, { emissive: 0x501010 }); PM.crate = lam(0xa07a48, { map: tex('wood') }); PM.rust = lam(0x7a4a2a, { map: tex('metal') });
  PM.yellow = lam(0xd8b020); PM.hazard = lam(0xffffff, { map: tex('hazard') }); PM.rock = lam(0x6a5848, { map: tex('rock') });
  PM.board = lam(0x1e3a2a); PM.paper = lam(0xe8e0c8); PM.orange = lam(0xd06020); PM.blue = lam(0x2a4a8a);
  PM.liminalpillar = lam(0xc8b660, { map: tex('yellowpaper') });
  return PM;
}
// Each builder works in a local frame: width along x, depth along z (front = -z), height up.
const PROPS = {
  desk(g, w, d, h, M) { g.add(box(w, 0.05, d, M.wood, 0, h - 0.025, 0)); for (const sx of [-1, 1]) g.add(box(0.05, h, d - 0.05, M.dark, sx * (w / 2 - 0.05), h / 2, 0)); g.add(box(w - 0.1, 0.4, 0.04, M.dark, 0, h - 0.3, d / 2 - 0.05)); },
  locker(g, w, d, h, M) { g.add(box(w, h, d, M.metal, 0, h / 2, 0)); g.add(box(w - 0.06, h - 0.12, 0.02, M.dark, 0, h / 2, -d / 2 - 0.005)); for (let i = 0; i < 4; i++) g.add(box(w * 0.5, 0.02, 0.01, M.dark, 0, h - 0.25 - i * 0.05, -d / 2 - 0.02)); },
  labbench(g, w, d, h, M) { g.add(box(w, 0.06, d, M.white, 0, h - 0.03, 0)); g.add(box(w - 0.1, h - 0.1, d - 0.1, M.metal, 0, (h - 0.06) / 2, 0)); g.add(cyl(0.06, 0.08, 0.3, M.glass, -w * 0.25, h + 0.15, 0)); g.add(cyl(0.05, 0.05, 0.22, lam(0x40ff90, { emissive: 0x20a050, transparent: true, opacity: 0.7 }), w * 0.2, h + 0.11, 0.1)); g.add(box(0.4, 0.3, 0.3, M.dark, w * 0.35, h + 0.15, 0)); },
  labtable(g, w, d, h, M) { g.add(box(w, 0.05, d, M.white, 0, h, 0)); for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) g.add(box(0.05, h, 0.05, M.metal, a * (w / 2 - 0.08), h / 2, b * (d / 2 - 0.08))); g.add(cyl(0.12, 0.12, 0.2, M.glass, 0, h + 0.12, 0)); },
  cabinet(g, w, d, h, M) { g.add(box(w, h, d, M.metal, 0, h / 2, 0)); for (let i = 0; i < 3; i++) g.add(box(w - 0.1, 0.02, 0.01, M.dark, 0, h * (0.3 + i * 0.25), -d / 2 - 0.01)); },
  shelf(g, w, d, h, M) { for (let i = 0; i < 4; i++) g.add(box(w, 0.04, d, M.metal, 0, 0.1 + i * (h - 0.15) / 3, 0)); for (const sx of [-1, 1]) g.add(box(0.04, h, d, M.dark, sx * w / 2, h / 2, 0)); for (let i = 0; i < 6; i++) g.add(box(0.2 + Math.random() * 0.2, 0.25, d * 0.7, [M.crate, M.white, M.blue][i % 3], -w / 2 + 0.2 + i * (w - 0.4) / 5, 0.25 + (i % 3) * (h - 0.15) / 3, 0)); },
  tank(g, w, d, h, M) { g.add(cyl(w / 2, w / 2, h, M.metal, 0, h / 2, 0)); g.add(cyl(w / 2 - 0.08, w / 2 - 0.08, h * 0.5, lam(0x40c0a0, { emissive: 0x104838, transparent: true, opacity: 0.7 }), 0, h * 0.45, -0.05)); g.add(cyl(w / 2 + 0.03, w / 2 + 0.03, 0.08, M.dark, 0, h, 0)); },
  machine(g, w, d, h, M) { g.add(box(w, h * 0.8, d, M.metal, 0, h * 0.4, 0)); g.add(box(w * 0.6, h * 0.2, d * 0.6, M.dark, 0, h * 0.9, 0)); g.add(box(w * 0.3, h * 0.18, 0.02, M.screen, -w * 0.2, h * 0.55, -d / 2 - 0.01)); g.add(box(w * 0.9, 0.12, 0.02, M.hazard, 0, 0.3, -d / 2 - 0.01)); },
  crate(g, w, d, h, M) { g.add(box(w, h, d, M.crate, 0, h / 2, 0)); g.add(box(w + 0.02, 0.08, d + 0.02, M.dark, 0, h * 0.2, 0)); g.add(box(w + 0.02, 0.08, d + 0.02, M.dark, 0, h * 0.8, 0)); },
  console(g, w, d, h, M) { g.add(box(w, h, d, M.dark, 0, h / 2, 0)); const s = box(w * 0.8, 0.02, d * 0.6, M.screen, 0, h + 0.01, -0.05); s.rotation.x = -0.3; g.add(s); for (let i = 0; i < 6; i++) g.add(box(0.05, 0.03, 0.05, [M.screenR, M.green, M.yellow][i % 3], -w * 0.35 + i * w * 0.14, h + 0.02, d * 0.3)); },
  server(g, w, d, h, M) { g.add(box(w, h, d, M.dark, 0, h / 2, 0)); const led = lam(0x40ff80, { emissive: 0x30c060 }); const ledb = lam(0x40a0ff, { emissive: 0x3070c0 }); for (let i = 0; i < 10; i++) g.add(box(w * 0.7, 0.02, 0.01, i % 3 ? led : ledb, 0, 0.2 + i * (h - 0.3) / 10, -d / 2 - 0.01)); },
  shower(g, w, d, h, M) { g.add(box(w, 0.05, d, M.white, 0, 0.025, 0)); g.add(cyl(0.03, 0.03, h, M.metal, 0, h / 2, d / 2 - 0.05)); g.add(cyl(0.12, 0.05, 0.08, M.metal, 0, h - 0.1, 0)); },
  officedesk(g, w, d, h, M) { PROPS.desk(g, w, d, h, M); g.add(box(0.5, 0.35, 0.05, M.dark, 0, h + 0.2, 0.15)); g.add(box(0.3, 0.02, 0.4, M.paper, -0.35, h + 0.01, -0.05)); },
  pipes(g, w, d, h, M) { for (let i = 0; i < 3; i++) { const p = cyl(0.09, 0.09, w, i % 2 ? M.rust : M.metal, 0, 0.6 + i * (h - 0.8) / 2, 0, 8); p.rotation.z = Math.PI / 2; g.add(p); } g.add(cyl(0.12, 0.12, h, M.rust, w / 2 - 0.15, h / 2, 0, 8)); g.add(cyl(0.15, 0.15, 0.1, M.red, -w / 4, 0.6, -0.1)); },
  barrel(g, w, d, h, M) { g.add(cyl(w / 2, w / 2, h, Math.random() < 0.5 ? M.rust : M.blue, 0, h / 2, 0, 12)); g.add(cyl(w / 2 + 0.01, w / 2 + 0.01, 0.04, M.dark, 0, h * 0.3, 0, 12)); g.add(cyl(w / 2 + 0.01, w / 2 + 0.01, 0.04, M.dark, 0, h * 0.7, 0, 12)); },
  seats(g, w, d, h, M) { g.add(box(w, 0.06, 0.08, M.metal, 0, 0.42, 0)); for (let i = 0; i < 3; i++) { g.add(box(w / 3 - 0.06, 0.08, d * 0.55, M.fabric, -w / 3 + i * w / 3, 0.46, 0)); g.add(box(w / 3 - 0.06, 0.45, 0.06, M.fabric, -w / 3 + i * w / 3, 0.7, d * 0.3)); } for (const sx of [-1, 1]) g.add(box(0.06, 0.42, d * 0.5, M.metal, sx * (w / 2 - 0.1), 0.21, 0)); },
  counter(g, w, d, h, M) { g.add(box(w, h, d, M.wood, 0, h / 2, 0)); g.add(box(w + 0.04, 0.05, d + 0.04, M.white, 0, h, 0)); g.add(box(0.4, 0.3, 0.05, M.dark, w * 0.25, h + 0.18, 0.1)); },
  rope(g, w, d, h, M) { for (const sx of [-1, 1]) { g.add(cyl(0.04, 0.04, h, M.metal, sx * w / 2, h / 2, 0, 6)); g.add(cyl(0.15, 0.15, 0.04, M.metal, sx * w / 2, 0.02, 0, 10)); } const r = cyl(0.025, 0.025, w, M.red, 0, h - 0.1, 0, 6); r.rotation.z = Math.PI / 2; g.add(r); },
  scanner(g, w, d, h, M) { for (const sx of [-1, 1]) g.add(box(0.15, h, d, M.white, sx * w / 2, h / 2, 0)); g.add(box(w + 0.15, 0.2, d, M.white, 0, h - 0.1, 0)); g.add(box(0.1, 0.06, 0.02, M.screenR, 0, h - 0.1, -d / 2 - 0.01)); },
  conveyor(g, w, d, h, M) { g.add(box(w, h, d, M.dark, 0, h / 2, 0)); g.add(box(w - 0.1, 0.04, d - 0.1, M.metal, 0, h + 0.02, 0)); g.add(box(0.5, 0.35, 0.4, M.blue, -w * 0.2, h + 0.2, 0)); g.add(box(0.4, 0.25, 0.3, M.red, w * 0.25, h + 0.15, 0)); },
  cart(g, w, d, h, M) { g.add(box(w, 0.05, d, M.metal, 0, 0.35, 0)); g.add(box(w, 0.05, d, M.metal, 0, 0.85, 0)); for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) g.add(box(0.04, 0.9, 0.04, M.metal, a * w / 2, 0.45, b * d / 2)); g.add(box(w * 0.6, 0.3, d * 0.6, M.crate, 0, 0.55, 0)); },
  sofa(g, w, d, h, M) { g.add(box(w, 0.4, d, M.red, 0, 0.2, 0)); g.add(box(w, 0.5, 0.2, M.red, 0, 0.55, d / 2 - 0.1)); for (const sx of [-1, 1]) g.add(box(0.2, 0.55, d, M.red, sx * (w / 2 - 0.1), 0.3, 0)); },
  table(g, w, d, h, M) { g.add(box(w, 0.05, d, M.wood, 0, h, 0)); for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) g.add(box(0.05, h, 0.05, M.dark, a * (w / 2 - 0.08), h / 2, b * (d / 2 - 0.08))); },
  bed(g, w, d, h, M) { g.add(box(w, 0.08, d, M.metal, 0, h - 0.15, 0)); g.add(box(w - 0.05, 0.12, d - 0.05, M.paper, 0, h, 0)); for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) g.add(box(0.04, h, 0.04, M.metal, a * (w / 2 - 0.04), h / 2, b * (d / 2 - 0.04))); g.add(box(0.4, 0.1, d * 0.6, M.white, w / 2 - 0.25, h + 0.1, 0)); },
  toilet(g, w, d, h, M) { g.add(cyl(0.2, 0.15, h, M.metal, 0, h / 2, 0, 10)); g.add(box(0.36, 0.4, 0.12, M.metal, 0, h + 0.1, d / 2 - 0.06)); },
  washer(g, w, d, h, M) { g.add(box(w, h, d, M.white, 0, h / 2, 0)); const door = cyl(0.25, 0.25, 0.04, M.glass, 0, h * 0.5, -d / 2 - 0.02, 16); door.rotation.x = Math.PI / 2; g.add(door); },
  board(g, w, d, h, M) { g.add(box(w, h, 0.05, M.board, 0, 1.6, 0)); g.add(box(w + 0.08, 0.05, 0.1, M.wood, 0, 1.6 - h / 2, -0.03)); },
  schooldesk(g, w, d, h, M) { g.add(box(w, 0.04, d, M.wood, 0, h, 0)); g.add(box(0.05, h, 0.05, M.metal, 0, h / 2, 0)); g.add(box(0.45, 0.04, 0.4, M.blue, 0, 0.45, d / 2 + 0.25)); g.add(box(0.45, 0.4, 0.04, M.blue, 0, 0.65, d / 2 + 0.45)); },
  bookshelf(g, w, d, h, M) { g.add(box(w, h, d, M.wood, 0, h / 2, 0)); const cols = [0x7a2a2a, 0x2a4a7a, 0x2a6a3a, 0x8a7a3a, 0x5a3a6a]; for (let s = 0; s < 5; s++) for (let i = 0; i < 8; i++) g.add(box(w / 9, h / 6 - 0.06, d * 0.8, lam(cols[(s + i) % 5]), -w / 2 + (i + 0.6) * w / 8.5, 0.25 + s * h / 5.4, -0.02)); },
  bleacher(g, w, d, h, M) { for (let i = 0; i < 3; i++) g.add(box(w, h / 3, d / 3, M.wood, 0, (i + 0.5) * h / 3, d / 2 - (i + 0.5) * d / 3 - (2 - i) * 0)); },
  generator(g, w, d, h, M) { g.add(cyl(w / 2, w / 2, h * 0.7, M.metal, 0, h * 0.35, 0, 14)); g.add(box(w, 0.3, d, M.dark, 0, 0.15, 0)); g.add(cyl(w / 2 + 0.05, w / 2 + 0.05, 0.2, M.hazard, 0, h * 0.55, 0, 14)); g.add(cyl(0.2, 0.2, h * 0.4, M.rust, 0, h * 0.85, 0, 8)); g.add(sph(0.12, lam(0xff6010, { emissive: 0xff4000, emissiveIntensity: 1.5 }), 0, h * 0.7, -w / 2)); },
  rock(g, w, d, h, M) { const r = new THREE.Mesh(new THREE.DodecahedronGeometry(w / 2, 0), M.rock); r.scale.set(1, h / w * 1.4, d / w); r.position.y = h / 2; g.add(r); },
  pillar(g, w, d, h, M) { g.add(box(w, h, d, M.liminalpillar, 0, h / 2, 0)); },
  kiosk(g, w, d, h, M, p) { g.add(box(w, h, d, M.dark, 0, h / 2, 0)); const col = { vote: 0xff8030, shop: 0xffd040, locker: 0x40d0ff, trade: 0x60ff80, board: 0xb060ff, stats: 0x80a0ff, match: 0xff4060 }[p.v] || 0xffffff; g.add(box(w * 0.85, h * 0.45, 0.02, lam(col, { emissive: col, emissiveIntensity: 0.6 }), 0, h * 0.62, -d / 2 - 0.01)); },
  plinth(g, w, d, h, M) { g.add(cyl(w / 2, w / 2 + 0.1, h, M.metal, 0, h / 2, 0, 24)); g.add(cyl(w / 2 - 0.2, w / 2 - 0.2, 0.02, lam(0x40a0ff, { emissive: 0x2060c0 }), 0, h + 0.01, 0, 24)); },
  pod() { },
};

// Build every static prop of a world into a few merged meshes per material.
export function buildProps(world) {
  const M = pm();
  const root = new THREE.Group();
  const buckets = new Map();
  const tmp = new THREE.Group();
  for (const p of world.props) {
    const fn = PROPS[p.kind]; if (!fn || p.kind === 'pod') continue;
    const g = new THREE.Group();
    fn(g, p.w, p.d, p.h, M, p);
    g.position.set(p.x, p.y, p.z); g.rotation.y = p.yaw;
    g.updateMatrixWorld(true);
    g.traverse(o => {
      if (!o.isMesh) return;
      const geo = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
      geo.applyMatrix4(o.matrixWorld);
      const k = o.material.uuid;
      if (!buckets.has(k)) buckets.set(k, { mat: o.material, geos: [] });
      buckets.get(k).geos.push(geo);
    });
  }
  for (const { mat, geos } of buckets.values()) {
    const merged = mergeGeos(geos);
    const mesh = new THREE.Mesh(merged, mat); mesh.castShadow = mesh.receiveShadow = true;
    root.add(mesh);
  }
  return root;
}
export function mergeGeos(geos) {
  let n = 0; for (const g of geos) n += g.attributes.position.count;
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), uv = new Float32Array(n * 2);
  let o = 0;
  for (const g of geos) {
    pos.set(g.attributes.position.array, o * 3);
    if (g.attributes.normal) nor.set(g.attributes.normal.array, o * 3);
    if (g.attributes.uv) uv.set(g.attributes.uv.array, o * 2);
    o += g.attributes.position.count; g.dispose();
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  out.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  out.computeBoundingSphere();
  return out;
}

// ===================================================== interactive machines
export class Terminal {
  constructor(c) {
    const M = pm();
    this.group = new THREE.Group();
    this.group.position.set(c.x, c.f * 4, c.z); this.group.rotation.y = c.yaw;
    this.screens = { idle: new ScreenTex('idle'), hack: new ScreenTex('hack'), error: new ScreenTex('error'), done: new ScreenTex('done') };
    this.scrMat = new THREE.MeshBasicMaterial({ map: this.screens.idle.t });
    const mon = new THREE.Group(); mon.position.set(0, 0.78, 0.15);
    mon.add(box(0.7, 0.48, 0.08, M.dark, 0, 0.36, 0));
    const scr = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.4), this.scrMat); scr.position.set(0, 0.36, -0.045); scr.rotation.y = Math.PI; mon.add(scr);
    mon.add(box(0.08, 0.14, 0.06, M.dark, 0, 0.07, 0.02)); mon.add(box(0.3, 0.02, 0.2, M.dark, 0, 0.01, 0));
    this.group.add(mon);
    this.group.add(box(0.5, 0.025, 0.16, M.dark, 0, 0.8, -0.18));
    for (let i = 0; i < 12; i++) this.group.add(box(0.03, 0.01, 0.03, M.metal, -0.2 + (i % 6) * 0.08, 0.818, -0.22 + Math.floor(i / 6) * 0.06));
    // chair
    const ch = new THREE.Group(); ch.position.set(0.1, 0, -0.85); ch.rotation.y = 0.3;
    ch.add(cyl(0.22, 0.22, 0.06, M.fabric, 0, 0.48, 0)); ch.add(box(0.4, 0.45, 0.05, M.fabric, 0, 0.75, -0.2)); ch.add(cyl(0.03, 0.03, 0.45, M.metal, 0, 0.24, 0)); ch.add(cyl(0.25, 0.25, 0.03, M.dark, 0, 0.02, 0, 5));
    this.group.add(ch);
    // progress ring floating above, plus a glow light colour cue
    this.ringMat = new THREE.MeshBasicMaterial({ color: 0x40c0ff, transparent: true, opacity: 0.85, depthWrite: false });
    this.ring = new THREE.Mesh(new THREE.RingGeometry(0.16, 0.2, 40, 1, 0, 0.01), this.ringMat);
    this.ring.position.set(0, 1.9, 0.15); this.group.add(this.ring);
    this.ringBg = new THREE.Mesh(new THREE.RingGeometry(0.16, 0.2, 40), new THREE.MeshBasicMaterial({ color: 0x0a1820, transparent: true, opacity: 0.5, depthWrite: false }));
    this.ringBg.position.copy(this.ring.position); this.group.add(this.ringBg);
    this.state = 'idle'; this.prog = -1;
    this.active = false; this.setActive(false);
  }
  setActive(on) { this.active = on; this.ring.visible = this.ringBg.visible = on; if (!on) { this.scrMat.map = null; this.scrMat.color.setHex(0x050607); this.scrMat.needsUpdate = true; } else { this.scrMat.color.setHex(0xffffff); this.state = null; this.prog = -1; this.set('idle', 0); } }
  set(state, prog) {
    if (!this.active) return;
    if (state !== this.state) { this.state = state; this.scrMat.map = this.screens[state].t; this.scrMat.needsUpdate = true; }
    if (Math.abs(prog - this.prog) > 0.004) {
      this.prog = prog;
      this.ring.geometry.dispose(); this.ring.geometry = new THREE.RingGeometry(0.16, 0.2, 40, 1, Math.PI / 2, -Math.max(0.01, prog) * Math.PI * 2);
      this.ringMat.color.setHex(state === 'done' ? 0x40ff70 : state === 'error' ? 0xff4040 : 0x40c0ff);
    }
  }
  update(time, camPos) {
    if (!this.active) return;
    this.screens[this.state].draw(time, this.prog);
    this.ring.lookAt(camPos); this.ringBg.lookAt(camPos);
  }
}

export class Cradle {
  constructor(p, themeColor = 0x38e0ff, gold = false) {
    const M = pm();
    this.group = new THREE.Group(); this.group.position.set(p.x, p.f * 4, p.z);
    this.color = new THREE.Color(themeColor);
    const frame = gold ? lam(0xc8a030) : M.metal;
    this.group.add(cyl(0.95, 1.0, 0.3, M.dark, 0, 0.15, 0, 20));
    this.group.add(cyl(0.85, 0.85, 0.04, frame, 0, 0.32, 0, 20));
    for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + Math.PI / 4; this.group.add(box(0.12, 2.9, 0.12, frame, Math.cos(a) * 0.82, 1.6, Math.sin(a) * 0.82)); }
    this.group.add(cyl(0.95, 0.95, 0.3, M.dark, 0, 3.05, 0, 20));
    this.glowMat = new THREE.MeshLambertMaterial({ color: themeColor, emissive: themeColor, emissiveIntensity: 1.2 });
    this.group.add(new THREE.Mesh(new THREE.TorusGeometry(0.9, 0.035, 8, 32), this.glowMat).translateY(2.88).rotateX(Math.PI / 2));
    this.group.add(new THREE.Mesh(new THREE.TorusGeometry(0.9, 0.035, 8, 32), this.glowMat).translateY(0.34).rotateX(Math.PI / 2));
    // hoses and pistons
    for (const [hx, hz] of [[0.45, 0.45], [-0.45, -0.45], [0.45, -0.45]]) this.group.add(cyl(0.05, 0.05, 0.8, M.rust, hx, 3.6, hz, 6));
    this.glassMat = new THREE.MeshLambertMaterial({ color: 0xcfefff, transparent: true, opacity: 0.22, emissive: themeColor, emissiveIntensity: 0.08, depthWrite: false, side: THREE.DoubleSide });
    this.glass = cyl(0.78, 0.78, 2.5, this.glassMat, 0, 1.6, 0, 24); this.group.add(this.glass);
    this.mistMat = new THREE.MeshBasicMaterial({ color: 0xbfe8ff, transparent: true, opacity: 0, depthWrite: false });
    this.mist = cyl(0.74, 0.74, 2.4, this.mistMat, 0, 1.6, 0, 20); this.group.add(this.mist);
    // status display
    this.cv = labelCanvas(256, 96); this.cg = this.cv.getContext('2d');
    this.ct = new THREE.CanvasTexture(this.cv); this.ct.colorSpace = THREE.SRGBColorSpace;
    const disp = new THREE.Mesh(new THREE.PlaneGeometry(0.8, 0.3), new THREE.MeshBasicMaterial({ map: this.ct }));
    disp.position.set(0, 3.05, -0.96); disp.rotation.y = Math.PI; this.group.add(disp);
    const disp2 = disp.clone(); disp2.position.z = 0.96; disp2.rotation.y = 0; this.group.add(disp2);
    this.lampMat = new THREE.MeshLambertMaterial({ color: 0x30ff60, emissive: 0x30ff60, emissiveIntensity: 2 });
    this.group.add(sph(0.09, this.lampMat, 0, 3.3, 0));
    this.open = 1; this.target = 1; this.text = ''; this.draw('VACANT', null);
  }
  draw(text, hp) {
    const g = this.cg, k = text + '|' + hp;
    if (k === this.text) return; this.text = k;
    g.fillStyle = '#05080a'; g.fillRect(0, 0, 256, 96);
    g.fillStyle = hp == null ? '#40ff90' : '#ff5050'; g.font = 'bold 30px monospace'; g.fillText(text.slice(0, 13), 12, 40);
    if (hp != null) { g.fillStyle = '#301010'; g.fillRect(12, 58, 232, 22); g.fillStyle = hp > 50 ? '#ffb040' : '#ff3030'; g.fillRect(12, 58, 232 * hp / 100, 22); }
    this.ct.needsUpdate = true;
  }
  setState(occName, hp, frozen) {
    this.target = occName ? 0 : 1;
    this.draw(occName ? (frozen ? 'FROZEN' : occName.toUpperCase()) : 'VACANT', occName ? hp : null);
    this.lampMat.color.setHex(occName ? 0xff3030 : 0x30ff60); this.lampMat.emissive.copy(this.lampMat.color);
    this.mistMat.opacity = occName ? 0.1 + (1 - (hp ?? 100) / 100) * 0.5 : 0;
  }
  update(dt, t) {
    this.open += (this.target - this.open) * (1 - Math.exp(-5 * dt));
    this.glass.position.y = 1.6 + this.open * 1.25; this.glass.scale.y = 1 - this.open * 0.55;
    this.glowMat.emissiveIntensity = 1 + Math.sin(t * (this.target ? 2 : 6)) * 0.4;
  }
}

export class ExitDoor {
  constructor(ex, world) {
    const M = pm();
    this.group = new THREE.Group();
    this.group.position.set(ex.x, 0, ex.z);
    // rotate so local -z points outward
    this.group.rotation.y = Math.atan2(-[1, 0, -1, 0][ex.dir], -[0, 1, 0, -1][ex.dir]);
    const W = 3, Hh = 3.3;
    this.halves = [];
    for (const s of [1, -1]) {
      const h = new THREE.Group(); h.position.x = s * W / 4;
      h.add(box(W / 2, Hh, 0.18, M.metal, 0, Hh / 2, 0));
      h.add(box(W / 2 - 0.1, 0.25, 0.2, M.hazard, 0, 0.6, 0));
      h.add(box(W / 2 - 0.1, 0.25, 0.2, M.hazard, 0, 2.6, 0));
      this.group.add(h); this.halves.push(h);
    }
    this.group.add(box(W + 0.3, 0.6, 0.4, M.dark, 0, Hh + 0.3, 0));
    this.lights = [];
    for (const s of [1, -1]) { const m = new THREE.MeshLambertMaterial({ color: 0xff2020, emissive: 0xff2020, emissiveIntensity: 2 }); const l = sph(0.14, m, s * (W / 2 + 0.25), Hh + 0.1, 0.25); this.group.add(l); this.lights.push(m); }
    // console inside
    this.cv = labelCanvas(256, 128); this.cg = this.cv.getContext('2d'); this.ct = new THREE.CanvasTexture(this.cv); this.ct.colorSpace = THREE.SRGBColorSpace;
    const con = new THREE.Group(); con.position.set(W / 2 + 0.35, 0, 1.0); con.rotation.y = Math.PI - 0.5;
    con.add(box(0.6, 1.2, 0.4, M.dark, 0, 0.6, 0));
    const sc = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.25), new THREE.MeshBasicMaterial({ map: this.ct })); sc.position.set(0, 1.0, -0.205); sc.rotation.y = Math.PI; con.add(sc);
    this.group.add(con);
    this.slide = 0; this.state = ''; this.name = ex.name; this.draw('LOCKED', 0, '#ff3030');
    this.light = new THREE.PointLight(0xff2020, 2.5, 9, 2); this.light.position.set(0, Hh, 0.8); this.group.add(this.light);
  }
  draw(text, prog, col) {
    const k = text + prog.toFixed(2); if (k === this.state) return; this.state = k;
    const g = this.cg; g.fillStyle = '#050505'; g.fillRect(0, 0, 256, 128);
    g.fillStyle = col; g.font = 'bold 26px monospace'; g.fillText(text, 14, 44); g.font = '16px monospace'; g.fillText(this.name.toUpperCase(), 14, 72);
    g.fillStyle = '#202020'; g.fillRect(14, 88, 228, 22); g.fillStyle = col; g.fillRect(14, 88, 228 * prog, 22);
    this.ct.needsUpdate = true;
  }
  set(powered, prog, open, t) {
    const col = open ? 0x30ff60 : powered ? 0xffa020 : 0xff2020;
    for (const m of this.lights) { m.color.setHex(col); m.emissive.setHex(col); m.emissiveIntensity = powered && !open ? 1.5 + Math.sin(t * 8) : 2; }
    this.light.color.setHex(col);
    this.draw(open ? 'OPEN' : powered ? (prog > 0 ? 'OPENING' : 'POWERED') : 'LOCKED', open ? 1 : prog, open ? '#30ff60' : powered ? '#ffa020' : '#ff3030');
    this.targetSlide = open ? 1 : prog * 0.15;
  }
  update(dt) {
    this.slide += ((this.targetSlide || 0) - this.slide) * (1 - Math.exp(-3 * dt));
    this.halves[0].position.x = 0.75 + this.slide * 1.5; this.halves[1].position.x = -0.75 - this.slide * 1.5;
  }
}
