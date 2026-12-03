/* =====================================================================
   JERUSALEM AT NIGHT — the 3-D city (browser side)
   three.js r170 (MIT). Characters: Universal Base Characters and Universal Animation Library by Quaternius (CC0).
   Sky: kloofendal_48d_partly_cloudy_puresky by Poly Haven (CC0), turned to night.
   The engine (FB.Game, world mixin) owns the rules; this file only draws the
   city, moves your own feet, and tells the engine what you did.
   ===================================================================== */
const World3D = (() => {
  const J = FB.JERUSALEM, WD = FB.WORLD, ROBES = FB.ROBE_NAMES;
  let T = null, R = null, built = null, on = false, raf = 0;
  const mobile = () => matchMedia('(pointer: coarse)').matches || innerWidth < 760;
  const b64 = s => { const bin = atob(s), u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); return u.buffer; };
  const hashS = s => { let h = 2166136261 >>> 0; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; } return h; };
  const lerpA = (a, b, k) => { let d = b - a; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2; return a + d * k; };
  const taskOf = id => J.tasks.find(t => t.id === id);

  /* ---------- procedural textures (no image files) ---------- */
  function canvasTex(w, h, draw, rep) {
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    draw(c.getContext('2d'), w, h);
    const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4;
    if (rep) { t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(rep[0], rep[1]); }
    return t;
  }
  let seed = 11; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const paving = () => canvasTex(512, 512, (g, w, h) => {
    g.fillStyle = '#5a4c3c'; g.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 32) for (let x = -((y / 32) % 2) * 24; x < w; x += 48) {
      const v = 70 + rnd() * 40 | 0; g.fillStyle = `rgb(${v + 18},${v + 6},${v - 10})`;
      g.fillRect(x + 2, y + 2, 44, 28);
      g.fillStyle = 'rgba(0,0,0,.18)'; g.fillRect(x + 2, y + 26, 44, 4);
    }
    for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(0,0,0,${rnd() * 0.12})`; g.fillRect(rnd() * w, rnd() * h, 2 + rnd() * 6, 2 + rnd() * 6); }
  }, [36, 32]);
  const plaster = () => canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = '#d9c7a6'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 260; i++) { g.fillStyle = `rgba(${90 + rnd() * 60 | 0},${70 + rnd() * 40 | 0},${40 + rnd() * 30 | 0},${0.05 + rnd() * 0.08})`; g.beginPath(); g.ellipse(rnd() * w, rnd() * h, 4 + rnd() * 30, 3 + rnd() * 16, rnd() * 3, 0, 7); g.fill(); }
    for (let y = 0; y < h; y += 24) { g.fillStyle = 'rgba(0,0,0,.05)'; g.fillRect(0, y, w, 2); }
  });
  const blocks = () => canvasTex(512, 256, (g, w, h) => {
    g.fillStyle = '#c9b48d'; g.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 32) for (let x = -((y / 32) % 2) * 40; x < w; x += 80) {
      const v = 175 + rnd() * 35 | 0; g.fillStyle = `rgb(${v},${v - 18},${v - 48})`; g.fillRect(x + 2, y + 2, 76, 28);
      g.strokeStyle = 'rgba(80,60,30,.35)'; g.lineWidth = 2; g.strokeRect(x + 5, y + 5, 70, 22);
    }
  }, [8, 3]);
  const stripes = (a, b) => canvasTex(64, 64, (g) => { for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? a : b; g.fillRect(i * 8, 0, 8, 64); } });
  const glowTex = () => canvasTex(128, 128, (g, w) => { const r = g.createRadialGradient(64, 64, 0, 64, 64, 64); r.addColorStop(0, 'rgba(255,235,190,1)'); r.addColorStop(0.25, 'rgba(255,170,80,.55)'); r.addColorStop(1, 'rgba(255,120,40,0)'); g.fillStyle = r; g.fillRect(0, 0, w, w); });

  /* ---------- the city ---------- */
  function buildCity(S, lite) {
    const M = {
      ground: new T.MeshStandardMaterial({ map: paving(), roughness: 0.95, color: 0x8a7a66 }),
      plaster: new T.MeshStandardMaterial({ map: plaster(), roughness: 0.92 }),
      roof: new T.MeshStandardMaterial({ color: 0x6b5a45, roughness: 1 }),
      stone: new T.MeshStandardMaterial({ map: blocks(), roughness: 0.9 }),
      wood: new T.MeshStandardMaterial({ color: 0x4a3322, roughness: 0.9 }),
      dark: new T.MeshStandardMaterial({ color: 0x120c08, roughness: 1 }),
      window: new T.MeshStandardMaterial({ color: 0x2a1a0c, emissive: 0xffa04a, emissiveIntensity: 1.6 }),
      shut: new T.MeshStandardMaterial({ color: 0x2b2017, roughness: 1 }),
      water: new T.MeshStandardMaterial({ color: 0x0c1a2c, metalness: 0.7, roughness: 0.12 }),
      flame: new T.SpriteMaterial({ map: glowTex(), color: 0xffd9a0, blending: T.AdditiveBlending, depthWrite: false, transparent: true }),
      cloth1: new T.MeshStandardMaterial({ map: stripes('#7a2e2a', '#d9c7a6'), roughness: 1, side: T.DoubleSide }),
      cloth2: new T.MeshStandardMaterial({ map: stripes('#2f3b6a', '#cbb88f'), roughness: 1, side: T.DoubleSide }),
      leaf: new T.MeshStandardMaterial({ color: 0x2d3a26, roughness: 1, flatShading: true }),
    };
    const box = new T.BoxGeometry(1, 1, 1);
    const ground = new T.Mesh(new T.PlaneGeometry(190, 170), M.ground);
    ground.rotation.x = -Math.PI / 2; ground.position.set(0, 0, -3); ground.receiveShadow = true; S.add(ground);
    /* houses: one instanced mesh, plus parapets */
    const hs = J.houses;
    const hm = new T.InstancedMesh(box, M.plaster, hs.length), pm = new T.InstancedMesh(box, M.roof, hs.length);
    const m4 = new T.Matrix4(), col = new T.Color();
    hs.forEach((b, i) => {
      const w = b.x1 - b.x0, d = b.z1 - b.z0;
      m4.compose(new T.Vector3((b.x0 + b.x1) / 2, b.h / 2, (b.z0 + b.z1) / 2), new T.Quaternion(), new T.Vector3(w, b.h, d)); hm.setMatrixAt(i, m4);
      col.setHSL(0.09 + b.roof * 0.03, 0.25 + b.roof * 0.15, 0.55 + b.roof * 0.2); hm.setColorAt(i, col);
      m4.compose(new T.Vector3((b.x0 + b.x1) / 2, b.h + 0.18, (b.z0 + b.z1) / 2), new T.Quaternion(), new T.Vector3(w + 0.25, 0.36, d + 0.25)); pm.setMatrixAt(i, m4);
    });
    hm.castShadow = hm.receiveShadow = true; pm.castShadow = true; S.add(hm, pm);
    /* doors and windows on the faces that look onto a street */
    const wins = [], shuts = [], doors = [];
    hs.forEach((b, i) => {
      const cx = (b.x0 + b.x1) / 2, cz = (b.z0 + b.z1) / 2;
      for (const [nx, nz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const fx = nx ? (nx > 0 ? b.x1 : b.x0) : cx, fz = nz ? (nz > 0 ? b.z1 : b.z0) : cz;
        if (!J.walk.some(r => fx + nx * 1.2 > r.x0 && fx + nx * 1.2 < r.x1 && fz + nz * 1.2 > r.z0 && fz + nz * 1.2 < r.z1)) continue;
        const span = nx ? b.z1 - b.z0 : b.x1 - b.x0, rot = Math.atan2(nx, nz);
        if (span > 2.5) doors.push({ x: fx + nx * 0.02, z: fz + nz * 0.02, rot, off: (hashS(i + 'd') % 3 - 1) * span * 0.2 });
        if (b.h > 4.2) for (const k of span > 4 ? [-0.28, 0.28] : [0]) (((hashS(i + 'w' + k) % 10) < (b.lit ? 6 : 1)) ? wins : shuts).push({ x: fx + nx * 0.03, z: fz + nz * 0.03, y: b.h - 1.5, rot, off: k * span });
      }
    });
    const place = (list, geo, mat, cast) => {
      const im = new T.InstancedMesh(geo, mat, Math.max(1, list.length)); im.count = list.length;
      list.forEach((o, i) => { const q = new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 1, 0), o.rot); const side = new T.Vector3(Math.cos(o.rot), 0, -Math.sin(o.rot)).multiplyScalar(o.off || 0); m4.compose(new T.Vector3(o.x + side.x, o.y || 1.05, o.z + side.z), q, new T.Vector3(1, 1, 1)); im.setMatrixAt(i, m4); });
      if (cast) im.castShadow = true; S.add(im); return im;
    };
    place(doors, new T.PlaneGeometry(1.1, 2.1), M.dark);
    const winMesh = place(wins, new T.PlaneGeometry(0.7, 0.9), M.window);
    place(shuts, new T.PlaneGeometry(0.7, 0.9), M.shut);
    const add = (geo, mat, x, y, z, o = {}) => { const m = new T.Mesh(geo, mat); m.position.set(x, y, z); if (o.ry) m.rotation.y = o.ry; if (o.s) m.scale.set(...o.s); m.castShadow = o.cast !== false; m.receiveShadow = true; S.add(m); return m; };
    const boxAt = (b, mat, y0 = 0) => add(box, mat, (b.x0 + b.x1) / 2, y0 + b.h / 2, (b.z0 + b.z1) / 2, { s: [b.x1 - b.x0, b.h, b.z1 - b.z0] });
    const lamps = [], fires = [];
    const flame = (x, y, z, s = 1.2, light = 0, color = 0xffa250) => {
      const sp = new T.Sprite(M.flame.clone()); sp.position.set(x, y, z); sp.scale.set(s, s, s); S.add(sp);
      let pl = null;
      if (light) { pl = new T.PointLight(color, light, 16, 1.6); pl.position.set(x, y, z); S.add(pl); }
      const f = { sp, pl, base: light, s, ph: hashS(x + ',' + z) % 100 }; fires.push(f); return f;
    };
    const lampPost = (x, z, light) => { add(new T.CylinderGeometry(0.06, 0.08, 2.6, 6), M.wood, x, 1.3, z); add(new T.CylinderGeometry(0.16, 0.1, 0.16, 8), M.dark, x, 2.66, z); lamps.push(flame(x, 2.85, z, 1.1, light)); };
    for (const l of J.landmarks) {
      if (l.kind === 'upperRoom') {
        boxAt(l, M.plaster); boxAt({ ...l, x0: l.x0 - 0.15, x1: l.x1 + 0.15, z0: l.z0 - 0.15, z1: l.z1 + 0.15, h: 0.4 }, M.roof, l.h);
        /* the large room upstairs, lit for the supper */
        for (let k = 0; k < 4; k++) add(new T.PlaneGeometry(1.4, 1.5), M.window, l.x0 + 3 + k * 3.4, 6.6, l.z1 + 0.04, { cast: false });
        add(new T.PlaneGeometry(1.5, 2.3), M.dark, l.x0 + 3, 1.15, l.z1 + 0.03, { cast: false });
        for (let k = 0; k < 9; k++) add(box, M.stone, l.x1 - 1.2 - k * 0.55, 0.25 + k * 0.5, l.z1 + 0.7, { s: [0.6, 0.5 + k * 0, 1.2] });
        add(box, M.stone, l.x1 - 6.7, 4.6, l.z1 + 0.7, { s: [1.6, 0.25, 1.2] });
      } else if (l.kind === 'pharisees') {
        boxAt(l, M.stone); boxAt({ ...l, x0: l.x0 - 0.3, x1: l.x1 + 0.3, z0: l.z0 - 0.3, z1: l.z1 + 0.3, h: 0.6 }, M.roof, l.h);
        for (let k = -3; k <= 3; k++) add(new T.CylinderGeometry(0.28, 0.32, 5.5, 12), M.stone, k * 2.6, 2.75, l.z1 + 1.4);
        add(box, M.stone, 0, 5.75, l.z1 + 1.4, { s: [19, 0.5, 1.2] });
        add(new T.PlaneGeometry(2.2, 3.4), new T.MeshStandardMaterial({ color: 0x2a1408, emissive: 0xff7a2a, emissiveIntensity: 0.35 }), 0, 1.7, l.z1 + 0.04, { cast: false });
        for (const x of [-6, 6]) { add(new T.CylinderGeometry(0.35, 0.22, 1.1, 10), M.dark, x, 0.55, -40); fires.push(flame(x, 1.4, -40, 2.2, lite ? 0 : 18, 0xff6a2a)); }
      } else if (l.kind === 'temple') {
        boxAt(l, M.stone);
        add(new T.PlaneGeometry(5, 7.5), M.dark, l.x0 - 0.04, 3.75, 0, { ry: -Math.PI / 2, cast: false });
        for (let k = 0; k < 4; k++) add(box, M.stone, l.x0 - 1 - k * 0.8, 0.12 + k * 0.12, 0, { s: [0.8, 0.25 + k * 0.24, 9] });
        add(box, new T.MeshStandardMaterial({ map: blocks(), color: 0xe8dcc0, roughness: 0.8 }), 76, 16, 0, { s: [18, 32, 22] });
        add(new T.PlaneGeometry(10, 3), new T.MeshStandardMaterial({ color: 0x3a2a10, emissive: 0xffc070, emissiveIntensity: 0.5 }), 66.95, 26, 0, { ry: -Math.PI / 2, cast: false });
        for (const z of [-5, 5]) { add(new T.CylinderGeometry(0.08, 0.1, 3, 6), M.wood, l.x0 - 0.5, 1.5, z); fires.push(flame(l.x0 - 0.5, 3.2, z, 1.6, lite ? 0 : 20)); }
      } else if (l.kind === 'pool') {
        add(new T.PlaneGeometry(l.x1 - l.x0, l.z1 - l.z0), M.water, (l.x0 + l.x1) / 2, 0.06, (l.z0 + l.z1) / 2, { cast: false }).rotation.x = -Math.PI / 2;
        boxAt({ ...l, x0: l.x0 - 0.5, x1: l.x1 + 0.5, z0: l.z0 - 0.5, z1: l.z0, h: 0.45 }, M.stone); boxAt({ ...l, x0: l.x0 - 0.5, x1: l.x1 + 0.5, z0: l.z1, z1: l.z1 + 0.5, h: 0.45 }, M.stone);
        boxAt({ ...l, x0: l.x0 - 0.5, x1: l.x0, h: 0.45 }, M.stone); boxAt({ ...l, x0: l.x1, x1: l.x1 + 0.5, h: 0.45 }, M.stone);
        for (let k = 0; k < 6; k++) for (const z of [l.z0 - 2.2, l.z1 + 2.2]) add(new T.CylinderGeometry(0.22, 0.25, 4.2, 10), M.stone, l.x0 - 2 + k * 3.2, 2.1, z);
      } else if (l.kind === 'well') {
        add(new T.CylinderGeometry(1.1, 1.2, 1.0, 16, 1, true), M.stone, 5.2, 0.5, -5, { s: [1, 1, 1] }).material = M.stone;
        add(new T.CircleGeometry(1.0, 16), M.water, 5.2, 0.7, -5, { cast: false }).rotation.x = -Math.PI / 2;
        for (const x of [4.2, 6.2]) add(box, M.wood, x, 1.4, -5, { s: [0.12, 1.8, 0.12] });
        add(box, M.wood, 5.2, 2.3, -5, { s: [2.2, 0.12, 0.12] });
      } else if (l.kind === 'stall') {
        boxAt({ ...l, h: 0.95 }, M.wood);
        const c = add(box, (l.x0 > 0 ? M.cloth1 : M.cloth2), (l.x0 + l.x1) / 2, 2.4, (l.z0 + l.z1) / 2, { s: [l.x1 - l.x0 + 0.6, 0.06, l.z1 - l.z0 + 1.2] }); c.rotation.x = 0.12;
        for (const [x, z] of [[l.x0, l.z0], [l.x1, l.z0], [l.x0, l.z1], [l.x1, l.z1]]) add(box, M.wood, x, 1.2, z, { s: [0.1, 2.4, 0.1] });
        for (let k = 0; k < 4; k++) add(new T.SphereGeometry(0.22, 8, 6), new T.MeshStandardMaterial({ color: [0x7a5a2a, 0x5a2a3a, 0x8a6a3a, 0x3a4a2a][k], roughness: 1 }), l.x0 + 0.5 + k * 0.8, 1.1, (l.z0 + l.z1) / 2, { s: [1, 1.3, 1] });
      } else if (l.kind === 'courtWall') boxAt(l, M.stone);
    }
    /* lamp posts at the places where tasks are, and along the streets */
    const lightAt = lite ? new Set(['UR', 'MK', 'SL', 'TP']) : null;
    [[-44, 1.8], [-36, 3.4], [-22, -2.6], [-11, 2], [11, -2.6], [22, 2.6], [36, -2.6], [-29, -12], [-24, -29], [-3, -24], [3, 12], [-2.4, 24], [10, 28], [24, 27.5], [26, 9], [-9, 46], [12, 46], [40, 9], [40, -9]].forEach(([x, z], i) => lampPost(x, z, (lite ? i % 4 === 0 : i % 2 === 0) ? 14 : 0));
    void lightAt;
    /* olive trees and date palms */
    const tree = (x, z, s = 1) => { add(new T.CylinderGeometry(0.12 * s, 0.2 * s, 2.2 * s, 6), M.wood, x, 1.1 * s, z); add(new T.IcosahedronGeometry(1.4 * s, 0), M.leaf, x, 2.7 * s, z, { s: [1.2, 0.8, 1.1] }); };
    [[-54, 11], [-39, 11.5], [-11, 46], [13, 35], [41, 11.5], [41, -11.5], [-12, -8.6]].forEach(([x, z]) => tree(x, z, 0.9));
    /* jars and baskets */
    const jar = new T.LatheGeometry([[0, 0], [0.18, 0.05], [0.24, 0.3], [0.2, 0.55], [0.09, 0.66], [0.11, 0.72]].map(([a, b]) => new T.Vector2(a, b)), 10);
    const clay = new T.MeshStandardMaterial({ color: 0x8a4e2e, roughness: 0.9 });
    for (const t of J.tasks) add(jar, clay, t.x + 0.9, 0, t.z - 0.6);
    /* the hills and the rest of the city, dark against the sky */
    const far = new T.MeshStandardMaterial({ color: 0x18151a, roughness: 1 });
    for (let k = 0; k < 70; k++) {
      const a = (k / 70) * Math.PI * 2, r = 95 + (hashS('f' + k) % 30);
      add(box, far, Math.cos(a) * r, 4, Math.sin(a) * r - 3, { s: [8 + (k % 5) * 3, 6 + (hashS('h' + k) % 9), 8], cast: false, ry: a });
    }
    const olives = add(new T.SphereGeometry(60, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), far, 140, -40, 10, { s: [1, 0.55, 1.6], cast: false });
    void olives;
    return { M, lamps, fires, winMesh };
  }

  /* ---------- people ---------- */
  function lookOf(p) {
    const h = hashS(p.name);
    const fem = (typeof FEM !== 'undefined' && FEM.has(p.name)) || ((typeof KNOWN === 'undefined' || !KNOWN.has(p.name)) && h % 4 === 0);
    return { fem, style: (h >>> 12) % 3, beard: !fem && ((h >>> 14) % 4 !== 0), skin: [0xb08060, 0x9a6a48, 0x80563a, 0xc49a74, 0x6e4a32][h % 5], hair: [0x1f1610, 0x2e2016, 0x3b2a1c, 0x4a3a2c, 0x6b6258, 0x151210][(h >>> 9) % 6], cloth: [0xd9cba6, 0x8c6f4a, 0x7a2e2a, 0x3e4e5e, 0xb9a57f, 0x5c4a36, 0x6d6a5e][(h >>> 6) % 7] };
  }
  function dress(A, p) {
    const lk = lookOf(p), robeHex = new T.Color(ROBES[p.robe][1]);
    const src = lk.fem ? A.woman : A.man;
    const root = T.SkeletonUtils.clone(src.scene);
    const bones = {}; let body = null;
    root.traverse(o => {
      if (o.isBone) bones[o.name] = o;
      if (o.isMesh) { o.castShadow = true; o.frustumCulled = false; o.material = o.material.clone(); if (/Superhero/i.test(o.material.name)) { o.material.color.set(lk.skin).multiplyScalar(1.6); body = o; } }
    });
    /* every body moves with the Universal Animation Library clips; the clothes are fitted on the first idle frame */
    const mixer = new T.AnimationMixer(root), clips = A.clips[lk.fem ? 'woman' : 'man'], acts = {};
    for (const k in clips) { acts[k] = mixer.clipAction(clips[k]); acts[k].enabled = true; }
    acts.idle.play(); mixer.update(0); root.updateMatrixWorld(true);
    const wp = n => bones[n].getWorldPosition(new T.Vector3());
    const robeM = new T.MeshStandardMaterial({ color: robeHex, roughness: 0.95, side: T.DoubleSide });
    const trimM = new T.MeshStandardMaterial({ color: lk.cloth, roughness: 0.95, side: T.DoubleSide });
    /* the tunic and mantle */
    const prof = [[0.06, 1.56], [0.15, 1.5], [0.25, 1.44], [0.23, 1.28], [0.2, 1.08], [0.21, 0.98], [0.24, 0.8], [0.29, 0.4], [0.34, 0.06]].map(([r, y]) => new T.Vector2(r, y));
    /* the robe is skinned: the hem follows the thighs, the chest follows the spine, so the clips never push legs or shoulders through it */
    const pel = wp('pelvis'), fine = [];
    for (let i = 0; i < prof.length - 1; i++) for (let k = 0; k < 3; k++) fine.push(prof[i].clone().lerp(prof[i + 1], k / 3));
    fine.push(prof[prof.length - 1]);
    const rg = new T.LatheGeometry(fine, 20); rg.scale(1.25, 1, 0.92); rg.translate(pel.x, 0, pel.z);
    const hipY = pel.y, chestY = wp('spine_03').y, sideL = Math.sign(wp('thigh_l').x - pel.x) || 1;
    const pos = rg.attributes.position, sI = [], sW = [];
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i) - pel.x, y = pos.getY(i);
      const leg = Math.min(0.92, Math.max(0, (hipY + 0.06 - y) / 0.32)), up = Math.min(1, Math.max(0, (y - hipY - 0.12) / Math.max(0.1, chestY - hipY - 0.12)));
      const l = Math.min(1, Math.max(0, 0.5 + sideL * x / 0.22));
      sI.push(0, 1, 2, 3); sW.push((1 - leg) * (1 - up), (1 - leg) * up, leg * l, leg * (1 - l));
    }
    rg.setAttribute('skinIndex', new T.Uint16BufferAttribute(sI, 4)); rg.setAttribute('skinWeight', new T.Float32BufferAttribute(sW, 4));
    const robe = new T.SkinnedMesh(rg, robeM); robe.castShadow = true; robe.frustumCulled = false;
    root.add(robe); robe.updateMatrixWorld(true);
    robe.bind(new T.Skeleton([bones.pelvis, bones.spine_03, bones.thigh_l, bones.thigh_r]), robe.matrixWorld);
    const belt = new T.Mesh(new T.TorusGeometry(0.205, 0.018, 6, 18), new T.MeshStandardMaterial({ color: new T.Color(lk.cloth).multiplyScalar(0.55), roughness: 1 })); belt.rotation.x = Math.PI / 2; belt.scale.set(1.25, 0.92, 1); belt.position.set(pel.x, 1.0, pel.z); root.add(belt); bones.pelvis.attach(belt);
    /* sleeves follow the arm bones */
    for (const s of ['l', 'r']) for (const [a, b, r0, r1] of [['upperarm_' + s, 'lowerarm_' + s, 0.085, 0.08], ['lowerarm_' + s, 'hand_' + s, 0.075, 0.1]]) {
      const pa = wp(a), pb = wp(b), len = pa.distanceTo(pb);
      const sl = new T.Mesh(new T.CylinderGeometry(r0, r1, len * (b.startsWith('hand') ? 0.85 : 1.05), 10, 1, true), robeM); sl.castShadow = true;
      sl.position.copy(pa).lerp(pb, b.startsWith('hand') ? 0.42 : 0.5);
      sl.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), pb.clone().sub(pa).normalize());
      root.add(sl); bones[a].attach(sl);
    }
    /* head cloth for women and some men, hair and beards otherwise */
    const head = wp('Head');
    const covered = lk.fem || lk.style === 0 || p.role === 'jesus' && false;
    if (covered) {
      const hood = new T.Mesh(new T.SphereGeometry(0.14, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.62), trimM);
      hood.scale.set(1.05, 1.15, 1.12); hood.position.set(head.x, head.y + 0.1, head.z - 0.015); hood.castShadow = true;
      const drape = new T.Mesh(new T.CylinderGeometry(0.15, 0.22, 0.36, 14, 1, true, Math.PI * 0.55, Math.PI * 0.9), trimM);
      drape.position.set(head.x, head.y - 0.03, head.z - 0.03); drape.rotation.y = Math.PI;
      root.add(hood, drape); bones.Head.attach(hood); bones.Head.attach(drape);
    }
    const hairs = [];
    if (!covered) hairs.push(lk.style === 1 ? A.hair_simpleparted : A.hair_long);
    else if (lk.fem) hairs.push(A.hair_long);
    if (lk.beard) hairs.push(A.hair_beard);
    for (const hg of hairs) {
      if (!hg) continue;
      const hs = T.SkeletonUtils.clone(hg.scene); let hm = null;
      hs.traverse(o => { if (o.isSkinnedMesh) hm = o; });
      if (!hm || !body) continue;
      const sk = new T.Skeleton(hm.skeleton.bones.map(b => bones[b.name] || b), hm.skeleton.boneInverses);
      hm.material = hm.material.clone(); hm.material.color.set(lk.hair).multiplyScalar(2.2); hm.castShadow = true; hm.frustumCulled = false;
      body.parent.add(hm); hm.position.copy(body.position); hm.quaternion.copy(body.quaternion); hm.scale.copy(body.scale);
      hm.bind(sk, body.bindMatrix);
    }
    const g = new T.Group(); g.add(root);
    mixer.setTime((hashS(p.name) % 100) / 40);
    return { g, bones, mixer, acts, cur: 'idle', x: 0, z: 0, a: 0, v: 0 };
  }
  /* which clip a task plays: reach down for water, goods and work at a table; a hand to a lamp or a door; words for the scribes and the alms */
  const WORK_CLIP = { well: 'pickup', basin: 'pickup', net: 'pickup', siloam: 'pickup', lamb: 'pickup', figs: 'pickup', oil: 'pickup', bread: 'pickup', potter: 'pickup', scroll: 'talk', alms: 'talk' };
  const workClip = w => !w ? null : w === true ? 'interact' : WORK_CLIP[w] || 'interact';
  /* idle, talk, walk or jog by speed, or the task's clip; crossfade between them */
  function animate(C, dt, v, work, talk) {
    C.v += (v - C.v) * Math.min(1, dt * 6);
    const want = work ? workClip(work) : C.v > 2.6 ? 'jog' : C.v > 0.35 ? 'walk' : talk ? 'talk' : 'idle';
    if (want !== C.cur) {
      const from = C.acts[C.cur], to = C.acts[want];
      to.reset(); to.setEffectiveWeight(1); to.play(); from.crossFadeTo(to, want === 'idle' || C.cur === 'idle' ? 0.3 : 0.2, false);
      C.cur = want;
    }
    if (want === 'walk') C.acts.walk.timeScale = Math.max(0.6, Math.min(1.9, C.v / 1.6));
    else if (want === 'jog') C.acts.jog.timeScale = Math.max(0.75, Math.min(1.35, C.v / 3.6));
    C.mixer.update(dt);
  }

  /* ---------- assets ---------- */
  async function loadAssets() {
    const L = new T.GLTFLoader(), A = {}, src = window.WORLD_ASSETS;
    await Promise.all(Object.keys(src.glb).map(k => new Promise((res, rej) => L.parse(b64(src.glb[k]), '', g => { A[k] = g; res(); }, rej))));
    /* the clips were made on the library's mannequin: shift the hip track to each body's own hip height */
    A.clips = {};
    for (const body of ['man', 'woman']) {
      let hip = null, hip0 = null; A[body].scene.traverse(o => { if (o.isBone && o.name === 'pelvis') hip = o.position; });
      A.anims.scene.traverse(o => { if (o.name === 'pelvis') hip0 = o.position; });
      A.clips[body] = {};
      for (const c of A.anims.animations) {
        const k = c.clone();
        for (const t of k.tracks) if (t.name === 'pelvis.position' && hip && hip0) for (let i = 0; i < t.values.length; i += 3) { t.values[i] += hip.x - hip0.x; t.values[i + 1] += hip.y - hip0.y; t.values[i + 2] += hip.z - hip0.z; }
        A.clips[body][c.name] = k;
      }
    }
    A.sky = await new Promise(res => new T.TextureLoader().load('data:image/jpeg;base64,' + src.sky, t => { t.mapping = T.EquirectangularReflectionMapping; t.colorSpace = T.SRGBColorSpace; res(t); }));
    return A;
  }

  /* ---------- build once, reuse every round ---------- */
  async function build() {
    T = window.THREE;
    const lite = mobile();
    const canvas = document.getElementById('worldCanvas');
    const ren = new T.WebGLRenderer({ canvas, antialias: !lite, powerPreference: 'high-performance' });
    ren.setPixelRatio(Math.min(devicePixelRatio || 1, lite ? 1.25 : 1.75));
    ren.outputColorSpace = T.SRGBColorSpace; ren.toneMapping = T.ACESFilmicToneMapping; ren.toneMappingExposure = 1.6;
    ren.shadowMap.enabled = !lite; ren.shadowMap.type = T.PCFSoftShadowMap;
    const S = new T.Scene();
    const A = await loadAssets();
    S.background = A.sky; S.backgroundIntensity = 1;
    S.fog = new T.FogExp2(0x0b0d1a, 0.012);
    const hemi = new T.HemisphereLight(0x5a6aa8, 0x2a1e12, 1.5); S.add(hemi);
    /* the moon, where the sun was in the original sky */
    const lat = (0.5 - 0.2334) * Math.PI, lon = (0.5952 - 0.5) * Math.PI * 2;
    const md = new T.Vector3(Math.cos(lon) * Math.cos(lat), Math.sin(lat), Math.sin(lon) * Math.cos(lat)).normalize();
    const moon = new T.DirectionalLight(0xaabbff, 2.2); moon.castShadow = !lite;
    moon.shadow.mapSize.set(2048, 2048); Object.assign(moon.shadow.camera, { left: -30, right: 30, top: 30, bottom: -30, near: 1, far: 140 }); moon.shadow.bias = -0.0006; moon.shadow.normalBias = 0.03;
    S.add(moon, moon.target);
    const city = buildCity(S, lite);
    const cam = new T.PerspectiveCamera(58, 1, 0.1, 400);
    /* your own lamp; Jesus carries a whiter, wider light */
    const carry = new T.PointLight(0xffc58a, 6, 9, 1.4); S.add(carry);
    /* task markers */
    const ringG = new T.RingGeometry(0.75, 1.0, 32), beamG = new T.CylinderGeometry(0.06, 0.4, 7, 12, 1, true);
    const markM = new T.MeshBasicMaterial({ color: 0xf2c56a, transparent: true, opacity: 0.55, side: T.DoubleSide, depthWrite: false, blending: T.AdditiveBlending });
    const beamM = new T.MeshBasicMaterial({ color: 0xf2c56a, transparent: true, opacity: 0.07, side: T.DoubleSide, depthWrite: false, blending: T.AdditiveBlending });
    const marks = {};
    for (const t of J.tasks) {
      const ring = new T.Mesh(ringG, markM); ring.rotation.x = -Math.PI / 2; ring.position.set(t.x, 0.04, t.z);
      const beam = new T.Mesh(beamG, beamM); beam.position.set(t.x, 3.5, t.z);
      const g = new T.Group(); g.add(ring, beam); g.visible = false; S.add(g); marks[t.id] = g;
    }
    const doorMark = new T.Group(); { const ring = new T.Mesh(ringG, new T.MeshBasicMaterial({ color: 0xe0503a, transparent: true, opacity: 0.7, side: T.DoubleSide, depthWrite: false, blending: T.AdditiveBlending })); ring.rotation.x = -Math.PI / 2; ring.position.set(J.door.x, 0.04, J.door.z + 0.8); doorMark.add(ring); doorMark.visible = false; S.add(doorMark); }
    const cart = new T.Group();
    { const wood = city.M.wood; const bed = new T.Mesh(new T.BoxGeometry(2.6, 0.5, 1.4), wood); bed.position.y = 0.9; bed.castShadow = true; cart.add(bed);
      for (const sx of [-0.8, 0.8]) { const wh = new T.Mesh(new T.CylinderGeometry(0.55, 0.55, 0.12, 14), wood); wh.rotation.x = Math.PI / 2; wh.position.set(sx, 0.55, 0.75); cart.add(wh); const w2 = wh.clone(); w2.position.z = -0.75; cart.add(w2); }
      const load = new T.Mesh(new T.BoxGeometry(2.2, 0.7, 1.1), new T.MeshStandardMaterial({ color: 0x6b5a3a, roughness: 1 })); load.position.y = 1.5; cart.add(load); cart.visible = false; S.add(cart); }
    built = { ren, S, A, cam, moon, md, hemi, city, carry, marks, doorMark, cart, lite, people: {} };
    addEventListener('resize', resize); resize();
  }
  function resize() { if (!built) return; const c = built.ren.domElement, w = c.clientWidth || innerWidth, h = c.clientHeight || innerHeight; built.ren.setSize(w, h, false); built.cam.aspect = w / h; built.cam.updateProjectionMatrix(); }

  /* ---------- the HUD ---------- */
  const $w = s => document.querySelector('#world ' + s);
  function hudTasks() {
    const W = game.W; if (!W || !me) return;
    const mine = W.tasks[me.id] || [];
    const isJ = me.role === 'judas';
    $w('#wTasks').innerHTML = `<h4>${isJ ? 'Your tasks <span class="w-fake">(only for show)</span>' : 'Your tasks'}</h4>` + mine.map(t => { const s = taskOf(t.id); return `<div class="w-task${t.done ? ' done' : ''}"><span>${t.done ? '✓' : '○'}</span>${esc(s.name)}<small>${esc(s.place)}</small></div>`; }).join('')
      + (isJ ? `<div class="w-task${W.visited ? ' done' : ''} w-red"><span>${W.visited ? '✓' : '○'}</span>Slip into the house of the Pharisees<small>only you can see this</small></div>` : '');
    const pct = Math.min(100, Math.round(W.work / Math.max(1, W.target) * 100));
    $w('#wWorkFill').style.width = pct + '%'; $w('#wWorkTxt').textContent = W.rewarded ? 'The faithful work is done' : `Faithful work ${W.work} / ${W.target}`;
  }
  function toast(text, tone) {
    const el = document.createElement('div'); el.className = 'w-toast' + (tone ? ' ' + tone : ''); el.textContent = text;
    $w('#wToasts').appendChild(el); setTimeout(() => el.classList.add('out'), 5200); setTimeout(() => el.remove(), 6000);
    if (typeof announce === 'function') announce(text);
  }
  function hudSabotage() {
    const box = $w('#wSab'); if (!me || me.role !== 'judas' || me.out) { box.classList.add('hidden'); return; }
    box.classList.remove('hidden');
    const el = game.phaseElapsed, c = game.W.cool;
    for (const [k, id] of [['dark', '#wsDark'], ['block', '#wsBlock'], ['spill', '#wsSpill']]) {
      const left = Math.max(0, Math.ceil((c[k] - el) / 1000)), b = $w(id);
      b.disabled = left > 0; b.querySelector('small').textContent = left > 0 ? `ready in ${left}s` : 'ready';
    }
  }
  function drawMap() {
    const cv = $w('#wMap'), g = cv.getContext('2d'), Wd = cv.width, H = cv.height, B = J.bounds;
    const sx = x => (x - B.x0) / (B.x1 - B.x0) * Wd, sz = z => (z - B.z0) / (B.z1 - B.z0) * H;
    g.clearRect(0, 0, Wd, H); g.fillStyle = 'rgba(10,8,6,.82)'; g.fillRect(0, 0, Wd, H);
    g.fillStyle = 'rgba(201,150,58,.22)'; for (const r of J.walk) g.fillRect(sx(r.x0), sz(r.z0), sx(r.x1) - sx(r.x0), sz(r.z1) - sz(r.z0));
    g.fillStyle = 'rgba(232,223,200,.35)'; for (const l of J.landmarks) if (!/stall|well|courtWall/.test(l.kind)) g.fillRect(sx(l.x0), sz(l.z0), Math.max(2, sx(l.x1) - sx(l.x0)), Math.max(2, sz(l.z1) - sz(l.z0)));
    if (game.W.block) { const b = game.W.block; g.fillStyle = '#e0503a'; g.fillRect(sx(b.x0) - 1, sz(b.z0) - 1, sx(b.x1) - sx(b.x0) + 2, sz(b.z1) - sz(b.z0) + 2); }
    for (const t of game.W.tasks[me.id] || []) if (!t.done) { const s = taskOf(t.id); g.fillStyle = '#F2C56A'; g.beginPath(); g.arc(sx(s.x), sz(s.z), 3, 0, 7); g.fill(); }
    if (me.role === 'judas' && !game.W.visited) { g.fillStyle = '#e0503a'; g.beginPath(); g.arc(sx(J.door.x), sz(J.door.z), 3, 0, 7); g.fill(); }
    const p = R.me;
    g.save(); g.translate(sx(p.x), sz(p.z)); g.rotate(-p.a + Math.PI); g.fillStyle = '#fff'; g.beginPath(); g.moveTo(0, -5); g.lineTo(3.5, 4); g.lineTo(-3.5, 4); g.closePath(); g.fill(); g.restore();
  }

  /* ---------- your feet ---------- */
  function collide(x, z, r = 0.34) {
    const list = J.blockers.concat(game.W && game.W.block ? [game.W.block] : []);
    for (let it = 0; it < 2; it++) for (const b of list) {
      const cx = Math.max(b.x0, Math.min(x, b.x1)), cz = Math.max(b.z0, Math.min(z, b.z1));
      const dx = x - cx, dz = z - cz, d = Math.hypot(dx, dz);
      if (d < r) { if (d > 1e-4) { x = cx + dx / d * r; z = cz + dz / d * r; } else { const ex = Math.min(x - b.x0, b.x1 - x), ez = Math.min(z - b.z0, b.z1 - z); if (ex < ez) x = x - b.x0 < b.x1 - x ? b.x0 - r : b.x1 + r; else z = z - b.z0 < b.z1 - z ? b.z0 - r : b.z1 + r; } }
    }
    const B = J.bounds; return [Math.max(B.x0, Math.min(B.x1, x)), Math.max(B.z0, Math.min(B.z1, z))];
  }
  function nearAction() {
    const W = game.W, p = R.me;
    const t = (W.tasks[me.id] || []).find(t => !t.done && Math.hypot(taskOf(t.id).x - p.x, taskOf(t.id).z - p.z) <= WD.reach);
    if (t) { const s = taskOf(t.id); return { kind: 'task', id: t.id, label: s.name, ms: s.ms }; }
    if (me.role === 'judas' && !W.visited && Math.hypot(J.door.x - p.x, J.door.z - p.z) <= WD.reach + 0.8) return { kind: 'visit', label: 'Slip into the house of the Pharisees', ms: WD.doorMs };
    return null;
  }
  function finishAction(a) {
    if (a.kind === 'task') {
      const r = game.worldDoTask(me.id, a.id);
      if (r && r.fake) toast('You stood there as if working. The work did not move. Anyone watching may have noticed.', 'red');
      else if (r) { try { Sound.sfx('chime'); } catch (e) {} }
    } else if (a.kind === 'visit') {
      const r = game.worldPharisees(me.id);
      if (r) toast(r.seen ? `You slipped inside, but ${r.seen === 1 ? 'one person' : r.seen + ' people'} may have seen you.` : 'You slipped inside unseen.', 'red');
    }
    hudTasks();
  }

  /* ---------- the loop ---------- */
  function frame(now) {
    if (!on) return;
    raf = requestAnimationFrame(frame);
    const rdt = Math.min(0.5, (now - (R.last || now)) / 1000), dt = Math.min(0.1, rdt); R.last = now;
    const W = game && game.W; if (!W || game.phase !== 'world') return;
    const { cam, S } = built, p = R.me, K = R.keys;
    /* input → motion relative to the camera */
    let ix = (K.d || K.arrowright ? 1 : 0) - (K.a || K.arrowleft ? 1 : 0), iz = (K.s || K.arrowdown ? 1 : 0) - (K.w || K.arrowup ? 1 : 0);
    if (R.stick) { ix += R.stick.x; iz += R.stick.y; }
    if (K.q) R.yaw += dt * 1.8; if (K.r) R.yaw -= dt * 1.8;
    let mvx = 0, mvz = 0;
    if (Math.hypot(ix, iz) > 0.12) {
      /* W/up goes where the camera looks, S/down back toward it, A/D strafe left and right on screen */
      const m = Math.min(1, Math.hypot(ix, iz)) / Math.hypot(ix, iz), fw = -iz * m, rt = ix * m, fx = Math.sin(R.yaw), fz = Math.cos(R.yaw);
      mvx = fx * fw - fz * rt; mvz = fz * fw + fx * rt; R.goto = null;
    }
    else if (R.goto) { const dx = R.goto.x - p.x, dz = R.goto.z - p.z, d = Math.hypot(dx, dz); if (d < 0.35) R.goto = null; else { mvx = dx / d; mvz = dz / d; } }
    const holding = R.hold && R.act;
    const speed = (K.shift ? 2.2 : 4.3) * (W.darkUntil > game.phaseElapsed ? 0.85 : 1);
    const moving = !holding && Math.hypot(mvx, mvz) > 0.01 && !me.out;
    if (moving) {
      const ox = p.x, oz = p.z;
      [p.x, p.z] = collide(p.x + mvx * speed * dt, p.z + mvz * speed * dt);
      if (R.goto && Math.hypot(p.x - ox, p.z - oz) < speed * dt * 0.2) R.goto = null;
      p.a = lerpA(p.a, Math.atan2(mvx, mvz), Math.min(1, dt * 10));
    }
    if ((R.sent || 0) + 0.1 < now / 1000) { R.sent = now / 1000; game.worldMove(me.id, p.x, p.z, p.a); }
    /* the action you are standing at */
    const a = nearAction();
    if (!a || !R.act || a.kind !== R.act.kind || a.id !== R.act.id) { R.act = a; R.holdT = 0; }
    if (R.act && R.hold) { R.holdT += rdt * 1000; if (R.holdT >= R.act.ms) { const done = R.act; R.act = null; R.holdT = 0; R.hold = false; finishAction(done); } }
    const pr = $w('#wPrompt');
    if (R.act) { pr.classList.remove('hidden'); pr.querySelector('.w-plabel').textContent = R.act.label; pr.querySelector('.w-pfill').style.width = Math.min(100, R.holdT / R.act.ms * 100) + '%'; pr.querySelector('.w-pkey').textContent = mobile() ? 'Hold the hand button' : 'Hold E or Space'; }
    else pr.classList.add('hidden');
    /* people */
    const el = game.phaseElapsed, dark = W.darkUntil > el;
    for (const q of game.players) {
      const C = built.people[q.id]; if (!C) continue;
      if (q.out) { C.g.visible = false; continue; }
      C.g.visible = true;
      let tx, tz, ta, working = null;
      if (q.id === me.id) { tx = p.x; tz = p.z; ta = p.a; working = holding && R.act ? (R.act.kind === 'task' ? R.act.id : true) : null; }
      else { const ps = W.pos[q.id]; if (!ps) continue; tx = ps.x; tz = ps.z; ta = ps.a; const A = W.ai[q.id]; working = A && A.doing ? (A.doing.act === 'task' ? A.doing.tid : true) : null; }
      const ox = C.x, oz = C.z;
      if (q.id === me.id) { C.x = tx; C.z = tz; } else { const k = Math.min(1, dt * 5); C.x += (tx - C.x) * k; C.z += (tz - C.z) * k; if (Math.hypot(tx - C.x, tz - C.z) > 6) { C.x = tx; C.z = tz; } }
      const v = Math.hypot(C.x - ox, C.z - oz) / Math.max(dt, 1e-3);
      if (v > 0.3) ta = Math.atan2(C.x - ox, C.z - oz);
      C.a = lerpA(C.a, ta, Math.min(1, dt * 8));
      C.g.position.x = C.x; C.g.position.z = C.z; C.g.rotation.y = C.a;
      let talk = false;
      if (!working && v < 0.35) for (const o of game.players) { const D = built.people[o.id]; if (o.id !== q.id && !o.out && D && Math.hypot(D.x - C.x, D.z - C.z) < 2.4) { talk = true; break; } }
      animate(C, dt, v, working, talk);
    }
    /* lamps, darkness, fire flicker */
    const lampK = dark ? 0.08 : 1;
    for (const f of built.city.fires) {
      const fl = R.reduced ? 1 : 0.85 + Math.sin(now / 90 + f.ph) * 0.08 + Math.sin(now / 37 + f.ph * 3) * 0.05;
      const isLamp = built.city.lamps.includes(f), k = isLamp ? lampK : 1;
      f.sp.scale.setScalar(f.s * fl * (isLamp && dark ? 0.35 : 1)); f.sp.material.opacity = isLamp && dark ? 0.25 : 1;
      if (f.pl) f.pl.intensity = f.base * fl * k;
    }
    built.city.M.window.emissiveIntensity = dark ? 0.35 : 1.6;
    built.S.fog.density = dark ? 0.035 : 0.012;
    built.hemi.intensity = dark ? 0.6 : 1.5;
    /* markers */
    const mine = W.tasks[me.id] || [];
    for (const id in built.marks) built.marks[id].visible = mine.some(t => t.id === id && !t.done);
    for (const id in built.marks) if (built.marks[id].visible && !R.reduced) built.marks[id].children[0].scale.setScalar(1 + Math.sin(now / 300) * 0.06);
    built.doorMark.visible = me.role === 'judas' && !W.visited;
    built.cart.visible = !!W.block;
    if (W.block) { built.cart.position.set((W.block.x0 + W.block.x1) / 2, 0, (W.block.z0 + W.block.z1) / 2); built.cart.rotation.y = (W.block.x1 - W.block.x0) < (W.block.z1 - W.block.z0) ? Math.PI / 2 : 0; }
    /* carried light */
    const isJesus = me.role === 'jesus';
    built.carry.color.set(isJesus ? 0xf4f6ff : 0xffc58a); built.carry.distance = isJesus ? 16 : 11; built.carry.intensity = (isJesus ? 18 : 9) * (dark ? 1.4 : 1);
    built.carry.position.set(p.x + Math.sin(p.a) * 0.35 - Math.cos(p.a) * 0.3, 1.15, p.z + Math.cos(p.a) * 0.35 + Math.sin(p.a) * 0.3);
    /* camera: behind your shoulder, pulled in when a wall is in the way */
    const dist = R.zoom, h = 1.6 + Math.sin(R.pitch) * dist;
    let cx = p.x - Math.sin(R.yaw) * Math.cos(R.pitch) * dist, cz = p.z - Math.cos(R.yaw) * Math.cos(R.pitch) * dist;
    for (const b of J.solid) { const pad = b.kind === 'stall' ? 0.9 : 0.2; if (!(b.h > 2.5 || b.kind === 'stall') || !FB.segHitsBox(p.x, p.z, cx, cz, b, pad)) continue;
      let lo = 0, hi = 1; for (let i = 0; i < 8; i++) { const m = (lo + hi) / 2; if (FB.segHitsBox(p.x, p.z, p.x + (cx - p.x) * m, p.z + (cz - p.z) * m, b, pad)) hi = m; else lo = m; }
      cx = p.x + (cx - p.x) * lo * 0.92; cz = p.z + (cz - p.z) * lo * 0.92;
    }
    R.cpos.lerp(new T.Vector3(cx, h, cz), Math.min(1, dt * 9)); cam.position.copy(R.cpos);
    cam.lookAt(p.x, 1.45, p.z);
    built.moon.position.set(p.x + built.md.x * 60, built.md.y * 60, p.z + built.md.z * 60); built.moon.target.position.set(p.x, 0, p.z);
    built.ren.render(S, cam);
    /* name tags */
    const v3 = new T.Vector3(), cw = built.ren.domElement.clientWidth, ch = built.ren.domElement.clientHeight;
    for (const q of game.players) {
      const tag = R.tags[q.id], C = built.people[q.id]; if (!tag || !C) continue;
      v3.set(C.x, 2.05, C.z); const d = cam.position.distanceTo(v3); v3.project(cam);
      const vis = !q.out && v3.z < 1 && d < (dark ? 9 : 26) && Math.abs(v3.x) < 1.1 && Math.abs(v3.y) < 1.1;
      tag.style.display = vis ? '' : 'none';
      if (vis) { tag.style.transform = `translate(${(v3.x * 0.5 + 0.5) * cw}px, ${(-v3.y * 0.5 + 0.5) * ch}px) translate(-50%, -100%)`; tag.style.opacity = Math.max(0.25, 1 - d / 30); }
    }
    /* HUD */
    if (!R.hudT || now - R.hudT > 250) {
      R.hudT = now;
      const s = Math.max(0, Math.ceil(game.phaseRemaining / 1000));
      $w('#wTime').textContent = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
      $w('#wDark').classList.toggle('hidden', !dark);
      hudSabotage(); drawMap(); hudTasks();
      $w('#wReturn').classList.toggle('hidden', !game.worldCanEnd(me.id));
      $w('#wPlace').textContent = game.placeNear(p.x, p.z);
    }
  }

  /* ---------- input ---------- */
  function bindInput() {
    const K = R.keys, cv = built.ren.domElement;
    R.onKey = e => {
      if (!on) return;
      const k = e.key.toLowerCase();
      if (['input', 'textarea', 'select'].includes((e.target.tagName || '').toLowerCase())) return;
      if (e.type === 'keydown' && (k === 'e' || k === ' ')) { R.hold = true; R.holdKey = true; e.preventDefault(); }
      if (e.type === 'keyup' && (k === 'e' || k === ' ')) { R.hold = false; R.holdKey = false; R.holdT = 0; }
      if (['w', 'a', 's', 'd', 'q', 'r', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright', 'shift'].includes(k)) { K[k] = e.type === 'keydown'; e.preventDefault(); }
      if (e.type === 'keydown' && k === 'tab') { e.preventDefault(); $w('#wTasks').classList.toggle('collapsed'); }
      if (e.type === 'keydown' && k === 'm') $w('#wMap').classList.toggle('big');
    };
    addEventListener('keydown', R.onKey, true); addEventListener('keyup', R.onKey, true);
    R.onBlur = () => { for (const k in K) K[k] = false; R.hold = false; };
    addEventListener('blur', R.onBlur);
    /* drag to look; a click without dragging walks there */
    let drag = null;
    cv.onpointerdown = e => { drag = { x: e.clientX, y: e.clientY, yaw: R.yaw, pitch: R.pitch, moved: false, id: e.pointerId }; cv.setPointerCapture(e.pointerId); };
    cv.onpointermove = e => { if (!drag || drag.id !== e.pointerId) return; const dx = e.clientX - drag.x, dy = e.clientY - drag.y; if (Math.hypot(dx, dy) > 6) drag.moved = true; if (drag.moved) { R.yaw = drag.yaw - dx * 0.006; R.pitch = Math.max(0.08, Math.min(1.1, drag.pitch + dy * 0.004)); } };
    cv.onpointerup = e => {
      if (!drag) return; const wasDrag = drag.moved; drag = null;
      if (wasDrag) return;
      const r = cv.getBoundingClientRect(), ndc = new T.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
      const ray = new T.Raycaster(); ray.setFromCamera(ndc, built.cam);
      const hit = ray.ray.intersectPlane(new T.Plane(new T.Vector3(0, 1, 0), 0), new T.Vector3());
      if (hit && hit.distanceTo(built.cam.position) < 60) R.goto = { x: hit.x, z: hit.z };
    };
    cv.onwheel = e => { R.zoom = Math.max(2.6, Math.min(9, R.zoom + e.deltaY * 0.004)); e.preventDefault(); };
    /* the touch stick and the hand button */
    const stick = $w('#wStick'), knob = $w('#wKnob');
    let sid = null;
    stick.onpointerdown = e => { sid = e.pointerId; stick.setPointerCapture(sid); stick.onpointermove(e); };
    stick.onpointermove = e => { if (e.pointerId !== sid) return; const r = stick.getBoundingClientRect(); let x = (e.clientX - r.left - r.width / 2) / (r.width / 2), y = (e.clientY - r.top - r.height / 2) / (r.height / 2); const m = Math.hypot(x, y); if (m > 1) { x /= m; y /= m; } R.stick = { x, y }; knob.style.transform = `translate(${x * 34}px, ${y * 34}px)`; };
    stick.onpointerup = stick.onpointercancel = () => { sid = null; R.stick = null; knob.style.transform = ''; };
    const hand = $w('#wHand');
    hand.onpointerdown = e => { e.preventDefault(); R.hold = true; }; hand.onpointerup = hand.onpointerleave = hand.onpointercancel = () => { R.hold = false; R.holdT = 0; };
    $w('#wsDark').onclick = () => { const r = game.worldSabotage(me.id, 'dark'); if (r) toast('You put out the lamps of the lower city. For a while, no one will see far.', 'red'); };
    $w('#wsBlock').onclick = () => { const r = game.worldSabotage(me.id, 'block'); if (r) toast(`You dragged a cart across ${r.where}.`, 'red'); };
    $w('#wsSpill').onclick = () => { const r = game.worldSabotage(me.id, 'spill'); if (r && r.ok) toast(`You undid “${r.task}”.`, 'red'); else if (r) toast(r.why, 'red'); };
    $w('#wReturn').onclick = () => { if (game.worldCanEnd(me.id)) game.endWorldFlag = true; };
    $w('#wHelp').onclick = () => $w('#wKeys').classList.toggle('hidden');
  }
  function unbindInput() { if (!R) return; removeEventListener('keydown', R.onKey, true); removeEventListener('keyup', R.onKey, true); removeEventListener('blur', R.onBlur); }

  /* ---------- start / stop ---------- */
  let startTok = 0, building = null;
  async function start() {
    if (on || !game || !me || !game.W) return;
    const root = document.getElementById('world'); root.classList.remove('hidden');
    document.body.classList.add('in-world');
    $w('#wTasks').classList.toggle('collapsed', mobile());
    $w('#wTasks').onclick = e => { if (e.target.closest('h4')) $w('#wTasks').classList.toggle('collapsed'); };
    $w('#wLoading').classList.remove('hidden');
    on = true; const tok = ++startTok;
    try {
      if (!window.WebGLRenderingContext) throw new Error('no webgl');
      if (!built) { building = building || build(); await building; }
    } catch (e) {
      building = null;
      console.error(e); $w('#wLoading').innerHTML = '<p>This device cannot draw the city. The streets go on without you; the bells will call you back soon.</p>';
      return;
    }
    if (!on || tok !== startTok) return;
    $w('#wLoading').classList.add('hidden');
    /* fresh people every round (the cast-out stay home) */
    for (const id in built.people) built.S.remove(built.people[id].g);
    built.people = {};
    for (const q of game.players) { const C = dress(built.A, q); const ps = game.W.pos[q.id]; if (ps) { C.x = ps.x; C.z = ps.z; C.a = ps.a; } built.S.add(C.g); built.people[q.id] = C; }
    const sp = game.W.pos[me.id];
    R = { me: { x: sp.x, z: sp.z, a: Math.PI * 0.5 }, keys: {}, yaw: Math.PI * 0.5, pitch: 0.38, zoom: mobile() ? 5.2 : 4.6, cpos: new T.Vector3(sp.x - 5, 3, sp.z), tags: {}, reduced: !!(typeof S !== 'undefined' && S.reduced) || matchMedia('(prefers-reduced-motion: reduce)').matches };
    const tags = $w('#wTags'); tags.innerHTML = '';
    for (const q of game.players) {
      const d = document.createElement('div'); d.className = 'w-tag';
      const tone = typeof nameTone === 'function' ? nameTone(q) : '';
      d.innerHTML = `<span class="${tone}">${esc(q.name)}</span>${q.id === me.id ? ' <small>(you)</small>' : ''}<i style="background:${ROBES[q.robe][1]}"></i>`;
      tags.appendChild(d); R.tags[q.id] = d;
    }
    $w('#wRobe').innerHTML = `You wear a <b style="color:${ROBES[me.robe][1]};filter:brightness(1.8)">${ROBES[me.robe][0]}</b> robe. Clues describe people by their robes.`;
    $w('#wRole').textContent = me.role === 'judas' ? 'You have no real work here. Fake your tasks, sabotage, and slip into the house of the Pharisees unseen.' : me.role === 'jesus' ? 'Your lamp burns whiter and wider: the Shepherd’s light. Do your tasks and watch the streets.' : 'Do your tasks to earn clues. Watch who goes near the house of the Pharisees.';
    bindInput(); resize(); hudTasks();
    try { Music.play('gethsemane'); } catch (e) {}
    R.last = 0; raf = requestAnimationFrame(frame);
    if (typeof S !== 'undefined' && !S.seenWorldHelp) { $w('#wKeys').classList.remove('hidden'); S.seenWorldHelp = true; try { saveSettings(); } catch (e) {} }
  }
  function stop() {
    if (!on) return;
    on = false; cancelAnimationFrame(raf); unbindInput();
    document.getElementById('world').classList.add('hidden'); document.body.classList.remove('in-world');
  }
  function event(kind, data) {
    if (kind === 'start') start();
    else if (kind === 'end') stop();
    if (!on || !R || !me) return;
    if (kind === 'task' && data.pid === me.id && data.clue) toast(data.clue, 'gold');
    if (kind === 'saw') toast(data.text, 'red');
    if (kind === 'reward') toast('The faithful have finished their work. A sign will be given at the Gathering.', 'gold');
    if (kind === 'dark' && me.role !== 'judas') toast('The lamps of the lower city gutter and go out.', '');
    if (kind === 'block' && me.role !== 'judas') toast(`A cart has been dragged across ${data.name}.`, '');
    if (kind === 'spill' && data.owner === me.id) toast('Someone undid one of your finished tasks.', 'red');
    if (kind === 'visit' && data.pid !== me.id) {} // nobody is told unless they saw it
    hudTasks();
  }
  return { start, stop, event, active: () => on, _debug: () => ({ built, R, dress }) };
})();
