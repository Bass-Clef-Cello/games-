// DOM user interface: lobby panels, shop, locker, trading, leaderboard,
// role reveal, results, toasts, banners and chat.
import { CATALOG, ITEM, RARITY, SLOTS, DEFAULTS, levelProgress } from '/shared/cosmetics.js';
import { ABILITIES, RULES } from '/shared/constants.js';
import { buildMap } from '/shared/maps.js';
import { C, E } from '/shared/world.js';

export const $ = id => document.getElementById(id);
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const hex = n => '#' + (n >>> 0).toString(16).padStart(6, '0');

export function toast(msg, cls = '', ms = 4200) {
  const el = document.createElement('div'); el.className = 'toast ' + cls; el.textContent = msg;
  const box = $('toasts'); box.prepend(el);
  while (box.children.length > 6) box.lastChild.remove();
  setTimeout(() => el.classList.add('out'), ms); setTimeout(() => el.remove(), ms + 600);
}
let bannerTimer = 0;
export function banner(text, sub = '', color = '#fff', ms = 3200) {
  const b = $('banner'); b.innerHTML = `${esc(text)}${sub ? `<small>${esc(sub)}</small>` : ''}`; b.style.color = color;
  b.classList.remove('hidden'); b.style.animation = 'none'; void b.offsetWidth; b.style.animation = '';
  clearTimeout(bannerTimer); bannerTimer = setTimeout(() => b.classList.add('hidden'), ms);
}
export function chatLine(m) {
  const d = document.createElement('div');
  if (m.sys) { d.className = 'sys'; d.textContent = m.text; } else d.innerHTML = `<b>${esc(m.from)}:</b> ${esc(m.text)}`;
  const log = $('chatLog'); log.append(d); while (log.children.length > 9) log.firstChild.remove();
  d.dataset.t = Date.now();
}
export function fadeChat() { for (const d of $('chatLog').children) d.style.opacity = $('chatIn').classList.contains('hidden') && Date.now() - d.dataset.t > 12000 ? 0.25 : 1; }

export function nameplate(name, cos, extra = '') {
  const np = ITEM[cos?.nameplate]?.data || ITEM.n_plain.data, title = ITEM[cos?.title]?.name;
  return `<span class="nameplate" style="background:${np.bg};color:${np.fg};${np.border ? `border:1px solid ${np.border}` : ''}">${esc(name)}</span>${title && cos?.title !== 't_rookie' ? ` <span class="tag">${esc(title)}</span>` : ''}${extra}`;
}

// ---------------------------------------------------------------- swatches
function swatch(it) {
  const d = it.data || {};
  let cols;
  switch (it.slot) {
    case 'outfit': cols = [d.body, d.legs, d.accent, d.glow || d.hair]; break;
    case 'hunterSkin': cols = [d.body, d.plate, d.eyes, d.glow || d.coat]; break;
    case 'gem': case 'podTheme': case 'footsteps': cols = [d.color ?? 0x556070]; break;
    default: cols = null;
  }
  if (cols) return `<div class="sw">${cols.filter(c => c != null).map(c => `<i style="background:${hex(c)}"></i>`).join('')}</div>`;
  if (it.slot === 'nameplate') return `<div class="sw" style="align-items:center;justify-content:center;background:${d.bg};color:${d.fg};font-weight:700">${esc(it.name)}</div>`;
  if (it.slot === 'title') return `<div class="sw" style="align-items:center;justify-content:center;background:#0c1218;font-style:italic">“${esc(it.name)}”</div>`;
  const icon = { wave: '👋', salute: '🫡', flex: '💪', spin: '🌀', flip: '🤸', levitate: '✨' }[d.anim] || '★';
  return `<div class="sw" style="align-items:center;justify-content:center;background:#0c1218;font-size:28px">${icon}</div>`;
}
function itemCard(it, inner, cls = '') {
  const r = RARITY[it.rarity];
  return `<div class="item ${cls}" style="border-color:${r.color}55">${swatch(it)}<div class="nm">${esc(it.name)}</div><div class="rar" style="color:${r.color}">${r.name} · ${esc(SLOTS[it.slot])}</div>${inner}</div>`;
}

// ---------------------------------------------------------------- map preview
const previewCache = new Map();
export function mapPreview(id) {
  if (previewCache.has(id)) return previewCache.get(id);
  const w = buildMap(id);
  const s = 4, pad = 6, cv = document.createElement('canvas');
  cv.width = w.W * s * w.F + pad * (w.F + 1); cv.height = w.D * s + pad * 2;
  const g = cv.getContext('2d'); g.fillStyle = '#05080b'; g.fillRect(0, 0, cv.width, cv.height);
  for (let f = 0; f < w.F; f++) {
    const ox = pad + f * (w.W * s + pad), oy = pad;
    for (let z = 0; z < w.D; z++) for (let x = 0; x < w.W; x++) {
      const t = w.cell(f, x, z); if (t === C.SOLID) continue;
      g.fillStyle = t === C.VOID ? '#101820' : t === C.STAIR ? '#5a7080' : t === C.DUCT ? '#3a2a18' : t === C.OUT ? '#204030' : '#1e3442';
      g.fillRect(ox + x * s, oy + z * s, s, s);
    }
    for (const c of w.comps) if (c.f === f) { g.fillStyle = '#38e0ff'; g.fillRect(ox + c.x / 3 * s - 1.5, oy + c.z / 3 * s - 1.5, 3, 3); }
    for (const p of w.pods) if (p.f === f) { g.fillStyle = '#ff4040'; g.fillRect(ox + p.x / 3 * s - 2, oy + p.z / 3 * s - 2, 4, 4); }
    if (f === 0) for (const x of w.exits) { g.fillStyle = '#40ff80'; g.fillRect(ox + x.x / 3 * s - 3, oy + x.z / 3 * s - 3, 6, 6); }
    g.fillStyle = '#7d93a3'; g.font = '10px monospace'; g.fillText(f === 0 ? 'GROUND' : 'UPPER', ox + 2, oy + w.D * s - 3);
  }
  const url = cv.toDataURL(); previewCache.set(id, url); return url;
}

// ---------------------------------------------------------------- panels
export class Panels {
  constructor(app) {
    this.app = app; this.cur = null; this.tab = {};
    $('panelClose').onclick = () => this.close();
    $('panel').addEventListener('click', e => { if (e.target.id === 'panel') this.close(); });
    for (const b of document.querySelectorAll('#lobbyNav button')) b.onclick = () => { app.sound.play('ui'); this.open(b.dataset.panel); };
    this.trade = { to: null, give: [], want: [], sg: 0, sw: 0 };
  }
  get isOpen() { return !!this.cur; }
  open(name) {
    this.cur = name; $('panel').classList.remove('hidden');
    this.app.input.unlock(); this.app.input.enabled = false;
    this.render();
  }
  close() {
    if (!this.cur) return;
    this.cur = null; $('panel').classList.add('hidden'); this.app.mirror = false;
    this.app.resumeControls();
  }
  refresh(which) { if (this.cur && (!which || which.includes(this.cur))) this.render(); }
  render() {
    const T = { vote: 'Map Vote', shop: 'Shard Exchange', locker: 'Locker', trade: 'Trading Post', board: 'Leaderboard', stats: 'Your Record', match: 'Match', settings: 'Settings' };
    $('panelTitle').textContent = T[this.cur] || '';
    const body = $('panelBody');
    this.app.mirror = this.cur === 'locker';
    body.innerHTML = this['p_' + this.cur]?.() ?? '';
    this['b_' + this.cur]?.(body);
  }
  // ----- vote
  p_vote() {
    const R = this.app.room; if (!R) return '';
    if (R.phase === 'lobby') return `<p class="muted">Voting opens during intermission. Waiting for players…</p>`;
    if (!['intermission'].includes(R.phase)) return `<p class="muted">Voting is closed. ${R.map ? 'Next map: <b>' + esc(this.app.mapName(R.map)) + '</b>' : ''}</p>`;
    return `<p class="muted">Pick where the next round takes place. Blue dots are terminals, red are cradles, green are exits.</p><div class="votes">${R.choices.map(id => {
      const m = this.app.maps.find(x => x.id === id) || { name: id, blurb: '' };
      return `<div class="vote ${R.myVote === id ? 'mine' : ''}" data-v="${id}"><img src="${mapPreview(id)}" style="width:100%;border-radius:8px;image-rendering:pixelated"><span class="cnt">${R.votes[id] || 0} ▲</span><h3>${esc(m.name)}</h3><p>${esc(m.blurb)}</p></div>`;
    }).join('')}</div>`;
  }
  b_vote(b) { for (const el of b.querySelectorAll('[data-v]')) el.onclick = () => { this.app.send({ t: 'vote', map: el.dataset.v }); this.app.sound.play('ui'); }; }
  // ----- shop
  slotTabs(key, slots = Object.keys(SLOTS)) {
    const cur = this.tab[key] || slots[0];
    return `<div class="tabs">${slots.map(s => `<button data-tab="${s}" class="${s === cur ? 'on' : ''}">${esc(SLOTS[s])}</button>`).join('')}</div>`;
  }
  bindTabs(b, key) { for (const t of b.querySelectorAll('[data-tab]')) t.onclick = () => { this.tab[key] = t.dataset.tab; this.app.sound.play('ui'); this.render(); }; }
  p_shop() {
    const P = this.app.profile, slot = this.tab.shop || 'outfit';
    const items = CATALOG.filter(i => i.slot === slot).sort((a, b) => a.price - b.price);
    return `<p class="muted">Cosmetics change how you look and sound — never how you play. You have <b style="color:#a0f0ff">${P.shards} shards</b>.</p>${this.slotTabs('shop')}<div class="grid">${items.map(it => {
      const own = P.owned.includes(it.id), eq = P.equipped[it.slot] === it.id;
      const btn = own ? (eq ? `<button disabled>Equipped</button>` : `<button data-eq="${it.id}">Equip</button>`) : it.price > 0 ? `<button data-buy="${it.id}" ${P.shards < it.price ? 'disabled' : ''}>Buy · <span class="price">${it.price}</span></button>` : '';
      return itemCard(it, btn, (own ? 'owned ' : '') + (eq ? 'equipped' : ''));
    }).join('')}</div>`;
  }
  b_shop(b) {
    this.bindTabs(b, 'shop');
    for (const el of b.querySelectorAll('[data-buy]')) el.onclick = () => this.app.confirm(`Buy ${ITEM[el.dataset.buy].name} for ${ITEM[el.dataset.buy].price} shards?`, () => this.app.send({ t: 'buy', id: el.dataset.buy }));
    for (const el of b.querySelectorAll('[data-eq]')) el.onclick = () => { this.app.send({ t: 'equip', slot: ITEM[el.dataset.eq].slot, id: el.dataset.eq }); this.app.sound.play('ui'); };
  }
  // ----- locker (owned items, equip; the camera turns to face you)
  p_locker() {
    const P = this.app.profile, slot = this.tab.locker || 'outfit';
    const items = CATALOG.filter(i => i.slot === slot && P.owned.includes(i.id));
    return `<p class="muted">Your character is shown behind this panel. Hunter looks preview in the Shop and in matches.</p>${this.slotTabs('locker')}<div class="grid">${items.map(it => {
      const eq = P.equipped[it.slot] === it.id;
      return itemCard(it, eq ? `<button disabled>Equipped</button>` : `<button data-eq="${it.id}">Equip</button>`, eq ? 'equipped' : '');
    }).join('')}</div>`;
  }
  b_locker(b) { this.bindTabs(b, 'locker'); for (const el of b.querySelectorAll('[data-eq]')) el.onclick = () => { this.app.send({ t: 'equip', slot: ITEM[el.dataset.eq].slot, id: el.dataset.eq }); this.app.sound.play('ui'); }; }
  // ----- trade
  p_trade() {
    const R = this.app.room, P = this.app.profile, T = this.trade;
    const others = (R?.players || []).filter(p => p.id !== this.app.myId);
    if (!others.length) return `<p class="muted">Nobody else is here to trade with.</p>`;
    if (!T.to || !others.some(o => o.id === T.to)) T.to = others[0].id;
    const them = others.find(o => o.id === T.to);
    const mine = P.owned.filter(i => ITEM[i].price > 0);
    const list = (ids, sel, key) => ids.length ? `<div class="grid">${ids.map(id => itemCard(ITEM[id], `<button data-${key}="${id}">${sel.includes(id) ? 'Remove' : 'Add'}</button>`, sel.includes(id) ? 'sel' : '')).join('')}</div>` : `<p class="muted">Nothing tradeable.</p>`;
    return `<p class="muted">Swap cosmetics and shards. Starter items cannot be traded. Bots accept fair offers (they like a 10% sweetener); players get a prompt to accept.</p>
      <div class="chips" style="margin-bottom:12px">${others.map(o => `<button class="chip ${o.id === T.to ? 'on' : ''}" data-to="${o.id}">${esc(o.name)}${o.bot ? ' 🤖' : ''}</button>`).join('')}</div>
      <div class="cols"><div><h3>You give</h3><label class="muted">Shards <input type="number" id="tSg" min="0" max="${P.shards}" value="${T.sg}" style="width:110px"></label>${list(mine, T.give, 'give')}</div>
      <div><h3>${esc(them.name)} gives</h3><label class="muted">Shards <input type="number" id="tSw" min="0" value="${T.sw}" style="width:110px"></label>${list((them.inv || []).filter(i => !P.owned.includes(i)), T.want, 'want')}</div></div>
      <div style="margin-top:14px;display:flex;gap:10px;align-items:center"><button class="btn small primary" id="tSend">Send offer</button><span class="muted" id="tVal"></span></div>`;
  }
  b_trade(b) {
    const T = this.trade;
    const val = ids => ids.reduce((a, id) => a + ITEM[id].price, 0);
    const upd = () => { const v = b.querySelector('#tVal'); if (v) v.textContent = `Value: you give ${val(T.give) + (+T.sg || 0)} · you get ${val(T.want) + (+T.sw || 0)}`; };
    for (const el of b.querySelectorAll('[data-to]')) el.onclick = () => { T.to = el.dataset.to; T.want = []; this.render(); };
    for (const el of b.querySelectorAll('[data-give]')) el.onclick = () => { const id = el.dataset.give; T.give = T.give.includes(id) ? T.give.filter(i => i !== id) : [...T.give, id].slice(0, 6); this.render(); };
    for (const el of b.querySelectorAll('[data-want]')) el.onclick = () => { const id = el.dataset.want; T.want = T.want.includes(id) ? T.want.filter(i => i !== id) : [...T.want, id].slice(0, 6); this.render(); };
    const sg = b.querySelector('#tSg'), sw = b.querySelector('#tSw');
    if (sg) sg.oninput = () => { T.sg = Math.max(0, Math.floor(+sg.value || 0)); upd(); };
    if (sw) sw.oninput = () => { T.sw = Math.max(0, Math.floor(+sw.value || 0)); upd(); };
    const s = b.querySelector('#tSend'); if (s) s.onclick = () => { this.app.send({ t: 'trade', to: T.to, give: T.give, want: T.want, shardsGive: T.sg, shardsWant: T.sw }); this.app.sound.play('ui'); };
    upd();
  }
  // ----- leaderboard
  p_board() {
    const rows = this.app.lb;
    if (!rows) { this.app.send({ t: 'lb' }); return `<p class="muted">Loading…</p>`; }
    return `<p class="muted">${this.app.offline ? 'Offline leaderboard (profiles on this device).' : 'Top operatives on this server.'}</p><table class="lb"><tr><th>#</th><th>Name</th><th>Level</th><th>Wins</th><th>Escapes</th><th>Captures</th></tr>${rows.map((r, i) => `<tr><td>${i + 1}</td><td>${nameplate(r.name, { nameplate: r.nameplate, title: r.title })}</td><td>${r.level}</td><td>${r.wins}</td><td>${r.escapes ?? '-'}</td><td>${r.captures ?? '-'}</td></tr>`).join('')}</table>`;
  }
  // ----- stats
  p_stats() {
    const P = this.app.profile, S = P.stats, lp = levelProgress(P.xp);
    const st = (v, l) => `<div class="stat"><b>${v}</b><span>${l}</span></div>`;
    return `<div style="margin-bottom:14px">${nameplate(P.name, P.equipped)} · Level <b>${lp.level}</b> · ${lp.into}/${lp.need} XP to next<div class="bar" style="margin-top:6px"><i style="width:${100 * lp.into / lp.need}%"></i></div></div>
      <div class="stats">${st(S.matches, 'Matches')}${st(S.survivorWins, 'Survivor wins')}${st(S.hunterWins, 'Hunter wins')}${st(S.escapes, 'Escapes')}${st(S.hacked.toFixed(1), 'Terminals hacked')}${st(S.rescues, 'Rescues')}
      ${st(S.captured, 'Times captured')}${st(S.captures, 'Captures (hunter)')}${st(S.eliminations, 'Eliminations')}${st(S.skillHits + S.skillMiss ? Math.round(100 * S.skillHits / (S.skillHits + S.skillMiss)) + '%' : '-', 'Skill check accuracy')}
      ${st(Math.round(S.playtime / 60) + 'm', 'Time in rounds')}${st(P.owned.length + '/' + CATALOG.length, 'Collection')}</div>`;
  }
  // ----- match / room settings
  p_match() {
    const R = this.app.room; if (!R) return '';
    const host = R.host === this.app.myId && !R.pub;
    const S = R.settings;
    return `<p>${R.pub ? 'Public match' : 'Private match'} · code <b style="font-family:var(--mono);letter-spacing:.2em;color:var(--acc)">${esc(R.code)}</b> ${R.pub ? '' : '— share it with friends.'}</p>
      <p class="muted">Players fill to five with bots so there's always a full round. A disconnected player's character is covered by AI until they return. New arrivals wait in the staging hall for the next round.</p>
      ${host ? `<div class="form"><label>Fill with bots <select id="sBots"><option value="1" ${S.bots ? 'selected' : ''}>Yes</option><option value="0" ${S.bots ? '' : 'selected'}>No</option></select></label>
      <label>My role <select id="sRole">${['random', 'survivor', 'hunter'].map(r => `<option ${S.rolePref === r ? 'selected' : ''}>${r}</option>`).join('')}</select></label>
      <label>Round length <select id="sTime">${[300, 480, 720, 900].map(t => `<option value="${t}" ${S.roundTime === t ? 'selected' : ''}>${t / 60} minutes</option>`).join('')}</select></label>
      <button class="btn small primary" id="sStart" ${R.phase === 'intermission' ? '' : 'disabled'}>Start now</button></div>` : `<p class="muted">Round length ${S.roundTime / 60} min.${R.pub ? '' : ' Only the host can change settings.'}</p>`}
      <div style="margin-top:16px;display:flex;gap:10px"><button class="btn small" id="sCopy">Copy code</button><button class="btn small danger" id="sLeave">Leave room</button></div>`;
  }
  b_match(b) {
    const s = (id, f) => { const el = b.querySelector(id); if (el) el.onchange = () => this.app.send({ t: 'settings', ...f(el.value) }); };
    s('#sBots', v => ({ bots: v === '1' })); s('#sRole', v => ({ rolePref: v })); s('#sTime', v => ({ roundTime: +v }));
    const st = b.querySelector('#sStart'); if (st) st.onclick = () => this.app.send({ t: 'startNow' });
    b.querySelector('#sCopy').onclick = () => { navigator.clipboard?.writeText(this.app.room.code); toast('Room code copied.'); };
    b.querySelector('#sLeave').onclick = () => { this.close(); this.app.leaveRoom(); };
  }
  // ----- settings
  p_settings() {
    const A = this.app, S = A.sound.vol;
    return `<div class="form">
      <label>Callsign <input id="oName" maxlength="16" value="${esc(A.profile?.name || '')}"></label>
      <label>Master volume <input type="range" id="oVm" min="0" max="1" step="0.05" value="${S.master}"></label>
      <label>Music volume <input type="range" id="oVu" min="0" max="1" step="0.05" value="${S.music}"></label>
      <label>Effects volume <input type="range" id="oVs" min="0" max="1" step="0.05" value="${S.sfx}"></label>
      <label>Look sensitivity <input type="range" id="oSens" min="0.2" max="3" step="0.05" value="${A.input.sens}"></label>
      <label>Invert look Y <select id="oInv"><option value="0">No</option><option value="1" ${A.input.invertY ? 'selected' : ''}>Yes</option></select></label>
      <label>Graphics quality <select id="oQ">${['low', 'medium', 'high'].map(q => `<option ${A.renderer.quality === q ? 'selected' : ''}>${q}</option>`).join('')}</select></label>
      <label>Field of view <input type="range" id="oFov" min="60" max="100" step="1" value="${A.fov}"></label>
      </div><p class="muted" style="margin-top:14px">Controls — Keyboard: WASD, Shift run, Space jump/double jump, C crawl, E interact, Q ability (hunter), click strike, Enter chat, Tab scoreboard, Esc menu. Gamepad: sticks, A jump, X interact, B crawl, RT strike, RB/Y ability, LT run.</p>`;
  }
  b_settings(b) {
    const A = this.app;
    b.querySelector('#oName').onchange = e => A.send({ t: 'rename', name: e.target.value });
    const vol = (id, k) => b.querySelector(id).oninput = e => { A.sound.vol[k] = +e.target.value; A.sound.applyVol(); A.saveSettings(); };
    vol('#oVm', 'master'); vol('#oVu', 'music'); vol('#oVs', 'sfx');
    b.querySelector('#oSens').oninput = e => { A.input.sens = +e.target.value; A.saveSettings(); };
    b.querySelector('#oInv').onchange = e => { A.input.invertY = e.target.value === '1'; A.saveSettings(); };
    b.querySelector('#oQ').onchange = e => { A.renderer.setQuality(e.target.value); A.saveSettings(); };
    b.querySelector('#oFov').oninput = e => { A.fov = +e.target.value; A.saveSettings(); };
  }
}

// ---------------------------------------------------------------- role reveal
export function showRoleReveal(app, msg) {
  const el = $('roleReveal'), me = app.myId, isH = msg.hunter === me;
  const name = id => esc(app.playerName(id));
  let html = isH
    ? `<h1 class="hunter">YOU ARE THE HUNTER</h1><p>Strike survivors down, carry them to a Stasis Cradle and seal them in. Stop them powering the exits. Choose your ability:</p>
       <div class="abil">${Object.entries(ABILITIES).map(([k, a]) => `<button data-ab="${k}" class="${(app.ability || 'runner') === k ? 'on' : ''}"><b>${esc(a.name)}</b><small>${esc(a.desc)}</small><br><small>Cooldown ${a.cooldown}s</small></button>`).join('')}</div>`
    : `<h1 class="survivor">YOU ARE A SURVIVOR</h1><p>Hack <b>${msg.required}</b> terminals to power the exits, then get out. You have a <b>${RULES.headStart}s</b> head start. The hunter is <b style="color:#ff8080">${name(msg.hunter)}</b>.</p>`;
  html += `<div class="roster"><div class="h">☠ ${name(msg.hunter)}</div>${msg.survivors.map(s => `<div>${name(s)}${s === me ? ' (you)' : ''}</div>`).join('')}</div><div class="count" id="rrCount"></div>`;
  el.innerHTML = html; el.classList.remove('hidden');
  for (const b of el.querySelectorAll('[data-ab]')) b.onclick = () => { app.ability = b.dataset.ab; app.send({ t: 'pick', name: b.dataset.ab }); app.sound.play('ui'); for (const o of el.querySelectorAll('[data-ab]')) o.classList.toggle('on', o === b); };
}

// ---------------------------------------------------------------- results
export function showResults(app, res) {
  const me = app.myId, mine = res.rows.find(r => r.id === me);
  const won = mine ? mine.won : false;
  const head = res.winner === 'survivors' ? 'SURVIVORS ESCAPED' : 'THE HUNTER WINS';
  const rows = res.rows.map(r => `<div class="rrow ${r.id === me ? 'me' : ''}"><div class="top"><span>${r.role === 'h' ? '☠ ' : ''}${nameplate(r.name, r.cos)}${r.bot ? ' <span class="muted">bot</span>' : ''}</span><span class="oc" style="color:${r.won ? 'var(--grn)' : 'var(--red)'}">${esc(r.outcome)}</span></div>
    <div class="sub">${r.role === 's' ? `Hacked ${r.stats.hacked} · Rescues ${r.stats.rescues} · Caught ${r.stats.caught}× · Skill ${r.stats.skill}` : `Captures ${r.stats.captures} · Eliminations ${r.stats.eliminations} · Hits ${r.stats.hits}`}</div>
    ${!r.bot ? `<div class="rw">+${r.xp} XP · +${r.shards} shards ${r.levelUp ? `<span class="lvlup">LEVEL ${r.levelUp}!</span>` : ''}</div>` : ''}</div>`).join('');
  $('results').innerHTML = `<h1 class="${won ? 'win' : 'lose'}">${won ? 'VICTORY' : 'DEFEAT'}</h1><p class="muted">${head} · ${esc(app.mapName(res.map || app.mapId))} · ${Math.floor((res.dur || 0) / 60)}m ${Math.round((res.dur || 0) % 60)}s</p>${rows}<p class="muted" style="margin-top:16px">Returning to the staging hall…</p>`;
  $('results').classList.remove('hidden');
}
