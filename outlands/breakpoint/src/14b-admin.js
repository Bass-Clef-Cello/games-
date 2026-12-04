// ---------------------------------------------------------------------------
// Owner codes — a hidden panel in Settings. Each 16-character code unlocks
// a group of owner (admin) abilities. Only salted SHA-256 hashes of the codes
// live here; the codes themselves are never stored in the game.
// The panel is revealed by clicking the Settings "Network" tab five times
// quickly.
// ---------------------------------------------------------------------------
const ADMIN_SALT = 'ob:owner:v1:491d07d7f8a9';
const ADMIN_CODES = {
  '865812a0e5793dd3ad5f688d853e463bd0b35f19639b1294768f8ebf6638db95': 'owner',
  'b1df2c67de6936e338304d51e0c240bf934b27fa39b0448a654b79df000916b9': 'god',
  '08ea8500185a81892aacc8b1a236601bd3f223117dc169eeba0453a748d6d68d': 'supply',
  'b767b2e87a4bffcad3bcaba23a1ace016890790709c0a4b7777b3d60a6b63ad6': 'vault',
  'a5849eefa9d9594ac615285108cc085402c3cdc3fa06768e1d7b91ce3ed8ca70': 'arsenal',
  'b837326a7a54c88fe4d5aa70ee7dcba9593959dc2bbc109017bc4603fc97e8e0': 'mobility',
  'f07c219ad8eb82951cac5ee1de3ceeb16d8ae94f58090dc7c4d3f4cc8724e693': 'world',
};
const ADMIN_GROUPS = {
  owner: 'Owner — every ability below',
  god: 'Survival — god mode, full health and shields',
  supply: 'Supplies — infinite ammo and building materials',
  vault: 'Vault — every cosmetic, both passes maxed, credits',
  arsenal: 'Arsenal — top weapon loadout and supply drops on demand',
  mobility: 'Mobility — fly, super speed, map teleport',
  world: 'World — storm control, weather, invisibility to bots, instant win',
};
// compact synchronous SHA-256 (works on file:// and anywhere crypto.subtle is missing)
function adminSha256(str) {
  const K = [], H0 = []; let n = 2, c = 0;
  const frac = x => (x - Math.floor(x)) * 4294967296 | 0;
  while (c < 64) { let p = true; for (let d = 2; d * d <= n; d++) if (n % d === 0) { p = false; break; } if (p) { if (c < 8) H0[c] = frac(Math.pow(n, 1 / 2)); K[c++] = frac(Math.pow(n, 1 / 3)); } n++; }
  const bytes = Array.from(new TextEncoder().encode(str)), L = bytes.length * 8; bytes.push(0x80);
  while (bytes.length % 64 !== 56) bytes.push(0);
  for (let i = 7; i >= 0; i--) bytes.push(i >= 4 ? 0 : (L >>> (i * 8)) & 255);
  const h = H0.slice(), w = new Array(64), r = (x, k) => (x >>> k) | (x << (32 - k));
  for (let o = 0; o < bytes.length; o += 64) {
    for (let i = 0; i < 16; i++) w[i] = (bytes[o + i * 4] << 24) | (bytes[o + i * 4 + 1] << 16) | (bytes[o + i * 4 + 2] << 8) | bytes[o + i * 4 + 3];
    for (let i = 16; i < 64; i++) { const s0 = r(w[i - 15], 7) ^ r(w[i - 15], 18) ^ (w[i - 15] >>> 3), s1 = r(w[i - 2], 17) ^ r(w[i - 2], 19) ^ (w[i - 2] >>> 10); w[i] = (w[i - 16] + s0 + w[i - 7] + s1) | 0; }
    let [a, b, cc, d, e, f, g, hh] = h;
    for (let i = 0; i < 64; i++) {
      const t1 = (hh + (r(e, 6) ^ r(e, 11) ^ r(e, 25)) + ((e & f) ^ (~e & g)) + K[i] + w[i]) | 0, t2 = ((r(a, 2) ^ r(a, 13) ^ r(a, 22)) + ((a & b) ^ (a & cc) ^ (b & cc))) | 0;
      hh = g; g = f; f = e; e = (d + t1) | 0; d = cc; cc = b; b = a; a = (t1 + t2) | 0;
    }
    [a, b, cc, d, e, f, g, hh].forEach((v, i) => h[i] = (h[i] + v) | 0);
  }
  return h.map(v => (v >>> 0).toString(16).padStart(8, '0')).join('');
}

const ADMIN = {
  revealT: [], shown: false, fails: 0, lockUntil: 0,
  state() { const d = SAVE.data; if (!d.admin || typeof d.admin !== 'object') d.admin = { groups: {}, on: {} }; d.admin.groups = d.admin.groups || {}; d.admin.on = d.admin.on || {}; return d.admin; },
  has(g) { const s = this.state(); return !!(s.groups.owner || s.groups[g]); },
  on(k) { const d = SAVE.data && SAVE.data.admin; return !!(d && d.on && d.on[k]); },
  any() { const s = this.state(); return Object.keys(s.groups).length > 0; },
  redeem(raw) {
    if (Date.now() < this.lockUntil) return { ok: false, msg: `Too many wrong codes. Try again in ${Math.ceil((this.lockUntil - Date.now()) / 1000)} s.` };
    const norm = String(raw || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (norm.length !== 16) return { ok: false, msg: 'Codes are 16 characters long (dashes optional).' };
    const g = ADMIN_CODES[adminSha256(ADMIN_SALT + norm)];
    if (!g) { this.fails++; if (this.fails >= 5) { this.fails = 0; this.lockUntil = Date.now() + 30000; } return { ok: false, msg: 'That code is not valid.' }; }
    this.fails = 0; const s = this.state(); const was = !!s.groups[g]; s.groups[g] = Date.now(); SAVE.save();
    return { ok: true, group: g, msg: was ? `Already unlocked: ${ADMIN_GROUPS[g]}` : `Unlocked: ${ADMIN_GROUPS[g]}` };
  },
  toggle(k, v) { const s = this.state(); s.on[k] = v; SAVE.save(); },
  lock() { const d = SAVE.data; d.admin = { groups: {}, on: {} }; SAVE.save(); },
  inMatch() { return MATCH && !LOBBY.active && PLAYER && MATCH.phase !== 'ended'; },
};

// toggles: key, group, label
const ADMIN_TOGGLES = [
  ['god', 'god', 'God mode (no damage, health and shields stay full)'],
  ['ammo', 'supply', 'Infinite ammo (magazines never empty, no reloads)'],
  ['mats', 'supply', 'Infinite building materials'],
  ['fly', 'mobility', 'Fly (Jump rises, Crouch descends)'],
  ['speed', 'mobility', 'Super speed (×2.2)'],
  ['tp', 'mobility', 'Teleport by clicking the full map'],
  ['ghost', 'world', 'Invisible to bots'],
  ['storm', 'world', 'Freeze the storm'],
];

// the per-frame effects (called from updateMatch while a match runs)
function adminTick(dt) {
  if (!SAVE.data || !SAVE.data.admin || !PLAYER || NET.live) return; // owner abilities are offline-only
  const a = PLAYER; if (!a.alive) return;
  if (ADMIN.on('god') && ADMIN.has('god')) { a.invuln = Math.max(a.invuln || 0, 0.25); a.hp = Math.max(a.hp, 100); a.shield = Math.max(a.shield, 100); a.stormAcc = 0; }
  if (ADMIN.on('ammo') && ADMIN.has('supply')) { for (const s of a.slots) if (s && s.kind === 'weapon' && WEAPONS[s.wid]) s.mag = WEAPONS[s.wid].mag; for (const t in a.ammo) a.ammo[t] = 999; if (a.reloadT > 0) a.reloadT = 0; }
  if (ADMIN.on('mats') && ADMIN.has('supply')) for (const m in a.mats) a.mats[m] = 999;
}
const adminSpeed = a => a === PLAYER && !NET.live && ADMIN.on('speed') && ADMIN.has('mobility') ? 2.2 : 1;
const adminFly = a => a === PLAYER && !NET.live && ADMIN.on('fly') && ADMIN.has('mobility') && a.state === 'ground';
const adminGhost = t => t === PLAYER && !NET.live && ADMIN.on('ghost') && ADMIN.has('world');
const adminStormFrozen = () => !NET.live && ADMIN.on('storm') && ADMIN.has('world');

// one-shot actions
const ADMIN_ACTIONS = [
  ['heal', 'god', 'Full heal now', () => { const a = PLAYER; if (!a || !a.alive) return 'Only in a match.'; if (a.state === 'downed') { a.state = 'ground'; a.downHp = 0; } a.hp = 100; a.shield = 100; return 'Fully healed.'; }],
  ['loadout', 'arsenal', 'Give top loadout', () => {
    const a = PLAYER; if (!ADMIN.inMatch() || !a.alive) return 'Only in a match.';
    const pickCat = cat => Object.values(WEAPONS).filter(w => w.cat === cat && !w.noLoot).sort((x, y) => (y.dmg * y.rate) - (x.dmg * x.rate))[0];
    const ids = [pickCat('ar'), pickCat('shotgun'), pickCat('sniper'), EXOTIC_IDS.length ? WEAPONS[pick(EXOTIC_IDS)] : pickCat('smg')].filter(Boolean);
    ids.forEach((w, i) => { a.slots[i] = { kind: 'weapon', wid: w.id, rarity: i === 3 ? 'exotic' : 'legendary', mag: w.mag }; });
    a.slots[4] = { kind: 'heal', hid: 'shieldbat', count: HEALS.shieldbat.stack };
    for (const t in a.ammo) a.ammo[t] = 999; for (const m in a.mats) a.mats[m] = 999; a.mode = 'slot'; a.sel = 0;
    return 'Loadout delivered.';
  }],
  ['drop', 'arsenal', 'Call a supply drop', () => { if (!ADMIN.inMatch()) return 'Only in a match.'; const a = PLAYER, f = rand(0, 6.28); spawnSupplyDrop(a.pos.x + Math.cos(f) * 12, a.pos.z + Math.sin(f) * 12); return 'Supply drop inbound.'; }],
  ['win', 'world', 'Eliminate every opponent', () => { if (!ADMIN.inMatch() || MATCH.phase !== 'live') return 'Only during a live match.'; let n = 0; for (const t of ACTORS.slice()) if (t.alive && t !== PLAYER && t.team !== PLAYER.team && !t.dummy) { eliminate(t, PLAYER, { kind: 'admin' }); n++; } return n + ' opponents eliminated.'; }],
  ['skipstorm', 'world', 'Advance the storm', () => { if (!ADMIN.inMatch() || !MATCH.zone) return 'Only in a match.'; MATCH.zone.timer = 0.01; return 'Storm advanced.'; }],
  ['cosmetics', 'vault', 'Unlock every cosmetic', () => { let n = 0; for (const id in COSMETICS) if (COSMETICS[id].type !== 'credits' && !SAVE.data.owned[id]) { SAVE.data.owned[id] = Date.now(); n++; } SAVE.save(); return n + ' cosmetics unlocked.'; }],
  ['passes', 'vault', 'Max both passes', () => { let mx = 0; for (const pid in CONFIG.passes) { const c = CONFIG.passes[pid]; mx = Math.max(mx, c.tiers * c.xpPerTier); } SAVE.data.season.passXP = Math.max(SAVE.data.season.passXP, mx); SAVE.syncPass(true); SAVE.save(); return 'Both passes maxed.'; }],
  ['credits', 'vault', 'Add 50,000 credits', () => { SAVE.addCredits(50000, 'Owner grant'); SAVE.save(); return '50,000 credits added.'; }],
];

function renderAdminPanel(host, retab) {
  const s = ADMIN.state();
  const unlocked = Object.keys(ADMIN_GROUPS).filter(g => s.groups[g]);
  let h = `<p class="muted">Owner codes are 16 characters (for example <code>XXXX-XXXX-XXXX-XXXX</code>). Each code unlocks a group of owner abilities on this device.</p>
  <div class="set-row" style="grid-template-columns:1fr minmax(0,340px)"><label>Enter code</label><div style="display:flex;gap:6px"><input id="admCode" type="password" autocomplete="off" spellcheck="false" maxlength="24" placeholder="XXXX-XXXX-XXXX-XXXX" style="flex:1;min-width:0;font-family:monospace;letter-spacing:1px;background:rgba(0,0,0,.35);color:inherit;border:1px solid var(--line);border-radius:8px;padding:6px 9px"><button class="btn small primary" id="admGo">Redeem</button></div></div>
  <div id="admMsg" class="muted" style="min-height:1.4em;margin:4px 0 8px"></div>`;
  if (unlocked.length) {
    h += `<h4 style="margin:10px 0 4px">Unlocked</h4><div class="muted">${unlocked.map(g => ADMIN_GROUPS[g]).join('<br>')}</div>`;
    const tg = ADMIN_TOGGLES.filter(([, g]) => ADMIN.has(g));
    if (tg.length) h += `<h4 style="margin:12px 0 4px">Abilities</h4>` + tg.map(([k, , n]) => `<div class="set-row"><label>${n}</label><input type="checkbox" data-adm="${k}" ${ADMIN.on(k) ? 'checked' : ''}></div>`).join('');
    const ac = ADMIN_ACTIONS.filter(([, g]) => ADMIN.has(g));
    if (ac.length) h += `<h4 style="margin:12px 0 6px">Actions</h4><div class="row" style="flex-wrap:wrap;gap:6px">` + ac.map(([k, , n]) => `<button class="btn small" data-admact="${k}">${n}</button>`).join('') + `</div>`;
    if (ADMIN.has('world')) h += `<div class="set-row" style="margin-top:8px"><label>Weather</label><select id="admWx"><option value="">Natural</option>${Object.keys(W_NAMES).map(k => `<option value="${k}" ${WEATHER.forced === k ? 'selected' : ''}>${W_NAMES[k]}</option>`).join('')}</select></div>`;
    h += `<div class="row" style="margin-top:14px"><button class="btn small" id="admLock">Lock owner abilities on this device</button></div>`;
  }
  host.innerHTML = h;
  const msg = t => { const m = host.querySelector('#admMsg'); if (m) m.textContent = t; };
  const inp = host.querySelector('#admCode');
  const go = () => { const r = ADMIN.redeem(inp.value); inp.value = ''; if (r.ok) { AUDIO.tone && AUDIO.tone('ui', { f: 880, dur: 0.12, vol: 0.12 }); toast(r.msg); retab(); setTimeout(() => { const m = $('#admMsg'); if (m) m.textContent = r.msg; }, 0); } else msg(r.msg); };
  host.querySelector('#admGo').onclick = go;
  inp.onkeydown = e => { if (e.key !== 'Escape') e.stopPropagation(); if (e.key === 'Enter') go(); };
  inp.onkeyup = e => e.stopPropagation();
  host.querySelectorAll('[data-adm]').forEach(x => x.onchange = () => { ADMIN.toggle(x.dataset.adm, x.checked); msg((x.checked ? 'On: ' : 'Off: ') + ADMIN_TOGGLES.find(t => t[0] === x.dataset.adm)[2]); });
  host.querySelectorAll('[data-admact]').forEach(x => x.onclick = () => { const A = ADMIN_ACTIONS.find(t => t[0] === x.dataset.admact); if (!A || !ADMIN.has(A[1])) return; if (NET.live && !['cosmetics', 'passes', 'credits'].includes(A[0])) { msg('Owner abilities are switched off in online matches.'); return; } msg(A[3]()); try { updateChips(); } catch (e) { } });
  const wx = host.querySelector('#admWx'); if (wx) wx.onchange = () => { WEATHER.forced = wx.value || null; if (wx.value) setWeather(wx.value); msg(wx.value ? 'Weather locked to ' + W_NAMES[wx.value] + '.' : 'Weather follows nature again.'); };
  const lk = host.querySelector('#admLock'); if (lk) lk.onclick = () => { ADMIN.lock(); WEATHER.forced = null; retab(); };
}

// the hidden reveal: five quick clicks on Settings → Network
function adminSettingsHook(tab, host) {
  const net = host.querySelector('[data-st="net"]');
  if (net) net.addEventListener('click', () => {
    const now = performance.now(); ADMIN.revealT = ADMIN.revealT.filter(t => now - t < 6000); ADMIN.revealT.push(now);
    if (ADMIN.revealT.length >= 5) { ADMIN.revealT = []; ADMIN.shown = true; setTimeout(() => renderSettings('owner', host), 0); }
  }, true);
  if (tab === 'owner') {
    const bar = host.querySelector('.subtabs'); if (bar) { const b = document.createElement('button'); b.className = 'btn small primary'; b.dataset.st = 'owner'; b.textContent = 'Codes'; bar.appendChild(b); }
    const body = host.querySelector('#setBody'); if (body) renderAdminPanel(body, () => renderSettings('owner', host));
  }
}

// map teleport: clicking the full map moves the player there instead of pinging
$('#bigCanvas').addEventListener('click', e => {
  if (!(!NET.live && ADMIN.on('tp') && ADMIN.has('mobility') && ADMIN.inMatch() && PLAYER.alive && (PLAYER.state === 'ground' || PLAYER.state === 'fall' || PLAYER.state === 'glide'))) return;
  e.stopImmediatePropagation();
  const r = e.target.getBoundingClientRect(); const x = (e.clientX - r.left) / r.width * WORLD.size - WORLD.half, z = (e.clientY - r.top) / r.height * WORLD.size - WORLD.half;
  const a = PLAYER; a.pos.set(x, groundAt(x, z, 999) + 0.5, z); a.vel.set(0, 0, 0); a.state = 'ground'; a.onGround = false; a.fallVy = 0;
  toggleMap(); toast('Teleported to ' + (nearestPOI(x, z)?.name || 'the wilds'));
}, true);
