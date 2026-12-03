const WATER_MAP_U = new THREE.Vector2(1200, 2400); // the sea shader's map extent (updated when the world is scaled)
// ============================================================================
// 02b-art — the shared art kit. One stylised, colourful look for the whole
// game: vertex-coloured geometry with soft top-lit gradients, wind-swayed
// foliage, procedural building surfaces, depth-tinted water, a storm wall,
// clouds, and the graphics-quality presets every system reads from.
// ============================================================================
const PAL = { // the core palette everything is tuned against
  grass: 0x6cbf4a, grass2: 0x4fa23e, dry: 0xb8c45a, dirt: 0x9a7448, sand: 0xf0dca0, sand2: 0xe2c588, rock: 0x9a958c, rock2: 0x7c776f,
  snow: 0xf4f8fb, road: 0x5b5d66, path: 0xc9a774, under: 0xc8b888, deep: 0x175a8c, water: 0x2a9ad8, shallow: 0x6fe6d8,
  skyTop: 0x3f8fe6, skyMid: 0x9fd0f5, skyLow: 0xe4f3ff, fog: 0xbfe0f6, sun: 0xfff1d0,
};

// ---------------------------------------------------------------------------
// Graphics quality: Performance / Balanced / High. Read every frame by the
// systems that cost time; changing it never touches gameplay.
// ---------------------------------------------------------------------------
const QUALITY = {
  performance: { shadows: false, shadowRes: 1024, renderScale: 0.75, viewDist: 380, grass: 0, clouds: 0.5, cloudMove: false, sway: false, particles: 0.45, water: 0, aa: false },
  balanced: { shadows: true, shadowRes: 1024, renderScale: 0.9, viewDist: 480, grass: 0.6, clouds: 0.8, cloudMove: true, sway: true, particles: 0.75, water: 1, aa: true },
  high: { shadows: true, shadowRes: 2048, renderScale: 1, viewDist: 600, grass: 1, clouds: 1, cloudMove: true, sway: true, particles: 1, water: 2, aa: true },
};
const GFXQ = { // live quality, = preset values with any manual overrides and automatic step-downs applied
  q: Object.assign({}, QUALITY.balanced), auto: 0, tWin: 0, nWin: 0, tipped: false,
  lowPower: /CrOS|Android|iPhone|iPad/.test(navigator.userAgent),
  refresh() {
    const g = SET.data.gfx, base = QUALITY[g.preset] || QUALITY.balanced;
    this.q = Object.assign({}, base, { shadows: !!g.shadows, renderScale: g.renderScale, viewDist: g.viewDist, grass: g.grass ?? base.grass, particles: { low: 0.45, medium: 0.75, high: 1 }[g.effects] ?? base.particles });
    // automatic step-downs when a match runs slowly (never saved)
    if (this.auto >= 1) this.q.shadows = false;
    if (this.auto >= 2) this.q.grass = Math.min(this.q.grass, 0.35);
    if (this.auto >= 3) this.q.renderScale = Math.min(this.q.renderScale, 0.8);
    if (this.auto >= 4) this.q.renderScale = Math.min(this.q.renderScale, 0.68);
  },
  watch(dt) { // if a match stays under ~28 fps for 5 seconds, step down one notch
    if (!MATCH || MATCH.paused || dt > 0.5 || SET.data.gfx.preset === 'high' && this.auto >= 2) { this.tWin = this.nWin = 0; return; }
    this.tWin += dt; this.nWin++; if (this.tWin < 5) return;
    const fps = this.nWin / this.tWin; this.tWin = this.nWin = 0;
    if (fps >= 28 || this.auto >= 4) return;
    this.auto++; if (!this.tipped) { this.tipped = true; toast('Lowering detail to keep the game smooth — choose Performance in Settings → Graphics for older computers.'); }
    applyGraphics();
  },
};

// ---------------------------------------------------------------------------
// Geometry builder: coloured parts merged into one BufferGeometry
// ---------------------------------------------------------------------------
const _gc = new THREE.Color(), _ga = new THREE.Vector3(), _gb2 = new THREE.Vector3(), _gm = new THREE.Matrix4(), _gq = new THREE.Quaternion();
let ARNG = mulberry32(99);
class GeoBuilder {
  constructor() { this.P = []; this.N = []; this.C = []; }
  // o: { grad: [y0, y1, k0, k1] brightness ramp, jit: per-face brightness jitter, flat, up: normals point up (foliage) }
  add(g0, hex, o = {}) {
    let g = g0.index ? g0.toNonIndexed() : g0; if (o.flat) g.computeVertexNormals();
    const pa = g.attributes.position.array, na = g.attributes.normal.array, c = _gc.set(hex); let k = 1;
    for (let i = 0; i < pa.length; i += 3) {
      if (o.jit && i % 9 === 0) k = 1 + (ARNG() - 0.5) * 2 * o.jit;
      let s = k; if (o.grad) s *= lerp(o.grad[2], o.grad[3], clamp((pa[i + 1] - o.grad[0]) / (o.grad[1] - o.grad[0]), 0, 1));
      this.P.push(pa[i], pa[i + 1], pa[i + 2]);
      if (o.up) this.N.push(0, 1, 0); else this.N.push(na[i], na[i + 1], na[i + 2]);
      this.C.push(c.r * s, c.g * s, c.b * s);
    }
    if (g !== g0) g.dispose(); g0.dispose(); return this;
  }
  tri(ax, ay, az, bx, by, bz, cx, cy, cz, hex, ka = 1, kb = 1, kc = 1, up = false) {
    const c = _gc.set(hex); let nx = 0, ny = 1, nz = 0;
    if (!up) { _ga.set(bx - ax, by - ay, bz - az); _gb2.set(cx - ax, cy - ay, cz - az); _ga.cross(_gb2).normalize(); nx = _ga.x; ny = _ga.y; nz = _ga.z; if (ny < 0) { nx = -nx; ny = -ny; nz = -nz; } }
    this.P.push(ax, ay, az, bx, by, bz, cx, cy, cz);
    for (const k of [ka, kb, kc]) { this.N.push(nx, ny, nz); this.C.push(c.r * k, c.g * k, c.b * k); }
    return this;
  }
  build() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.N, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.C, 3));
    g.computeBoundingSphere(); return g;
  }
}
const aCyl = (rt, rb, h, seg = 7) => new THREE.CylinderGeometry(rt, rb, h, seg).translate(0, h / 2, 0);
const aBlob = (r, x, y, z, sy = 1, d = 1, sx = 1) => { const g = new THREE.IcosahedronGeometry(r, d); g.rotateY(ARNG() * 6); g.scale(sx, sy, 1); g.translate(x, y, z); return g; };
function aLimb(r0, r1, ax, ay, az, bx, by, bz, seg = 6) {
  const L = Math.hypot(bx - ax, by - ay, bz - az), g = new THREE.CylinderGeometry(r1, r0, L, seg); g.translate(0, L / 2, 0);
  _gq.setFromUnitVectors(_ga.set(0, 1, 0), _gb2.set(bx - ax, by - ay, bz - az).normalize()); g.applyMatrix4(_gm.makeRotationFromQuaternion(_gq)); g.translate(ax, ay, az); return g;
}
// a curved, tapering leaf strip (palm fronds, ferns, grass blades)
function aLeaf(b, ox, oy, oz, ang, L, rise, droop, wid, hex, segs = 4, up = false) {
  const dx = Math.cos(ang), dz = Math.sin(ang), px = -dz, pz = dx, row = [];
  for (let i = 0; i <= segs; i++) { const s = i / segs, d = L * s; row.push([ox + dx * d, oy + rise * s - droop * s * s, oz + dz * d, wid * Math.sin(Math.PI * (0.15 + 0.85 * s))]); }
  for (let i = 0; i < segs; i++) {
    const a = row[i], c = row[i + 1], k0 = 0.75 + 0.3 * i / segs, k1 = 0.75 + 0.3 * (i + 1) / segs;
    const aL = [a[0] + px * a[3], a[1] - a[3] * 0.2, a[2] + pz * a[3]], aR = [a[0] - px * a[3], a[1] - a[3] * 0.2, a[2] - pz * a[3]], cL = [c[0] + px * c[3], c[1] - c[3] * 0.2, c[2] + pz * c[3]], cR = [c[0] - px * c[3], c[1] - c[3] * 0.2, c[2] - pz * c[3]];
    b.tri(...aL, ...a.slice(0, 3), ...c.slice(0, 3), hex, k0 * 0.85, k0, k1, up); b.tri(...aL, ...c.slice(0, 3), ...cL, hex, k0 * 0.85, k1, k1 * 0.85, up);
    b.tri(...a.slice(0, 3), ...aR, ...cR, hex, k0, k0 * 0.85, k1 * 0.85, up); b.tri(...a.slice(0, 3), ...cR, ...c.slice(0, 3), hex, k0, k1 * 0.85, k1, up);
  }
}

// ---------------------------------------------------------------------------
// Materials
// ---------------------------------------------------------------------------
const ART = { uTime: { value: 0 }, uCam: { value: new THREE.Vector3() }, uWind: { value: 1 } };
// Foliage: vertex colours, sways in the wind (higher parts sway more), fades in/out at a distance ring
function foliageMat(o = {}) {
  const m = new THREE.MeshLambertMaterial({ vertexColors: true, side: o.double ? THREE.DoubleSide : THREE.FrontSide });
  m.userData.sway = o.sway ?? 0.02; m.userData.fade = new THREE.Vector2(o.fade0 ?? 1e5, o.fade1 ?? 1e6);
  m.onBeforeCompile = sh => {
    sh.uniforms.uTime = ART.uTime; sh.uniforms.uCam = ART.uCam; sh.uniforms.uWind = ART.uWind; sh.uniforms.uSway = { value: m.userData.sway }; sh.uniforms.uFade = { value: m.userData.fade }; sh.uniforms.uPush = ART.uPush;
    sh.vertexShader = 'uniform float uTime; uniform vec3 uCam; uniform float uWind; uniform float uSway; uniform vec2 uFade; uniform vec4 uPush[6];\n' + sh.vertexShader
      .replace('#include <project_vertex>', `
        vec4 mvPosition = vec4(transformed, 1.0);
        #ifdef USE_INSTANCING
          vec3 fo = instanceMatrix[3].xyz;
          float fade = 1.0 - smoothstep(uFade.x, uFade.y, distance(fo.xz, uCam.xz));
          mvPosition.xyz *= fade;
          mvPosition = instanceMatrix * mvPosition;
          float w = sin(uTime * 1.7 + fo.x * 0.29 + fo.z * 0.21) + 0.45 * sin(uTime * 3.1 + fo.x * 0.9 - fo.z * 0.7);
          float hgt = max(0.0, transformed.y) * uSway * uWind;
          mvPosition.x += w * hgt; mvPosition.z += w * 0.55 * hgt;
          if (uSway > 0.05) for (int pi = 0; pi < 6; pi++) { vec2 pd = fo.xz - uPush[pi].xz; float pl = length(pd); if (pl < 1.4 && abs(fo.y - uPush[pi].y) < 2.5) mvPosition.xz += pd / max(pl, 0.05) * (1.0 - pl / 1.4) * max(0.0, transformed.y) * 1.1; }
        #endif
        mvPosition = modelViewMatrix * mvPosition; gl_Position = projectionMatrix * mvPosition;`);
    if (o.double) sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\n#ifdef DOUBLE_SIDED\n normal *= faceDirection;\n#endif');
  };
  return m;
}
// ---------------------------------------------------------------------------
// Photo-scanned surface textures (Poly Haven, CC0): colour + normal map per set, laid on in world space.
// They are used as *detail*: the surface keeps its own colour, the texture adds grain, seams and relief.
// ---------------------------------------------------------------------------
const WTEX = { on: { value: 0 }, sets: {}, need: 0, got: 0 };
const WTEX_INFO = { // mean colour (for turning the photo into a brightness ratio), tile size in metres, how much of the photo's own colour shows
  planks: { mean: [0.599, 0.465, 0.322], tile: 2.2, chroma: 0.55, nAmt: 0.8 },
  concrete: { mean: [0.630, 0.599, 0.547], tile: 3.2, chroma: 0.25, nAmt: 0.9 },
  iron: { mean: [0.666, 0.700, 0.684], tile: 1.6, chroma: 0.1, nAmt: 1.0 },
  rockyground: { mean: [0.313, 0.307, 0.110], tile: 4.5, chroma: 0.12, nAmt: 0.7 },
  darkrock: { mean: [0.229, 0.203, 0.173], tile: 3.4, chroma: 0.3, nAmt: 1.0 },
  floortiles: { mean: [0.537, 0.433, 0.330], tile: 2.8, chroma: 0.85, nAmt: 1.0 },
  rubber: { mean: [0.125, 0.129, 0.144], tile: 2.4, chroma: 0.2, nAmt: 1.0 },
};
function wtex(name) {
  let S = WTEX.sets[name]; if (S) return S;
  const blank = () => { const t = new THREE.DataTexture(new Uint8Array([128, 128, 255, 255]), 1, 1, THREE.RGBAFormat); t.needsUpdate = true; return t; };
  S = WTEX.sets[name] = { map: blank(), nrm: blank(), info: WTEX_INFO[name] };
  if (typeof ASSETS === 'undefined' || !ASSETS['tex_' + name]) return S;
  for (const [k, key] of [['map', 'tex_' + name], ['nrm', 'tex_' + name + '_n']]) { if (!ASSETS[key]) continue; WTEX.need++;
    new THREE.TextureLoader().load(ASSETS[key], t => { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.NoColorSpace; t.anisotropy = 8; S[k] = t; for (const u of S.users || []) u[k].value = t; if (++WTEX.got >= WTEX.need) WTEX.on.value = 1; }); }
  return S;
}
// uniforms for one texture set (kept in sync when the image arrives)
function wtexUniforms(name, pre) { const S = wtex(name), u = { map: { value: S.map }, nrm: { value: S.nrm } }; (S.users = S.users || []).push(u);
  return { [pre]: u.map, [pre + 'N']: u.nrm, [pre + 'M']: { value: new THREE.Vector3(...S.info.mean) }, [pre + 'P']: { value: new THREE.Vector3(1 / S.info.tile, S.info.chroma, S.info.nAmt) } }; }
const WTEX_GLSL = `uniform float uTexOn;
vec3 detRatio(vec3 t, vec3 m, float chroma) { float l = dot(t, vec3(0.299, 0.587, 0.114)) / max(1e-3, dot(m, vec3(0.299, 0.587, 0.114))); return clamp(mix(vec3(l), t / m, chroma), 0.25, 2.4); }
vec3 nrmT(sampler2D n, vec2 uv) { return texture2D(n, uv).xyz * 2.0 - 1.0; }
`;
// ground: rocky grass on the flat, dark rock on steep slopes (three-way projection so cliffs don't smear)
function terrainMaterial() {
  const m = new THREE.MeshLambertMaterial({ vertexColors: true }), tg = wtexUniforms('rockyground', 'tG'), tr = wtexUniforms('darkrock', 'tR');
  m.onBeforeCompile = sh => { Object.assign(sh.uniforms, tg, tr); sh.uniforms.uTexOn = WTEX.on;
    sh.vertexShader = 'varying vec3 vWP; varying vec3 vWN;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vWP = (modelMatrix * vec4(transformed, 1.0)).xyz; vWN = normalize(mat3(modelMatrix) * objectNormal);');
    sh.fragmentShader = 'varying vec3 vWP; varying vec3 vWN;\n' + WTEX_GLSL + wtexDecl('tG') + wtexDecl('tR') + sh.fragmentShader
      .replace('#include <color_fragment>', `#include <color_fragment>
      if (uTexOn > 0.5) {
        vec3 n = normalize(vWN), w = pow(abs(n), vec3(4.0)); w /= (w.x + w.y + w.z);
        float dist = distance(vWP, cameraPosition), fd = 1.0 - smoothstep(90.0, 650.0, dist), steep = smoothstep(0.82, 0.6, n.y);
        vec3 g = texture2D(tG, vWP.xz * tGP.x).rgb, g2 = texture2D(tG, vWP.xz * tGP.x * 0.13 + 0.37).rgb; // (a second, much larger pass hides the tiling)
        vec3 r = texture2D(tR, vWP.zy * tRP.x).rgb * w.x + texture2D(tR, vWP.xz * tRP.x).rgb * w.y + texture2D(tR, vWP.xy * tRP.x).rgb * w.z;
        vec3 d = mix(detRatio(g, tGM, tGP.y) * mix(vec3(1.0), detRatio(g2, tGM, 0.0), 0.35), detRatio(r, tRM, tRP.y), steep);
        float lum = dot(diffuseColor.rgb, vec3(0.299, 0.587, 0.114));
        float amt = mix(0.45, 0.85, fd) * (1.0 - 0.6 * smoothstep(0.6, 0.85, lum)); // (snow and pale sand get a lighter touch)
        diffuseColor.rgb *= mix(vec3(1.0), d, amt);
      }`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      if (uTexOn > 0.5) {
        vec3 n = normalize(vWN); float dist = distance(vWP, cameraPosition), k = 1.0 - smoothstep(40.0, 220.0, dist), steep = smoothstep(0.82, 0.6, n.y);
        vec3 nt;
        if (steep < 0.5) { nt = nrmT(tGN, vWP.xz * tGP.x); nt.xy *= tGP.z * k; }
        else { vec3 an = abs(n); nt = an.x > an.z ? nrmT(tRN, vWP.zy * tRP.x) : nrmT(tRN, vWP.xy * tRP.x); nt.xy *= tRP.z * k; }
        vec3 T = steep < 0.5 ? vec3(1.0, 0.0, 0.0) : (abs(n.x) > abs(n.z) ? vec3(0.0, 0.0, -sign(n.x)) : vec3(sign(n.z), 0.0, 0.0)), B = steep < 0.5 ? vec3(0.0, 0.0, 1.0) : vec3(0.0, 1.0, 0.0);
        normal = normalize((viewMatrix * vec4(normalize(n * nt.z + T * nt.x + B * nt.y), 0.0)).xyz);
      }`);
  };
  m.customProgramCacheKey = () => 'terrainTex'; return m;
}
// boulders and stones: dark rock, projected three ways in world space
let _rockMat = null;
function rockMaterial() {
  if (_rockMat) return _rockMat;
  const m = new THREE.MeshLambertMaterial({ vertexColors: true }), tr = wtexUniforms('darkrock', 'tR');
  m.onBeforeCompile = sh => { Object.assign(sh.uniforms, tr); sh.uniforms.uTexOn = WTEX.on;
    sh.vertexShader = 'varying vec3 vWP; varying vec3 vWN;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      #ifdef USE_INSTANCING
        vWP = (modelMatrix * instanceMatrix * vec4(transformed, 1.0)).xyz; vWN = normalize(mat3(modelMatrix) * mat3(instanceMatrix) * objectNormal);
      #else
        vWP = (modelMatrix * vec4(transformed, 1.0)).xyz; vWN = normalize(mat3(modelMatrix) * objectNormal);
      #endif`);
    sh.fragmentShader = 'varying vec3 vWP; varying vec3 vWN;\n' + WTEX_GLSL + wtexDecl('tR') + sh.fragmentShader
      .replace('#include <color_fragment>', `#include <color_fragment>
      vec3 rw = pow(abs(normalize(vWN)), vec3(4.0)); rw /= (rw.x + rw.y + rw.z);
      if (uTexOn > 0.5) { vec3 r = texture2D(tR, vWP.zy * tRP.x).rgb * rw.x + texture2D(tR, vWP.xz * tRP.x).rgb * rw.y + texture2D(tR, vWP.xy * tRP.x).rgb * rw.z;
        diffuseColor.rgb *= mix(vec3(1.0), detRatio(r, tRM, tRP.y), 0.9); }`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      if (uTexOn > 0.5) { vec3 n = normalize(vWN);
        vec3 nx = nrmT(tRN, vWP.zy * tRP.x), ny = nrmT(tRN, vWP.xz * tRP.x), nz = nrmT(tRN, vWP.xy * tRP.x);
        vec3 p = vec3(0.0, nx.y, -nx.x * sign(n.x)) * rw.x + vec3(ny.x, 0.0, ny.y) * rw.y + vec3(nz.x * sign(n.z), nz.y, 0.0) * rw.z;
        normal = normalize((viewMatrix * vec4(normalize(n + p * tRP.z), 0.0)).xyz); }`);
  };
  m.customProgramCacheKey = () => 'rockTex'; return (_rockMat = m);
}
const wtexDecl = pre => `uniform sampler2D ${pre}; uniform sampler2D ${pre}N; uniform vec3 ${pre}M; uniform vec3 ${pre}P;\n`;

// Building surfaces: world-space planks / bricks / panels / ice so every wall reads as a material
const SURF = { wood: 0, stone: 1, metal: 2, plain: 3, ice: 4, glass: 5, brick: 6, roof: 7, tile: 8, rubber: 9 };
const SURF_MATS = new Map();
function surfaceMat(hex, kind, o = {}) {
  const key = hex + '|' + kind + '|' + (o.opacity ?? 1) + '|' + (o.emissive || 0);
  let m = SURF_MATS.get(key); if (m) return m;
  m = kind === 'glass' ? new THREE.MeshPhongMaterial({ color: hex, transparent: true, opacity: o.opacity ?? 0.45, shininess: 90, specular: 0xffffff })
    : new THREE.MeshLambertMaterial({ color: hex, transparent: (o.opacity ?? 1) < 1, opacity: o.opacity ?? 1, emissive: o.emissive || 0 });
  const k = SURF[kind] ?? 3, tset = { wood: 'planks', stone: 'concrete', brick: 'concrete', plain: 'concrete', metal: 'iron', tile: 'floortiles', rubber: 'rubber' }[kind], tAmt = { wood: 1, stone: 0.8, brick: 0.45, plain: 0.55, metal: 1, tile: 1, rubber: 1 }[kind] || 0;
  const tu = tset ? wtexUniforms(tset, 'tD') : null;
  m.onBeforeCompile = sh => {
    sh.uniforms.uKind = { value: k }; sh.uniforms.uTexOn = WTEX.on; sh.uniforms.uTAmt = { value: tu ? tAmt : 0 };
    if (tu) Object.assign(sh.uniforms, tu); else Object.assign(sh.uniforms, wtexUniforms('concrete', 'tD'));
    sh.vertexShader = 'varying vec3 vSP; varying vec3 vSN;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vSP = (modelMatrix * vec4(transformed, 1.0)).xyz; vSN = normalize(mat3(modelMatrix) * objectNormal);');
    sh.fragmentShader = 'uniform float uKind; uniform float uTAmt; varying vec3 vSP; varying vec3 vSN;\n' + WTEX_GLSL + wtexDecl('tD') + 'float sh1(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }\n' + sh.fragmentShader.replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      if (uTexOn > 0.5 && uTAmt > 0.0) { // the photo's relief, laid on the wall's own plane
        vec3 an = abs(vSN); vec2 uv = an.y > 0.6 ? vSP.xz : (an.x > an.z ? vSP.zy : vSP.xy); vec3 T = an.y > 0.6 ? vec3(1.0, 0.0, 0.0) : (an.x > an.z ? vec3(0.0, 0.0, -sign(vSN.x)) : vec3(sign(vSN.z), 0.0, 0.0)); vec3 B = an.y > 0.6 ? vec3(0.0, 0.0, 1.0) : vec3(0.0, 1.0, 0.0);
        if (an.y <= 0.6) uv.x *= (an.x > an.z ? -sign(vSN.x) : sign(vSN.z));
        vec3 nt = nrmT(tDN, uv * tDP.x); nt.xy *= tDP.z * uTAmt * (1.0 - smoothstep(60.0, 260.0, distance(vSP, cameraPosition)));
        normal = normalize((viewMatrix * vec4(normalize(vSN * nt.z + T * nt.x + B * nt.y), 0.0)).xyz);
      }`).replace('#include <color_fragment>', `#include <color_fragment>
      {
        vec3 an = abs(vSN); vec2 uv = an.y > 0.6 ? vSP.xz : (an.x > an.z ? vSP.zy : vSP.xy);
        float f = 1.0;
        if (uKind < 0.5) { // wood planks
          float row = floor(uv.y / 0.42); float fy = fract(uv.y / 0.42);
          f = 0.9 + 0.16 * sh1(vec2(row, 3.0)) - 0.22 * (1.0 - smoothstep(0.0, 0.07, fy)) - 0.06 * smoothstep(0.85, 1.0, fy);
          f *= 0.96 + 0.06 * sin(uv.x * 9.0 + row * 7.0 + sin(uv.x * 2.3) * 2.0);
          float seam = fract((uv.x + row * 1.37) / 2.4); f -= 0.18 * (1.0 - smoothstep(0.0, 0.02, seam));
        } else if (uKind < 1.5 || (uKind > 5.5 && uKind < 6.5)) { // stone blocks / brick
          float h = uKind > 5.5 ? 0.26 : 0.5, w = uKind > 5.5 ? 0.55 : 1.05;
          float row = floor(uv.y / h); float bx = (uv.x + mod(row, 2.0) * w * 0.5) / w; float col = floor(bx);
          float mx = fract(bx), my = fract(uv.y / h);
          float mortar = smoothstep(0.0, 0.05, mx) * smoothstep(1.0, 0.95, mx) * smoothstep(0.0, 0.08, my) * smoothstep(1.0, 0.92, my);
          f = mix(1.12, 0.86 + 0.22 * sh1(vec2(col, row)), mortar);
        } else if (uKind < 2.5) { // metal panels with corrugation and rivet seams
          float px = fract(uv.x / 1.6), py = fract(uv.y / 1.6);
          f = 0.92 + 0.08 * sin(uv.x * 18.0) * step(0.6, 1.0 - an.y);
          f -= 0.2 * (1.0 - smoothstep(0.0, 0.025, min(min(px, 1.0 - px), min(py, 1.0 - py))));
          f += 0.06 * sh1(floor(uv / 1.6));
        } else if (uKind < 3.5) { f = 0.95 + 0.07 * sh1(floor(uv * 2.0)); }
        else if (uKind < 4.5) { f = 1.0 + 0.12 * sin(uv.x * 3.0 + uv.y * 5.0); }
        else if (uKind > 6.5 && uKind < 7.5) { float row = fract(uv.y / 0.35); f = 0.86 + 0.18 * smoothstep(0.0, 0.25, row) * (0.9 + 0.1 * sh1(vec2(floor(uv.x / 0.5), floor(uv.y / 0.35)))); }
        if (uTexOn > 0.5 && uTAmt > 0.0) { // photo grain: wood and metal replace the drawn pattern, stone and brick keep their joints
          vec3 tc = texture2D(tD, uv * tDP.x).rgb; float fd = (1.0 - smoothstep(70.0, 320.0, distance(vSP, cameraPosition)));
          if (uKind < 0.5 || (uKind > 1.5 && uKind < 2.5)) f = mix(f, 1.0, 0.85 * fd);
          diffuseColor.rgb *= mix(vec3(1.0), detRatio(tc, tDM, tDP.y), uTAmt * mix(0.55, 1.0, fd));
        }
        // soft ground contact shading and a little weathering
        f *= 0.86 + 0.14 * smoothstep(0.0, 1.6, fract(vSP.y / 4.0) * 4.0) * 1.0;
        diffuseColor.rgb *= f;
      }`);
  };
  SURF_MATS.set(key, m); return m;
}

// ---------------------------------------------------------------------------
// Trees, rocks and plants (original designs, shared instanced geometry)
// ---------------------------------------------------------------------------
function crown(b, blobs, cols, flat = false) { blobs.forEach(([x, y, z, r, sy = 1], i) => b.add(aBlob(r, x, y, z, sy, flat ? 0 : 1), cols[i % cols.length], { grad: [y - r * sy, y + r * sy, 0.66, 1.18], flat, jit: 0.04 })); }
function treePine(c1, c2, tall, n, snow = false) {
  const b = new GeoBuilder(); b.add(aCyl(0.15, 0.34, 2.2 * tall, 7), 0x6a4528, { grad: [0, 2.2 * tall, 0.8, 1.05] });
  for (let i = 0; i < n; i++) { const t = i / (n - 1), r = lerp(2.4, 0.75, t), y = 1.4 * tall + i * 1.25; b.add(new THREE.ConeGeometry(r, 2.6, 8).rotateY(i * 0.7).translate(0, y + 1.3, 0), i % 2 ? c2 : c1, { grad: [y, y + 2.6, 0.62, 1.16], flat: true });
    if (snow) b.add(new THREE.ConeGeometry(r * 0.72, 1.0, 8).rotateY(i * 0.7).translate(0, y + 2.15, 0), 0xf4f8fb, { grad: [y + 1.6, y + 2.6, 0.85, 1.05], flat: true }); }
  return b.build();
}
function treeBroad(trunk, cols, h0, fruit) {
  const b = new GeoBuilder(); b.add(aCyl(0.24, 0.46, h0, 7), trunk, { grad: [0, h0, 0.75, 1.05] });
  b.add(aLimb(0.18, 0.09, 0, h0 - 0.6, 0, 1.3, h0 + 0.9, 0.4), trunk).add(aLimb(0.18, 0.09, 0, h0 - 0.4, 0, -1.2, h0 + 1.0, -0.5), trunk).add(aLimb(0.14, 0.07, 0, h0 - 0.2, 0, 0.2, h0 + 1.2, 1.2), trunk);
  crown(b, [[0, h0 + 2.2, 0, 2.1], [1.6, h0 + 1.5, 0.5, 1.5], [-1.5, h0 + 1.6, -0.5, 1.6], [0.3, h0 + 1.4, 1.6, 1.4], [-0.2, h0 + 1.5, -1.6, 1.45], [0.5, h0 + 3.2, 0.2, 1.3], [-0.8, h0 + 2.9, 0.6, 1.15]], cols);
  if (fruit) for (let i = 0; i < 8; i++) { const a = i * 2.4, e = 0.3 + (i % 3) * 0.35; b.add(aBlob(0.15, Math.cos(a) * 2.0 * Math.cos(e), h0 + 2.0 + Math.sin(e) * 1.9, Math.sin(a) * 2.0 * Math.cos(e), 1, 0), fruit); }
  return b.build();
}
function treeBirch() {
  const b = new GeoBuilder(); b.add(aCyl(0.12, 0.19, 5.4, 6), 0xeeeae0);
  for (const y of [0.8, 1.9, 2.8, 4.0]) b.add(aCyl(0.18 - y * 0.012, 0.185 - y * 0.012, 0.14, 6).translate(0, y, 0), 0x2f2f2f);
  crown(b, [[0, 6.0, 0, 1.45, 1.3], [0.8, 5.2, 0.3, 1.05, 1.25], [-0.7, 5.4, -0.4, 1.1, 1.25], [0.1, 7.1, 0.1, 0.9, 1.2]], [0xa8d45a, 0x8cc44c, 0xb8de6a]);
  return b.build();
}
function treePalm(lean, hgt) {
  const b = new GeoBuilder(), S = 7;
  for (let i = 0; i < S; i++) { const t0 = i / S, t1 = (i + 1) / S; b.add(aLimb(lerp(0.3, 0.17, t0), lerp(0.3, 0.17, t1) * 0.92, lean * t0 * t0, hgt * t0, 0, lean * t1 * t1, hgt * t1, 0, 7), i % 2 ? 0x9a7650 : 0x80603e); }
  for (let k = 0; k < 9; k++) aLeaf(b, lean, hgt, 0, k / 9 * Math.PI * 2 + 0.2, 3.0 + (k % 3) * 0.4, k % 2 ? 1.4 : 0.7, k % 2 ? 2.5 : 2.8, 0.48, k % 2 ? 0x46b04a : 0x34953e, 5);
  for (let k = 0; k < 3; k++) b.add(aBlob(0.18, lean + Math.cos(k * 2.1) * 0.22, hgt - 0.2, Math.sin(k * 2.1) * 0.22, 1, 0), 0x6a4426);
  return b.build();
}
function treeCactus() {
  const b = new GeoBuilder(), col = 0x58a64a;
  b.add(new THREE.CylinderGeometry(0.38, 0.42, 3.4, 10).translate(0, 1.7, 0), col, { grad: [0, 3.4, 0.82, 1.1] }); b.add(new THREE.SphereGeometry(0.38, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2).translate(0, 3.4, 0), col, { grad: [3.2, 3.8, 1, 1.15] });
  for (const s of [-1, 1]) { const y = s > 0 ? 1.5 : 2.1; b.add(aLimb(0.22, 0.22, 0, y, 0, s * 0.85, y, 0, 8), col); b.add(new THREE.CylinderGeometry(0.22, 0.22, 1.1, 8).translate(s * 0.85, y + 0.55, 0), col, { grad: [y, y + 1.1, 0.9, 1.12] }); b.add(new THREE.SphereGeometry(0.22, 8, 5, 0, Math.PI * 2, 0, Math.PI / 2).translate(s * 0.85, y + 1.1, 0), col); }
  b.add(aBlob(0.12, 0.05, 3.85, 0, 1, 0), 0xff6aa8); return b.build();
}
function treeDead() { const b = new GeoBuilder(), c = 0x5a4a44; b.add(aCyl(0.14, 0.32, 4.4, 6), c); b.add(aLimb(0.12, 0.05, 0, 2.6, 0, 1.2, 3.8, 0.3), c).add(aLimb(0.12, 0.05, 0, 3.0, 0, -1.0, 4.4, -0.4), c).add(aLimb(0.09, 0.04, 0, 3.8, 0, 0.3, 5.1, 0.9), c); return b.build(); }
function rockGeo(seed, moss, base) {
  const R = mulberry32(seed), g = new THREE.IcosahedronGeometry(1, 1), pa = g.attributes.position.array, memo = new Map();
  for (let i = 0; i < pa.length; i += 3) { const key = Math.round(pa[i] * 50) + ',' + Math.round(pa[i + 1] * 50) + ',' + Math.round(pa[i + 2] * 50); let k = memo.get(key); if (k == null) { k = 0.72 + R() * 0.5; memo.set(key, k); } pa[i] *= k * 1.2; pa[i + 1] = Math.max(-0.3, pa[i + 1] * k * 0.8); pa[i + 2] *= k; }
  g.computeVertexNormals(); const ng = g.toNonIndexed(); ng.computeVertexNormals();
  const p2 = ng.attributes.position.array, n2 = ng.attributes.normal.array, col = new Float32Array(p2.length), c = new THREE.Color(base), mc = new THREE.Color(moss);
  for (let i = 0; i < p2.length; i += 9) { const ny = (n2[i + 1] + n2[i + 4] + n2[i + 7]) / 3, y = (p2[i + 1] + p2[i + 4] + p2[i + 7]) / 3, j = 0.86 + R() * 0.24; _gc.copy(c).multiplyScalar(j * (0.78 + 0.22 * clamp(y + 0.6, 0, 1))); if (moss != null && ny > 0.55) _gc.lerp(mc, smooth(0.55, 0.85, ny) * 0.8); for (let v = 0; v < 3; v++) col.set([_gc.r, _gc.g, _gc.b], i + v * 3); }
  ng.setAttribute('color', new THREE.BufferAttribute(col, 3)); ng.computeBoundingSphere(); g.dispose(); return ng;
}
function crystalGeo() { const b = new GeoBuilder(); for (const [x, y, z, r, sy, c] of [[0, 1.1, 0, 0.7, 2, 0xc58aff], [0.7, 0.6, 0.2, 0.45, 1.6, 0x9a5aff], [-0.6, 0.6, -0.3, 0.5, 1.7, 0xd8a8ff], [0.1, 0.4, -0.7, 0.35, 1.4, 0xb07aff]]) b.add(new THREE.OctahedronGeometry(r, 0).scale(1, sy, 1).rotateY(x * 3 + z).translate(x, y, z), c, { flat: true, grad: [0, 2.5, 0.75, 1.3] }); return b.build(); }
// variants per prop kind (each becomes its own instanced mesh)
let TREE_GEOS = null;
function treeGeos() {
  if (TREE_GEOS) return TREE_GEOS; ARNG = mulberry32(2026);
  TREE_GEOS = {
    pine: [treePine(0x2f7a3e, 0x27693a, 1, 5), treePine(0x36844a, 0x2c7040, 1.3, 6)],
    oak: [treeBroad(0x6b4a2b, [0x56a843, 0x47983c, 0x64b84c], 3.0), treeBirch(), treeBroad(0x5a3a22, [0xee7a30, 0xdd5a2a, 0xf4a83a], 2.8), treeBroad(0x6b4a2b, [0x4fa040, 0x5eb04a, 0x3f9038], 3.2, 0xd8344a)],
    redwood: [treePine(0x2a6a3a, 0x225a32, 2.6, 7)],
    palm: [treePalm(1.0, 6.4), treePalm(-0.5, 7.8)],
    cactus: [treeCactus()],
    dead: [treeDead()],
    snowpine: [treePine(0x2a6a44, 0x245c3c, 1, 5, true), treePine(0x2f7048, 0x255e3e, 1.3, 6, true)],
    rock: [rockGeo(11, 0x7fae4e, PAL.rock), rockGeo(23, 0x7fae4e, 0xa49c90), rockGeo(37, null, 0x8a857e)],
    crystal: [crystalGeo()],
    autumn: [treeBroad(0x5a3a22, [0xee7a30, 0xdd5a2a, 0xf4a83a], 2.8), treeBroad(0x6a4a2a, [0xf0c040, 0xe89a30, 0xd86a28], 3.1), treeBroad(0x4a3020, [0xc8402a, 0xd85a30, 0xb8302a], 3.0)],
    jungle: [(() => { const g = treeBroad(0x5a4030, [0x2f7a2a, 0x3a8a30, 0x27682a], 3.2); g.scale(1.7, 2.3, 1.7); return g; })(), (() => { const g = treeBroad(0x4a3a2a, [0x2a6a28, 0x358030, 0x3f8a2a], 3.4); g.scale(1.9, 2.0, 1.9); return g; })()],
    willow: [(() => { const g = treeBroad(0x4a4036, [0x6a7a3a, 0x5a6a34, 0x7a8a44], 3.4); g.scale(1.3, 0.9, 1.3); return g; })()],
    charred: [(() => { const g = treeDead(); const c = g.attributes.color; for (let i = 0; i < c.count; i++) c.setXYZ(i, c.getX(i) * 0.35, c.getY(i) * 0.3, c.getZ(i) * 0.3); return g; })()],
  };
  return TREE_GEOS;
}

// ---------------------------------------------------------------------------
// Water: shallow/deep tint from real depth, shoreline foam, rippled normals
// ---------------------------------------------------------------------------
function waterMaterial(depthTex) {
  const q = () => GFXQ.q.water;
  const m = new THREE.MeshPhongMaterial({ color: PAL.water, transparent: true, opacity: 0.9, shininess: 140, specular: 0xcfe8ff });
  m.onBeforeCompile = sh => {
    sh.uniforms.uTime = ART.uTime; sh.uniforms.uDepth = { value: depthTex }; sh.uniforms.uShal = { value: new THREE.Color(PAL.shallow) }; sh.uniforms.uDeep = { value: new THREE.Color(PAL.deep) };
    sh.uniforms.uMap = { value: WATER_MAP_U }; sh.uniforms.uQ = { value: 2 }; m.userData.sh = sh;
    sh.vertexShader = 'varying vec3 vWP;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vWP = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    sh.fragmentShader = 'uniform float uTime; uniform sampler2D uDepth; uniform vec3 uShal; uniform vec3 uDeep; uniform vec2 uMap; uniform float uQ; varying vec3 vWP;\n' + sh.fragmentShader
      .replace('#include <color_fragment>', `#include <color_fragment>
        vec2 dUv = (vWP.xz + uMap.x) / uMap.y;
        float dep = (texture2D(uDepth, dUv).r - 0.5) * 24.0;
        if (dUv.x < 0.0 || dUv.x > 1.0 || dUv.y < 0.0 || dUv.y > 1.0) dep = 14.0;
        float wv = sin(vWP.x * 0.31 + uTime * 1.1) + sin(vWP.z * 0.27 - uTime * 0.9);
        vec3 deepC = mix(diffuseColor.rgb, uDeep, smoothstep(4.0, 16.0, dep));
        diffuseColor.rgb = mix(deepC, uShal, smoothstep(5.0, 0.3, dep) * 0.85);
        diffuseColor.rgb *= 0.96 + 0.05 * sin(vWP.x * 0.05 + vWP.z * 0.07 + uTime * 0.5 + wv * 0.4);
        float foam = smoothstep(1.4, 0.1, dep) * smoothstep(0.35, 0.8, 0.5 + 0.5 * sin(dep * 7.0 - uTime * 2.2 + wv * 0.8));
        foam = max(foam, smoothstep(0.35, 0.02, dep)) * step(-0.3, dep);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(1.0), foam * 0.85);
        diffuseColor.a = mix(mix(0.55, 0.94, smoothstep(0.0, 5.0, dep)), 1.0, foam * 0.7);`)
      .replace('#include <normal_fragment_begin>', `#include <normal_fragment_begin>
        if (uQ > 0.5) {
          vec2 rp = vWP.xz; vec3 rn = vec3(0.0, 1.0, 0.0); float rk = 1.0 - smoothstep(40.0, 380.0, distance(vWP, cameraPosition));
          rn.x += 0.08 * sin(rp.x * 0.85 + uTime * 1.5) * (0.35 + 0.65 * rk) + (0.05 * sin(rp.x * 2.2 - rp.y * 1.6 + uTime * 2.3) + 0.03 * sin(rp.y * 4.0 + uTime * 3.1)) * rk * (uQ - 0.5);
          rn.z += 0.08 * sin(rp.y * 0.75 - uTime * 1.2) * (0.35 + 0.65 * rk) + (0.05 * sin(rp.y * 2.0 + rp.x * 1.8 - uTime * 2.0) + 0.03 * sin(rp.x * 3.6 - uTime * 2.6)) * rk * (uQ - 0.5);
          normal = normalize((viewMatrix * vec4(normalize(rn), 0.0)).xyz);
        }`);
  };
  m.userData.setQ = (v) => { if (m.userData.sh) m.userData.sh.uniforms.uQ.value = v; };
  return m;
}

// ---------------------------------------------------------------------------
// Storm wall: swirling violet energy, brightest at the ground line
// ---------------------------------------------------------------------------
function stormMaterial() {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false,
    uniforms: { uTime: ART.uTime, uFlash: { value: 0 } },
    vertexShader: 'varying vec2 vUv; varying vec3 vP; void main(){ vUv = uv; vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform float uTime; uniform float uFlash; varying vec2 vUv; varying vec3 vP;
      float hs(vec2 p){ return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5); }
      float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hs(i), hs(i + vec2(1, 0)), f.x), mix(hs(i + vec2(0, 1)), hs(i + vec2(1, 1)), f.x), f.y); }
      void main(){
        vec2 p = vec2(vUv.x * 60.0, vUv.y * 9.0);
        float n = vn(p + vec2(uTime * 0.6, -uTime * 0.25)) * 0.6 + vn(p * 2.3 - vec2(uTime * 1.1, uTime * 0.4)) * 0.4;
        float band = 0.5 + 0.5 * sin(vUv.y * 40.0 - uTime * 2.0 + n * 6.0);
        float ground = 1.0 - smoothstep(0.0, 0.5, vUv.y);
        vec3 col = mix(vec3(0.33, 0.12, 0.62), vec3(0.78, 0.45, 1.0), n * 0.6 + band * 0.25) + uFlash * vec3(0.5, 0.45, 0.8);
        float a = (0.32 + 0.38 * n + 0.2 * band) * (0.55 + 0.45 * ground) * (1.0 - smoothstep(0.8, 1.0, vUv.y));
        col += vec3(0.35, 0.2, 0.5) * smoothstep(0.24, 0.2, abs(vUv.y - 0.22)) * 0.6; // bright seam where the storm meets the ground
        gl_FragColor = vec4(col, a);
      }`,
  });
}

// ---------------------------------------------------------------------------
// Sky dressing: puffy clouds, a sun glow, drifting pollen
// ---------------------------------------------------------------------------
const SKYART = { clouds: [], meshes: [], sunSprite: null, motes: null, moteBase: [] };
function buildSkyArt(root) {
  ARNG = mulberry32(77);
  const geos = [5, 7, 9].map(n => {
    const b = new GeoBuilder();
    for (let i = 0; i < n; i++) {
      const x = (i - (n - 1) / 2) * 0.6 + (ARNG() - 0.5) * 0.3, r = 0.55 + ARNG() * 0.4 - Math.abs(i - (n - 1) / 2) * 0.05, g = new THREE.IcosahedronGeometry(r, 1), pa = g.attributes.position.array;
      for (let k = 1; k < pa.length; k += 3) pa[k] = Math.max(pa[k], -r * 0.35);
      g.translate(x, (ARNG() - 0.3) * 0.25, (ARNG() - 0.5) * 0.35); b.add(g, 0xffffff, { grad: [-0.4, 0.8, 0.8, 1.05] });
    }
    return b.build();
  });
  const mat = new THREE.MeshBasicMaterial({ vertexColors: true, fog: false, transparent: true, opacity: 0.96 });
  const per = 12;
  geos.forEach(g => {
    const m = new THREE.InstancedMesh(g, mat, per); m.frustumCulled = false; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    for (let i = 0; i < per; i++) SKYART.clouds.push({ m, i, x: (ARNG() * 2 - 1) * 1300, y: 230 + ARNG() * 120, z: (ARNG() * 2 - 1) * 1300, s: 40 + ARNG() * 60, rot: ARNG() * 6.28, v: 2 + ARNG() * 2.5 });
    root.add(m); SKYART.meshes.push(m);
  });
  moveClouds(0);
  const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'), gr = x.createRadialGradient(64, 64, 0, 64, 64, 64);
  gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.1, 'rgba(255,252,235,1)'); gr.addColorStop(0.22, 'rgba(255,245,210,.45)'); gr.addColorStop(0.55, 'rgba(255,240,200,.12)'); gr.addColorStop(1, 'rgba(255,240,200,0)');
  x.fillStyle = gr; x.fillRect(0, 0, 128, 128);
  SKYART.sunSprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), blending: THREE.AdditiveBlending, fog: false, depthWrite: false, transparent: true }));
  SKYART.sunSprite.scale.setScalar(480); root.add(SKYART.sunSprite);
  // pollen / fireflies around the camera
  const N = 140, g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 3), 3));
  for (let i = 0; i < N; i++) SKYART.moteBase.push(ARNG() * 60, ARNG() * 10, ARNG() * 60, ARNG() * 6.28);
  const mc = document.createElement('canvas'); mc.width = mc.height = 32; const mx = mc.getContext('2d'), mg = mx.createRadialGradient(16, 16, 0, 16, 16, 16); mg.addColorStop(0, 'rgba(255,255,255,1)'); mg.addColorStop(0.4, 'rgba(255,255,255,.7)'); mg.addColorStop(1, 'rgba(255,255,255,0)'); mx.fillStyle = mg; mx.fillRect(0, 0, 32, 32);
  SKYART.motes = new THREE.Points(g, new THREE.PointsMaterial({ map: new THREE.CanvasTexture(mc), color: 0xfff6c8, size: 0.14, transparent: true, opacity: 0.7, depthWrite: false })); SKYART.motes.frustumCulled = false; root.add(SKYART.motes);
}
const _km = new THREE.Matrix4(), _kq = new THREE.Quaternion(), _ks = new THREE.Vector3(), _kp = new THREE.Vector3(), _ky = new THREE.Vector3(0, 1, 0);
function moveClouds(dt) {
  const show = GFXQ.q.clouds; let i = 0;
  for (const c of SKYART.clouds) {
    c.x += c.v * dt; if (c.x > 1300) c.x -= 2600;
    const vis = (i++ % 10) / 10 < show; _kq.setFromAxisAngle(_ky, c.rot); _km.compose(_kp.set(c.x, c.y, c.z), _kq, vis ? _ks.set(c.s, c.s * 0.6, c.s * 0.8) : _ks.set(0, 0, 0)); c.m.setMatrixAt(c.i, _km);
  }
  for (const m of SKYART.meshes) m.instanceMatrix.needsUpdate = true;
}
function updateSkyArt(dt, cam) {
  if (GFXQ.q.cloudMove) moveClouds(dt);
  if (SKYART.sunSprite) SKYART.sunSprite.position.copy(cam).addScaledVector(SUN_DIR, 1100);
  if (typeof SKY_PHOTO !== 'undefined') { const show = !SKY_PHOTO.on; for (const m of SKYART.meshes) m.visible = show; if (SKYART.sunSprite) SKYART.sunSprite.visible = show; } // the photographed sky has its own clouds and sun
  const m = SKYART.motes; if (!m) return; m.visible = GFXQ.q.grass > 0 && cam.y - H(cam.x, cam.z) < 60;
  if (!m.visible) return; const a = m.geometry.attributes.position.array, B = SKYART.moteBase, t = ART.uTime.value;
  for (let i = 0, n = B.length / 4; i < n; i++) { const ph = B[i * 4 + 3], bx = B[i * 4] + t * 0.5 + Math.sin(t * 0.6 + ph) * 1.4, bz = B[i * 4 + 2] + Math.cos(t * 0.5 + ph) * 1.4; a[i * 3] = cam.x + ((((bx - cam.x) % 60) + 90) % 60) - 30; a[i * 3 + 2] = cam.z + ((((bz - cam.z) % 60) + 90) % 60) - 30; a[i * 3 + 1] = H(a[i * 3], a[i * 3 + 2]) + 0.6 + B[i * 4 + 1] * 0.5 + Math.sin(t + ph) * 0.4; }
  m.geometry.attributes.position.needsUpdate = true;
}

// ---------------------------------------------------------------------------
// Ground cover: grass, flowers, ferns, bushes, pebbles and reeds that follow the
// camera in a wrapping grid (instanced, swaying, fading out at their edge)
// ---------------------------------------------------------------------------
function coverHash(i, j, s) { let h = Math.imul(i, 374761393) ^ Math.imul(j, 668265263) ^ Math.imul(s + 1, 1274126177); h = Math.imul(h ^ (h >>> 13), 1103515245); return (h ^ (h >>> 16)) >>> 0; }
const COVER = {
  tuft(n, hgt, wid, spread) { const b = new GeoBuilder(); for (let i = 0; i < n; i++) { const a = i / n * 6.28 + ARNG() * 2, r = spread * ARNG(), x = Math.cos(a) * r, z = Math.sin(a) * r, h = hgt * (0.6 + ARNG() * 0.6), lx = Math.cos(a) * h * 0.35, lz = Math.sin(a) * h * 0.35, px = -Math.sin(a) * wid, pz = Math.cos(a) * wid; b.tri(x - px, 0, z - pz, x + px, 0, z + pz, x + lx, h, z + lz, 0xffffff, 0.62, 0.62, 1.18, true); } return b.build(); },
  flower(hex) { const b = new GeoBuilder(); for (const [x, z, h] of [[0, 0, 0.42], [0.22, 0.12, 0.3], [-0.14, 0.2, 0.36]]) { b.tri(x - 0.02, 0, z, x + 0.02, 0, z, x, h, z, 0x4f9a3d, 0.7, 0.7, 1, true); for (let k = 0; k < 5; k++) { const a0 = k / 5 * 6.28, a1 = (k + 1) / 5 * 6.28; b.tri(x, h + 0.02, z, x + Math.cos(a0) * 0.1, h, z + Math.sin(a0) * 0.1, x + Math.cos(a1) * 0.1, h, z + Math.sin(a1) * 0.1, hex, 1.05, 0.9, 0.9, true); } b.tri(x - 0.025, h + 0.03, z - 0.015, x + 0.025, h + 0.03, z - 0.015, x, h + 0.03, z + 0.03, 0xffd84a, 1, 1, 1, true); } return b.build(); },
  bush(cols, berry) { const b = new GeoBuilder(); [[0, 0.5, 0, 0.62], [0.5, 0.38, 0.2, 0.46], [-0.45, 0.4, -0.25, 0.5], [0, 0.38, -0.5, 0.44]].forEach(([x, y, z, r], i) => b.add(aBlob(r, x, y, z, 0.85), cols[i % cols.length], { grad: [0, 1.0, 0.62, 1.15] })); for (let i = 0; i < 5; i++) { const a = i * 1.9; b.add(aBlob(0.06, Math.cos(a) * 0.5, 0.55 + (i % 2) * 0.2, Math.sin(a) * 0.5, 1, 0), berry); } return b.build(); },
  fern(hex) { const b = new GeoBuilder(); for (let k = 0; k < 6; k++) aLeaf(b, 0, 0.03, 0, k / 6 * 6.28 + 0.3, 0.6 + (k % 2) * 0.16, 0.5, 0.42, 0.11, hex, 2, true); return b.build(); },
  pebbles(hex) { const b = new GeoBuilder(); for (const [x, z, r] of [[0, 0, 0.16], [0.26, 0.1, 0.1], [-0.14, 0.22, 0.08]]) b.add(aBlob(r, x, r * 0.35, z, 0.6, 0), hex, { jit: 0.12 }); return b.build(); },
  reeds() { const b = new GeoBuilder(); for (let i = 0; i < 6; i++) { const a = i * 1.3, r = 0.22 * ARNG(), x = Math.cos(a) * r, z = Math.sin(a) * r, h = 1.0 + ARNG() * 0.7; b.tri(x - 0.03, 0, z, x + 0.03, 0, z, x + Math.cos(a) * 0.12, h, z + Math.sin(a) * 0.12, 0x7aa850, 0.6, 0.6, 1.15, true); if (i % 2) b.add(new THREE.CylinderGeometry(0.035, 0.035, 0.22, 5).translate(x + Math.cos(a) * 0.1, h - 0.05, z + Math.sin(a) * 0.1), 0x7a4a2a); } return b.build(); },
  shell() { const b = new GeoBuilder(); for (let k = 0; k < 5; k++) { const a0 = k / 5 * 6.28, a1 = a0 + 0.63; b.tri(0, 0.05, 0, Math.cos(a0) * 0.2, 0.02, Math.sin(a0) * 0.2, Math.cos(a1) * 0.08, 0.03, Math.sin(a1) * 0.08, 0xff8a5a, 1.1, 0.9, 0.85, true); } return b.build(); },
};
const GROUND = {
  layers: [], shown: true, density: -1, root: null,
  build(root) {
    this.root = root; this.clear(); ARNG = mulberry32(4242); const d = GFXQ.q.grass; this.density = d; if (d <= 0) return;
    const add = (geo, o) => {
      const M = Math.max(6, Math.round(o.M * Math.sqrt(d))), mat = foliageMat({ double: true, sway: o.sway || 0, fade0: o.cell * M * 0.5 * 0.7, fade1: o.cell * M * 0.5 * 0.96 });
      const m = new THREE.InstancedMesh(geo, mat, M * M); m.frustumCulled = false; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.receiveShadow = true;
      for (let i = 0; i < M * M; i++) { m.setMatrixAt(i, _gm.makeScale(0, 0, 0)); m.setColorAt(i, _gc.setRGB(1, 1, 1)); }
      root.add(m); this.layers.push({ m, M, cell: o.cell, prob: o.prob, hab: o.hab, s: o.s, cols: (o.cols || [0xffffff]).map(h => new THREE.Color(h)), seed: this.layers.length * 7 + 3, key: new Int32Array(M * M * 2).fill(1 << 30), cx: 1 << 30, cz: 0, patch: o.patch || 0 });
    };
    add(COVER.tuft(10, 0.36, 0.035, 0.42), { cell: 0.95, M: 72, prob: 0.92, hab: 'grass', s: [0.7, 1.45], cols: [0x7ccb52, 0x63b345, 0x92d45e, 0x5aa83f], sway: 0.22 });
    [0xffffff, 0xffd84a, 0xc77dff, 0xff6b8a].forEach((hex, i) => add(COVER.flower(hex), { cell: 3.2, M: 24, prob: 0.55, hab: 'open', s: [0.8, 1.4], sway: 0.14, patch: 0.02 + i * 0.004 }));
    add(COVER.bush([0x4a9a3a, 0x5aa846, 0x3a8a38], 0xd8344a), { cell: 9, M: 18, prob: 0.32, hab: 'grass', s: [0.8, 1.8], cols: [0xffffff, 0xe8e8e8, 0xd4d4d4], sway: 0.025 });
    add(COVER.pebbles(PAL.rock), { cell: 4.5, M: 20, prob: 0.4, hab: 'land', s: [0.6, 1.8], cols: [0xffffff, 0xdcdcdc] });
    add(COVER.fern(0x4f9a3d), { cell: 3, M: 24, prob: 0.6, hab: 'forest', s: [0.8, 1.7], cols: [0xffffff, 0xd8ecd0, 0xc0dcc0], sway: 0.06 });
    add(COVER.reeds(), { cell: 1.7, M: 32, prob: 0.7, hab: 'shore', s: [0.8, 1.4], sway: 0.09 });
    add(COVER.shell(), { cell: 5, M: 14, prob: 0.4, hab: 'sand', s: [0.8, 1.6] });
    add(COVER.pebbles(0xd8702a), { cell: 1.4, M: 40, prob: 0.85, hab: 'leaves', s: [0.6, 1.4], cols: [0xffffff, 0xffc080, 0xff9a70, 0xe8d060] }); // fallen leaves in the autumn woods
  },
  clear() { for (const l of this.layers) { this.root.remove(l.m); l.m.geometry.dispose(); l.m.material.dispose(); } this.layers = []; },
  habitat(x, z) { // 0 water, 1 sand, 2 grass, 3 rock/road/snow/desert (no plants)
    const h = H(x, z), wl = waterAt(x, z); if (h < wl + 0.15) return h > wl - 0.5 ? 6 : 0; if (typeof onFootprint === 'function' && onFootprint(x, z)) return 3; /* no grass or flowers growing inside buildings */
    const bio = Math.hypot(x, z) > 640 * WS ? biomeAt(x, z) : null; if (bio === 'snow' || bio === 'volcanic' || bio === 'desert') return 4; if (bio === 'autumn' && vnoise(x * 0.09 + 40, z * 0.09 - 12) > 0.3) return 7;
    if (h < 2.3 * WS) return 1;
    const sl = Math.abs(H(x + 1.5, z) - H(x - 1.5, z)) + Math.abs(H(x, z + 1.5) - H(x, z - 1.5)); if (sl > 1.6) return 3;
    if (inZone(ZONES.snow, x, z) > 0.4 || inZone(ZONES.sand, x, z) > 0.45 || inZone(ZONES.ash, x, z) > 0.4 || inZone(ZONES.quarry, x, z) > 0.5) return 4;
    if (this.ev === 'christmas' && inZone([[0, 0, 140], [-150, 185, 120], [-120, -385, 160], [-40, -300, 90]], x, z) > 0.35) return 4; // snow cover during the Winterfront Festival
    return 2;
  },
  blocked(x, z) {
    for (const [ax, az, bx, bz] of WORLD.roads) if (distToSeg(x, z, ax, az, bx, bz) < 4.6) return true;
    const list = queryColliders(x - 0.3, z - 0.3, x + 0.3, z + 0.3, _qc); for (const c of list) if (c.kind === 'box' && x > c.x0 - 0.3 && x < c.x1 + 0.3 && z > c.z0 - 0.3 && z < c.z1 + 0.3) return true;
    for (const p of POIS) if (p.theme === 'city' || p.theme === 'stadium' || p.theme === 'airport') { if (Math.hypot(x - p.x, z - p.z) < p.r * 0.85) return true; }
    return false;
  },
  place(l, slot, gi, gj) {
    const h1 = coverHash(gi, gj, l.seed), h2 = coverHash(gj, gi, l.seed + 11), x = (gi + (h1 & 1023) / 1023) * l.cell, z = (gj + ((h1 >>> 10) & 1023) / 1023) * l.cell, m = l.m;
    let ok = ((h1 >>> 20) & 1023) / 1023 < l.prob;
    if (ok) {
      const hab = this.habitat(x, z);
      if (l.hab === 'shore') ok = hab === 6 || (hab === 1 && H(x, z) < 1.0);
      else if (l.hab === 'sand') ok = hab === 1 && H(x, z) > 0.8;
      else if (l.hab === 'land') ok = hab === 1 || hab === 2 || hab === 4;
      else if (l.hab === 'leaves') ok = hab === 7;
      else if (l.hab === 'forest') ok = hab === 2 && inZone(ZONES.forest, x, z) > 0.3;
      else if (l.hab === 'open') ok = hab === 2 && inZone(ZONES.forest, x, z) < 0.5;
      else ok = hab === 2;
      if (ok && l.patch) ok = vnoise(x * l.patch * 10 + l.seed, z * l.patch * 10 - l.seed) > 0.05;
      if (ok && this.blocked(x, z)) ok = false;
    }
    if (!ok) { m.setMatrixAt(slot, _gm.makeScale(0, 0, 0)); return; }
    const sc = lerp(l.s[0], l.s[1], (h2 & 1023) / 1023);
    _gq.setFromAxisAngle(_ky, ((h2 >>> 10) & 1023) / 1023 * 6.28); _gm.compose(_kp.set(x, H(x, z) - 0.02, z), _gq, _ks.set(sc, sc, sc)); m.setMatrixAt(slot, _gm);
    const c = l.cols[(h2 >>> 20) % l.cols.length], k = 0.88 + ((h2 >>> 24) & 63) / 63 * 0.24; m.setColorAt(slot, _gc.copy(c).multiplyScalar(k));
  },
  update(cam) {
    const ev = MATCH ? MATCH.event : null; if ((GFXQ.q.grass !== this.density || ev !== this.ev) && this.root) { this.ev = ev; this.build(this.root); }
    if (!this.layers.length) return;
    const show = cam.y - H(cam.x, cam.z) < 70; if (show !== this.shown) { this.shown = show; for (const l of this.layers) l.m.visible = show; }
    if (!show) return;
    for (const l of this.layers) {
      const cx = Math.floor(cam.x / l.cell), cz = Math.floor(cam.z / l.cell); if (cx === l.cx && cz === l.cz) continue;
      l.cx = cx; l.cz = cz; const M = l.M, hf = M >> 1, key = l.key; let dirty = false;
      for (let gj = cz - hf; gj < cz - hf + M; gj++) { const sj = ((gj % M) + M) % M; for (let gi = cx - hf; gi < cx - hf + M; gi++) { const slot = sj * M + (((gi % M) + M) % M); if (key[slot * 2] === gi && key[slot * 2 + 1] === gj) continue; key[slot * 2] = gi; key[slot * 2 + 1] = gj; this.place(l, slot, gi, gj); dirty = true; } }
      if (dirty) { l.m.instanceMatrix.needsUpdate = true; if (l.m.instanceColor) l.m.instanceColor.needsUpdate = true; }
    }
  },
};
