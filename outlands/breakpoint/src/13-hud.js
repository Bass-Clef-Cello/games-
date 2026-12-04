// ============================================================================
// 13-hud — in-match interface: vitals, slots, ammo, materials, elemental bar,
// minimap & world map, kill feed, announcements, pause, results, emotes,
// training panel.
// ============================================================================
function toast(msg) { const t = document.createElement('div'); t.className = 'toast'; t.innerHTML = msg; $('#toasts').appendChild(t); setTimeout(() => t.remove(), 2600); while ($('#toasts').children.length > 4) $('#toasts').firstChild.remove(); }
let _matToast = { m: null, n: 0, t: 0 };
function toastMat(m, n) { /* materials are shown live in the HUD; play a small tick */ AUDIO.tone('ui', { f: 800 + n * 10, dur: 0.03, vol: 0.08 }); }
let ANN_T = 0;
function announce(title, sub = '', secs = 2.5) { const a = $('#announce'); if (!a) return; a.innerHTML = `${esc(title)}${sub ? `<small>${sub}</small>` : ''}`; a.style.opacity = 1; ANN_T = secs; }
function feed(html, mine) { const f = $('#feed'); if (!f) return; const d = document.createElement('div'); d.innerHTML = html; if (mine) d.className = 'me'; f.prepend(d); while (f.children.length > 6) f.lastChild.remove(); setTimeout(() => d.remove(), 7000); }
let HIT_T = 0; function hitMarker(head) { if (!SET.data.game.hitMarkers) return; const h = $('#hitm'); h.classList.toggle('head', !!head); h.style.opacity = 1; HIT_T = 0.18; AUDIO.hit(head); }
let HURT = 0; function hurtFlash(n) { HURT = Math.min(1, HURT + n / 40); if (SET.data.acc.audioVis) feed('⚠ Taking damage', true); }
function enterHUD() { $('#menu').classList.add('hidden'); $('#hud').classList.remove('hidden'); closeOverlay(); $('#modeTag').textContent = `${MATCH.mode.name} · ${MATCH.mode.sub}${MATCH.training ? '' : ' · OFFLINE (you + bots)'}${MATCH.event ? ' · ' + CONFIG.events[MATCH.event].name : ''}`; $('#feed').innerHTML = ''; LOBBY.active = false; }
const RCOL = id => RARITY[id]?.color || '#888';
let _hudSlotsKey = '';
function updateHUD(dt) {
  if (!MATCH || !PLAYER) return; const a = PLAYER;
  if (ANN_T > 0) { ANN_T -= dt; if (ANN_T <= 0) $('#announce').style.opacity = 0; }
  if (HIT_T > 0) { HIT_T -= dt; if (HIT_T <= 0) $('#hitm').style.opacity = 0; }
  HURT = Math.max(0, HURT - dt * 1.5); $('#hurt').style.opacity = SET.data.acc.flash ? HURT : HURT * 0.4;
  // vitals
  const shMax = a.shieldMax || 100;
  $('#shBar i').style.width = (a.shield / shMax * 100) + '%'; $('#shBar b').textContent = `${Math.ceil(a.shield)} SHIELD`;
  $('#hpBar i').style.width = (a.state === 'downed' ? a.downHp : a.hp) + '%'; $('#hpBar b').textContent = a.state === 'downed' ? `DOWNED ${Math.ceil(a.downHp)}` : `${Math.ceil(a.hp)} HEALTH`;
  $('#stBar i').style.width = (a.stamina / CONFIG.stamina.max * 100) + '%'; $('#stBar').style.opacity = a.stamina < CONFIG.stamina.max ? 1 : 0.25;
  // counts
  $('#aliveChip').textContent = `👤 ${MATCH.training ? '—' : matchAliveCount()}`; $('#elimChip').textContent = `✖ ${a.stats.elims}`;
  const poi = nearestPOI(a.pos.x, a.pos.z); $('#locName').textContent = a.state === 'plane' ? 'The Vanguard' : poi ? poi.name : 'The Frontier'; $('#locName').style.color = a.state !== 'plane' && poi && poi.mini ? MINI_COL : '';
  const z = MATCH.zone; let si = '';
  if (MATCH.training) si = 'Training — no storm';
  else if (MATCH.phase === 'plane') si = `Rear door opens in ${fmtTime((MATCH.plane.doorsAt - MATCH.plane.t) * MATCH.plane.dur)}`;
  else if (a.state === 'plane') si = `Jump! Auto-drop in ${fmtTime((MATCH.plane.dropBy - MATCH.plane.t) * MATCH.plane.dur)}`;
  else if (z.state === 'wait') si = `⛈ Storm phase ${z.phase + 1} closes in ${fmtTime(z.timer)}`;
  else if (z.state === 'shrink') si = `⛈ Storm closing · ${fmtTime(z.timer)}`;
  else if (z.state === 'final') si = '⛈ Final circle';
  if (!MATCH.training && !MATCH.awakened && MATCH.liveAt != null) si += ` · Artifacts awaken in ${fmtTime((MATCH.mode.chaos ? 10 : CONFIG.elementAwakenDelay) - (MATCH.time - MATCH.liveAt))}`;
  $('#stormInfo').textContent = si;
  // slots
  const key = a.slots.map(s => s ? s.kind + (s.wid || s.hid) + s.rarity + (s.count || '') : '-').join('|') + a.mode + a.sel + (a.element ? a.element.id : '');
  if (key !== _hudSlotsKey) {
    _hudSlotsKey = key; let h = `<div class="slot ${a.mode === 'tool' ? 'sel' : ''}"><span class="k">${keyName('harvest')}</span><span class="ic">⛏️</span><span class="nm">Harvest</span></div>`;
    a.slots.forEach((s, i) => { if (!s) { h += `<div class="slot ${a.mode === 'slot' && a.sel === i ? 'sel' : ''}"><span class="k">${i + 1}</span></div>`; return; }
      if (s.kind === 'weapon') { const w = WEAPONS[s.wid]; h += `<div class="slot ${a.mode === 'slot' && a.sel === i ? 'sel' : ''}" style="--rc:${RCOL(s.rarity)}"><span class="k">${i + 1}</span><span class="ic">${w.icon}</span><span class="nm">${RARITY[s.rarity].sym} ${esc(w.name)}</span></div>`; }
      else { const hd = HEALS[s.hid]; h += `<div class="slot ${a.mode === 'slot' && a.sel === i ? 'sel' : ''}" style="--rc:${RCOL(hd.rarity)}"><span class="k">${i + 1}</span><span class="q">×${s.count}</span><span class="ic">${hd.icon}</span><span class="nm">${hd.name}</span></div>`; } });
    if (a.element) { const e = ELEMENTS[a.element.id]; h += `<div class="slot ${a.mode === 'element' ? 'sel' : ''}" style="--rc:var(--c-mythic)"><span class="k">${keyName('element')}</span><span class="ic">${e.icon}</span><span class="nm">${e.m1.name}</span></div>`; }
    $('#slots').innerHTML = h;
  }
  // ammo
  const it = heldItem(a); let am = '';
  if (a.mode === 'build') am = `<small>BUILD</small>`;
  else if (it && it.kind === 'weapon') { const w = WEAPONS[it.wid]; am = w.ammo ? `${it.mag}<small> / ${a.ammo[w.ammo]} ${AMMO[w.ammo]}</small>${a.reloadT > 0 ? '<small> · reloading</small>' : ''}` : '<small>MELEE</small>'; }
  else if (it && it.kind === 'heal') am = a.healT > 0 ? `<small>Using… ${a.healT.toFixed(1)}s</small>` : `<small>${HEALS[it.hid].name}</small>`;
  else if (a.mode === 'element' && a.element) am = `<small style="color:${ELEMENTS[a.element.id].css}">${ELEMENTS[a.element.id].m1.name}</small>`;
  $('#ammo').innerHTML = am;
  $('#mats').innerHTML = ['wood', 'stone', 'metal'].map(m => `<div class="${a.mode === 'build' && PC.buildMat === m ? 'sel' : ''}">${{ wood: '🪵', stone: '🧱', metal: '⚙️' }[m]} ${a.mats[m]}</div>`).join('');
  $('#buildInd').textContent = a.mode === 'build' ? `BUILD · ${PC.buildType.toUpperCase()} · ${PC.buildMat.toUpperCase()}  (${keyName('wall')} wall · ${keyName('floor')} floor · ${keyName('ramp')} ramp · ${keyName('roof')} roof · ${keyName('material')} material · ${keyName('rotate')} rotate)` : '';
  // elemental bar
  const eb = $('#elemBar');
  if (a.element) { const e = ELEMENTS[a.element.id]; eb.classList.remove('hidden'); eb.style.setProperty('--ec', e.css);
    const ab = e.abilities.map((x, i) => `<div class="ab"><span class="k">${keyName('ability' + (i + 1))}</span>${esc(x.name)}<div class="cd" style="height:${a.abCd[i] > 0 ? a.abCd[i] / x.cd * 100 : 0}%"></div>${a.abCd[i] > 0 ? `<span class="t">${Math.ceil(a.abCd[i])}</span>` : ''}</div>`).join('');
    const ready = canSuper(a); const charge = a.superCharge / CONFIG.superElims;
    eb.innerHTML = ab + `<div id="superBox"><div class="lbl">${keyName('super')} · ${esc(e.super.name)} ${a.superCd > 0 ? `· cooldown ${Math.ceil(a.superCd)}s` : ready ? '· READY!' : `· ${a.superCharge}/${CONFIG.superElims} elims`}</div><div class="vbar"><i style="width:${charge * 100}%"></i></div></div>`;
  } else eb.classList.add('hidden');
  $('#cross').style.display = a.mode === 'build' || a.state !== 'ground' ? 'none' : '';
  { const w = heldWeapon(a), it = heldItem(a), cr = $('#cross'), sp = a.mode === 'slot' && it && it.kind === 'weapon' ? weaponSpread(a, w, it, a.ads) : 0;
    const px = Math.tan(sp) / Math.tan(camera.fov * Math.PI / 360) * (innerHeight / 2); HUDX.cross = lerp(HUDX.cross ?? px, px, 0.35);
    cr.style.setProperty('--g', Math.max(3, HUDX.cross).toFixed(1) + 'px'); cr.classList.toggle('sg', !!(w && w.cat === 'shotgun' && a.mode === 'slot')); cr.classList.toggle('scoped', !!(a.ads && w && w.scope)); }
  drawMinimap();
  if (!$('#bigmap').classList.contains('hidden')) drawBigMap();
  if ($('#trainPanel').dataset.dirty === '1') renderTrainPanel();
}
const HUDX = {};
function drawMarkers(g, S, scale, big) {
  const m = (x, z) => worldToMap(x, z, S);
  const z = MATCH.zone;
  if (z && z.state !== 'off') { g.strokeStyle = '#b06bff'; g.lineWidth = big ? 3 : 2; g.beginPath(); const [cx, cy] = m(z.cur.x, z.cur.z); g.arc(cx, cy, z.cur.r / WORLD.size * S, 0, 7); g.stroke(); if (z.next && z.state !== 'final') { g.strokeStyle = '#fff'; g.setLineDash([5, 4]); g.beginPath(); const [nx, ny] = m(z.next.x, z.next.z); g.arc(nx, ny, z.next.r / WORLD.size * S, 0, 7); g.stroke(); g.setLineDash([]); } }
  const v = MATCH.plane; if (v && VANGUARD.visible) { g.strokeStyle = 'rgba(255,255,255,.6)'; g.setLineDash([3, 5]); g.beginPath(); g.moveTo(...m(v.start.x, v.start.z)); g.lineTo(...m(v.end.x, v.end.z)); g.stroke(); g.setLineDash([]); const [px, py] = m(v.pos.x, v.pos.z); g.fillStyle = '#ffb020'; g.font = `${big ? 18 : 12}px sans-serif`; g.fillText('✈', px - 6, py + 5); }
  for (const d of DROPS) if (!d.opened) { const [x, y] = m(d.pos.x, d.pos.z); g.fillStyle = '#4da3ff'; g.fillRect(x - 3, y - 3, 6, 6); }
  const reveal = MATCH.revealArtifactsUntil > MATCH.time;
  for (const A of ARTS) { if (A.state === 'dormant' && !big) continue; const p = A.holder ? A.holder.pos : A.pickup ? A.pickup.pos : null; if (!p) continue; if (A.holder && !reveal && A.holder !== PLAYER) continue; const [x, y] = m(p.x, p.z); g.font = `${big ? 18 : 12}px sans-serif`; g.globalAlpha = A.state === 'dormant' ? 0.45 : 1; g.fillText(ELEMENTS[A.el].icon, x - 7, y + 5); g.globalAlpha = 1; }
  if (MATCH.boss && MATCH.boss.alive) { const [x, y] = m(MATCH.boss.pos.x, MATCH.boss.pos.z); g.font = `${big ? 18 : 12}px sans-serif`; g.fillText('👑', x - 7, y + 5); }
  // mini-boss locations (orange) and their bosses
  for (const p of POIS) { if (!p.mini) continue; const b = MINIS_BY_POI[p.name], [x, y] = m(p.x, p.z);
    if (!big && PLAYER && Math.hypot(p.x - PLAYER.pos.x, p.z - PLAYER.pos.z) < 160 * Math.sqrt(WS) * 0.75) { g.font = 'italic 800 10px Barlow, sans-serif'; g.textAlign = 'center'; g.lineWidth = 3; g.strokeStyle = 'rgba(0,0,0,.8)'; g.strokeText(p.name.toUpperCase(), x, y - 10); g.fillStyle = MINI_COL; g.fillText(p.name.toUpperCase(), x, y - 10); g.textAlign = 'left'; }
    if (b && b.alive) { const [bx, by] = m(b.pos.x, b.pos.z); g.fillStyle = MINI_COL; g.strokeStyle = '#000'; g.lineWidth = 1.5; g.beginPath(); g.arc(bx, by, big ? 7 : 5, 0, 7); g.fill(); g.stroke(); g.fillStyle = '#1a0e00'; g.font = `800 ${big ? 10 : 8}px sans-serif`; g.textAlign = 'center'; g.fillText('☠', bx, by + (big ? 4 : 3)); g.textAlign = 'left'; } }
  for (const v of VOLTAR.list) if (v.alive) { const [bx, by] = m(v.pos.x, v.pos.z); g.fillStyle = '#3aff8a'; g.beginPath(); g.arc(bx, by, big ? 8 : 6, 0, 7); g.fill(); g.fillStyle = '#062a12'; g.font = `800 ${big ? 11 : 9}px sans-serif`; g.textAlign = 'center'; g.fillText('⚙', bx, by + (big ? 4 : 3)); g.textAlign = 'left'; }
  if (MATCH.quest) { const [x, y] = m(MATCH.quest.x, MATCH.quest.z); g.strokeStyle = '#ffd24a'; g.beginPath(); g.arc(x, y, 6, 0, 7); g.stroke(); }
  for (const p of PINGS) { const [x, y] = m(p.pos.x, p.pos.z); g.fillStyle = '#ffb020'; g.beginPath(); g.moveTo(x, y + 6); g.lineTo(x - 5, y - 4); g.lineTo(x + 5, y - 4); g.fill(); }
  for (const t of ACTORS) if (t !== PLAYER && t.alive && t.team === PLAYER.team && !t.dummy) { const [x, y] = m(t.pos.x, t.pos.z); g.fillStyle = '#2ee6c5'; g.beginPath(); g.arc(x, y, big ? 5 : 3.5, 0, 7); g.fill(); }
  const [px, py] = m(PLAYER.pos.x, PLAYER.pos.z); g.save(); g.translate(px, py); g.rotate(-PLAYER.yaw); g.fillStyle = '#ffffff'; g.beginPath(); g.moveTo(0, -8); g.lineTo(5, 6); g.lineTo(-5, 6); g.fill(); g.restore();
}
function drawMinimap() {
  const c = $('#mini'), g = c.getContext('2d'), S = 1300, view = 160 * Math.sqrt(WS); // world units across
  const k = c.width / view, a = PLAYER;
  g.save(); g.clearRect(0, 0, c.width, c.height); g.translate(c.width / 2, c.height / 2);
  const ms = MAP_IMG.width / WORLD.size; g.drawImage(MAP_IMG, (a.pos.x + WORLD.half) * ms - view / 2 * ms, (a.pos.z + WORLD.half) * ms - view / 2 * ms, view * ms, view * ms, -c.width / 2, -c.height / 2, c.width, c.height);
  g.translate(-(a.pos.x + WORLD.half) * k, -(a.pos.z + WORLD.half) * k); drawMarkers(g, WORLD.size * k, k, false); g.restore();
}
function drawBigMap() {
  const c = $('#bigCanvas'), g = c.getContext('2d'), S = c.width; g.drawImage(MAP_IMG, 0, 0, S, S);
  g.font = '700 15px Barlow, sans-serif'; g.textAlign = 'center';
  for (const p of POIS) { if (p.event && MATCH.event !== p.event) continue; const [x, y0] = worldToMap(p.x, p.z, S), y = p.mini ? y0 + 17 : y0; g.font = p.mini ? 'italic 800 13px Barlow, sans-serif' : '700 15px Barlow, sans-serif'; const label = p.mini ? p.name.toUpperCase() : p.name; g.fillStyle = 'rgba(0,0,0,.55)'; const w = g.measureText(label).width + 10; g.fillRect(x - w / 2, y - 10, w, 18); g.fillStyle = p.mini ? MINI_COL : p.event ? '#ffb020' : '#fff'; g.fillText(label, x, y + 4); }
  for (const id in WORLD.shrines) { const p = WORLD.shrines[id][0]; const [x, y] = worldToMap(p.x, p.z, S); g.strokeStyle = ELEMENTS[id].css; g.globalAlpha = 0.5; g.beginPath(); g.arc(x, y, 24, 0, 7); g.stroke(); g.globalAlpha = 1; }
  g.textAlign = 'left'; drawMarkers(g, S, S / WORLD.size, true);
  g.fillStyle = 'rgba(0,0,0,.6)'; g.fillRect(10, S - 34, 520, 26); g.fillStyle = '#fff'; g.font = '600 13px Barlow, sans-serif'; g.fillText(`${keyName('map')} / Esc close · click to place a marker · ◯ elemental regions · 👑 boss · ☠ mini-boss · ⚙ Voltar · ✈ Vanguard route`, 18, S - 16);
}
function toggleMap() {
  const m = $('#bigmap'); const show = m.classList.contains('hidden'); m.classList.toggle('hidden', !show);
  if (show) { if (document.pointerLockElement) document.exitPointerLock(); drawBigMap(); }
}
$('#bigCanvas').addEventListener('click', e => { const r = e.target.getBoundingClientRect(); const x = (e.clientX - r.left) / r.width * WORLD.size - WORLD.half, z = (e.clientY - r.top) / r.height * WORLD.size - WORLD.half; placePing(new THREE.Vector3(x, H(x, z), z)); drawBigMap(); });
$('#bigmap').addEventListener('click', e => { if (e.target.id === 'bigmap') toggleMap(); });

// emote wheel
function toggleEmoteWheel() {
  const w = $('#wheel'); const show = w.classList.contains('hidden');
  if (!show) { w.classList.add('hidden'); return; }
  if (!PLAYER || !PLAYER.alive || PLAYER.state !== 'ground') return;
  if (document.pointerLockElement) document.exitPointerLock();
  const eq = SAVE.data.equipped, items = [...eq.emotes.map(id => ({ id, kind: 'emote' })), ...eq.sprays.map(id => ({ id, kind: 'spray' }))];
  w.innerHTML = items.map((it, i) => { const a = i / items.length * Math.PI * 2 - Math.PI / 2, c = COSMETICS[it.id]; return `<button style="left:${170 + Math.cos(a) * 115}px;top:${170 + Math.sin(a) * 115}px" data-i="${i}">${it.kind === 'spray' ? c.icon + ' ' : '💃 '}${esc(c.name)}</button>`; }).join('');
  w.classList.remove('hidden');
  w.querySelectorAll('button').forEach(b => b.onclick = () => { const it = items[+b.dataset.i]; w.classList.add('hidden'); renderer.domElement.requestPointerLock(); if (it.kind === 'emote') playEmote(PLAYER, COSMETICS[it.id]); else placeSpray(COSMETICS[it.id]); });
}
function playEmote(a, item) {
  a.emote = item.anim; a.rig.anim.emote = item.anim; a.rig.anim.emoteT0 = a.rig.anim.t; a.mode = a.mode === 'build' ? 'tool' : a.mode;
  if (item.anim === 'snowman') { const g = new THREE.Group(); [0.6, 0.45, 0.3].forEach((r, i) => { const s = part(geo('snow' + i, () => new THREE.SphereGeometry(r, 10, 8)), 0xffffff); s.position.y = [0.6, 1.4, 2.0][i]; g.add(s); }); const n = part(geo('carrot', () => new THREE.ConeGeometry(0.06, 0.3, 6)), 0xff8a2a); n.rotation.x = Math.PI / 2; n.position.set(0, 2, 0.35); g.add(n); const fx = -Math.sin(a.yaw), fz = -Math.cos(a.yaw); g.position.set(a.pos.x + fx * 1.8, a.pos.y, a.pos.z + fz * 1.8); superProp(g, 20, (p, f) => { if (f > 0.9) p.mesh.scale.setScalar((1 - f) * 10); }); }
  if (item.anim === 'firework') for (let i = 0; i < 5; i++) setTimeout(() => { const x = a.pos.x + rand(-6, 6), z = a.pos.z + rand(-6, 6), y = a.pos.y + rand(18, 28); FX.burst(x, y, z, 50, { col: pick([0xff3a3a, 0xffffff, 0x3a6aff, 0xffd24a]), speed: 9, life: 1.2, size: 0.5, grav: 3 }); AUDIO.boom(new THREE.Vector3(x, y, z), 0.4); }, i * 350);
}
function placeSpray(item) {
  const a = PLAYER; camera.getWorldDirection(_v1); const hit = raycastWorld(camera.position, _v1, 40);
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'); g.fillStyle = '#' + new THREE.Color(item.col).getHexString(); g.globalAlpha = 0.8; g.beginPath(); g.arc(64, 64, 58, 0, 7); g.fill(); g.globalAlpha = 1; g.font = '72px serif'; g.textAlign = 'center'; g.fillText(item.icon, 64, 90);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 }));
  const t = hit ? hit.t - 0.05 : 6; m.position.copy(camera.position).addScaledVector(_v1, t); m.lookAt(camera.position); scene.add(m); superProp(m, 60);
  AUDIO.noise('sfx', { dur: 0.5, vol: 0.2, f: 3000, type: 'highpass' });
}

// training panel
function renderTrainPanel() {
  const p = $('#trainPanel'); p.dataset.dirty = '0'; if (!MATCH || !MATCH.training) return;
  p.innerHTML = `<h3>Training</h3><p class="muted" style="margin:4px 0">Click a button (press Esc to free the mouse first). Nothing here counts toward progression.</p>
  <div class="muted" style="margin-top:6px">You</div><button class="btn small ${MATCH.immortal ? 'primary' : ''}" data-act="immortal">Immortal: ${MATCH.immortal ? 'ON' : 'OFF'}</button><span class="muted small"> ${MATCH.immortal ? 'nothing can hurt you' : 'if you\'re eliminated you respawn here in 3 s'}</span>
  <div class="muted" style="margin-top:6px">Elemental power</div>${Object.values(ELEMENTS).map(e => `<button class="btn small" data-el="${e.id}">${e.icon} ${e.name}</button>`).join(' ')}
  <button class="btn small" data-act="charge">Fill Super charge</button><button class="btn small" data-act="cd">Reset cooldowns</button>
  <div class="muted" style="margin-top:6px">Bosses</div><button class="btn small" data-act="voltar">⚙ Spawn Voltar (Mechanical Enforcer)</button>${Object.entries(MINIS).map(([id, C]) => `<button class="btn small" data-mini="${id}" style="border-color:${MINI_COL}">Spawn ${esc(C.name)}</button>`).join('')}
  <div class="muted" style="margin-top:6px">Dummies: health ${MATCH.dummyHp} · shield ${MATCH.dummyShield}</div>
  <div class="row"><button class="btn small" data-hp="-25">HP −</button><button class="btn small" data-hp="25">HP +</button><button class="btn small" data-sh="-25">Shield −</button><button class="btn small" data-sh="25">Shield +</button></div>
  <button class="btn small" data-act="heal">Restore my health &amp; shield</button><button class="btn small" data-act="leave">Leave training</button>`;
  p.querySelectorAll('[data-el]').forEach(b => b.onclick = () => { const id = b.dataset.el; ARTS.length = 0; PLAYER.element = null; const A = placeArtifact(id, PLAYER.pos.clone(), false); pickupArtifact(PLAYER, A.pickup); });
  p.querySelectorAll('[data-hp]').forEach(b => b.onclick = () => { MATCH.dummyHp = clamp(MATCH.dummyHp + +b.dataset.hp, 25, 100); applyDummies(); });
  p.querySelectorAll('[data-sh]').forEach(b => b.onclick = () => { MATCH.dummyShield = clamp(MATCH.dummyShield + +b.dataset.sh, 0, 100); applyDummies(); });
  p.querySelector('[data-act=charge]').onclick = () => { PLAYER.superCharge = CONFIG.superElims; PLAYER.superCd = 0; };
  p.querySelector('[data-act=voltar]').onclick = () => voltarTrainingSpawn();
  p.querySelectorAll('[data-mini]').forEach(b => b.onclick = () => miniTrainingSpawn(b.dataset.mini));
  p.querySelector('[data-act=cd]').onclick = () => { PLAYER.abCd = [0, 0, 0]; PLAYER.superCd = 0; };
  p.querySelector('[data-act=immortal]').onclick = () => { MATCH.immortal = !MATCH.immortal; SAVE.data.pgImmortal = MATCH.immortal; SAVE.save(); AUDIO.ui(); toast(MATCH.immortal ? 'Immortal: ON' : 'Immortal: OFF — you respawn if eliminated'); renderTrainPanel(); };
  p.querySelector('[data-act=heal]').onclick = () => { PLAYER.hp = 100; PLAYER.shield = 100; };
  p.querySelector('[data-act=leave]').onclick = () => leaveMatch();
}
function applyDummies() { for (const a of ACTORS) if (a.dummy) { a.hp = MATCH.dummyHp; a.shield = MATCH.dummyShield; } renderTrainPanel(); }

// overlays
function closeOverlay() { $('#overlay').classList.add('hidden'); $('#overlay').innerHTML = ''; }
function overlay(html) { const o = $('#overlay'); o.innerHTML = `<div class="box pane">${html}</div>`; o.classList.remove('hidden'); if (document.pointerLockElement) document.exitPointerLock(); return o; }
function togglePause(force) {
  if (!MATCH || MATCH.phase === 'ended') return;
  if (MATCH.paused && !force) { MATCH.paused = false; closeOverlay(); renderer.domElement.requestPointerLock(); return; }
  if (MATCH.paused) return;
  MATCH.paused = true; INPUT.keys.clear(); INPUT.mouse.clear();
  const o = overlay(`<h2>Paused</h2><p class="muted" style="margin:8px 0 14px">${MATCH.training ? 'Training Grounds' : 'This is an offline match, so pausing stops the action.'}</p>
    <div class="row"><button class="btn primary" id="pResume">Resume</button><button class="btn" id="pSettings">Settings</button><button class="btn" id="pLeave">${MATCH.training ? 'Leave training' : 'Leave match'}</button></div>
    <h3 style="margin-top:16px">Controls</h3><p class="muted" style="margin-top:6px">${controlsSummary()}</p>`);
  $('#pResume').onclick = () => togglePause(); $('#pLeave').onclick = () => { if (MATCH.training) leaveMatch(); else { MATCH.paused = false; PLAYER.alive ? eliminateSelf() : null; } };
  $('#pSettings').onclick = () => { overlay(`<div id="setHost"></div><div class="row" style="margin-top:12px"><button class="btn primary" id="pBack">Back</button></div>`); renderSettings('game', $('#setHost')); $('#pBack').onclick = () => { MATCH.paused = false; togglePause(true); }; };
}
function eliminateSelf() { closeOverlay(); MATCH.paused = false; eliminate(PLAYER, null, { kind: 'left' }); }
function controlsSummary() { const k = keyName; return `Move ${k('forward')}${k('left')}${k('back')}${k('right')} · Jump ${k('jump')} · Sprint ${k('sprint')} · Crouch/slide ${k('crouch')} · Fire LMB · Aim RMB · Reload ${k('reload')} · Interact ${k('interact')} · Harvest ${k('harvest')} · Slots 1–5 · Elemental ${k('element')} · Abilities ${k('ability1')}/${k('ability2')}/${k('ability3')} · Super ${k('super')} · Build ${k('build')} · Emotes ${k('emote')} · Map ${k('map')} · Ping ${k('ping')}/MMB`; }
function showSpectatePrompt() { overlay(`<h2>Knocked out</h2><p class="muted" style="margin:8px 0 14px">Your squad is still fighting.</p><div class="row"><button class="btn primary" id="sSpec">Spectate teammates</button><button class="btn" id="sLeave">Leave match</button></div>`); $('#sSpec').onclick = () => { CAM.specTarget = ACTORS.find(t => t.alive && t.team === PLAYER.team); closeOverlay(); }; $('#sLeave').onclick = () => finishMatch(false, teamsAlive().size); }
function showResults(r) {
  const s = PLAYER.stats, survived = fmtTime(Math.max(0, r.survived));
  const rows = [['Placement', '#' + r.placement], ['Eliminations', `${s.elims} <span class="muted">(${s.botElims} bots · ${s.humanElims} players)</span>`], ['Damage dealt', Math.round(s.damage)], ['Damage received', Math.round(s.taken)], ['Survival time', survived], ['Distance on foot', Math.round(s.distance) + ' m'], ['Structures built', s.built], ['Structures destroyed', s.destroyed], ['Materials collected', s.mats], ['Elemental artifacts obtained', s.artifacts], ['M1 attacks', s.m1], ['Abilities used', s.abilityUses], ['Super Attacks used', s.supers], ['Bosses defeated', s.bosses], ['Accuracy', s.shots ? Math.round(s.hits / s.shots * 100) + '%' : '—']];
  overlay(`<div class="spread"><h1 style="font-size:56px;color:${r.victory ? 'var(--amber)' : 'var(--ink)'}">${r.victory ? '#1 · Breakpoint Victory' : 'Eliminated · #' + r.placement}</h1></div>
  <p class="muted" style="margin:4px 0 12px">${esc(MATCH.mode.name)} · ${esc(MATCH.mode.sub)} — offline match against bots</p>
  <div class="row" style="gap:16px;margin-bottom:12px"><span class="chip">+${r.xp} XP</span><span class="chip">◈ +${r.credits} Credits</span><span class="chip">Level ${r.levelAfter}${r.levelAfter > r.levelBefore ? ' ⬆' : ''}</span>${r.challenges.map(c => `<span class="chip">✔ ${esc(c.text)} (+${c.reward})</span>`).join('')}</div>
  <table class="stats">${rows.map(([k, v]) => `<tr><td>${k}</td><td>${v}</td></tr>`).join('')}</table>
  <div class="row" style="margin-top:14px"><button class="btn primary" id="rLobby">Return to lobby</button>${!r.victory && aliveParticipants().length ? '<button class="btn" id="rSpec">Spectate</button>' : ''}</div>`);
  $('#rLobby').onclick = () => leaveMatch();
  const sp = $('#rSpec'); if (sp) sp.onclick = () => { CAM.specTarget = (CAM.specTarget && CAM.specTarget.alive) ? CAM.specTarget : aliveParticipants()[0]; closeOverlay(); toast('Spectating — press Esc for the lobby'); };
}

// team communication (D-pad right / J): quick messages; "Enemy spotted" also drops a ping
const COMMS = ['Enemy spotted!', 'Need shields', 'Need materials', 'Need ammo', 'Follow me', 'Pushing in!', 'Fall back!', 'Nice one!'];
function commsPanel(show) {
  let el = $('#commsPanel'); if (!el) { el = document.createElement('div'); el.id = 'commsPanel'; el.className = 'hidden'; document.body.appendChild(el); }
  if (!show) { if (!el.classList.contains('hidden')) { el.classList.add('hidden'); if (MATCH && !MATCH.paused && MATCH.phase !== 'ended' && !anyPanelOpen()) renderer.domElement.requestPointerLock(); } return; }
  if (!PLAYER || !PLAYER.alive) return;
  el.innerHTML = `<div class="ep-h">TEAM COMMS</div>${COMMS.map((m, i) => `<button class="cm" data-cm="${i}">${esc(m)}</button>`).join('')}`;
  el.classList.remove('hidden'); if (document.pointerLockElement) document.exitPointerLock();
  el.querySelectorAll('[data-cm]').forEach(b => b.onclick = () => { sendComms(COMMS[+b.dataset.cm]); commsPanel(false); });
  UINAV.focusFirst(el);
}
function sendComms(msg) {
  feed(`<b>${esc(SAVE.data.name)}</b>: ${esc(msg)}`, true); AUDIO.tone('ui', { f: 1046, dur: 0.07, vol: 0.12 });
  if (/Enemy/.test(msg) && PLAYER) placePing(computeAim(PLAYER));
  const mates = ACTORS.filter(t => t !== PLAYER && t.alive && t.team === PLAYER.team && !t.dummy);
  if (mates.length) { const m = pick(mates); setTimeout(() => { if (MATCH) feed(`<b>${esc(m.name)}</b>: ${pick(['On it!', 'Copy that.', 'Got you.', 'Right behind you.'])}`); }, 700); }
}
