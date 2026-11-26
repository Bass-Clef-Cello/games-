// ============================================================================
// 14-menus — lobby, locker, two passes, challenges, Credit shop, The Vault,
// career, settings. All Credits here are earned in-game.
// ============================================================================
const LOBBY = { scene: new THREE.Scene(), cam: new THREE.PerspectiveCamera(40, innerWidth / innerHeight, 0.1, 200), rig: null, mates: [], active: false, spin: 0, preview: null };
LOBBY.scene.environment = humanEnvMap(); LOBBY.scene.environmentIntensity = 0.7;
(() => { // night stage: starry sky, dark blue floor, glowing pedestals
  const s = LOBBY.scene; s.background = new THREE.Color(0x071430); s.fog = new THREE.Fog(0x071430, 14, 46);
  const st = new THREE.BufferGeometry(), sp = []; for (let i = 0; i < 700; i++) { const a = Math.random() * 6.28, e = Math.random() * 1.2 + 0.05, r = 90; sp.push(Math.cos(a) * Math.cos(e) * r, Math.sin(e) * r, Math.sin(a) * Math.cos(e) * r - 20); }
  st.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3)); LOBBY.stars = new THREE.Points(st, new THREE.PointsMaterial({ color: 0xbfd8ff, size: 1.6, sizeAttenuation: false, fog: false, transparent: true, opacity: 0.8 })); s.add(LOBBY.stars);
  s.add(new THREE.HemisphereLight(0x9cc4ff, 0x0a1a40, 1.1));
  const key = new THREE.DirectionalLight(0xfff0e0, 2.4); key.position.set(3, 7, 6); key.castShadow = true; key.shadow.mapSize.set(1024, 1024); Object.assign(key.shadow.camera, { left: -6, right: 6, top: 6, bottom: -6 }); s.add(key);
  const rim = new THREE.DirectionalLight(0x4f9bff, 2.0); rim.position.set(-4, 3, -5); s.add(rim);
  const floor = new THREE.Mesh(new THREE.CircleGeometry(40, 48), new THREE.MeshLambertMaterial({ color: 0x163a8a })); floor.rotation.x = -Math.PI / 2; floor.position.y = -0.5; floor.receiveShadow = true; s.add(floor);
  const glowMat = new THREE.MeshBasicMaterial({ color: 0x5ab4ff }), padMat = new THREE.MeshLambertMaterial({ color: 0x2a6ae0 }), topMat = new THREE.MeshLambertMaterial({ color: 0x3a82ff });
  LOBBY.pads = [];
  const pad = (r, x, z) => {
    const g = new THREE.Group(); const base = new THREE.Mesh(new THREE.CylinderGeometry(r, r * 1.12, 0.5, 48), padMat); base.position.y = -0.25; base.receiveShadow = true; g.add(base);
    const top = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.98, r * 0.98, 0.04, 48), topMat); top.position.y = 0.01; top.receiveShadow = true; g.add(top);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(r * 0.82, 0.05, 8, 64), glowMat); ring.rotation.x = Math.PI / 2; ring.position.y = 0.04; g.add(ring);
    const edge = new THREE.Mesh(new THREE.TorusGeometry(r * 1.0, 0.035, 8, 64), glowMat); edge.rotation.x = Math.PI / 2; edge.position.y = 0.02; g.add(edge);
    const halo = new THREE.Mesh(new THREE.RingGeometry(r * 1.0, r * 1.5, 48), new THREE.MeshBasicMaterial({ color: 0x3a8aff, transparent: true, opacity: 0.18, blending: THREE.AdditiveBlending, depthWrite: false })); halo.rotation.x = -Math.PI / 2; halo.position.y = -0.48; g.add(halo);
    g.position.set(x, 0, z); s.add(g); LOBBY.pads.push(g); return g;
  };
  pad(1.7, 0, 0); pad(1.15, -2.9, -1.6); pad(1.15, 2.9, -1.6);
  // soft spotlight cones from above
  const coneMat = new THREE.MeshBasicMaterial({ color: 0x6cb8ff, transparent: true, opacity: 0.07, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
  for (const [x, z, r] of [[0, 0, 1.9], [-2.9, -1.6, 1.2], [2.9, -1.6, 1.2]]) { const c = new THREE.Mesh(new THREE.ConeGeometry(r, 9, 32, 1, true), coneMat); c.position.set(x, 4.5, z); s.add(c); }
  LOBBY.decor = new THREE.Group(); s.add(LOBBY.decor); LOBBY.clouds = [];
  LOBBY.cam.position.set(0, 1.45, 7.4); LOBBY.cam.lookAt(0, 1.0, 0);
})();
function lobbySeason() { // seasonal dressing on the lobby islands
  const ev = eventFor(), D = LOBBY.decor; if (ev === LOBBY.ev) return; LOBBY.ev = ev; D.clear();
  if (ev === 'halloween') for (const [x, z] of [[1.6, 1.2], [-1.9, 0.4], [2.3, -1.1], [-0.8, 1.9]]) { const p = part(geo('pkL', () => { const q = new THREE.SphereGeometry(0.28, 12, 8); q.scale(1.15, 0.85, 1.15); return q; }), 0xff8c1a, { emissive: 0xff5a00, ei: 0.4 }); p.position.set(x, 0.22, z); D.add(p); }
  if (ev === 'christmas') { for (const [x, z] of [[1.7, 1.1], [-1.9, 0.6], [2.2, -1.2]]) { const g = part(geo('giftL', () => new THREE.BoxGeometry(0.4, 0.4, 0.4)), pick([0xc23a3a, 0x2f8a4a, 0x2f86ff])); g.position.set(x, 0.2, z); g.rotation.y = x; D.add(g); } const t = part(geo('xtL', () => new THREE.ConeGeometry(0.6, 1.6, 8)), 0x1f6a3a, { flat: true }); t.position.set(-2.9, 0.85, -1.6); D.add(t); }
  if (ev === 'independence') { const p = part(geo('poleL', () => new THREE.CylinderGeometry(0.03, 0.03, 2.4)), 0xdddddd); p.position.set(2.4, 1.2, -1.2); const f = part(geo('flagL', () => new THREE.BoxGeometry(0.9, 0.55, 0.02)), 0x1f3a7a); f.position.set(2.85, 2.1, -1.2); D.add(p, f); }
}
function lobbyCharacter(skinId, backId) {
  if (LOBBY.rig) LOBBY.scene.remove(LOBBY.rig.root);
  LOBBY.rig = buildCharacter(outfitFor(skinId)); if (backId) setBack(LOBBY.rig, COSMETICS[backId]); LOBBY.scene.add(LOBBY.rig.root);
  LOBBY.rig.root.rotation.y = 0.35;
}
function lobbyMates(n) {
  for (const m of LOBBY.mates) LOBBY.scene.remove(m.root); LOBBY.mates = [];
  for (let i = 0; i < n; i++) { const c = randomBotCosmetics(); const r = buildCharacter(outfitFor(c.skin)); r.root.position.set(i ? 2.9 : -2.9, 0.03, -1.6); r.root.scale.setScalar(0.92); r.root.rotation.y = i ? -0.3 : 0.3; LOBBY.scene.add(r.root); LOBBY.mates.push(r); }
}
function renderLobby(dt) {
  if (LOBBY.rig) { animateRig(LOBBY.rig, { speed: 0, state: LOBBY.rig.anim.emote ? 'emote' : 'idle' }, dt); LOBBY.rig.root.rotation.y += LOBBY.spin * dt; if (LOBBY.rig.anim.emote && LOBBY.rig.anim.t - LOBBY.rig.anim.emoteT0 > 4) LOBBY.rig.anim.emote = null; }
  for (const m of LOBBY.mates) animateRig(m, { speed: 0, state: 'idle' }, dt);
  LOBBY.cam.aspect = innerWidth / innerHeight; LOBBY.cam.fov = 40 / (LOBBY.zoom || 1); LOBBY.cam.updateProjectionMatrix();
  const wide = innerWidth > 820, t = ART.uTime.value; const oxT = wide ? clamp(2.1 * (1366 / innerWidth), 1.2, 2.6) * (TAB === 'play' ? 1 : -1) : 0; LOBBY.ox = LOBBY.ox == null ? oxT : lerp(LOBBY.ox, oxT, Math.min(1, (LOBBY.dtc || 0.016) * 6)); const ox = LOBBY.ox; LOBBY.cam.position.set(ox + Math.sin(t * 0.15) * 0.12, 1.45 + Math.sin(t * 0.21) * 0.05, 8.2); LOBBY.cam.lookAt(ox, 1.05, 0);
  LOBBY.stars.material.opacity = 0.65 + Math.sin(t * 1.3) * 0.15; LOBBY.pads.forEach((g, i) => { g.children[2].material.color.setHSL(0.58, 1, 0.62 + Math.sin(t * 2 + i) * 0.06); });
  lobbyOverlays();
  renderer.render(LOBBY.scene, LOBBY.cam);
}
let TAB = 'play', MODE_SEL = 'solo';
const MON = ['', 'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const TABS = [['play', 'Play'], ['locker', 'Locker'], ['passes', 'Pass'], ['challenges', 'Challenges'], ['career', 'Career'], ['armory', 'Armory'], ['vault', 'Vault'], ['shop', 'Shop']];
function showMenu() {
  $('#hud').classList.add('hidden'); $('#menu').classList.remove('hidden'); closeOverlay(); LOBBY.active = true;
  lobbySeason(); lobbyCharacter(SAVE.data.equipped.skin, SAVE.data.equipped.back); lobbyMates(Math.min(2, MODES[MODE_SEL].team - 1));
  document.querySelectorAll('.invite').forEach(x => x.onclick = () => { AUDIO.init(); AUDIO.ui(); MODE_SEL = MODES[MODE_SEL].team > 1 ? 'squads' : x.dataset.inv; lobbyMates(Math.min(2, MODES[MODE_SEL].team - 1)); TAB = 'play'; renderTab(); });
  $('#nav').innerHTML = TABS.map(([id, n]) => `<button class="tab ${TAB === id ? 'on' : ''} ${id === 'shop' ? 'gold' : ''}" data-tab="${id}">${n}</button>`).join(''); $('#setBtn').onclick = () => { AUDIO.init(); AUDIO.ui(); TAB = 'settings'; showMenu(); }; $('#setBtn').classList.toggle('on', TAB === 'settings'); $('#lobbyUI').classList.toggle('hidden', TAB !== 'play');
  $$('#nav .tab').forEach(b => b.onclick = () => { AUDIO.init(); AUDIO.ui(); TAB = b.dataset.tab; LOBBY.preview = null; showMenu(); });
  updateChips(); renderTab();
}
function updateChips() { $('#lvlChip').innerHTML = `Level ${SAVE.level()} <span class="lvbar"><i style="width:${Math.max(4, SAVE.levelProgress() * 100)}%"></i></span>`; $('#crChip').innerHTML = `<span class="coin"></span>${SAVE.data.credits.toLocaleString()}`; }
function renderTab() {
  const b = $('#tabBody');
  ({ play: tabPlay, locker: tabLocker, passes: tabPasses, challenges: tabChallenges, shop: tabShop, vault: tabVault, career: tabCareer, armory: tabArmory, settings: () => { b.innerHTML = '<div class="full"><div class="pane" id="setHost"></div></div>'; renderSettings(SET_TAB, $('#setHost')); } })[TAB](b);
}
function bannerHTML(id) { const it = COSMETICS[id] || COSMETICS.ban_default; return `<div style="width:54px;height:54px;border-radius:9px;display:flex;align-items:center;justify-content:center;font-size:28px;background:linear-gradient(135deg,${it.c1},${it.c2})">${it.icon}</div>`; }
let BUILD_ON = true, PLAY_OPEN = { players: true, modes: false };
const PLAY_MODES = ['solo', 'duos', 'squads', 'chaos', 'training'];
function playModeId() { return !BUILD_ON && MODE_SEL === 'solo' ? 'zerobuild' : MODE_SEL; }
function tabPlay(b) {
  const m = MODES[MODE_SEL], team = m.team, mates = team > 1 ? team - 1 : 0;
  const party = [`<div class="pl-row me"><span class="dot on"></span><b>${esc(SAVE.data.name)}</b><span class="muted">you · Level ${SAVE.level()}</span></div>`]
    .concat(Array.from({ length: mates }, (_, i) => `<div class="pl-row"><span class="dot bot"></span><b>Bot teammate ${i + 1}</b><span class="botTag">BOT</span></div>`));
  const ch = SAVE.data.challenges.daily;
  b.innerHTML = `<div class="lb-col">
    <button class="tut" id="tutBtn"><b>TUTORIAL</b><span>Learn every control, step by step</span></button>
    <div class="pane pl-pane"><button class="pl-head" id="plToggle"><div><div class="lbl">PLAYERS</div><div class="pl-name">${esc(SAVE.data.name)}</div><div class="muted sm">${team > 1 ? `Party of ${team} · ${mates} bot teammate${mates > 1 ? 's' : ''}` : 'Solo'} · offline</div></div><span class="chev ${PLAY_OPEN.players ? 'up' : ''}"></span></button>
      ${PLAY_OPEN.players ? `<div class="pl-body"><div class="lbl">PARTY · ${team}</div>${party.join('')}
        <div class="lbl" style="margin-top:10px">TODAY</div>${ch.map(c => `<div class="pl-row"><span class="dot ${c.done ? 'on' : ''}"></span><span>${esc(c.text)}</span><span class="muted">${Math.min(c.prog, c.goal)}/${c.goal}</span></div>`).join('')}
        <p class="muted sm" style="margin-top:8px">Friends and invites need online servers, which this offline build doesn't have. Duos and Squads fill your party with bots.</p></div>` : ''}</div>
    ${PLAY_OPEN.modes ? `<div class="pane mode-pop">${PLAY_MODES.map(id => `<button class="mp ${MODE_SEL === id ? 'on' : ''}" data-mode="${id}"><b>${MODES[id].name}</b><small>${MODES[id].sub}</small></button>`).join('')}</div>` : ''}
    <div class="mode-row">
      <button class="pane modecard" id="modeBtn"><div class="lbl">MODE</div><div class="mc-name">${esc(m.name)}</div><div class="muted sm">${esc(m.sub.split(' · ')[0])} · ${BUILD_ON ? 'Build' : 'Zero Build'}</div><span class="chev ${PLAY_OPEN.modes ? '' : 'up'}"></span></button>
      <div class="pane bz"><button class="${BUILD_ON ? 'on' : ''}" data-bz="1">BUILD</button><button class="${BUILD_ON ? '' : 'on'}" data-bz="0">ZERO BUILD</button></div>
    </div>
    <button class="play2" id="playBtn"><b>PLAY</b><small>${esc(m.sub.split(' · ')[0])} · ${BUILD_ON ? 'Build' : 'Zero Build'}</small></button>
  </div>`;
  $('#tutBtn').onclick = () => { AUDIO.init(); AUDIO.resume(); startMatch('tutorial'); };
  $('#plToggle').onclick = () => { PLAY_OPEN.players = !PLAY_OPEN.players; tabPlay(b); };
  $('#modeBtn').onclick = () => { PLAY_OPEN.modes = !PLAY_OPEN.modes; if (PLAY_OPEN.modes) PLAY_OPEN.players = false; /* keep the column clear of the header */ AUDIO.ui(); tabPlay(b); };
  $$('[data-mode]').forEach(x => x.onclick = () => { MODE_SEL = x.dataset.mode; PLAY_OPEN.modes = false; AUDIO.ui(); lobbyMates(Math.min(2, MODES[MODE_SEL].team - 1)); tabPlay(b); });
  $$('[data-bz]').forEach(x => x.onclick = () => { BUILD_ON = x.dataset.bz === '1'; AUDIO.ui(); tabPlay(b); });
  $('#playBtn').onclick = () => { AUDIO.init(); AUDIO.resume(); lobbyMatchmake(true); };
}
// name plate over the character and "+" teammate slots over empty side pedestals
const _np = new THREE.Vector3();
function lobbyOverlays() {
  const ui = $('#lobbyUI'); if (!ui || ui.classList.contains('hidden') || !LOBBY.rig) return;
  const place = (el, x, y, z) => { _np.set(x, y, z).project(LOBBY.cam); el.style.left = ((_np.x + 1) / 2 * innerWidth) + 'px'; el.style.top = ((1 - _np.y) / 2 * innerHeight) + 'px'; };
  const np = $('#namePlate'); np.textContent = SAVE.data.name.toUpperCase(); place(np, 0, 2.45, 0);
  const n = LOBBY.mates.length; ['#invL', '#invR'].forEach((id, i) => { const el = $(id); el.classList.toggle('hidden', n > i || TAB !== 'play'); el.querySelector('b').textContent = n === 0 && i === 0 ? 'PLAY DUOS' : 'PLAY SQUADS'; place(el, i ? 2.9 : -2.9, 1.2, -1.6); });
}
// Locker
let LOCK_CAT = 'skin', LOCK_SLOT = 0;
const LOCK_CATS = [['skin', 'Outfits'], ['back', 'Back Bling'], ['glider', 'Gliders'], ['wrap', 'Weapon Finishes'], ['emote', 'Emotes'], ['spray', 'Sprays'], ['banner', 'Banners']];
function acquireText(it) {
  if (it.src === 'default') return 'Default — always owned';
  if (it.src === 'shop') return `Shop · ◈ ${itemPrice(it)} when featured`;
  if (it.src.startsWith('pass:')) { const pid = it.src.slice(5), t = PASSES[pid].tiers.find(t => t.item === it.id); return `${PASSES[pid].name} · Tier ${t ? t.tier : '?'}`; }
  if (it.src.startsWith('event:')) return `${CONFIG.events[it.src.slice(6)].name} event shop`;
  if (it.src === 'vault') { const v = VAULT.find(v => v.id === it.id); return `The Vault · ${v ? v.how : ''}`; }
  return '';
}
function cardHTML(it, extra = '', shop = false) {
  const owned = SAVE.owns(it.id), eq = SAVE.data.equipped;
  const isEq = eq[it.type] === it.id || (it.type === 'emote' && eq.emotes.includes(it.id)) || (it.type === 'spray' && eq.sprays.includes(it.id));
  const ico = it.type === 'skin' ? '🧍' : it.type === 'spray' || it.type === 'banner' ? it.icon : it.type === 'wrap' ? `<div class="swatch" style="background:${it.col == null ? '#2a2d33' : '#' + new THREE.Color(it.col).getHexString()}"></div>` : TYPE_ICON[it.type];
  return `<button class="card r-${it.rarity} ${isEq ? 'eq' : ''} ${owned || shop ? '' : 'locked'}" data-id="${it.id}"><span class="tag" style="color:${RARITY[it.rarity].color}">${RARITY[it.rarity].name}</span><div class="ico">${ico}</div><div class="nm">${esc(it.name)}</div><div class="sub">${owned ? (isEq ? 'Equipped' : 'Owned') : shop ? TYPE_NAME[it.type] + ' · click to buy' : '🔒 ' + esc(acquireText(it))}</div>${extra}</button>`;
}
function tabLocker(b) {
  const items = Object.values(COSMETICS).filter(c => c.type === LOCK_CAT).sort((x, y) => (SAVE.owns(y.id) - SAVE.owns(x.id)) || RARITY[x.rarity].order - RARITY[y.rarity].order);
  const eq = SAVE.data.equipped; const owned = items.filter(i => SAVE.owns(i.id)).length;
  b.innerHTML = `<div class="left" style="width:min(640px,94vw)"><div class="pane"><div class="subtabs">${LOCK_CATS.map(([id, n]) => `<button class="btn small ${LOCK_CAT === id ? 'primary' : ''}" data-cat="${id}">${n}</button>`).join('')}</div>
    ${LOCK_CAT === 'emote' || LOCK_CAT === 'spray' ? `<div class="row" style="margin-top:10px"><span class="muted">Wheel slot:</span>${(LOCK_CAT === 'emote' ? eq.emotes : eq.sprays).map((id, i) => `<button class="btn small ${LOCK_SLOT === i ? 'primary' : ''}" data-slot="${i}">${i + 1}: ${esc(COSMETICS[id]?.name || '—')}</button>`).join('')}</div>` : ''}
    <p class="muted" style="margin:10px 0">${owned} of ${items.length} owned. Cosmetics never change gameplay — every outfit uses the same body and hitbox.</p>
    <div class="grid">${items.map(i => cardHTML(i)).join('')}</div></div>
    <div class="pane"><div class="head" style="font-size:22px">Presets</div><div class="row" style="margin-top:8px">${SAVE.data.presets.map((p, i) => `<button class="btn small" data-load="${i}" ${p ? '' : 'disabled'}>Load ${i + 1}${p ? ': ' + esc(COSMETICS[p.skin]?.name || '') : ''}</button><button class="btn small ghost" data-save="${i}">Save ${i + 1}</button>`).join('')}</div></div></div>
    <div class="side" style="top:auto;height:auto;bottom:22px"><div class="pane" id="lockInfo"><span class="muted">Select an item to preview it.</span></div></div>`;
  $$('[data-cat]').forEach(x => x.onclick = () => { LOCK_CAT = x.dataset.cat; LOCK_SLOT = 0; tabLocker(b); });
  $$('[data-slot]').forEach(x => x.onclick = () => { LOCK_SLOT = +x.dataset.slot; tabLocker(b); });
  $$('[data-save]').forEach(x => x.onclick = () => { const i = +x.dataset.save; SAVE.data.presets[i] = JSON.parse(JSON.stringify(eq)); SAVE.save(); toast(`Saved preset ${i + 1}`); tabLocker(b); });
  $$('[data-load]').forEach(x => x.onclick = () => { const p = SAVE.data.presets[+x.dataset.load]; if (!p) return; Object.assign(SAVE.data.equipped, JSON.parse(JSON.stringify(p))); SAVE.save(); lobbyCharacter(eq.skin, eq.back); toast('Preset loaded'); tabLocker(b); });
  $$('#tabBody .card').forEach(x => x.onclick = () => lockerSelect(COSMETICS[x.dataset.id], b));
}
function lockerSelect(it, b) {
  AUDIO.ui(); const owned = SAVE.owns(it.id), eq = SAVE.data.equipped;
  if (it.type === 'skin') lobbyCharacter(it.id, eq.back); else if (it.type === 'back') lobbyCharacter(eq.skin, it.id); else if (it.type === 'emote') { const r = LOBBY.rig; r.anim.emote = it.anim; r.anim.emoteT0 = r.anim.t; }
  const info = $('#lockInfo');
  info.innerHTML = `<div class="muted">${TYPE_NAME[it.type]} · <span style="color:${RARITY[it.rarity].color}">${RARITY[it.rarity].name}</span>${it.set === 'spotlight' ? ' · Spotlight Collection' : ''}</div><div class="head" style="font-size:30px;margin:4px 0">${esc(it.name)}</div><div class="muted">${esc(acquireText(it))}</div>
    ${owned ? `<button class="btn primary" style="margin-top:10px;width:100%" id="eqBtn">${it.type === 'emote' || it.type === 'spray' ? `Put in wheel slot ${LOCK_SLOT + 1}` : 'Equip'}</button>` : ''}
    ${(it.type === 'back' || it.type === 'glider' || it.type === 'wrap') && owned && eq[it.type] === it.id && it.src !== 'default' ? '<button class="btn" style="margin-top:6px;width:100%" id="uneqBtn">Unequip</button>' : ''}`;
  const e = $('#eqBtn'); if (e) e.onclick = () => { if (it.type === 'emote') eq.emotes[LOCK_SLOT] = it.id; else if (it.type === 'spray') eq.sprays[LOCK_SLOT] = it.id; else eq[it.type] = it.id; SAVE.save(); toast(`Equipped ${it.name}`); lobbyCharacter(eq.skin, eq.back); tabLocker(b); };
  const u = $('#uneqBtn'); if (u) u.onclick = () => { eq[it.type] = it.type === 'back' ? null : it.type === 'glider' ? 'g_wing' : 'w_none'; SAVE.save(); lobbyCharacter(eq.skin, eq.back); tabLocker(b); };
}
// Passes
let PASS_SEL = 'outbreak';
function tabPasses(b) {
  const P = PASSES[PASS_SEL], cfg = CONFIG.passes[PASS_SEL], tier = SAVE.passTier(PASS_SEL), xp = SAVE.data.season.passXP;
  const daysLeft = Math.max(0, Math.ceil((SAVE.data.season.start + cfg.weeks * 7 * 864e5 - Date.now()) / 864e5));
  const into = tier >= cfg.tiers ? 1 : (xp - tier * cfg.xpPerTier) / cfg.xpPerTier;
  b.innerHTML = `<div class="full"><div class="pane"><div class="subtabs"><button class="btn small ${PASS_SEL === 'outbreak' ? 'primary' : ''}" data-p="outbreak">The Outbreak Pass · 20 tiers</button><button class="btn small ${PASS_SEL === 'elemental' ? 'primary' : ''}" data-p="elemental">The Elemental Pass · 200 tiers</button></div>
    <div class="spread" style="margin-top:12px"><div><div class="head" style="font-size:34px">${P.name}</div><div class="muted">Tier ${tier} / ${cfg.tiers} · ${cfg.xpPerTier.toLocaleString()} XP per tier · ${daysLeft} days left of ${cfg.weeks} weeks</div></div><div style="width:260px"><div class="prog"><i style="width:${into * 100}%"></i></div><div class="muted" style="font-size:.8em;margin-top:4px">${tier >= cfg.tiers ? 'Complete!' : `${Math.round(into * cfg.xpPerTier)} / ${cfg.xpPerTier} XP to tier ${tier + 1}`}</div></div></div>
    <p class="notice" style="margin-top:10px">Both passes share the XP you earn from matches and challenges, so you progress them together. In this offline build both passes are free; a paid premium track (planned at ${PASS_SEL === 'elemental' ? '$5' : 'a price not yet set'}) would need a payment server, so it isn't offered here. Every tier unlocks automatically.</p></div>
    <div class="pane"><div class="tiers">${P.tiers.map(t => { const it = COSMETICS[t.item]; const got = tier >= t.tier; return `<div class="tier r-${it.rarity} ${got ? 'got' : ''}" style="border-color:${got ? '' : RARITY[it.rarity].color + '55'}"><div class="n">${t.tier}</div><div class="ico">${it.type === 'spray' || it.type === 'banner' ? it.icon : TYPE_ICON[it.type]}</div><div style="font-weight:600">${esc(it.name)}</div><div class="muted">${TYPE_NAME[it.type]}${got ? ' · ✔' : ''}</div></div>`; }).join('')}</div></div></div>`;
  $$('[data-p]').forEach(x => x.onclick = () => { PASS_SEL = x.dataset.p; tabPasses(b); });
}
function tabChallenges(b) {
  SAVE.ensureChallenges(); const c = SAVE.data.challenges;
  const now = new Date(), nextDay = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1), dow = (now.getUTCDay() + 6) % 7, nextWeek = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 7 - dow);
  const list = (arr) => arr.map(x => `<div style="margin-top:10px"><div class="spread"><span>${x.done ? '✔ ' : ''}${esc(x.text)}</span><span class="muted">◈ ${x.reward} · ${x.xp} XP</span></div><div class="prog" style="margin-top:4px"><i style="width:${x.prog / x.goal * 100}%"></i></div><div class="muted" style="font-size:.8em">${Math.min(x.prog, x.goal)} / ${x.goal}</div></div>`).join('');
  b.innerHTML = `<div class="full"><div class="pane"><div class="head" style="font-size:28px">Daily · resets in ${fmtTime((nextDay - Date.now()) / 1000 / 60)}h</div>${list(c.daily)}</div><div class="pane"><div class="head" style="font-size:28px">Weekly · resets in ${Math.ceil((nextWeek - Date.now()) / 864e5)} days</div>${list(c.weekly)}</div><p class="muted">Progress counts in real matches (not Training). Rewards are Credits and pass XP.</p></div>`;
}
// Shop
function shopToday() {
  const day = utcDayKey(), r = mulberry32(hashStr('shop' + day)), pool = Object.values(COSMETICS).filter(c => c.src === 'shop');
  const featured = []; const skins = pool.filter(c => c.type === 'skin'), rest = pool.filter(c => c.type !== 'skin');
  while (featured.length < 4) { const s = skins[Math.floor(r() * skins.length)]; if (!featured.includes(s)) featured.push(s); }
  const daily = []; while (daily.length < 6) { const s = rest[Math.floor(r() * rest.length)]; if (!daily.includes(s)) daily.push(s); }
  return { featured, daily };
}
const BUNDLES = [
  { id: 'bundle_spotlight', name: 'Spotlight Headliners Bundle', items: ['crooner', 'novaspark', 'midnight'], price: 3500 },
  { id: 'bundle_sport', name: 'Spotlight Athletes Bundle', items: ['blazekick', 'dribble', 'skyhook', 'acequeen'], price: 3500 },
];
function tabShop(b) {
  const { featured, daily } = shopToday(), ev = eventFor();
  const evItems = ev ? Object.values(COSMETICS).filter(c => c.src === 'event:' + ev) : [];
  const priceTag = it => SAVE.owns(it.id) ? '' : `<div style="margin-top:auto;font-weight:700;color:var(--amber)">◈ ${itemPrice(it)}</div>`;
  const now = new Date(), next = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1);
  b.innerHTML = `<div class="full">
    <div class="pane"><div class="spread"><div class="head" style="font-size:30px">Featured · rotates in ${Math.ceil((next - Date.now()) / 36e5)}h</div><span class="chip">◈ ${SAVE.data.credits.toLocaleString()}</span></div><div class="grid" style="margin-top:10px">${featured.map(i => cardHTML(i, priceTag(i), true)).join('')}</div></div>
    <div class="pane"><div class="head" style="font-size:26px">Daily</div><div class="grid" style="margin-top:10px">${daily.map(i => cardHTML(i, priceTag(i), true)).join('')}</div></div>
    <div class="pane"><div class="head" style="font-size:26px">Bundles</div><div class="grid" style="margin-top:10px">${BUNDLES.map(B => { const own = B.items.every(id => SAVE.owns(id)); return `<button class="card r-legendary" data-bundle="${B.id}"><div class="ico">🎁</div><div class="nm">${B.name}</div><div class="sub">${B.items.map(id => esc(COSMETICS[id].name)).join(', ')}</div><div style="margin-top:auto;font-weight:700;color:var(--amber)">${own ? 'Owned' : '◈ ' + B.price}</div></button>`; }).join('')}</div></div>
    ${ev ? `<div class="pane"><div class="head" style="font-size:26px;color:var(--amber)">${esc(CONFIG.events[ev].name)} shop</div><div class="grid" style="margin-top:10px">${evItems.map(i => cardHTML(i, priceTag(i), true)).join('')}</div></div>` : ''}
    <p class="muted">Everything here is cosmetic and bought with Credits you earn from matches, challenges and passes. There are no loot boxes or random paid rewards. Real-money Credit packs and donations need a secure payment server, so this offline build doesn't include them.</p></div>`;
  $$('#tabBody .card[data-id]').forEach(x => x.onclick = () => buyItem(COSMETICS[x.dataset.id], b));
  $$('[data-bundle]').forEach(x => x.onclick = () => { const B = BUNDLES.find(q => q.id === x.dataset.bundle); if (B.items.every(id => SAVE.owns(id))) return; confirmBuy(B.name, B.price, () => { B.items.forEach(id => SAVE.grant(id, true)); }, b); });
}
function buyItem(it, b) {
  if (SAVE.owns(it.id)) { TAB = 'locker'; LOCK_CAT = it.type; showMenu(); return; }
  if (it.type === 'skin') lobbyCharacter(it.id, SAVE.data.equipped.back);
  confirmBuy(it.name, itemPrice(it), () => SAVE.grant(it.id, true), b);
}
function confirmBuy(name, price, grant, b) {
  const can = SAVE.data.credits >= price;
  overlay(`<h2>${esc(name)}</h2><p style="margin:10px 0">Price: <b>◈ ${price}</b> Credits · you have ◈ ${SAVE.data.credits}</p>${can ? '' : '<p class="notice">Not enough Credits yet — earn more from matches, daily and weekly challenges, and pass tiers.</p>'}<div class="row" style="margin-top:12px"><button class="btn primary" id="cBuy" ${can ? '' : 'disabled'}>Buy</button><button class="btn" id="cNo">Cancel</button></div>`);
  $('#cNo').onclick = () => { closeOverlay(); lobbyCharacter(SAVE.data.equipped.skin, SAVE.data.equipped.back); };
  $('#cBuy').onclick = () => { if (!SAVE.spend(price, 'Shop: ' + name)) return; grant(); SAVE.save(); closeOverlay(); toast(`Purchased ${name}`); AUDIO.pickup(); updateChips(); tabShop(b); };
}
function tabVault(b) {
  b.innerHTML = `<div class="full"><div class="pane"><div class="head" style="font-size:32px">The Vault</div><p class="muted" style="margin-top:4px">Special cosmetics you can't get from normal play or the Credit shop. Each entry says how it's earned and whether it can ever return. All Vault items are cosmetic only.</p></div>
  <div class="pane"><table class="stats">${VAULT.map(v => { const it = COSMETICS[v.id]; return `<tr><td><b style="color:${RARITY[it.rarity].color}">${esc(it.name)}</b><div class="muted" style="font-size:.85em">${TYPE_NAME[it.type]} · ${RARITY[it.rarity].name} · released ${v.date} · ${v.exclusive}</div><div style="font-size:.85em">${esc(v.how)}</div></td><td>${SAVE.owns(v.id) ? '✔ Owned' : '🔒 Not yet'}</td></tr>`; }).join('')}</table></div></div>`;
}
function tabCareer(b) {
  const c = SAVE.data.career;
  const rows = [['Matches', c.matches], ['Victories', c.wins], ['Top 10', c.top10], ['Eliminations', `${c.elims} (${c.botElims} bots)`], ['Damage dealt', Math.round(c.damage)], ['Structures built', c.built], ['Structures destroyed', c.destroyed], ['Materials collected', c.mats], ['Artifacts obtained', c.artifacts], ['Super Attacks', c.supers], ['Bosses defeated', c.bosses], ['Time survived', fmtTime(c.timeAlive)], ['Distance', Math.round(c.distance) + ' m']];
  b.innerHTML = `<div class="full"><div class="pane"><div class="spread"><div class="head" style="font-size:30px">Career</div><div class="row"><input type="text" id="nameIn" maxlength="16" value="${esc(SAVE.data.name)}"><button class="btn small" id="nameBtn">Rename</button></div></div><p class="muted" style="margin-top:6px">Local profile <code>${esc(SAVE.data.id)}</code>, saved in this browser. Bot eliminations are counted separately from players.</p><table class="stats" style="margin-top:10px">${rows.map(([k, v]) => `<tr><td>${k}</td><td>${v}</td></tr>`).join('')}</table></div>
  <div class="pane"><div class="head" style="font-size:24px">Recent matches</div><table class="stats">${SAVE.data.history.map(h => `<tr><td>${new Date(h.t).toLocaleString()} · ${esc(h.mode)}</td><td>#${h.place} · ${h.elims} elims · +${h.xp} XP · ◈ +${h.credits}</td></tr>`).join('') || '<tr><td class="muted">No matches yet.</td><td></td></tr>'}</table></div>
  <div class="pane"><div class="head" style="font-size:24px">Credit history</div><table class="stats">${SAVE.data.ledger.slice(0, 15).map(l => `<tr><td>${new Date(l.t).toLocaleDateString()} · ${esc(l.why)}</td><td style="color:${l.n > 0 ? 'var(--c-uncommon)' : 'var(--red)'}">${l.n > 0 ? '+' : ''}${l.n}</td></tr>`).join('') || '<tr><td class="muted">Nothing yet.</td><td></td></tr>'}</table></div>
  <div class="pane"><div class="head" style="font-size:24px">Profile data</div><div class="row" style="margin-top:8px"><button class="btn small" id="expBtn">Export save</button><button class="btn small" id="impBtn">Import save</button><button class="btn small" id="wipeBtn">Delete profile</button></div></div></div>`;
  $('#nameBtn').onclick = () => { const v = $('#nameIn').value.trim().slice(0, 16); if (v) { SAVE.data.name = v; SAVE.save(); toast('Renamed'); } };
  $('#expBtn').onclick = () => { const blob = new Blob([JSON.stringify(SAVE.data)], { type: 'application/json' }); const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'outlands-save.json'; a.click(); };
  $('#impBtn').onclick = () => { const i = document.createElement('input'); i.type = 'file'; i.accept = '.json'; i.onchange = async () => { try { const d = JSON.parse(await i.files[0].text()); if (d.v !== 1) throw 0; localStorage.setItem(SAVE.key, JSON.stringify(d)); SAVE.load(); toast('Save imported'); showMenu(); } catch (e) { toast('That file is not an Outlands save.'); } }; i.click(); };
  $('#wipeBtn').onclick = () => { overlay('<h2>Delete profile?</h2><p style="margin:10px 0">This erases your level, Credits, items and history from this browser.</p><div class="row"><button class="btn" id="wNo">Cancel</button><button class="btn primary" id="wYes">Delete</button></div>'); $('#wNo').onclick = closeOverlay; $('#wYes').onclick = () => { localStorage.removeItem(SAVE.key); SAVE.load(); closeOverlay(); showMenu(); }; };
}
// Settings
let SET_TAB = 'game';
function renderSettings(tab = SET_TAB, host = $('#setHost')) {
  if (!host) return; SET_TAB = tab; const S = SET.data;
  const tabs = [['game', 'Gameplay'], ['gfx', 'Graphics'], ['audio', 'Audio'], ['controls', 'Keyboard'], ['pad', 'Controller'], ['acc', 'Accessibility'], ['net', 'Network']];
  const rng = (grp, k, min, max, step, label) => `<div class="set-row"><label>${label}</label><input type="range" min="${min}" max="${max}" step="${step}" value="${S[grp][k]}" data-g="${grp}" data-k="${k}"></div>`;
  const chk = (grp, k, label) => `<div class="set-row"><label>${label}</label><input type="checkbox" ${S[grp][k] ? 'checked' : ''} data-g="${grp}" data-k="${k}"></div>`;
  const sel = (grp, k, opts, label) => `<div class="set-row"><label>${label}</label><select data-g="${grp}" data-k="${k}">${opts.map(([v, n]) => `<option value="${v}" ${S[grp][k] == v ? 'selected' : ''}>${n}</option>`).join('')}</select></div>`;
  let body = '';
  if (tab === 'game') body = sel('game', 'sprintMode', [['hold', 'Hold to sprint'], ['toggle', 'Toggle sprint'], ['auto', 'Auto sprint']], 'Sprint') + chk('game', 'crouchToggle', 'Toggle crouch') + chk('game', 'autoPickup', 'Auto pick up ammo, materials and stackable heals') + rng('game', 'sens', 0.2, 3, 0.05, 'Mouse sensitivity') + rng('game', 'adsSens', 0.2, 1.5, 0.05, 'Aim sensitivity multiplier') + chk('game', 'invertY', 'Invert vertical look') + rng('game', 'fov', 60, 100, 1, 'Field of view') + chk('game', 'damageNumbers', 'Damage numbers') + chk('game', 'hitMarkers', 'Hit confirmation markers') + chk('game', 'buildPreview', 'Show build placement preview') + sel('game', 'eventOverride', [['auto', 'Automatic (UTC calendar)'], ['none', 'No event'], ['halloween', 'Haunted Frontier (Halloween)'], ['christmas', 'Winterfront Festival (Christmas)'], ['independence', 'Independence: 1776']], 'Seasonal event (preview / testing)');
  if (tab === 'gfx') body = `<p class="muted">Changes apply immediately and never affect gameplay. <b>Performance</b> suits Chromebooks and older laptops; <b>High</b> turns on the sharpest shadows, full grass and every effect. If a match runs slowly the game also lowers detail on its own.</p>` + sel('gfx', 'preset', [['performance', 'Performance — steady frame rate'], ['balanced', 'Balanced'], ['high', 'High — best visuals']], 'Graphics mode') + chk('gfx', 'shadows', 'Shadows') + sel('gfx', 'grass', [[0, 'Off'], [0.35, 'Sparse'], [0.6, 'Medium'], [1, 'Full']], 'Grass & flowers') + rng('gfx', 'renderScale', 0.5, 1, 0.05, 'Render resolution') + rng('gfx', 'viewDist', 250, 800, 10, 'View distance') + sel('gfx', 'effects', [['low', 'Low'], ['medium', 'Medium'], ['high', 'High']], 'Effects & particles') + sel('gfx', 'fpsCap', [[0, 'Uncapped (VSync)'], [30, '30 fps'], [60, '60 fps'], [120, '120 fps']], 'Frame-rate cap');
  if (tab === 'audio') body = [['master', 'Master'], ['music', 'Music & jingles'], ['sfx', 'Effects'], ['weapons', 'Weapons'], ['elemental', 'Elemental powers'], ['footsteps', 'Footsteps'], ['vehicles', 'Vehicles'], ['ambient', 'Environment'], ['ui', 'Interface']].map(([k, n]) => rng('audio', k, 0, 1, 0.05, n)).join('') + '<p class="muted" style="margin-top:8px">Voice chat needs online play, which this build doesn\'t include.</p>';
  if (tab === 'controls') body = `<p class="muted">Click a binding, then press the new key (Esc cancels). Mouse: left fire / build, right aim, middle ping, wheel cycles weapons.</p>` + Object.keys(BIND_LABEL).map(k => `<div class="set-row"><label>${BIND_LABEL[k]}</label><button class="btn small" data-bind="${k}">${INPUT.rebinding === k ? 'Press a key…' : keyLabel(S.binds[k])}</button></div>`).join('') + '<div class="row" style="margin-top:10px"><button class="btn small" id="resetBinds">Reset to defaults</button></div>';
  if (tab === 'pad') body = padSettingsHTML();
  if (tab === 'acc') body = sel('acc', 'colorblind', [['none', 'Off'], ['deut', 'Deuteranopia'], ['prot', 'Protanopia'], ['trit', 'Tritanopia']], 'Colour-blind mode') + chk('acc', 'subtitles', 'Subtitles for announcements') + rng('acc', 'textScale', 0.8, 1.6, 0.05, 'Text size') + rng('acc', 'hudScale', 0.7, 1.5, 0.05, 'HUD size') + chk('acc', 'shake', 'Camera shake') + chk('acc', 'flash', 'Full-strength damage flashes') + chk('acc', 'highContrast', 'High-contrast HUD outlines') + chk('acc', 'audioVis', 'Visual cues for damage sounds');
  if (tab === 'net') body = `<table class="stats"><tr><td>Connection</td><td>Offline (single-player)</td></tr><tr><td>Matchmaking region</td><td>—</td></tr><tr><td>Latency</td><td>0 ms (local)</td></tr><tr><td>Party, voice chat, mute, block, report</td><td>Need online servers</td></tr></table><p class="notice" style="margin-top:10px">This build runs entirely in your browser. Real 60-player online matches, accounts in the cloud, friends and voice chat need an authoritative game server and a database. They aren't faked here.</p>`;
  host.innerHTML = `<div class="subtabs">${tabs.map(([id, n]) => `<button class="btn small ${tab === id ? 'primary' : ''}" data-st="${id}">${n}</button>`).join('')}</div><div style="margin-top:10px">${body}</div>`;
  host.querySelectorAll('[data-st]').forEach(x => x.onclick = () => renderSettings(x.dataset.st, host));
  host.querySelectorAll('input[data-g],select[data-g]').forEach(x => x.onchange = x.oninput = () => { const g = x.dataset.g, k = x.dataset.k; let v = x.type === 'checkbox' ? x.checked : x.type === 'range' ? +x.value : x.value; if (k === 'fpsCap' || k === 'grass') v = +v; S[g][k] = v; if (k === 'preset') { Object.assign(S.gfx, gfxPresetValues(v)); GFXQ.auto = 0; SET.save(); renderSettings(tab, host); return; } SET.save(); });
  host.querySelectorAll('[data-bind]').forEach(x => x.onclick = () => { INPUT.rebinding = x.dataset.bind; x.textContent = 'Press a key…'; });
  host.querySelectorAll('[data-padbind]').forEach(x => x.onchange = () => { S.pad.binds = Object.assign({}, S.pad.binds || {}, { [x.dataset.padbind]: +x.value }); SET.save(); });
  const rb = host.querySelector('#resetBinds'); if (rb) rb.onclick = () => { S.binds = Object.assign({}, DEFAULT_BINDS); SET.save(); renderSettings(tab, host); };
  if (tab === 'pad') wirePadSettings(host);
  const rp = host.querySelector('#resetPad'); if (rp) rp.onclick = () => { S.pad.binds = {}; SET.save(); renderSettings(tab, host); };
}

// ready up → matchmaking (offline: the lobby fills with bots) → match. B / Circle or Esc cancels.
const LOBBY_MM = { on: false, timer: 0 };
function lobbyMatchmake(on) {
  let el = $('#mmPanel'); if (!el) { el = document.createElement('div'); el.id = 'mmPanel'; el.className = 'hidden'; document.body.appendChild(el); }
  clearTimeout(LOBBY_MM.timer);
  if (!on) { LOBBY_MM.on = false; el.classList.add('hidden'); return; }
  if (LOBBY_MM.on) return; LOBBY_MM.on = true; const m = MODES[MODE_SEL], id = playModeId(), build = BUILD_ON;
  el.innerHTML = `<div class="mm-box"><div class="lbl">READY</div><b>${esc(m.name)} · ${build ? 'Build' : 'Zero Build'}</b><div class="mm-bar"><i></i></div><div class="muted sm">Matchmaking — filling the lobby with bots…</div><button class="btn small" id="mmCancel">Cancel <span class="kbd">${INPUT.padActive ? padGlyph(1) : 'Esc'}</span></button></div>`;
  el.classList.remove('hidden'); $('#mmCancel').onclick = () => lobbyMatchmake(false); AUDIO.ui();
  LOBBY_MM.timer = setTimeout(() => { if (!LOBBY_MM.on) return; lobbyMatchmake(false); startMatch(id, { build }); }, 1200);
}

// ---------------------------------------------------------------------------
// Controller settings: layouts, sensitivity, remapping and the controller diagram
// ---------------------------------------------------------------------------
let PAD_DIAG_CTX = 'combat';
// diagram anchor points (on the controller drawing) and label positions
const PAD_POS = [[452, 150], [480, 122], [424, 122], [452, 94], [168, 52], [472, 52], [168, 26], [472, 26], [282, 110], [358, 110], [214, 172], [394, 196], [246, 188], [246, 224], [228, 206], [264, 206]];
const PAD_LBL = { 6: [18, 24], 4: [18, 56], 8: [18, 92], 10: [18, 128], 12: [18, 164], 14: [18, 200], 13: [18, 236], 15: [18, 272], 7: [622, 24], 5: [622, 56], 9: [622, 92], 3: [622, 128], 2: [622, 164], 1: [622, 200], 0: [622, 236], 11: [622, 272] };
function padActionsOn(L, ctx, b) { const names = Object.fromEntries(PAD_ACTIONS[ctx].map(a => [a[0], a[1]])); const out = []; for (const [act, v] of Object.entries(L[ctx])) { const n = PAD_SHORT_ACT[act] || names[act]; if (v === b) out.push(n); else if (Array.isArray(v) && v.includes(b)) out.push(n + ' (' + padGlyph(v) + ')'); } return out; }
const PAD_SHORT_ACT = { fire: 'Attack / M1', aim: 'Aim', build: 'Build (tap)', edit: 'Edit (hold)', interact: 'Reload / interact', switchWeapon: 'Switch weapon', ability1: 'Ability 1', ability2: 'Ability 2', ability3: 'Ability 3', super: 'Super (tap)', emote: 'Emotes (hold)', comms: 'Team comms', sprint: 'Sprint / auto-run', crouch: 'Crouch / slide', exitBuild: 'Exit build (tap)', place: 'Place piece', nextPiece: 'Next piece', prevPiece: 'Prev. piece', rotate: 'Rotate', material: 'Material', editSelect: 'Select / confirm', editReset: 'Reset edit', editCancel: 'Leave edit (tap)' };
function padDiagramSVG(L, ctx) {
  const st = padStyle(), G = PAD_GLYPH[st];
  let s = `<svg class="pad-diag" viewBox="0 0 640 300" role="img" aria-label="Controller diagram">
    <path d="M190 70 Q320 52 450 70 Q520 78 545 160 Q565 240 520 262 Q490 276 455 236 L410 200 Q320 186 230 200 L185 236 Q150 276 120 262 Q75 240 95 160 Q120 78 190 70 Z" fill="var(--pane2,#1b2740)" stroke="#6a7fa8" stroke-width="2"/>
    <rect x="140" y="18" width="56" height="20" rx="8" fill="#26344f" stroke="#6a7fa8"/><rect x="444" y="18" width="56" height="20" rx="8" fill="#26344f" stroke="#6a7fa8"/>
    <rect x="140" y="44" width="56" height="16" rx="6" fill="#26344f" stroke="#6a7fa8"/><rect x="444" y="44" width="56" height="16" rx="6" fill="#26344f" stroke="#6a7fa8"/>`;
  PAD_POS.forEach(([x, y], i) => {
    const r = i < 4 ? 13 : i === 10 || i === 11 ? 20 : i >= 12 ? 10 : i === 8 || i === 9 ? 9 : 0; if (!r) return;
    const fill = i < 4 ? PAD_FACE_COL[st][i] : '#2c3b5a'; s += `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}" stroke="#9fb3d8" stroke-width="1.5"/><text x="${x}" y="${y + 4}" text-anchor="middle" font-size="${i < 4 || i >= 12 ? 12 : 10}" fill="#fff" font-weight="700">${G[i]}</text>`;
  });
  for (const b in PAD_LBL) { const [lx, ly] = PAD_LBL[b], [ax, ay] = PAD_POS[b], acts = padActionsOn(L, ctx, +b), left = lx < 320, txt = acts.length ? acts.join(' · ') : '—';
    s += `<line x1="${ax}" y1="${ay}" x2="${left ? lx + 118 : lx - 118}" y2="${ly}" stroke="#4a5f88" stroke-width="1"/><text x="${lx}" y="${ly + 4}" text-anchor="${left ? 'start' : 'end'}" font-size="11" fill="${acts.length ? '#e8eefc' : '#6a7fa8'}"><tspan font-weight="700" fill="#ffd24a">${G[b]}</tspan> ${esc(txt.length > 40 ? txt.slice(0, 39) + '…' : txt)}</text>`; }
  return s + `<text x="214" y="290" text-anchor="middle" font-size="10" fill="#8aa0c8">Left stick: move</text><text x="394" y="290" text-anchor="middle" font-size="10" fill="#8aa0c8">Right stick: camera</text></svg>`;
}
function padSettingsHTML() {
  const S = padSettings(), L = padLayout(), st = padStyle(), conf = padConflicts(L), C = PAD_DIAG_CTX;
  const rng = (k, min, max, step, label, unit = '%') => `<div class="set-row"><label>${label}</label><span class="pv" id="pv_${k}">${S[k]}${unit}</span><input type="range" min="${min}" max="${max}" step="${step}" value="${S[k]}" data-pk="${k}" data-unit="${unit}"></div>`;
  const chk = (k, label) => `<div class="set-row"><label>${label}</label><input type="checkbox" ${S[k] ? 'checked' : ''} data-pk="${k}"></div>`;
  const opts = (cur) => [`<option value="-1" ${cur === -1 || cur == null ? 'selected' : ''}>Unbound</option>`].concat(PAD_NAMES[st].map((n, i) => `<option value="${i}" ${cur === i ? 'selected' : ''}>${n}</option>`), [`<option value="4+5" ${Array.isArray(cur) && cur.join() === '4,5' ? 'selected' : ''}>${PAD_NAMES[st][4]} + ${PAD_NAMES[st][5]}</option>`, `<option value="6+7" ${Array.isArray(cur) && cur.join() === '6,7' ? 'selected' : ''}>${PAD_NAMES[st][6]} + ${PAD_NAMES[st][7]}</option>`]).join('');
  const rows = PAD_ACTIONS[C].map(([act, label]) => { const b = L[C][act], cf = conf.filter(c => c.ctx === C && (c.a === act || c.b === act)), other = cf.map(c => (PAD_ACTIONS[C].find(a => a[0] === (c.a === act ? c.b : c.a)) || [])[1]);
    return `<div class="set-row prow ${cf.length ? 'conflict' : ''}"><label>${label}${cf.length ? `<small class="cf">Conflicts with ${esc(other.join(', '))}</small>` : ''}</label><button class="btn small pbtn" data-rb="${C}|${act}">${INPUT.padRebind && INPUT.padRebind.act === act && INPUT.padRebind.ctx === C ? 'Press a button…' : padGlyph(b)}</button><select data-rs="${C}|${act}">${opts(b)}</select></div>`; }).join('');
  const lays = (S.layouts || []).map((l, i) => `<div class="set-row"><label>${esc(l.name)}</label><button class="btn small" data-ll="${i}">Load</button><button class="btn small" data-ld="${i}">Delete</button></div>`).join('') || '<p class="muted sm">No saved layouts yet.</p>';
  return `<p class="muted">${INPUT.pad ? `Connected: <b>${esc(INPUT.pad.id.split('(')[0].trim())}</b> — ${st === 'ps' ? 'PlayStation' : 'Xbox'} button icons.` : 'No controller detected — connect one and press any button. Xbox, PlayStation and standard PC controllers work.'} Settings save automatically.</p>
  <div class="pad-presets">${PAD_PRESETS.map(([id, n]) => `<button class="btn small ${S.preset === id ? 'primary' : ''}" data-pp="${id}">${n}</button>`).join('')}
    <select data-pk="icons"><option value="auto" ${S.icons === 'auto' ? 'selected' : ''}>Icons: automatic</option><option value="xbox" ${S.icons === 'xbox' ? 'selected' : ''}>Icons: Xbox</option><option value="ps" ${S.icons === 'ps' ? 'selected' : ''}>Icons: PlayStation</option></select></div>
  <div class="subtabs" style="margin-top:8px">${Object.entries(PAD_CTX_NAME).map(([id, n]) => `<button class="btn small ${C === id ? 'primary' : ''}" data-pd="${id}">${n} layout</button>`).join('')}</div>
  ${padDiagramSVG(L, C)}
  ${conf.length ? `<p class="cf-warn">⚠ ${conf.length} conflicting binding${conf.length > 1 ? 's' : ''}: ${conf.map(c => `${PAD_CTX_NAME[c.ctx]} — ${c.a} / ${c.b}`).join('; ')}</p>` : '<p class="muted sm">No conflicting bindings.</p>'}
  <h3>Sensitivity</h3>
  ${rng('lookX', 0, 100, 1, 'Horizontal look speed')}${rng('lookY', 0, 100, 1, 'Vertical look speed')}${rng('adsX', 0, 100, 1, 'Horizontal ADS speed')}${rng('adsY', 0, 100, 1, 'Vertical ADS speed')}
  ${rng('buildMult', 1, 3, 0.1, 'Building sensitivity multiplier', '×')}${rng('editMult', 1, 3, 0.1, 'Editing sensitivity multiplier', '×')}
  ${rng('dzL', 0, 30, 1, 'Left stick deadzone')}${rng('dzR', 0, 30, 1, 'Right stick deadzone')}
  <div class="set-row"><label>Response curve</label><select data-pk="curve"><option value="exponential" ${S.curve === 'exponential' ? 'selected' : ''}>Exponential</option><option value="smooth" ${S.curve === 'smooth' ? 'selected' : ''}>Smooth</option><option value="linear" ${S.curve === 'linear' ? 'selected' : ''}>Linear</option></select></div>
  ${rng('aimAssist', 0, 100, 5, 'Aim assist strength')}${chk('invert', 'Invert vertical look')}
  <h3>Advanced</h3>
  ${chk('vibration', 'Vibration')}${chk('autoRun', 'Auto-run (double-tap sprint)')}${chk('turbo', 'Turbo building')}${chk('buildImmediate', 'Build immediately')}
  ${rng('editHold', 0, 0.5, 0.01, 'Edit hold time', ' s')}${rng('slideHold', 0.05, 0.5, 0.01, 'Slide hold time', ' s')}
  <h3>${PAD_CTX_NAME[C]} bindings <span class="muted sm">— click a button and press the new one on your controller, or pick from the list</span></h3>${rows}
  <h3>Layouts</h3>${lays}
  <div class="set-row"><input id="layoutName" type="text" maxlength="24" placeholder="Layout name" value="My layout ${(S.layouts || []).length + 1}"><button class="btn small" id="layoutSave">Save current layout</button></div>
  <div class="row" style="margin-top:8px"><button class="btn small" id="padRestoreBinds">Restore default bindings</button><button class="btn small" id="padRestoreAll">Restore recommended settings</button></div>`;
}
function wirePadSettings(host) {
  const S = padSettings(), re = () => renderSettings('pad', host);
  host.querySelectorAll('[data-pp]').forEach(b => b.onclick = () => { if (b.dataset.pp === 'custom' && !S.custom) S.custom = JSON.parse(JSON.stringify(padLayout())); S.preset = b.dataset.pp; SET.save(); re(); });
  host.querySelectorAll('[data-pd]').forEach(b => b.onclick = () => { PAD_DIAG_CTX = b.dataset.pd; re(); });
  host.querySelectorAll('[data-pk]').forEach(x => x.onchange = x.oninput = () => { const k = x.dataset.pk; let v = x.type === 'checkbox' ? x.checked : x.type === 'range' ? +x.value : x.value; S[k] = v; SET.save(); const pv = host.querySelector('#pv_' + k); if (pv) pv.textContent = v + x.dataset.unit; if (k === 'icons' && x.type !== 'range') re(); });
  host.querySelectorAll('[data-rb]').forEach(b => b.onclick = () => { const [ctx, act] = b.dataset.rb.split('|'); INPUT.padRebind = { ctx, act, chordOk: true }; b.textContent = 'Press a button…'; if (!INPUT.pad) toast('Connect a controller, or pick a button from the list'); });
  host.querySelectorAll('[data-rs]').forEach(x => x.onchange = () => { const [ctx, act] = x.dataset.rs.split('|'); const v = x.value.includes('+') ? x.value.split('+').map(Number) : +x.value; padSetBinding(ctx, act, v); re(); });
  host.querySelectorAll('[data-ll]').forEach(b => b.onclick = () => { const l = S.layouts[+b.dataset.ll]; S.custom = JSON.parse(JSON.stringify(l.map)); S.preset = 'custom'; SET.save(); toast(`Loaded “${esc(l.name)}”`); re(); });
  host.querySelectorAll('[data-ld]').forEach(b => b.onclick = () => { S.layouts.splice(+b.dataset.ld, 1); SET.save(); re(); });
  const sv = host.querySelector('#layoutSave'); if (sv) sv.onclick = () => { const name = (host.querySelector('#layoutName').value || 'Layout').trim().slice(0, 24); S.layouts = S.layouts || []; const ex = S.layouts.find(l => l.name === name); const map = JSON.parse(JSON.stringify(padLayout())); if (ex) ex.map = map; else S.layouts.push({ name, map }); SET.save(); toast(`Saved layout “${esc(name)}”`); re(); };
  const rb = host.querySelector('#padRestoreBinds'); if (rb) rb.onclick = () => { S.custom = null; S.preset = 'builderpro'; SET.save(); toast('Bindings restored to Builder Pro'); re(); };
  const ra = host.querySelector('#padRestoreAll'); if (ra) ra.onclick = () => { const keep = { layouts: S.layouts, custom: S.custom, preset: S.preset }; Object.assign(S, JSON.parse(JSON.stringify(PAD_DEFAULTS)), keep); SET.save(); toast('Recommended controller settings restored'); re(); };
}
