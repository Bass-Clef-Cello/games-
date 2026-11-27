// ============================================================================
// 13b-inventory — the inventory screen (I), weapon inspection with a rotating
// 3D model and real stats, side-by-side comparison, the pickup card that
// compares a weapon on the ground with what you carry, and the Armory
// collection in the main menu. Every number comes from weaponStats() — the
// same functions combat uses.
// ============================================================================
const INV = { sel: 0, cmp: null, picking: false, key: '' };
const rBadge = r => { const R = RARITY[r]; return `<span class="rbadge" style="--rc:${R.color}">${R.sym} ${R.name}</span>`; };
// --- 3D preview: one small renderer, reused for the live preview and for snapshots
const PREV = { r: null, scene: null, cam: null, obj: null, host: null, raf: 0 };
function previewInit() {
  if (PREV.r) return; PREV.r = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true }); PREV.r.setPixelRatio(Math.min(2, devicePixelRatio)); PREV.r.setSize(420, 260); PREV.r.outputColorSpace = THREE.SRGBColorSpace; PREV.r.toneMapping = THREE.NeutralToneMapping;
  PREV.scene = new THREE.Scene(); PREV.scene.add(new THREE.HemisphereLight(0xffffff, 0x334455, 1.6)); const d = new THREE.DirectionalLight(0xffffff, 2.2); d.position.set(2, 3, 2); PREV.scene.add(d); const b = new THREE.DirectionalLight(0x9fc8ff, 1.2); b.position.set(-2, 1, -2); PREV.scene.add(b);
  PREV.cam = new THREE.PerspectiveCamera(30, 420 / 260, 0.05, 20); PREV.cam.position.set(0, 0.35, 2.2); PREV.cam.lookAt(0, 0, 0);
}
function previewSet(item) {
  previewInit(); if (PREV.obj) PREV.scene.remove(PREV.obj); const w = WEAPONS[item.wid], m = buildWeaponModel(w, item.rarity); const g = new THREE.Group(); g.add(m);
  const bb = new THREE.Box3().setFromObject(m), c = bb.getCenter(new THREE.Vector3()), sz = bb.getSize(new THREE.Vector3()), s = 1.25 / Math.max(sz.x, sz.y, sz.z, 0.3); m.position.sub(c); g.scale.setScalar(s); g.rotation.y = Math.PI / 2; PREV.obj = g; PREV.scene.add(g);
}
function previewSnapshot(item) { previewSet(item); PREV.obj.rotation.set(0.25, Math.PI / 2 + 0.5, 0); PREV.r.render(PREV.scene, PREV.cam); return PREV.r.domElement.toDataURL(); }
function previewMount(host, item) {
  previewSet(item); PREV.host = host; host.innerHTML = ''; host.appendChild(PREV.r.domElement); cancelAnimationFrame(PREV.raf);
  const loop = () => { if (!PREV.r.domElement.isConnected || !PREV.obj) return; PREV.obj.rotation.y += 0.012; PREV.obj.rotation.x = Math.sin(performance.now() / 1400) * 0.15; PREV.r.render(PREV.scene, PREV.cam); PREV.raf = requestAnimationFrame(loop); }; loop();
}
// --- stats presentation -----------------------------------------------------------
function statBar(label, v, max, txt, inv = false) { const f = clamp(inv ? (max - v) / max : v / max, 0, 1); return `<div class="sbar"><span>${label}</span><i><b style="width:${(f * 100).toFixed(1)}%"></b></i><em>${txt}</em></div>`; }
function weaponStatsHTML(item, carrier) {
  const w = WEAPONS[item.wid], S = weaponStats(item), melee = w.cat === 'melee', X = w.exotic;
  const dmgTxt = S.pellets > 1 ? `${fmt1(S.body)} × ${S.pellets} pellets = ${fmt1(S.perShot)}` : fmt1(S.body);
  const rows = [['Damage (body, per hit)', dmgTxt], ['Headshot', S.pellets > 1 ? `${fmt1(S.head)} per pellet (×${S.headMul})` : `${fmt1(S.head)} (×${S.headMul})`], ['Body shot', S.pellets > 1 ? `${fmt1(S.body)} per pellet` : fmt1(S.body)],
    ['DPS', melee ? fmt1(S.dps) : `${fmt1(S.dps)} burst · ${fmt1(S.sustained)} with reloads`], ['Fire rate', `${fmt1(S.rate)} ${melee ? 'swings' : 'shots'}/s`]];
  if (!melee) rows.push(['Magazine', S.mag], ['Reload', S.reload + ' s'], ['Range', `${S.range} m${S.falloff ? ' · ' + S.falloff : ''}`]); else rows.push(['Reach', S.range + ' m']);
  if (S.projSpeed) rows.push(['Projectile speed', S.projSpeed + ' m/s']);
  if (S.splash) rows.push(['Explosion', `Direct hit ${fmt1(S.body)} · splash radius ${S.splash.radius} m (${fmt1(S.splash.max)} at the centre → ${fmt1(S.splash.edge)} at the edge; ${fmt1(S.splash.onDirect)} to others when it hits a player)`]);
  if (!melee) rows.push(['Accuracy', `${S.acc} aimed · ${S.hip} hip-fire`], ['Stability', `${S.stab} (recoil ${S.recoil})`], ['Ammunition', AMMO[S.ammo] || '—']);
  if (S.struct !== 1) rows.push(['Structure damage', '×' + S.struct]);
  if (carrier && !melee) rows.push(['Loaded', `${item.mag ?? S.mag} / ${S.mag}`], ['Reserve', `${carrier.ammo[S.ammo] || 0} / 999 ${AMMO[S.ammo]}`]);
  const bars = statBar('Damage', S.perShot, STAT_SCALE.dmg, fmt1(S.perShot)) + statBar('Fire rate', S.rate, STAT_SCALE.rate, fmt1(S.rate) + '/s') + (melee ? '' : statBar('Accuracy', S.acc, 100, S.acc) + statBar('Range', S.range, STAT_SCALE.range, S.range + ' m') + statBar('Stability', S.stab, 100, S.stab) + statBar('Reload speed', S.reload, STAT_SCALE.reload, S.reload + ' s', true));
  const ex = X ? `<div class="exbox"><div class="exh">EXOTIC ABILITY: ${esc(X.ability.toUpperCase())}</div><p>${esc(X.desc)}</p></div>` : '';
  return `<div class="bars">${bars}<div class="muted small">Bars use the same fixed scale for every weapon: damage per shot out of ${STAT_SCALE.dmg}, fire rate out of ${STAT_SCALE.rate}/s, range out of ${STAT_SCALE.range} m, reload out of ${STAT_SCALE.reload} s (shorter is fuller).</div></div>${ex}<table class="stats">${rows.map(r => `<tr><td>${r[0]}</td><td>${r[1]}</td></tr>`).join('')}</table>
    <div class="attach"><b>Attachments</b> <span class="muted">This weapon has no attachment slots. There's no optic, muzzle, magazine, grip or stock system in this build yet, so no attachment bonuses are shown or applied.</span></div>`;
}
function inspectHTML(item, carrier) {
  const w = WEAPONS[item.wid];
  return `<div class="insp ${w.exotic ? 'exotic' : ''}" style="--rc:${RARITY[item.rarity].color}"><div class="insL"><div class="prev" id="prevHost"></div><div class="nm">${esc(w.name)}</div><div>${rBadge(item.rarity)} <span class="muted">${w.label}</span></div><p class="desc">${esc(w.desc)}</p></div><div class="insR">${weaponStatsHTML(item, carrier)}</div></div>`;
}
// comparison: real numbers side by side, the better value in each row marked, no overall verdict
function compareHTML(A, B) {
  const a = weaponStats(A), b = weaponStats(B), wa = WEAPONS[A.wid], wb = WEAPONS[B.wid];
  const row = (label, va, vb, fmt, lowBetter = false) => { if (va == null && vb == null) return ''; const d = (vb ?? 0) - (va ?? 0), better = va == null || vb == null || Math.abs(d) < 1e-6 ? 0 : (d > 0) !== lowBetter ? 1 : -1; return `<tr><td>${label}</td><td class="${better < 0 ? 'win' : ''}">${va == null ? '—' : fmt(va)}</td><td class="${better > 0 ? 'win' : ''}">${vb == null ? '—' : fmt(vb)}</td><td class="muted">${va == null || vb == null || Math.abs(d) < 1e-6 ? '' : (d > 0 ? '+' : '') + fmt1(d)}</td></tr>`; };
  const melee = wa.cat === 'melee' || wb.cat === 'melee';
  return `<div class="cmp"><table class="stats"><tr><th></th><th style="color:${RARITY[A.rarity].color}">${RARITY[A.rarity].sym} ${esc(wa.name)}<div class="muted small">${RARITY[A.rarity].name} ${wa.label}</div></th><th style="color:${RARITY[B.rarity].color}">${RARITY[B.rarity].sym} ${esc(wb.name)}<div class="muted small">${RARITY[B.rarity].name} ${wb.label}</div></th><th>Difference</th></tr>
    ${row('Body damage (per pellet / hit)', a.body, b.body, fmt1)}${row('Pellets', a.pellets, b.pellets, v => v)}${row('Damage per shot', a.perShot, b.perShot, fmt1)}${row('Headshot', a.head, b.head, fmt1)}${row('Fire rate (/s)', a.rate, b.rate, fmt1)}${row('DPS (burst)', a.dps, b.dps, fmt1)}${melee ? '' : row('DPS (with reloads)', a.sustained, b.sustained, fmt1)}
    ${melee ? '' : row('Magazine', a.mag, b.mag, v => v) + row('Reload (s)', a.reload, b.reload, v => v, true) + row('Range (m)', a.range, b.range, v => v) + row('Accuracy (aimed)', a.acc, b.acc, v => v) + row('Stability', a.stab, b.stab, v => v)}
    <tr><td>Special effect</td><td>${wa.exotic ? `<b class="exc">${esc(wa.exotic.ability)}</b>` : 'None'}</td><td>${wb.exotic ? `<b class="exc">${esc(wb.exotic.ability)}</b>` : 'None'}</td><td></td></tr></table>
    <p class="muted small">Highlighted values are better on that line only. Which weapon is better depends on range and role, for example a shotgun up close versus a rifle at range.</p></div>`;
}
// --- the inventory screen ------------------------------------------------------------
function invRoot() { let r = $('#inv'); if (!r) { r = document.createElement('div'); r.id = 'inv'; r.className = 'hidden'; document.body.appendChild(r); r.addEventListener('click', invClick); } return r; }
function toggleInventory(force) {
  const r = invRoot(), show = force ?? r.classList.contains('hidden'); r.classList.toggle('hidden', !show);
  if (show) { if (document.pointerLockElement) document.exitPointerLock(); INV.cmp = null; INV.picking = false; const i = PLAYER.mode === 'slot' && PLAYER.slots[PLAYER.sel] ? PLAYER.sel : PLAYER.slots.findIndex(s => s && s.kind === 'weapon'); INV.sel = i; renderInventory(true); }
  else if (MATCH && !MATCH.paused && MATCH.phase !== 'ended') renderer.domElement.requestPointerLock();
}
function invKey(a) { return a.slots.map(s => s ? (s.wid || s.hid) + s.rarity + (s.count || '') + (s.mag ?? '') : '-').join('|') + JSON.stringify(a.ammo) + JSON.stringify(a.mats) + (a.element ? a.element.id + a.abCd.map(Math.ceil) : '') + a.sel + a.mode; }
function renderInventory(full) {
  const r = invRoot(), a = PLAYER; if (!a) return; INV.key = invKey(a);
  const slotCard = (s, i) => { if (!s) return `<div class="ic empty" data-slot="${i}"><span class="k">${i + 1}</span><span class="muted">Empty</span></div>`;
    if (s.kind === 'weapon') { const w = WEAPONS[s.wid], R = RARITY[s.rarity]; return `<div class="ic wep ${INV.sel === i ? 'on' : ''} ${w.exotic ? 'exotic' : ''}" style="--rc:${R.color}" data-slot="${i}"><span class="k">${i + 1}</span><div><b>${esc(w.name)}</b><div class="small">${R.sym} ${R.name} · ${w.label}${a.mode === 'slot' && a.sel === i ? ' · <span class="eq">equipped</span>' : ''}</div></div><span class="am">${w.ammo ? `${s.mag}/${w.mag}` : '∞'}</span></div>`; }
    const h = HEALS[s.hid]; return `<div class="ic ${INV.sel === i ? 'on' : ''}" style="--rc:${RARITY[h.rarity].color}" data-slot="${i}"><span class="k">${i + 1}</span><div><b>${h.icon} ${h.name} ×${s.count}</b><div class="small">${RARITY[h.rarity].sym} ${RARITY[h.rarity].name}</div></div></div>`; };
  const heals = a.slots.map((s, i) => [s, i]).filter(([s]) => s && s.kind === 'heal'), cls = hid => hid.startsWith('shield') ? 'sh' : hid === 'stim' ? 'ut' : 'hp';
  const healList = k => heals.filter(([s]) => cls(s.hid) === k).map(([s, i]) => `<div class="row2" data-slot="${i}">${HEALS[s.hid].icon} ${HEALS[s.hid].name} <b>×${s.count}</b><span class="muted small">slot ${i + 1}</span></div>`).join('') || '<div class="muted small">None carried</div>';
  const used = new Set(a.slots.filter(s => s && s.kind === 'weapon').map(s => WEAPONS[s.wid].ammo));
  const ammo = Object.keys(AMMO).map(t => `<div class="row2 ${used.has(t) ? '' : 'dim'}">${AMMO[t]} <b>${a.ammo[t] || 0}</b><span class="muted small">/ 999</span>${a.ammo[t] > 0 ? `<button class="mini" data-dropammo="${t}">Drop 30</button>` : ''}</div>`).join('');
  const mats = ['wood', 'stone', 'metal'].map(m => `<div class="row2">${CONFIG.matName[m]} <b>${a.mats[m]}</b><span class="muted small">/ 999</span></div>`).join('');
  const E = a.element ? ELEMENTS[a.element.id] : null;
  const elem = E ? `<div class="ic" style="--rc:${RARITY.mythic.color}"><div><b>${E.icon} ${esc(E.artifact)}</b><div class="small">${RARITY.mythic.sym} Mythical · ${E.name}</div><div class="small">M1 ${esc(E.m1.name)} · ${E.abilities.map((ab, i) => `${esc(ab.name)}${a.abCd[i] > 0 ? ` (${Math.ceil(a.abCd[i])} s)` : ''}`).join(' · ')}</div></div></div>` : '<div class="muted small">No artifact. The Mythical elemental artifacts wake 90 s into the match.</div>';
  const gl = COSMETICS[a.glider], bb = COSMETICS[a.back];
  const left = `<div class="invL"><div class="spread"><div class="head">INVENTORY</div><button class="btn small" data-act="close">Close (${keyName('inventory')})</button></div>
    <h4>Weapons &amp; items</h4>${a.slots.map(slotCard).join('')}
    <h4>Ammunition</h4>${ammo}<h4>Healing</h4>${healList('hp')}<h4>Shields</h4>${healList('sh')}<h4>Utility</h4>${healList('ut')}
    <h4>Building materials</h4>${mats}<h4>Elemental artifact</h4>${elem}
    <h4>Special equipment</h4><div class="row2">⛏️ Harvesting Tool <span class="muted small">always carried</span></div><div class="row2">🪂 ${esc(gl ? gl.name : 'Glider')}</div>${bb ? `<div class="row2">🎒 ${esc(bb.name)}</div>` : ''}</div>`;
  const s = a.slots[INV.sel]; let right;
  if (INV.cmp != null && s && s.kind === 'weapon' && a.slots[INV.cmp]) right = `<div class="spread"><div class="head">COMPARE</div><button class="btn small" data-act="endcmp">Back to inspect</button></div>${compareHTML(s, a.slots[INV.cmp])}`;
  else if (s && s.kind === 'weapon') right = `<div class="acts"><button class="btn small" data-act="equip">Equip</button><button class="btn small" data-act="left">◀ Move</button><button class="btn small" data-act="right">Move ▶</button><button class="btn small" data-act="compare">${INV.picking ? 'Pick a weapon to compare…' : 'Compare'}</button><button class="btn small red" data-act="drop">Drop</button></div>${inspectHTML(s, a)}`;
  else if (s) right = `<div class="acts"><button class="btn small" data-act="equip">Equip</button><button class="btn small" data-act="left">◀ Move</button><button class="btn small" data-act="right">Move ▶</button><button class="btn small red" data-act="drop">Drop</button></div><div class="pane"><b>${HEALS[s.hid].icon} ${HEALS[s.hid].name}</b><p class="muted">${healDesc(s.hid)}</p></div>`;
  else right = '<div class="muted" style="padding:30px">Select a weapon or item on the left to inspect it.</div>';
  r.innerHTML = `<div class="invBox">${left}<div class="invR">${right}</div></div>`;
  if (s && s.kind === 'weapon' && INV.cmp == null) previewMount($('#prevHost'), s);
}
function healDesc(hid) { const h = HEALS[hid]; return [h.hp ? `+${h.hp} health${h.hpCap && h.hpCap < 100 ? ` (up to ${h.hpCap})` : ''}` : '', h.sh ? `+${h.sh} shield${h.shCap && h.shCap < 100 ? ` (up to ${h.shCap})` : ''}` : '', `${h.time} s to use`, `stacks to ${h.stack}`].filter(Boolean).join(' · '); }
function invClick(e) {
  const a = PLAYER; if (!a) return; const t = e.target.closest('[data-slot],[data-act],[data-dropammo]'); if (!t) return; AUDIO.ui();
  if (t.dataset.dropammo) { const ty = t.dataset.dropammo, n = Math.min(30, a.ammo[ty]); a.ammo[ty] -= n; spawnPickup('ammo', { type: ty, n }, dropPos(a), true); renderInventory(); return; }
  if (t.dataset.slot != null) { const i = +t.dataset.slot; if (!a.slots[i]) return; if (INV.picking) { if (i !== INV.sel && a.slots[i].kind === 'weapon') { INV.cmp = i; INV.picking = false; } } else INV.sel = i; renderInventory(); return; }
  const act = t.dataset.act, i = INV.sel;
  if (act === 'close') return toggleInventory(false);
  if (act === 'equip' && a.slots[i]) { a.mode = 'slot'; a.sel = i; a.reloadT = 0; }
  if ((act === 'left' || act === 'right') && a.slots[i]) { const j = act === 'left' ? i - 1 : i + 1; if (j >= 0 && j < 5) { [a.slots[i], a.slots[j]] = [a.slots[j], a.slots[i]]; if (a.sel === i) a.sel = j; else if (a.sel === j) a.sel = i; INV.sel = j; } }
  if (act === 'drop' && a.slots[i]) { const it = a.slots[i]; a.slots[i] = null; spawnPickup(it.kind, it, dropPos(a), true); if (a.mode === 'slot' && a.sel === i) a.mode = 'tool'; INV.sel = a.slots.findIndex(x => x); }
  if (act === 'compare') { const others = a.slots.map((x, k) => [x, k]).filter(([x, k]) => x && x.kind === 'weapon' && k !== i); if (others.length === 1) INV.cmp = others[0][1]; else if (others.length) INV.picking = !INV.picking; else toast('Carry a second weapon to compare.'); }
  if (act === 'endcmp') INV.cmp = null;
  renderInventory();
}
function dropPos(a) { return a.pos.clone().add(new THREE.Vector3(-Math.sin(a.yaw) * 1.2, 1, -Math.cos(a.yaw) * 1.2)); }
function updateInventory(dt) { const r = $('#inv'); if (!r || r.classList.contains('hidden') || !PLAYER) return; if (!PLAYER.alive || !MATCH) return toggleInventory(false); INV.t = (INV.t || 0) - dt; if (INV.t > 0) return; INV.t = 0.3; if (invKey(PLAYER) !== INV.key) renderInventory(); }

// --- pickup card: what's on the ground, compared with what you'd be replacing -----------------
let _pcKey = '';
function updatePickupCard(a, best) {
  let c = $('#pickCard'); if (!c) { c = document.createElement('div'); c.id = 'pickCard'; c.className = 'hidden'; $('#hud').appendChild(c); }
  if (!best || best.kind !== 'weapon' || !best.data || !WEAPONS[best.data.wid]) { c.classList.add('hidden'); _pcKey = ''; return; }
  const it = best.data, w = WEAPONS[it.wid], S = weaponStats(it), held = heldItem(a);
  const mine = a.slots.find(s => s && s.kind === 'weapon' && WEAPONS[s.wid].cat === w.cat) || (held && held.kind === 'weapon' ? held : null);
  const key = it.wid + it.rarity + (mine ? mine.wid + mine.rarity : ''); if (key === _pcKey) return; _pcKey = key;
  const M = mine ? weaponStats(mine) : null, d = (x, y, low) => { if (!M) return ''; const v = x - y; if (Math.abs(v) < 0.05) return '<i class="eqv">=</i>'; return `<i class="${(v > 0) !== !!low ? 'up' : 'dn'}">${v > 0 ? '+' : ''}${fmt1(v)}</i>`; };
  c.style.setProperty('--rc', RARITY[it.rarity].color); c.classList.toggle('exotic', !!w.exotic);
  c.innerHTML = `<div class="pcH">${RARITY[it.rarity].sym} ${RARITY[it.rarity].name.toUpperCase()} · ${w.label}</div><div class="pcN">${esc(w.name)}</div>
    <table><tr><td>Damage</td><td>${S.pellets > 1 ? `${fmt1(S.body)}×${S.pellets}` : fmt1(S.body)}</td><td>${M ? d(S.perShot, M.perShot) : ''}</td></tr><tr><td>Fire rate</td><td>${fmt1(S.rate)}/s</td><td>${M ? d(S.rate, M.rate) : ''}</td></tr><tr><td>DPS</td><td>${fmt1(S.dps)}</td><td>${M ? d(S.dps, M.dps) : ''}</td></tr>${w.cat !== 'melee' ? `<tr><td>Magazine</td><td>${S.mag}</td><td>${M ? d(S.mag, M.mag) : ''}</td></tr><tr><td>Reload</td><td>${S.reload} s</td><td>${M ? d(S.reload, M.reload, true) : ''}</td></tr>` : ''}</table>
    ${w.exotic ? `<div class="pcX">✦ ${esc(w.exotic.ability)}: ${esc(w.exotic.desc)}</div>` : '<div class="muted small">Special effect: none</div>'}
    ${mine ? `<div class="muted small">Compared with your ${RARITY[mine.rarity].name} ${esc(WEAPONS[mine.wid].name)}</div>` : ''}`;
  c.classList.remove('hidden');
}

// --- the Armory: every weapon in the game, discovered or not -----------------------------------
const ARMORY_CATS = ['ar', 'smg', 'shotgun', 'sniper', 'pistol', 'special', 'melee'];
const _snap = new Map();
function snap(item) { const k = item.wid + item.rarity; if (!_snap.has(k)) _snap.set(k, previewSnapshot(item)); return _snap.get(k); }
const RAR_KEYS = Object.keys(RARITY).sort((x, y) => RARITY[x].order - RARITY[y].order);
function armoryRarities(rec) { if (!rec) return {}; if (!rec.rarities) rec.rarities = { [rec.best]: 1 }; return rec.rarities; }
function rarityPips(rec, big) { const got = armoryRarities(rec); return `<div class="rpips${big ? ' big' : ''}">${RAR_KEYS.map(r => `<i class="${got[r] ? 'on' : ''}" style="--rc:${RARITY[r].color}" title="${RARITY[r].name}${got[r] ? ' — discovered' : ' — not found yet'}">${big ? RARITY[r].sym : ''}</i>`).join('')}</div>`; }
function tabArmory(b) {
  const A = SAVE.data.armory || (SAVE.data.armory = {}), all = Object.values(WEAPONS).filter(w => !w.tool), found = all.filter(w => A[w.id]).length;
  const rarFound = all.reduce((n, w) => n + Object.keys(armoryRarities(A[w.id])).length, 0);
  const AF = SAVE.data.artifacts || {}, els = Object.values(ELEMENTS), elFound = els.filter(e => AF[e.id]).length;
  const howOf = w => w.boss ? `Only dropped by ${w.boss}${w.bossAt ? ' (' + w.bossAt + ')' : ''}, ${w.exotic ? 'always Exotic' : 'at Legendary'}.` : w.exotic ? 'Named Exotic: its ability works at every rarity. ' + EXOTIC_SOURCES : w.event ? `Only during the ${CONFIG.events[w.event].name} event.` : 'Floor loot, chests, supply drops and the merchant (Common to Mythic); Exotic from Legendary chests and bosses.';
  const card = w => { const rec = A[w.id], r = rec ? rec.best : 'common', R = RARITY[r], n = Object.keys(armoryRarities(rec)).length;
    return `<div class="acard ${rec ? '' : 'unk'} ${w.exotic ? 'exotic' : ''}" style="--rc:${R.color}" data-wid="${w.id}"><img src="${snap({ wid: w.id, rarity: rec ? rec.best : 'legendary' })}" alt=""><b>${esc(w.name)}</b><div class="small">${w.boss ? rBadge(w.exotic ? 'exotic' : 'legendary') + ' <span class="muted">boss drop</span> · ' : w.event ? '<span class="muted">seasonal</span> · ' : ''}${w.label}</div>
      ${rarityPips(rec)}<div class="small muted">${rec ? `${n} / 7 rarities · best ${RARITY[rec.best].sym} ${RARITY[rec.best].name} · picked up ${rec.picks}×` : 'Not discovered · ' + esc(howOf(w))}</div></div>`; };
  const elCard = e => { const rec = AF[e.id], ab = [e.m1.name, ...e.abilities.map(x => x.name)].join(' · ');
    return `<div class="acard mcard ${rec ? '' : 'unk'}" style="--rc:${e.css}" data-el="${e.id}"><div class="micon">${e.icon}</div><b>${esc(e.artifact)}</b><div class="small">${rBadge('mythic')} <span style="color:${e.css}">${esc(e.name)}</span>${e.seasonal ? ' <span class="muted">seasonal</span>' : ''}</div>
      <div class="small">${rec ? esc(ab) + `<br>Supremacy: <b>${esc(e.super.name)}</b>` : '<span class="muted">Abilities hidden until you claim it</span>'}</div>
      <div class="small muted">${rec ? `Claimed ${new Date(rec.first).toLocaleDateString()} · ${rec.picks}× · ` : 'Not discovered · '}${e.shrine ? 'Shrine: ' + esc(e.shrine) + (e.poi ? ' (' + esc(e.poi) + ')' : '') : e.seasonal ? 'Dropped by the ' + esc(CONFIG.events[e.seasonal].name) + ' boss' : ''}</div></div>`; };
  b.innerHTML = `<div class="full"><div class="pane"><div class="spread"><div class="head" style="font-size:32px">Armory</div><div class="row"><div class="chip">${found} / ${all.length} weapons</div><div class="chip">${rarFound} / ${all.length * 7} rarities</div><div class="chip">${elFound} / ${els.length} Mythicals</div></div></div><p class="muted">Every weapon in the game at every rarity. Pick one up in a match to discover it; the seven pips on each card show which rarities you have found (${RAR_KEYS.map(r => `<span style="color:${RARITY[r].color}">${RARITY[r].name}</span>`).join(' · ')}). Click a weapon to inspect any rarity you've discovered. Exotics come from ${esc(EXOTIC_SOURCES.toLowerCase())}</p></div>
    ${ARMORY_CATS.map(c => `<div class="pane"><div class="head" style="font-size:22px">${CAT[c].label}s</div><div class="agrid">${all.filter(w => w.cat === c).sort((x, y) => (x.exotic ? 1 : 0) - (y.exotic ? 1 : 0)).map(card).join('')}</div></div>`).join('')}
    <div class="pane mythics"><div class="spread"><div class="head" style="font-size:22px">Elemental Mythicals</div><div class="chip">${elFound} / ${els.length} claimed</div></div><p class="muted">The elemental artifacts. Claim one in a match (not the Playground) to record it here.</p><div class="agrid">${els.map(elCard).join('')}</div></div></div>`;
  b.querySelectorAll('.acard[data-wid]').forEach(el => el.onclick = () => { const w = WEAPONS[el.dataset.wid], rec = A[w.id]; AUDIO.ui();
    if (!rec) { overlay(`<div class="head">${esc(w.name)}</div><p>${w.label} · every rarity, Common to Exotic</p>${rarityPips(null, true)}<p class="muted">Not discovered yet. ${esc(howOf(w))}</p><button class="btn" onclick="closeOverlay()">Close</button>`); return; }
    const got = armoryRarities(rec);
    const show = r => { const item = { kind: 'weapon', wid: w.id, rarity: r, mag: w.mag };
      overlay(`<div class="spread"><div class="head">${esc(w.name)}</div><button class="btn small" onclick="closeOverlay()">Close</button></div>
        <div class="rsel">${RAR_KEYS.map(k => `<button class="btn small ${k === r ? 'primary' : ''}" ${got[k] ? '' : 'disabled'} data-r="${k}" style="--rc:${RARITY[k].color}">${RARITY[k].sym} ${RARITY[k].name}${got[k] ? '' : ' 🔒'}</button>`).join('')}<span class="muted small">${Object.keys(got).length} / 7 discovered</span></div>${inspectHTML(item, null)}`);
      $('#overlay .box').style.width = 'min(1100px,96vw)'; previewMount($('#prevHost'), item);
      document.querySelectorAll('#overlay .rsel [data-r]').forEach(x => x.onclick = () => { if (got[x.dataset.r]) { AUDIO.ui(); show(x.dataset.r); } }); };
    show(rec.best); });
  b.querySelectorAll('.acard[data-el]').forEach(el => el.onclick = () => { const e = ELEMENTS[el.dataset.el], rec = AF[e.id]; AUDIO.ui();
    overlay(`<div class="head" style="color:${e.css}">${e.icon} ${esc(e.artifact)}</div><p>${rBadge('mythic')} ${esc(e.name)} element${e.seasonal ? ' · seasonal' : ''}</p>${rec ? `<p><b>${esc(e.m1.name)}</b> (primary) · ${e.abilities.map(x => `<b>${esc(x.name)}</b> (${x.cd}s)`).join(' · ')}</p><p>Elemental Supremacy: <b>${esc(e.super.name)}</b></p><p class="muted">Claimed ${rec.picks}× · first on ${new Date(rec.first).toLocaleDateString()}</p>` : '<p class="muted">Not claimed yet. Find it at its shrine once the artifacts awaken, or take it from whoever holds it.</p>'}<button class="btn" onclick="closeOverlay()">Close</button>`); });
}
