// ============================================================================
// 06c-edit — editing your own structures. Walls have a 3 × 3 grid of tiles
// (take out tiles for windows, doors and arches), floors a 2 × 2 grid (holes),
// and ramps flip direction. Hold B / Circle (or the edit key in build mode)
// while aiming at a piece; hold RT / R2 (or the left mouse button) and sweep
// over tiles to select them; releasing confirms the edit. R3 / R resets the
// piece to whole, a tap of B / Circle leaves without changes.
// ============================================================================
const EDIT = { group: null, tileGeo: null };
function editTiles(p) { return p.type === 'wall' ? 3 : p.type === 'floor' ? 2 : p.type === 'ramp' ? 2 : 0; }
const _eo = new THREE.Vector3(), _ed = new THREE.Vector3();
function editRayBox(o, d, x0, y0, z0, x1, y1, z1) { let tmin = 0, tmax = 1e9; for (const [oo, dd, a, b] of [[o.x, d.x, x0, x1], [o.y, d.y, y0, y1], [o.z, d.z, z0, z1]]) { if (Math.abs(dd) < 1e-9) { if (oo < a || oo > b) return -1; continue; } let t1 = (a - oo) / dd, t2 = (b - oo) / dd; if (t1 > t2) [t1, t2] = [t2, t1]; tmin = Math.max(tmin, t1); tmax = Math.min(tmax, t2); if (tmin > tmax) return -1; } return tmin; }
function editTarget(a) {
  if (!a || !a.alive || a.state !== 'ground' || !MATCH || !MATCH.mode.build) return null;
  camera.getWorldDirection(_ed); _eo.copy(camera.position);
  // the nearest of your pieces along the crosshair ray (a little margin so edges still count)
  let p = null, bt = 1e9; const reach = camera.position.distanceTo(a.pos) + 7.5;
  for (const q of BUILD.list) {
    if (!q.alive || q.collapsing || q.type === 'roof' || q.noSupport || !(q.owner === a || (q.owner && q.owner.team === a.team))) continue;
    const [x0, y0, z0, x1, y1, z1] = q.box, m = 0.3; if (Math.hypot((x0 + x1) / 2 - a.pos.x, (z0 + z1) / 2 - a.pos.z) > 8) continue;
    const t = editRayBox(_eo, _ed, x0 - m, y0 - m, z0 - m, x1 + m, y1 + m, z1 + m); if (t >= 0 && t < reach && t < bt) { bt = t; p = q; }
  }
  if (!p) return null;
  return p;
}
function editBegin(a) {
  const p = editTarget(a); if (!p) return false;
  const n = editTiles(p), sel = []; for (let i = 0; i < n * n; i++) sel.push(!!((p.edit || 0) & (1 << i)));
  a.editing = { p, n, sel, hover: -1, painting: false, paintVal: true, prevMode: a.mode };
  if (!EDIT.group) { EDIT.group = new THREE.Group(); scene.add(EDIT.group); EDIT.tileGeo = new THREE.PlaneGeometry(1, 1); }
  EDIT.group.clear(); const [x0, y0, z0, x1, y1, z1] = p.box, s = GS / n;
  for (let i = 0; i < n * n; i++) {
    const r = Math.floor(i / n), c = i % n, m = new THREE.Mesh(EDIT.tileGeo, new THREE.MeshBasicMaterial({ color: 0x4fb8ff, transparent: true, opacity: 0.35, side: THREE.DoubleSide, depthWrite: false }));
    const ln = new THREE.LineSegments(new THREE.EdgesGeometry(EDIT.tileGeo), new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.8 })); m.add(ln);
    m.scale.set(s * 0.94, s * 0.94, 1);
    if (p.type === 'wall') { const u = (c + 0.5) * s, v = (r + 0.5) * s; if (p.dir === 0) { m.position.set((x0 + x1) / 2, y0 + v, z0 + u); m.rotation.y = Math.PI / 2; } else m.position.set(x0 + u, y0 + v, (z0 + z1) / 2); }
    else if (p.type === 'floor') { m.position.set(x0 + (c + 0.5) * s, y1 + 0.03, z0 + (r + 0.5) * s); m.rotation.x = -Math.PI / 2; }
    else { m.position.set(x0 + (c + 0.5) * s, (y0 + y1) / 2, z0 + (r + 0.5) * s); m.rotation.x = -Math.PI / 2; }
    EDIT.group.add(m);
  }
  EDIT.group.visible = true; p.mesh.visible = false; AUDIO.tone('ui', { f: 660, dur: 0.05, vol: 0.12 });
  if (a.mode === 'build') BUILD.hideGhost();
  return true;
}
function editHover(e) {
  const p = e.p, n = e.n, [x0, y0, z0, x1, y1, z1] = p.box, s = GS / n; camera.getWorldDirection(_ed); const o = camera.position;
  let u, v, t;
  if (p.type === 'wall') { if (p.dir === 0) { const px = (x0 + x1) / 2; if (Math.abs(_ed.x) < 1e-4) return -1; t = (px - o.x) / _ed.x; u = o.z + _ed.z * t - z0; } else { const pz = (z0 + z1) / 2; if (Math.abs(_ed.z) < 1e-4) return -1; t = (pz - o.z) / _ed.z; u = o.x + _ed.x * t - x0; } v = o.y + _ed.y * t - y0; }
  else { const py = p.type === 'floor' ? y1 : (y0 + y1) / 2; if (Math.abs(_ed.y) < 1e-4) return -1; t = (py - o.y) / _ed.y; u = o.x + _ed.x * t - x0; v = o.z + _ed.z * t - z0; }
  if (t < 0 || t > 30 || u < -0.2 || v < -0.2 || u > GS + 0.2 || v > GS + 0.2) return -1;
  return clamp(Math.floor(v / s), 0, n - 1) * n + clamp(Math.floor(u / s), 0, n - 1);
}
function updateEdit(a, dt) {
  const e = a.editing, I = INPUT; if (!e.p.alive || Math.hypot(e.p.mesh.position.x - a.pos.x, e.p.mesh.position.z - a.pos.z) > 10) { editEnd(a, false); return; }
  e.hover = editHover(e);
  const sel = I.down('editSelect');
  if (sel && !e.painting && e.hover >= 0) { e.painting = true; e.paintVal = !e.sel[e.hover]; }
  if (e.painting && e.hover >= 0 && e.sel[e.hover] !== e.paintVal) { e.sel[e.hover] = e.paintVal; AUDIO.tone('ui', { f: 900 + e.hover * 40, dur: 0.03, vol: 0.08 }); }
  if (!sel && e.painting) { editEnd(a, true); return; }                  // releasing the select button confirms
  if (I.pressed('editConfirm')) { editEnd(a, true); return; }
  if (I.pressed('editReset')) { e.sel.fill(false); editEnd(a, true); return; }
  if (I.pressed('editCancel')) { editEnd(a, false); return; }
  EDIT.group.children.forEach((m, i) => { const on = e.sel[i]; m.material.color.set(on ? 0xffffff : 0x4fb8ff); m.material.opacity = on ? 0.12 : i === e.hover ? 0.6 : 0.35; m.children[0].material.color.set(i === e.hover ? 0xffd24a : 0xffffff); });
}
function editEnd(a, apply) {
  const e = a.editing; if (!e) return; a.editing = null; if (EDIT.group) { EDIT.group.visible = false; EDIT.group.clear(); }
  if (e.p.alive) e.p.mesh.visible = true;
  if (apply && e.p.alive) applyEdit(e.p, e.sel.reduce((m, v, i) => v ? m | (1 << i) : m, 0), a);
}
function applyEdit(p, mask, a) {
  const n = editTiles(p), all = (1 << (n * n)) - 1;
  if (p.type === 'ramp') { if (!mask) return; // ramps flip direction
    const s = BUILD.spec('ramp', p.gx, p.gy, p.gz, p.dir ^ 1, p.oy), hpF = p.hp / p.maxHp, owner = p.owner, mat = p.mat; destroyPiece(p, null, true); BUILD.byKey.delete(s.key);
    const q = BUILD.placeSpec(s, owner, mat, { instant: true, hp: p.maxHp }); if (q) q.hp = q.maxHp * hpF; AUDIO.build(q ? q.mesh.position : a.pos, mat); return; }
  if (mask === all) { toast("You can't remove every tile"); return; }
  if ((p.edit || 0) === mask) return;
  p.edit = mask; const [x0, y0, z0, x1, y1, z1] = p.box, s = GS / n, cx = (x0 + x1) / 2, cy = p.mesh.position.y, cz = (z0 + z1) / 2;
  for (const c of p.extraCols || []) removeCollider(c); removeCollider(p.collider); p.extraCols = [];
  const geos = [], cols = [];
  for (let i = 0; i < n * n; i++) {
    if (mask & (1 << i)) continue; const r = Math.floor(i / n), c = i % n;
    let b; if (p.type === 'wall') b = p.dir === 0 ? [x0, y0 + r * s, z0 + c * s, x1, y0 + (r + 1) * s, z0 + (c + 1) * s] : [x0 + c * s, y0 + r * s, z0, x0 + (c + 1) * s, y0 + (r + 1) * s, z1];
    else b = [x0 + c * s, y0, z0 + r * s, x0 + (c + 1) * s, y1, z0 + (r + 1) * s];
    const g = new THREE.BoxGeometry(b[3] - b[0], p.type === 'floor' ? 0.34 : b[4] - b[1], b[5] - b[2]); g.translate((b[0] + b[3]) / 2 - cx, (p.type === 'floor' ? (y0 + y1) / 2 : (b[1] + b[4]) / 2) - cy, (b[2] + b[5]) / 2 - cz); geos.push(g);
    cols.push(boxCollider(b[0], b[1], b[2], b[3], b[4], b[5], p, { mat: p.mat }));
  }
  p.collider = cols[0]; p.extraCols = cols.slice(1);
  const merged = mergeGeometries(geos, false); geos.forEach(g => g.dispose()); if (p.mesh.geometry.userData.edited) p.mesh.geometry.dispose(); merged.userData.edited = true; p.mesh.geometry = merged;
  const fr = p.mesh.children[0]; if (fr) { if (fr.geometry.userData.edited) fr.geometry.dispose(); fr.geometry = new THREE.EdgesGeometry(merged, 30); fr.geometry.userData.edited = true; }
  AUDIO.build(p.mesh.position, p.mat); FX.burst(p.mesh.position.x, p.mesh.position.y, p.mesh.position.z, 6, { col: MAT_COLORS[p.mat] || 0xcccccc, speed: 2, life: 0.4, size: 0.25, solid: true, grav: 6 });
}
