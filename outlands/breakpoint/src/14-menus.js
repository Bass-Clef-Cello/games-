// ============================================================================
// 14-menus — lobby, locker, two passes, challenges, Credit shop, The Vault,
// career, settings. All Credits here are earned in-game.
// ============================================================================
const LOBBY = { scene: new THREE.Scene(), cam: new THREE.PerspectiveCamera(40, innerWidth / innerHeight, 0.1, 200), rig: null, mates: [], active: false, spin: 0, preview: null };
(() => {
  const s = LOBBY.scene; s.fog = new THREE.Fog(0xbfe0f6, 40, 140);
  // sky dome with a soft vertical gradient
  const sg = new THREE.SphereGeometry(160, 24, 12), sc = new Float32Array(sg.attributes.position.count * 3), top = new THREE.Color(0x3f8fe6), hor = new THREE.Color(0xd8eeff), cc = new THREE.Color();
  for (let i = 0; i < sg.attributes.position.count; i++) { const y = sg.attributes.position.getY(i) / 160; cc.copy(hor).lerp(top, clamp(y * 1.6, 0, 1) ** 0.8); sc.set([cc.r, cc.g, cc.b], i * 3); }
  sg.setAttribute('color', new THREE.BufferAttribute(sc, 3)); s.add(new THREE.Mesh(sg, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, fog: false })));
  s.add(new THREE.HemisphereLight(0xd8ecff, 0x6a8a48, 1.4)); const d = new THREE.DirectionalLight(0xfff0d2, 2.6); d.position.set(4, 7, 6); d.castShadow = true; d.shadow.mapSize.set(1024, 1024); Object.assign(d.shadow.camera, { left: -6, right: 6, top: 6, bottom: -6 }); s.add(d);
  const rim = new THREE.DirectionalLight(0x9fd8ff, 1.2); rim.position.set(-5, 3, -5); s.add(rim);
  // ocean far below
  const sea = new THREE.Mesh(new THREE.PlaneGeometry(400, 400), new THREE.MeshPhongMaterial({ color: 0x2a9ad8, shininess: 80, specular: 0x9fd0ff })); sea.rotation.x = -Math.PI / 2; sea.position.y = -14; s.add(sea);
  // floating island: grassy top, earthy cliff sides tapering to a rocky point
  ARNG = mulberry32(5);
  const isl = (r, x, z, y) => {
    const b = new GeoBuilder();
    b.add(new THREE.CylinderGeometry(r, r * 0.96, 0.35, 28).translate(0, -0.18, 0), 0x6cbf4a, { grad: [-0.35, 0, 0.85, 1.08] });
    b.add(new THREE.CylinderGeometry(r * 0.97, r * 0.55, 1.6, 16).translate(0, -1.15, 0), 0x9a7448, { jit: 0.06, grad: [-1.9, -0.35, 0.65, 1] });
    b.add(new THREE.ConeGeometry(r * 0.55, 2.4, 12).rotateX(Math.PI).translate(0, -3.1, 0), 0x8a857e, { jit: 0.08, flat: true });
    const m = new THREE.Mesh(b.build(), new THREE.MeshLambertMaterial({ vertexColors: true })); m.position.set(x, y, z); m.receiveShadow = true; m.castShadow = true; s.add(m); return m;
  };
  LOBBY.islands = [isl(2.6, 0, 0, 0), isl(1.25, -2.9, -1.6, 0.05), isl(1.25, 2.9, -1.6, 0.05)];
  const G2 = treeGeos(); const tree = new THREE.Mesh(G2.oak[0], foliageMat({ sway: 0.015 })); tree.position.set(-1.6, -0.05, -1.7); tree.scale.setScalar(0.55); tree.castShadow = true; s.add(tree);
  for (const [x, z, sc2] of [[1.9, -0.9, 0.35], [2.1, 0.6, 0.22], [-2.1, 0.8, 0.26]]) { const r = new THREE.Mesh(G2.rock[0], new THREE.MeshLambertMaterial({ vertexColors: true })); r.position.set(x, 0, z); r.scale.setScalar(sc2); r.castShadow = true; s.add(r); }
  const tuft = COVER.tuft(10, 0.36, 0.035, 0.42), flower = COVER.flower(0xff6b8a), fmat = foliageMat({ double: true, sway: 0.22 });
  for (const [g, n, col] of [[tuft, 70, 0x7ccb52], [flower, 14, 0xffffff]]) { const im = new THREE.InstancedMesh(g, fmat, n); for (let i = 0; i < n; i++) { const a = ARNG() * 6.28, r = 0.9 + ARNG() * 1.6; _gm.compose(_kp.set(Math.cos(a) * r, 0, Math.sin(a) * r), _gq.setFromAxisAngle(_ky, ARNG() * 6), _ks.setScalar(0.8 + ARNG() * 0.6)); im.setMatrixAt(i, _gm); im.setColorAt(i, _gc.set(col).multiplyScalar(0.85 + ARNG() * 0.3)); } s.add(im); }
  const ring = new THREE.Mesh(new THREE.TorusGeometry(1.25, 0.035, 8, 64), new THREE.MeshBasicMaterial({ color: 0xffd24a })); ring.rotation.x = Math.PI / 2; ring.position.y = 0.02; s.add(ring); LOBBY.ring = ring;
  // drifting clouds around the stage
  LOBBY.clouds = []; const cg = new GeoBuilder(); for (let i = 0; i < 6; i++) { const g = new THREE.IcosahedronGeometry(0.6 + ARNG() * 0.4, 1); g.translate((i - 2.5) * 0.6, ARNG() * 0.2, ARNG() * 0.3); cg.add(g, 0xffffff, { grad: [-0.4, 0.8, 0.82, 1.05] }); }
  const cgeo = cg.build(), cmat = new THREE.MeshBasicMaterial({ vertexColors: true });
  for (let i = 0; i < 9; i++) { const c = new THREE.Mesh(cgeo, cmat); c.position.set(-40 + i * 10 + ARNG() * 4, -2 + ARNG() * 14, -30 - ARNG() * 30); c.scale.setScalar(2 + ARNG() * 3); s.add(c); LOBBY.clouds.push(c); }
  LOBBY.decor = new THREE.Group(); s.add(LOBBY.decor);
  LOBBY.cam.position.set(0, 1.4, 7.4); LOBBY.cam.lookAt(0, 1.0, 0);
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
  for (let i = 0; i < n; i++) { const c = randomBotCosmetics(); const r = buildCharacter(outfitFor(c.skin)); r.root.position.set(i ? 2.9 : -2.9, 0.05, -1.6); r.root.scale.setScalar(0.92); r.root.rotation.y = i ? -0.3 : 0.3; LOBBY.scene.add(r.root); LOBBY.mates.push(r); }
}
function renderLobby(dt) {
  if (LOBBY.rig) { animateRig(LOBBY.rig, { speed: 0, state: LOBBY.rig.anim.emote ? 'emote' : 'idle' }, dt); LOBBY.rig.root.rotation.y += LOBBY.spin * dt; if (LOBBY.rig.anim.emote && LOBBY.rig.anim.t - LOBBY.rig.anim.emoteT0 > 4) LOBBY.rig.anim.emote = null; }
  for (const m of LOBBY.mates) animateRig(m, { speed: 0, state: 'idle' }, dt);
  LOBBY.cam.aspect = innerWidth / innerHeight; LOBBY.cam.updateProjectionMatrix();
  const wide = innerWidth > 820, t = ART.uTime.value; LOBBY.cam.position.set((wide ? -0.4 : 0) + Math.sin(t * 0.15) * 0.25, 1.35 + Math.sin(t * 0.21) * 0.08, 7.4); LOBBY.cam.lookAt(wide ? -0.4 : 0, 1.0, 0);
  for (const c of LOBBY.clouds) { c.position.x += dt * 0.6; if (c.position.x > 50) c.position.x = -50; }
  LOBBY.islands.forEach((m, i) => { m.position.y = (i ? 0.05 : 0) + Math.sin(t * 0.8 + i) * 0.04; }); if (LOBBY.ring) LOBBY.ring.material.color.setHSL(0.12, 1, 0.55 + Math.sin(t * 2) * 0.08);
  renderer.render(LOBBY.scene, LOBBY.cam);
}
let TAB = 'play', MODE_SEL = 'solo';
const MON = ['', 'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const TABS = [['play', 'Play'], ['locker', 'Locker'], ['passes', 'Passes'], ['challenges', 'Challenges'], ['shop', 'Shop'], ['vault', 'Vault'], ['career', 'Career'], ['settings', 'Settings']];
function showMenu() {
  $('#hud').classList.add('hidden'); $('#menu').classList.remove('hidden'); closeOverlay(); LOBBY.active = true;
  lobbySeason(); lobbyCharacter(SAVE.data.equipped.skin, SAVE.data.equipped.back); lobbyMates(MODES[MODE_SEL].team > 1 ? 2 : 0);
  $('#nav').innerHTML = TABS.map(([id, n]) => `<button class="tab ${TAB === id ? 'on' : ''}" data-tab="${id}">${n}</button>`).join('');
  $$('#nav .tab').forEach(b => b.onclick = () => { AUDIO.init(); AUDIO.ui(); TAB = b.dataset.tab; LOBBY.preview = null; showMenu(); });
  updateChips(); renderTab();
}
function updateChips() { $('#lvlChip').innerHTML = `Level ${SAVE.level()} <span class="prog" style="width:70px;display:inline-block"><i style="width:${SAVE.levelProgress() * 100}%"></i></span>`; $('#crChip').textContent = `◈ ${SAVE.data.credits.toLocaleString()} Credits`; }
function renderTab() {
  const b = $('#tabBody');
  ({ play: tabPlay, locker: tabLocker, passes: tabPasses, challenges: tabChallenges, shop: tabShop, vault: tabVault, career: tabCareer, settings: () => { b.innerHTML = '<div class="full"><div class="pane" id="setHost"></div></div>'; renderSettings(SET_TAB, $('#setHost')); } })[TAB](b);
}
function bannerHTML(id) { const it = COSMETICS[id] || COSMETICS.ban_default; return `<div style="width:54px;height:54px;border-radius:9px;display:flex;align-items:center;justify-content:center;font-size:28px;background:linear-gradient(135deg,${it.c1},${it.c2})">${it.icon}</div>`; }
function tabPlay(b) {
  const ev = eventFor(), E = ev ? CONFIG.events[ev] : null, m = MODES[MODE_SEL];
  b.innerHTML = `<div class="left">
    <div class="pane"><div class="row">${bannerHTML(SAVE.data.equipped.banner)}<div><div class="head" style="font-size:26px">${esc(SAVE.data.name)}</div><div class="muted">Level ${SAVE.level()} · ${SAVE.data.career.wins} wins · ${SAVE.data.career.elims} eliminations</div></div></div></div>
    ${E ? `<div class="pane"><div class="head" style="font-size:24px;color:var(--amber)">Live event · ${esc(E.name)}</div><p class="muted" style="margin-top:4px">${ev === 'halloween' ? 'Nightfall Royale: haunted Timberfall, Hollowpoint and Meridian. Defeat the Pumpkin Warden at Haunted Manor for the Spectral Core.' : ev === 'christmas' ? 'Frostfront: snow over Meridian, Verdant Valley, Frostline Station and Northstar Village. Defeat the Frostbound Sentinel for the Aurora Core.' : 'Flags across the Frontier and fireworks over every match.'} Event cosmetics are in the Shop.</p></div>` : `<div class="pane"><div class="head" style="font-size:22px">Season events</div><p class="muted" style="margin-top:4px">${Object.values(CONFIG.events).map(e => `${e.name}: ${MON[e.start[0]]} ${e.start[1]} → ${MON[e.end[0]]} ${e.end[1]} (UTC)`).join('<br>')}</p></div>`}
    <div class="pane"><div class="head" style="font-size:22px">Daily challenges</div>${SAVE.data.challenges.daily.map(c => `<div style="margin-top:8px"><div class="spread"><span>${c.done ? '✔ ' : ''}${esc(c.text)}</span><span class="muted">◈ ${c.reward}</span></div><div class="prog" style="margin-top:4px"><i style="width:${c.prog / c.goal * 100}%"></i></div></div>`).join('')}</div>
  </div>
  <div class="side">
    <div class="pane"><div class="muted" style="font-weight:600;margin-bottom:8px">SELECT MODE</div><div class="mode">${Object.entries(MODES).map(([id, M]) => `<button class="${MODE_SEL === id ? 'on' : ''}" data-mode="${id}"><b>${M.name}</b><small>${M.sub}</small></button>`).join('')}</div></div>
    <div class="pane"><div class="notice">${m.training ? 'Practice weapons, building, vehicles and all six elemental powers against target dummies.' : `<b>Offline match:</b> you + ${CONFIG.maxParticipants - 1} bots, every one labelled <span class="botTag">BOT</span>. Bot skill: 30% Really Bad · 30% Bad · 22% OK · 15% Good · 3% Really Good. Online play with real people needs a multiplayer server, which this build does not include.`}</div></div>
    <button class="btn primary playbtn" id="playBtn">PLAY</button>
  </div>`;
  $$('[data-mode]').forEach(x => x.onclick = () => { MODE_SEL = x.dataset.mode; AUDIO.ui(); lobbyMates(MODES[MODE_SEL].team > 1 ? 2 : 0); tabPlay(b); });
  $('#playBtn').onclick = () => { AUDIO.init(); AUDIO.resume(); startMatch(MODE_SEL); };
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
  if (tab === 'pad') { const B = INPUT.padBinds(); body = `<p class="muted">${INPUT.pad ? 'Connected: ' + esc(INPUT.pad.id) : 'No controller detected — press any button on your controller.'} Default layout is Builder-Pro-style; in build mode RT wall, LT ramp, LB floor, RB roof.</p>` + rng('pad', 'sensX', 0.2, 3, 0.05, 'Horizontal look sensitivity') + rng('pad', 'sensY', 0.2, 3, 0.05, 'Vertical look sensitivity') + rng('pad', 'adsSens', 0.2, 1.5, 0.05, 'Aim sensitivity') + rng('pad', 'buildSens', 0.2, 2, 0.05, 'Build-mode sensitivity') + rng('pad', 'dzL', 0, 0.4, 0.01, 'Left stick dead zone') + rng('pad', 'dzR', 0, 0.4, 0.01, 'Right stick dead zone') + rng('pad', 'dzT', 0, 0.5, 0.01, 'Trigger dead zone') + sel('pad', 'curve', [['linear', 'Linear'], ['exponential', 'Exponential']], 'Response curve') + chk('pad', 'invert', 'Invert camera') + chk('pad', 'vibration', 'Vibration') + Object.keys(PAD_LABEL).map(k => `<div class="set-row"><label>${PAD_LABEL[k]}</label><select data-padbind="${k}">${PAD_BTN.map((n, i) => `<option value="${i}" ${B[k] === i ? 'selected' : ''}>${n}</option>`).join('')}</select></div>`).join('') + '<div class="row" style="margin-top:10px"><button class="btn small" id="resetPad">Reset controller layout</button></div>'; }
  if (tab === 'acc') body = sel('acc', 'colorblind', [['none', 'Off'], ['deut', 'Deuteranopia'], ['prot', 'Protanopia'], ['trit', 'Tritanopia']], 'Colour-blind mode') + chk('acc', 'subtitles', 'Subtitles for announcements') + rng('acc', 'textScale', 0.8, 1.6, 0.05, 'Text size') + rng('acc', 'hudScale', 0.7, 1.5, 0.05, 'HUD size') + chk('acc', 'shake', 'Camera shake') + chk('acc', 'flash', 'Full-strength damage flashes') + chk('acc', 'highContrast', 'High-contrast HUD outlines') + chk('acc', 'audioVis', 'Visual cues for damage sounds');
  if (tab === 'net') body = `<table class="stats"><tr><td>Connection</td><td>Offline (single-player)</td></tr><tr><td>Matchmaking region</td><td>—</td></tr><tr><td>Latency</td><td>0 ms (local)</td></tr><tr><td>Party, voice chat, mute, block, report</td><td>Need online servers</td></tr></table><p class="notice" style="margin-top:10px">This build runs entirely in your browser. Real 60-player online matches, accounts in the cloud, friends and voice chat need an authoritative game server and a database. They aren't faked here.</p>`;
  host.innerHTML = `<div class="subtabs">${tabs.map(([id, n]) => `<button class="btn small ${tab === id ? 'primary' : ''}" data-st="${id}">${n}</button>`).join('')}</div><div style="margin-top:10px">${body}</div>`;
  host.querySelectorAll('[data-st]').forEach(x => x.onclick = () => renderSettings(x.dataset.st, host));
  host.querySelectorAll('input[data-g],select[data-g]').forEach(x => x.onchange = x.oninput = () => { const g = x.dataset.g, k = x.dataset.k; let v = x.type === 'checkbox' ? x.checked : x.type === 'range' ? +x.value : x.value; if (k === 'fpsCap' || k === 'grass') v = +v; S[g][k] = v; if (k === 'preset') { Object.assign(S.gfx, gfxPresetValues(v)); GFXQ.auto = 0; SET.save(); renderSettings(tab, host); return; } SET.save(); });
  host.querySelectorAll('[data-bind]').forEach(x => x.onclick = () => { INPUT.rebinding = x.dataset.bind; x.textContent = 'Press a key…'; });
  host.querySelectorAll('[data-padbind]').forEach(x => x.onchange = () => { S.pad.binds = Object.assign({}, S.pad.binds || {}, { [x.dataset.padbind]: +x.value }); SET.save(); });
  const rb = host.querySelector('#resetBinds'); if (rb) rb.onclick = () => { S.binds = Object.assign({}, DEFAULT_BINDS); SET.save(); renderSettings(tab, host); };
  const rp = host.querySelector('#resetPad'); if (rp) rp.onclick = () => { S.pad.binds = {}; SET.save(); renderSettings(tab, host); };
}
