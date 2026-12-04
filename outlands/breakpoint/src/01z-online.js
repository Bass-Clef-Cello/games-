// ---------------------------------------------------------------------------
// ONLINE — accounts, cloud saves, friends parties, matchmaking and live match
// sync, all on the Claude artifact runtime (window.claude): `user` is the
// account (the player's claude.ai sign-in), `db` keeps each player's private
// cloud save, `room` carries the lobby, parties and matches in real time.
// Without the runtime (a local file, signed out) the game stays offline.
//
// Match model: each client owns its own player; the match host (the first
// player on the server) owns the bots, bosses, storm and supply drops.
// Everyone else's actors are puppets driven by snapshots. Damage, pickups,
// chests, builds and eliminations travel as small batched events.
// ---------------------------------------------------------------------------
const NET = {
  ready: false, user: null, db: null, room: null, uid: null, me: null, peer: null, connected: false,
  lobbyPeers: [], invites: [],
  // party
  partyId: null, proom: null, partyPeers: [], leader: true, partyMode: null,
  // matchmaking
  mm: null, mmState: null, mmTimer: 0, waitRoom: null, waitInfo: null,
  // match
  live: false, setup: false, applying: false, isHost: false, hostPeer: null, mroom: null, srv: null, seed: 0,
  slotOf: new Map(), peerOfSlot: new Map(), mySlot: 0, byNid: new Map(), out: [], flushT: 0, presT: 0, half: 0,
  pickN: 0, zone: null, ping: 0, deadSeen: new Set(), started: false,
};
const NET_FILL_MS = 25000, NET_MAX_REAL = 100;
const NET_ST = ['ground', 'fall', 'glide', 'plane', 'downed', 'vehicle', 'dead'];
const NET_WIDS = Object.keys(WEAPONS);
const NET_ZST = ['idle', 'wait', 'shrink', 'final', 'off'];
const netOn = () => NET.live;
// may this client simulate actor a? (its own player; bots, bosses and dummies if it hosts)
function netOwns(a) { if (!NET.live) return true; if (!a) return false; if (a === PLAYER) return true; if (a.net) return false; return NET.isHost; }
function partyCap(modeId) { const m = MODES[modeId]; return m && m.training ? 10 : 4; }
function netRand36(n) { let s = ''; while (s.length < n) s += Math.random().toString(36).slice(2); return s.slice(0, n); }
function mulberrySeed(str) { return mulberry32(hashStr(String(str))); }
function withSeed(key, fn) { const saved = Math.random; Math.random = mulberrySeed(key); try { return fn(); } finally { Math.random = saved; } }
function netTag() { return String(SAVE.data.name || 'Player').slice(0, 24); }
function netCos() { const e = SAVE.data.equipped || {}; return { skin: e.skin, back: e.back || null, glider: e.glider || null, wrap: e.wrap || null }; }

// ----- boot -----------------------------------------------------------------
async function netInit() {
  if (!window.claude || typeof claude.use !== 'function') { netBadge(); return; }
  try {
    const [user, db, room] = await Promise.all([claude.use('user'), claude.use('db'), claude.use('room')]);
    NET.user = user; NET.db = db; NET.room = room;
    if (user) { NET.uid = await user.id(); NET.me = await user.me(); }
    if (db && NET.uid) await netCloudLoad();
    if (room) netLobbyJoin();
  } catch (e) { console.warn('online init', e); }
  NET.ready = true; netBadge(); if (TAB === 'play' && LOBBY.active) renderTab();
}

// ----- account & cloud save -------------------------------------------------
let _cloudT = 0, _cloudBusy = false, _cloudAgain = false;
function netCloudReady() { return !!(NET.db && NET.uid && NET.cloudLoaded); }
function netSaveSoon() { if (NET.room && NET.lastTag !== netTag()) { NET.lastTag = netTag(); netLobbyPresence(); netPartyPresence(); } if (!netCloudReady()) return; clearTimeout(_cloudT); _cloudT = setTimeout(netCloudWrite, 4000); }
async function netCloudWrite() {
  if (!netCloudReady()) return; if (_cloudBusy) { _cloudAgain = true; return; } _cloudBusy = true;
  try {
    await NET.db.doc(`data/users/${NET.uid}/profile/main`).set({ v: 1, savedAt: SAVE.data.savedAt || Date.now(), json: JSON.stringify(SAVE.data) });
    await NET.db.doc(`data/users/${NET.uid}/settings/main`).set({ v: 1, savedAt: Date.now(), json: JSON.stringify(SET.data) });
    NET.lastCloud = Date.now(); netBadge();
  } catch (e) { NET.cloudErr = e && e.code || 'error'; netBadge(); }
  _cloudBusy = false; if (_cloudAgain) { _cloudAgain = false; netSaveSoon(); }
}
// combine a cloud profile with this device's: the newer one wins, but nothing earned on either is lost
function netMergeProfile(a, b) {
  const [base, other] = (a.savedAt || 0) >= (b.savedAt || 0) ? [a, b] : [b, a];
  const out = JSON.parse(JSON.stringify(base));
  out.owned = Object.assign({}, other.owned || {}, base.owned || {});
  out.xp = Math.max(base.xp || 0, other.xp || 0);
  if (out.season && other.season && out.season.id === other.season.id) { out.season.passXP = Math.max(out.season.passXP || 0, other.season.passXP || 0); for (const k in other.season.claimed || {}) out.season.claimed[k] = Math.max(out.season.claimed[k] || 0, other.season.claimed[k]); }
  if (out.career && other.career) for (const k in other.career) if (typeof other.career[k] === 'number') out.career[k] = Math.max(out.career[k] || 0, other.career[k]);
  const A = out.armory = Object.assign({}, other.armory || {}, base.armory || {});
  for (const id in other.armory || {}) { const o = other.armory[id], r = A[id]; if (r && r !== o) { r.picks = Math.max(r.picks || 0, o.picks || 0); r.rarities = Object.assign({}, o.rarities || {}, r.rarities || {}); if (RARITY[o.best] && RARITY[r.best] && RARITY[o.best].order > RARITY[r.best].order) r.best = o.best; } }
  out.artifacts = Object.assign({}, other.artifacts || {}, base.artifacts || {});
  if (other.admin && other.admin.groups) { out.admin = out.admin || { groups: {}, on: {} }; out.admin.groups = Object.assign({}, other.admin.groups, out.admin.groups || {}); }
  return out;
}
async function netCloudLoad() {
  try {
    const timeout = new Promise(r => setTimeout(() => r(null), 10000));
    const snap = await Promise.race([NET.db.doc(`data/users/${NET.uid}/profile/main`).get(), timeout]);
    if (snap && snap.exists) {
      const cloud = JSON.parse(snap.data().json || 'null');
      if (cloud && cloud.v === SAVE.data.v) {
        const fresh = !SAVE.data.flags || !SAVE.data.flags.cloudLinked;
        // a brand-new device takes the cloud profile as it is; otherwise merge the two
        SAVE.data = fresh && !(SAVE.data.career && SAVE.data.career.matches) ? cloud : netMergeProfile(SAVE.data, cloud);
        SAVE.ensureChallenges(); SAVE.syncPass(true);
      }
      const ss = await Promise.race([NET.db.doc(`data/users/${NET.uid}/settings/main`).get(), timeout]);
      if (ss && ss.exists) { const s = JSON.parse(ss.data().json || 'null'); if (s && typeof s === 'object') { SET.data = Object.assign(SET.data, s); try { localStorage.setItem(SET.key, JSON.stringify(SET.data)); } catch (e) { } } }
    }
    SAVE.data.flags = SAVE.data.flags || {}; SAVE.data.flags.cloudLinked = 1;
    NET.cloudLoaded = true; SAVE.save(); netCloudWrite();
    if (LOBBY.active) { updateChips(); lobbyCharacter(SAVE.data.equipped.skin, SAVE.data.equipped.back); }
  } catch (e) { NET.cloudErr = e && e.code || 'error'; console.warn('cloud load', e); }
}
// the account chip beside level and credits
function netBadge() {
  let el = $('#netChip'); const host = $('#crChip'); if (!el && host && host.parentNode) { el = document.createElement('div'); el.id = 'netChip'; el.className = 'chip'; el.style.cssText = 'display:flex;align-items:center;gap:7px;cursor:pointer'; host.parentNode.insertBefore(el, host); el.onclick = () => { TAB = 'settings'; SET_TAB = 'net'; showMenu(); }; }
  if (!el) return; el.textContent = '';
  const dot = document.createElement('span'); dot.style.cssText = 'width:9px;height:9px;border-radius:50%;display:inline-block;background:' + (NET.room && NET.connected ? '#5fd36e' : NET.uid ? '#ffb020' : '#7a8494');
  if (NET.me && NET.me.avatarUrl) { const im = document.createElement('img'); im.src = NET.me.avatarUrl; im.alt = ''; im.style.cssText = 'width:22px;height:22px;border-radius:50%'; el.appendChild(im); }
  const t = document.createElement('span'); t.textContent = NET.uid ? (NET.room && NET.connected ? 'Online' : 'Signed in') + (netCloudReady() ? ' · cloud save' : '') : 'Offline'; el.append(dot, t);
}

// ----- lobby: who's online, invites ------------------------------------------
function netLobbyJoin() {
  const R = NET.room;
  R.onConnection(c => { NET.connected = c; netBadge(); });
  R.onPeers(ch => {
    for (const p of ch.peers) if (p.isMe && p.sameTab) NET.peer = p.peer;
    NET.lobbyPeers = ch.peers.filter(p => !p.isMe && p.kind === 'viewer');
    NET.invites = NET.invites.filter(i => NET.lobbyPeers.some(p => p.peer === i.from));
    if (LOBBY.active && TAB === 'play') netRefreshPlay();
  });
  R.on('lobby', msg => {
    if (msg.sameTab || !msg.data || typeof msg.data !== 'object') return; const d = msg.data;
    if (d.t === 'inv' && d.to === NET.peer && typeof d.party === 'string' && /^[a-z0-9]{6,16}$/.test(d.party)) {
      if (NET.invites.some(i => i.party === d.party)) return;
      NET.invites.push({ from: msg.peer, party: d.party, tag: String(d.tag || 'A friend').slice(0, 24), mode: MODES[d.mode] ? d.mode : 'squads' });
      toast(`<b>${esc(String(d.tag || 'A friend').slice(0, 24))}</b> invited you to their party`); AUDIO.tone('ui', { f: 660, fEnd: 990, dur: 0.18, vol: 0.15 });
      if (LOBBY.active && TAB === 'play') netRefreshPlay();
    }
  });
  netLobbyPresence();
}
function netLobbyPresence() {
  if (!NET.room) return;
  const size = NET.partyId ? Math.max(1, NET.partyPeers.length) : 1;
  NET.room.presence({ tag: netTag(), lvl: SAVE.level(), skin: (SAVE.data.equipped || {}).skin || 'recruit', party: NET.partyId, size, st: NET.live ? 'match' : NET.mmState ? 'mm' : 'lobby' }).catch(() => { });
}
async function netInvite(peer) {
  if (!NET.room) return; const cap = partyCap(MODE_SEL);
  if (NET.partyId && NET.partyPeers.length >= cap) { toast(`Parties are limited to ${cap} players in this mode.`); return; }
  if (!NET.leader) { toast('Only the party leader can invite.'); return; }
  if (!NET.partyId) await netPartyJoin(netRand36(10), true);
  NET.room.emit('lobby', { t: 'inv', to: peer, party: NET.partyId, tag: netTag(), mode: MODE_SEL }).catch(() => { });
  toast('Invite sent');
}
async function netAccept(inv) {
  NET.invites = NET.invites.filter(i => i !== inv);
  await netPartyLeave(); await netPartyJoin(inv.party, false);
  setTimeout(() => { const n = NET.partyPeers.length, cap = partyCap(NET.partyMode || inv.mode); if (n > cap) { toast('That party is full.'); netPartyLeave(); } }, 1500);
}

// ----- parties ---------------------------------------------------------------
async function netPartyJoin(id, lead) {
  if (!NET.room) return;
  try { NET.proom = await NET.room.join('party-' + id); } catch (e) { toast('Could not join the party (' + (e && e.code || 'error') + ')'); return; }
  NET.partyId = id; NET.leader = lead; NET.partyPeers = [];
  const R = NET.proom;
  R.onPeers(ch => {
    NET.partyPeers = ch.peers.filter(p => p.kind === 'viewer');
    // the leader is whoever says so; if nobody does (the leader left), the lowest label takes over
    const leads = NET.partyPeers.filter(p => p.presence && p.presence.lead);
    if (!leads.length && NET.partyPeers.length) { const first = [...NET.partyPeers].sort((a, b) => a.peer < b.peer ? -1 : 1)[0]; if (first.isMe && first.sameTab && !NET.leader) { NET.leader = true; netPartyPresence(); toast('You lead the party now'); } }
    const L = leads[0]; if (L && !L.isMe && L.presence.mode && MODES[L.presence.mode] && PLAY_MODES.includes(L.presence.mode)) { NET.partyMode = L.presence.mode; if (MODE_SEL !== L.presence.mode || BUILD_ON !== !!L.presence.build) { MODE_SEL = L.presence.mode; BUILD_ON = !!L.presence.build; } }
    netLobbyPresence(); if (LOBBY.active && TAB === 'play') netRefreshPlay();
  });
  R.on('party', msg => {
    const d = msg.data; if (!d || typeof d !== 'object' || msg.sameTab) return;
    const from = NET.partyPeers.find(p => p.peer === msg.peer); if (!from || !from.presence || !from.presence.lead) return; // only the leader steers the party
    if (d.t === 'mm') { if (d.on) netMMPanel('Your party leader started matchmaking…'); else netMMPanel(null); }
    if (d.t === 'go' && typeof d.srv === 'string') netGoServer(d.srv, false);
    if (d.t === 'kick' && d.to === NET.peer) { toast('You left the party'); netPartyLeave(); }
  });
  netPartyPresence(); netLobbyPresence();
}
function netPartyPresence() { if (NET.proom) NET.proom.presence({ tag: netTag(), lvl: SAVE.level(), cos: netCos(), lead: NET.leader, mode: MODE_SEL, build: BUILD_ON, uid: NET.uid || null }).catch(() => { }); }
async function netPartyLeave() {
  if (NET.proom) { try { await NET.proom.leave(); } catch (e) { } }
  NET.proom = null; NET.partyId = null; NET.partyPeers = []; NET.leader = true; NET.partyMode = null; netLobbyPresence();
  if (LOBBY.active && TAB === 'play') netRefreshPlay();
}
function netPartySize() { return NET.partyId ? Math.max(1, NET.partyPeers.length) : 1; }
function netRefreshPlay() { if (!LOBBY.active || TAB !== 'play') return; const b = $('#tabBody'); if (b) tabPlay(b); }

// the PLAYERS panel content (rows + online friends + invites)
function netPartyHTML(team) {
  const rows = [], mates = [];
  if (NET.partyId && NET.partyPeers.length) {
    for (const p of [...NET.partyPeers].sort((a, b) => (b.presence.lead ? 1 : 0) - (a.presence.lead ? 1 : 0))) {
      const pr = p.presence || {}, me = p.isMe && p.sameTab;
      rows.push(`<div class="pl-row ${me ? 'me' : ''}"><span class="dot on"></span><b>${esc(String(pr.tag || 'Player').slice(0, 24))}</b><span class="muted">${me ? 'you · ' : ''}Level ${+pr.lvl || 1}${pr.lead ? ' · leader' : ''}</span>${NET.leader && !me ? `<button class="btn small" data-kick="${esc(p.peer)}">Remove</button>` : ''}</div>`);
    }
  } else rows.push(`<div class="pl-row me"><span class="dot on"></span><b>${esc(SAVE.data.name)}</b><span class="muted">you · Level ${SAVE.level()}</span></div>`);
  const bots = Math.max(0, team - netPartySize());
  for (let i = 0; i < bots; i++) mates.push(`<div class="pl-row"><span class="dot bot"></span><b>Bot teammate ${i + 1}</b><span class="botTag">BOT</span></div>`);
  let extra = '';
  if (NET.room) {
    const inv = NET.invites.map((v, i) => `<div class="pl-row"><span class="dot on"></span><span><b>${esc(v.tag)}</b> <span class="muted">invited you</span></span><button class="btn small primary" data-acc="${i}">Join</button><button class="btn small" data-dec="${i}">No</button></div>`).join('');
    const online = NET.lobbyPeers.filter(p => p.presence && p.presence.tag && (!NET.partyId || p.presence.party !== NET.partyId));
    const list = online.slice(0, 12).map(p => `<div class="pl-row"><span class="dot ${p.presence.st === 'match' ? 'bot' : 'on'}"></span><b>${esc(String(p.presence.tag).slice(0, 24))}</b><span class="muted">Lv ${+p.presence.lvl || 1}${p.presence.st === 'match' ? ' · in a match' : p.presence.st === 'mm' ? ' · searching' : ''}</span>${p.presence.st === 'lobby' ? `<button class="btn small" data-inv="${esc(p.peer)}">Invite</button>` : ''}</div>`).join('');
    extra = (inv ? `<div class="lbl" style="margin-top:10px">INVITES</div>${inv}` : '') + `<div class="lbl" style="margin-top:10px">ONLINE NOW · ${online.length}</div>${list || '<p class="muted sm">Nobody else is online right now. Share this game with friends (with "can interact" access) and they will show up here.</p>'}` + (NET.partyId ? `<div class="row" style="margin-top:8px"><button class="btn small" id="netLeave">Leave party</button></div>` : '');
  } else extra = `<p class="muted sm" style="margin-top:8px">${window.claude ? 'Sign in to Claude to play online with friends.' : 'Online play works when this game is opened as a shared Claude artifact. Duos, Trios and Squads fill your party with bots.'}</p>`;
  return { rows: rows.concat(mates), extra };
}
function netWirePlay(b) {
  b.querySelectorAll('[data-inv]').forEach(x => x.onclick = () => { AUDIO.ui(); netInvite(x.dataset.inv); });
  b.querySelectorAll('[data-acc]').forEach(x => x.onclick = () => { AUDIO.ui(); const v = NET.invites[+x.dataset.acc]; if (v) netAccept(v); });
  b.querySelectorAll('[data-dec]').forEach(x => x.onclick = () => { NET.invites.splice(+x.dataset.dec, 1); netRefreshPlay(); });
  b.querySelectorAll('[data-kick]').forEach(x => x.onclick = () => { if (NET.proom) NET.proom.emit('party', { t: 'kick', to: x.dataset.kick }).catch(() => { }); });
  const lv = b.querySelector('#netLeave'); if (lv) lv.onclick = () => netPartyLeave();
}
function netModeChanged() { netPartyPresence(); }

// ----- matchmaking -----------------------------------------------------------
function netMMPanel(text, sub) {
  let el = $('#mmPanel'); if (!el) { el = document.createElement('div'); el.id = 'mmPanel'; el.className = 'hidden'; document.body.appendChild(el); }
  if (!text) { el.classList.add('hidden'); return; }
  el.innerHTML = `<div class="mm-box"><div class="lbl">ONLINE</div><b></b><div class="mm-bar"><i></i></div><div class="muted sm"></div><button class="btn small" id="mmCancel">Cancel</button></div>`;
  el.querySelector('b').textContent = text; el.querySelector('.muted').textContent = sub || '';
  el.classList.remove('hidden'); $('#mmCancel').onclick = () => netCancel();
}
// Play pressed. Offline → the old bot lobby. Online → party matchmaking.
function netPlay() {
  const id = playModeId(), m = MODES[id];
  if (!NET.room || !NET.connected) return lobbyMatchmake(true);
  if (!NET.leader) { toast('Waiting for your party leader to start'); return; }
  const n = netPartySize();
  if (!m.training && n > m.team) { toast(`Your party has ${n} players — pick ${n <= 3 ? 'Trios or Squads' : 'Squads'}.`); return; }
  if (m.training && n > 10) { toast('The Playground holds up to 10 players.'); return; }
  if (m.training) { if (n <= 1) return startMatch(id, { build: BUILD_ON }); return netPlayground(); }
  if (n <= 1 && !NET.partyId && !NET.lobbyPeers.length && !NET.forceMM) return lobbyMatchmake(true); // nobody else online: straight into a bot match
  netMatchmake(id);
}
async function netMatchmake(id) {
  if (NET.mmState) return; NET.mmState = { id, build: BUILD_ON, t0: Date.now() }; netLobbyPresence();
  if (NET.proom) NET.proom.emit('party', { t: 'mm', on: true }).catch(() => { });
  netMMPanel('Looking for a server…', `${MODES[id].name} · ${MODES[id].sub.split(' · ')[0]} · ${BUILD_ON ? 'Build' : 'Zero Build'}`);
  try { NET.mm = await NET.room.join(('mm-' + id + (BUILD_ON ? '-b' : '-z')).slice(0, 48)); } catch (e) { toast('Matchmaking is unavailable right now'); return netCancel(); }
  setTimeout(() => { if (NET.mmState && !NET.srv) netPickServer(); }, 1600); // let the queue's peers arrive
}
function netPickServer() {
  const size = netPartySize(), now = Date.now();
  const open = (NET.mm ? NET.mm.peers() : []).map(p => p.presence).filter(s => s && typeof s.srv === 'string' && s.open && (+s.free || 0) >= size && (+s.startAt || 0) - now > 3000).sort((a, b) => a.t0 - b.t0);
  if (open.length) return netGoServer(open[0].srv, true);
  const srv = (NET.mmState.id + '-' + netRand36(10)).slice(0, 40); NET.hostingSrv = srv; NET.hostInfo = { srv, t0: now, startAt: now + (NET.fillMs || NET_FILL_MS) };
  netGoServer(srv, true);
}
async function netGoServer(srv, lead) {
  if (!/^[a-z0-9][a-z0-9_.-]{0,40}$/.test(srv)) return;
  if (lead && NET.proom) NET.proom.emit('party', { t: 'go', srv }).catch(() => { });
  if (NET.waitRoom) { try { await NET.waitRoom.leave(); } catch (e) { } }
  NET.srv = srv; NET.started = false;
  try { NET.waitRoom = await NET.room.join('m-' + srv); } catch (e) { toast('Could not reach the server'); return netCancel(); }
  const R = NET.waitRoom;
  R.presence({ tag: netTag(), lvl: SAVE.level(), cos: netCos(), party: NET.partyId || NET.peer, uid: NET.uid || null, j: Date.now() }).catch(() => { });
  R.on('match', msg => netOnMatchMsg(msg));
  R.on('m', msg => { if (!msg.sameTab && NET.live && msg.data && Array.isArray(msg.data.o)) netApplyOps(msg.data.o, msg.peer); });
  R.onPeers(ch => netOnMatchPeers(ch));
  if (NET.hostingSrv === srv) { NET.isHost = true; NET.hostPeer = NET.peer; netHostLoop(); }
  netMMPanel('Joining a server…', 'Waiting for players');
}
// the server's host keeps the queue informed and starts the match
function netHostLoop() {
  clearInterval(NET.mmTimer);
  NET.mmTimer = setInterval(() => {
    if (!NET.waitRoom || NET.started) { clearInterval(NET.mmTimer); return; }
    const real = NET.waitRoom.peers().filter(p => p.kind === 'viewer').length, I = NET.hostInfo;
    if (NET.mm) NET.mm.presence({ srv: I.srv, open: true, free: NET_MAX_REAL - real, t0: I.t0, startAt: I.startAt }).catch(() => { });
    netMMPanel(`Server filling · ${real}/${NET_MAX_REAL} players`, `Starts in ${Math.max(0, Math.ceil((I.startAt - Date.now()) / 1000))} s — bots take every empty place`);
    if (Date.now() >= I.startAt || real >= NET_MAX_REAL) netHostStart();
  }, 500);
}
function netHostStart() {
  clearInterval(NET.mmTimer); if (NET.started) return;
  const id = NET.mmState ? NET.mmState.id : playModeId(), mode = MODES[id], team = mode.training ? 1 : mode.team;
  const peers = NET.waitRoom.peers().filter(p => p.kind === 'viewer').sort((a, b) => ((a.presence.j || 0) - (b.presence.j || 0)) || (a.peer < b.peer ? -1 : 1));
  // whole parties share a team, in arrival order; extra players over 100 are turned away
  const groups = new Map(); for (const p of peers) { const k = String(p.presence.party || p.peer); if (!groups.has(k)) groups.set(k, []); groups.get(k).push(p); }
  const roster = []; let t = 0;
  for (const g of groups.values()) { if (mode.training) { for (const p of g) roster.push([p.peer, roster.length]); continue; } if ((t + 1) * team > CONFIG.maxParticipants) break; g.slice(0, team).forEach((p, i) => roster.push([p.peer, t * team + i])); t++; }
  const seed = (Math.random() * 2 ** 31) | 0;
  NET.waitRoom.emit('match', { t: 'start', seed, mode: id, build: NET.mmState ? NET.mmState.build : BUILD_ON, roster, host: NET.peer }).catch(() => { });
  if (NET.mm) { NET.mm.presence({ srv: null, open: false }).catch(() => { }); NET.mm.leave().catch(() => { }); NET.mm = null; }
}
function netOnMatchMsg(msg) {
  const d = msg.data; if (!d || typeof d !== 'object') return;
  if (d.t === 'start' && !NET.started) {
    const hp = NET.waitRoom.peers().find(p => p.peer === msg.peer); if (!hp) return;
    if (!Array.isArray(d.roster) || !MODES[d.mode]) return;
    const mine = d.roster.find(r => r[0] === NET.peer); if (!mine) { netMMPanel('That server filled up — finding another…'); netRequeue(); return; }
    NET.started = true; netBeginMatch(d);
  }
  if (d.t === 'full' && d.to === NET.peer && !NET.started) netRequeue();
  if (d.t === 'pong' && d.to === NET.peer) NET.ping = Math.round(performance.now() - d.at);
}
async function netRequeue() {
  if (NET.waitRoom) { try { await NET.waitRoom.leave(); } catch (e) { } NET.waitRoom = null; }
  NET.srv = null; NET.hostingSrv = null; NET.isHost = false;
  if (NET.leader && NET.mmState) { const id = NET.mmState.id; NET.mmState = null; netMatchmake(id); }
}
async function netCancel() {
  clearInterval(NET.mmTimer); netMMPanel(null);
  if (NET.proom && NET.leader) NET.proom.emit('party', { t: 'mm', on: false }).catch(() => { });
  if (NET.mm) { try { await NET.mm.leave(); } catch (e) { } NET.mm = null; }
  if (NET.waitRoom && !NET.live) { try { await NET.waitRoom.leave(); } catch (e) { } NET.waitRoom = null; }
  NET.mmState = null; NET.srv = null; NET.hostingSrv = null; if (!NET.live) NET.isHost = false; netLobbyPresence();
}
// the Playground with friends: the party's own server, started at once
function netPlayground() {
  const srv = ('pg-' + NET.partyId + '-' + netRand36(4)).slice(0, 40);
  NET.mmState = { id: 'training', build: BUILD_ON, t0: Date.now() }; NET.hostingSrv = srv; NET.hostInfo = { srv, t0: Date.now(), startAt: Date.now() + 4000 };
  netGoServer(srv, true);
}

// ----- match lifecycle -------------------------------------------------------
function netBeginMatch(d) {
  netMMPanel(null); NET.mmState = null; LOBBY_MM.on = false;
  NET.mroom = NET.waitRoom; NET.seed = d.seed | 0; NET.hostPeer = d.host; NET.isHost = d.host === NET.peer;
  NET.slotOf = new Map(d.roster.map(r => [r[0], r[1] | 0])); NET.peerOfSlot = new Map(d.roster.map(r => [r[1] | 0, r[0]]));
  NET.mySlot = NET.slotOf.get(NET.peer); NET.out = []; NET.pickN = 0; NET.zone = null; NET.deadSeen = new Set(); NET.byNid = new Map();
  BUILD_ON = !!d.build; startMatch(d.mode, { build: !!d.build, net: d });
}
function netStartMatch(modeId, opt) {
  const saved = Math.random; NET.seed = opt.net.seed | 0;
  NET.live = false; NET.setup = true; endMatchCleanup(); NET.live = true;
  Math.random = mulberrySeed('m' + NET.seed);
  try { startMatch(modeId, Object.assign({}, opt, { net: null })); netAfterSetup(); }
  finally { Math.random = saved; NET.setup = false; }
  netLobbyPresence(); NET.presT = 0;
}
// called from startMatch while Math.random is seeded: everyone builds the same match
function netAfterSetup() {
  const peers = NET.mroom ? NET.mroom.peers() : [];
  // label every actor with its slot (nid); this client's player takes its own slot
  const list = ACTORS.slice();
  list.forEach((a, i) => { a.nid = MATCH.training && a !== PLAYER ? 1000 + i : i; });
  if (NET.mySlot && list[NET.mySlot] && !MATCH.training) { const other = list[NET.mySlot]; other.nid = 0; PLAYER.nid = NET.mySlot; const t0 = PLAYER.team; PLAYER.team = other.team; other.team = t0; }
  else PLAYER.nid = NET.mySlot;
  for (const a of ACTORS) NET.byNid.set(a.nid, a);
  // real players in other slots become puppets with their own look
  for (const [slot, peer] of NET.peerOfSlot) {
    if (peer === NET.peer) continue;
    let a = NET.byNid.get(slot);
    const pr = (peers.find(p => p.peer === peer) || {}).presence || {};
    if (!a) { a = createActor({ name: 'Player', team: MATCH.training ? 600 + slot : 0, skinId: 'recruit' }); a.nid = slot; NET.byNid.set(slot, a); if (MATCH.training) { a.pos.copy(PLAYER.pos).add(new THREE.Vector3(rand(-8, 8), 0, rand(-4, 4))); a.state = 'ground'; } }
    netMakeRemote(a, peer, pr);
  }
}
function netMakeRemote(a, peer, pr) {
  a.isBot = false; delete a.bot; a.net = { peer }; a.name = String(pr.tag || 'Player').slice(0, 24);
  const cos = pr.cos && typeof pr.cos === 'object' ? pr.cos : {}; const skin = COSMETICS[cos.skin] ? cos.skin : 'recruit';
  a.skinId = skin; scene.remove(a.model); a.rig = buildCharacter(playerOutfit(skin)); a.model = a.rig.root; scene.add(a.model);
  a.back = COSMETICS[cos.back] ? cos.back : null; if (a.back) setBack(a.rig, COSMETICS[a.back]);
  a.glider = COSMETICS[cos.glider] ? cos.glider : null; a.wrap = COSMETICS[cos.wrap] ? cos.wrap : null;
}
function netLeaveMatch() {
  if (!NET.live || NET.setup) return; NET.live = false; NET.isHost = false; NET.started = false;
  const R = NET.mroom; NET.mroom = null; NET.waitRoom = null; NET.srv = null; NET.hostingSrv = null; NET.byNid = new Map(); NET.out = [];
  if (R) R.leave().catch(() => { }); netLobbyPresence();
}
function netOnMatchPeers(ch) {
  if (!NET.started) { // the host turns away anyone who arrives after the start
    if (NET.isHost) for (const p of ch.joined) if (!p.isMe && p.kind === 'viewer' && NET.waitRoom.peers().filter(q => q.kind === 'viewer').length > NET_MAX_REAL) NET.waitRoom.emit('match', { t: 'full', to: p.peer }).catch(() => { });
    return;
  }
  if (!NET.live) return;
  for (const p of ch.joined) if (NET.isHost && !p.isMe && !NET.slotOf.has(p.peer)) NET.mroom.emit('match', { t: 'full', to: p.peer }).catch(() => { });
  // someone left: their player drops out; if it was the host, the next player takes over the bots
  for (const p of ch.left) {
    const slot = NET.slotOf.get(p.peer); if (slot == null) continue; const a = NET.byNid.get(slot);
    if (a && a.alive && MATCH) { NET.applying = true; try { if (MATCH.training) { removeActor(a); NET.byNid.delete(slot); } else eliminate(a, null, { kind: 'left' }); } finally { NET.applying = false; } }
    NET.slotOf.delete(p.peer); NET.peerOfSlot.delete(slot);
    if (p.peer === NET.hostPeer) netElectHost();
  }
  for (const p of ch.updated.concat(ch.joined)) if (!p.isMe) netReadPresence(p);
}
function netElectHost() {
  const live = NET.mroom ? NET.mroom.peers().filter(p => p.kind === 'viewer' && NET.slotOf.has(p.peer)).map(p => p.peer).sort() : [];
  NET.hostPeer = live[0] || NET.peer; const was = NET.isHost; NET.isHost = NET.hostPeer === NET.peer;
  if (NET.isHost && !was) { toast('You are now hosting this match'); for (const a of ACTORS) if (a.isBot && a.alive) { a.ns = null; if (a.bot) { a.bot.target = null; } } }
}

// ----- snapshots -------------------------------------------------------------
const _r = (v, k) => Math.round(v * k);
function netPackSelf() {
  const a = PLAYER, it = heldItem(a), w = it && it.kind === 'weapon' ? it : null;
  const f = (a.onGround ? 1 : 0) | (a.crouch ? 2 : 0) | (a.sprinting ? 4 : 0) | (a.swim ? 8 : 0) | (a.ads ? 16 : 0) | (a.alive ? 32 : 0) | (a.mode === 'element' ? 64 : 0) | (a.healT > 0 ? 128 : 0) | (a.reloadT > 0 ? 256 : 0);
  return [a.nid, _r(a.pos.x, 10), _r(a.pos.y, 10), _r(a.pos.z, 10), _r(a.yaw, 100), _r(a.pitch || 0, 100), NET_ST.indexOf(a.alive ? a.state : 'dead'), f, Math.round(a.hp), Math.round(a.shield), w ? NET_WIDS.indexOf(w.wid) : -1, w ? RARITY_IDS.indexOf(w.rarity) : 0, (a.stats.shots || 0) % 1000, _r(a.vel.x, 10), _r(a.vel.y, 10), _r(a.vel.z, 10)];
}
function netPackBot(a) {
  const it = heldItem(a), w = it && it.kind === 'weapon' ? it : null, b36 = v => v.toString(36);
  const f = (a.onGround ? 1 : 0) | (a.crouch ? 2 : 0) | (a.sprinting ? 4 : 0) | (a.swim ? 8 : 0);
  return [a.nid, _r(a.pos.x, 10), _r(a.pos.y, 10), _r(a.pos.z, 10), _r(a.yaw, 100), NET_ST.indexOf(a.state), f, Math.round(a.hp + a.shield), w ? NET_WIDS.indexOf(w.wid) : -1, w ? RARITY_IDS.indexOf(w.rarity) : 0, (a.stats.shots || 0) % 1296, _r(a.vel.x, 10), _r(a.vel.z, 10)].map(b36).join(',');
}
function netPresenceTick() {
  if (!NET.mroom || !PLAYER) return;
  const pres = { p: netPackSelf() };
  if (NET.isHost) {
    // each tick refreshes the bots that waited longest, within a fixed budget, so presence stays under 4 KB
    const now = performance.now(), bots = ACTORS.filter(a => !a.net && a !== PLAYER && a.alive && a.nid != null).sort((a, b) => (a.nSent || 0) - (b.nSent || 0));
    const half = NET.half = 1 - NET.half, parts = []; let len = 0;
    for (const a of bots) { const e = a.state === 'plane' ? a.nid.toString(36) + ',p' : netPackBot(a); if (len + e.length + 1 > 1500) break; parts.push(e); len += e.length + 1; a.nSent = now; }
    pres['b' + half] = parts.join(';');
    const z = MATCH.zone; if (z) pres.z = [z.phase, NET_ZST.indexOf(z.state), Math.round(z.timer * 10), Math.round(z.cur.x), Math.round(z.cur.z), Math.round(z.cur.r), z.next ? Math.round(z.next.x) : 0, z.next ? Math.round(z.next.z) : 0, z.next ? Math.round(z.next.r) : 0, Math.round((z.dur || 0) * 10), z.from ? Math.round(z.from.x) : 0, z.from ? Math.round(z.from.z) : 0, z.from ? Math.round(z.from.r) : 0];
    pres.dead = ACTORS.filter(a => !a.alive && !a.net && a !== PLAYER && a.nid != null).map(a => a.nid.toString(36)).join(',');
    pres.ph = MATCH.phase === 'ended' ? 1 : 0;
  }
  NET.mroom.presence(pres).catch(() => { });
}
function netReadPresence(p) {
  const P = p.presence; if (!P || !MATCH) return; const now = performance.now();
  if (Array.isArray(P.p)) { const s = P.p, a = NET.byNid.get(s[0] | 0); if (a && a.net && a.net.peer === p.peer) netSetTarget(a, { x: s[1] / 10, y: s[2] / 10, z: s[3] / 10, yaw: s[4] / 100, pitch: s[5] / 100, st: NET_ST[s[6]] || 'ground', f: s[7] | 0, hp: s[8], sh: s[9], w: s[10], r: s[11], shots: s[12], vx: s[13] / 10, vy: s[14] / 10, vz: s[15] / 10, at: now }); }
  if (p.peer !== NET.hostPeer || NET.isHost) return;
  for (const k of ['b0', 'b1']) if (typeof P[k] === 'string' && P[k] && P[k] !== NET['last' + k]) {
    NET['last' + k] = P[k];
    for (const e of P[k].split(';')) { const v = e.split(',').map(x => parseInt(x, 36)); const a = NET.byNid.get(v[0]); if (!a || a.net || a === PLAYER) continue; if (v.length === 2) { if (!a.ns) a.ns = { st: 'plane', at: now }; continue; } netSetTarget(a, { x: v[1] / 10, y: v[2] / 10, z: v[3] / 10, yaw: v[4] / 100, pitch: 0, st: NET_ST[v[5]] || 'ground', f: v[6] | 32, hp: Math.min(100, v[7]), sh: Math.max(0, v[7] - 100), w: v[8], r: v[9], shots: v[10], vx: v[11] / 10, vy: 0, vz: v[12] / 10, at: now }); }
  }
  if (Array.isArray(P.z)) NET.zone = P.z;
  if (typeof P.dead === 'string' && P.dead) for (const n of P.dead.split(',')) { const nid = parseInt(n, 36), a = NET.byNid.get(nid); if (a && a.alive && !a.net && a !== PLAYER && !NET.deadSeen.has(nid)) { NET.deadSeen.add(nid); setTimeout(() => { if (a.alive && NET.live) { NET.applying = true; try { eliminate(a, null, {}); } finally { NET.applying = false; } } }, 1500); } }
}
function netSetTarget(a, s) { const o = a.ns; a.ns = s; if (!o) a.nshots = s.shots; }
const _np2 = new THREE.Vector3(), _nd = new THREE.Vector3();
// drive a puppet toward its latest snapshot
function netPuppet(a, dt) {
  const s = a.ns; if (!s || !a.alive) return;
  if (s.st === 'plane') { if (a.state !== 'plane') a.state = 'plane'; return; }
  if (a.state === 'plane') jumpFromPlane(a);
  if (s.st !== 'dead') a.state = s.st;
  const age = Math.min(0.3, (performance.now() - s.at) / 1000);
  _np2.set(s.x + s.vx * age, s.y + s.vy * age, s.z + s.vz * age);
  if (a.pos.distanceToSquared(_np2) > 30 * 30) a.pos.copy(_np2); else a.pos.lerp(_np2, Math.min(1, dt * 12));
  a.vel.set(s.vx, s.vy, s.vz); a.yaw = s.yaw; a.pitch = s.pitch;
  a.onGround = !!(s.f & 1) && a.state === 'ground'; a.crouch = !!(s.f & 2); a.sprinting = !!(s.f & 4); a.swim = !!(s.f & 8); a.ads = !!(s.f & 16);
  if (a.state !== 'downed') { a.hp = s.hp; a.shield = s.sh; }
  const wid = NET_WIDS[s.w];
  if (wid) { const cur = a.slots[0]; if (!cur || cur.wid !== wid || cur.rarity !== RARITY_IDS[s.r]) a.slots[0] = { kind: 'weapon', wid, rarity: RARITY_IDS[s.r] || 'common', mag: WEAPONS[wid].mag }; a.sel = 0; a.mode = (s.f & 64) && a.element ? 'element' : 'slot'; }
  else if (a.mode === 'slot') a.mode = 'tool';
  a.healT = s.f & 128 ? 0.5 : 0; a.reloadT = s.f & 256 ? 0.5 : 0; if (a.reloadT) a.reloadFor = wid;
  if (s.shots !== a.nshots) { a.nshots = s.shots; netShotFx(a, wid); }
}
function netShotFx(a, wid) {
  const w = WEAPONS[wid]; if (!w || w.cat === 'melee') return;
  if (dist2(a.pos.x, a.pos.z, camera.position.x, camera.position.z) > 220 * 220) return;
  const o = _np2.set(a.pos.x, a.pos.y + 1.45 * actorK(a), a.pos.z), cp = Math.cos(a.pitch || 0);
  _nd.set(-Math.sin(a.yaw) * cp, Math.sin(a.pitch || 0), -Math.cos(a.yaw) * cp);
  FX.tracer(o.clone().addScaledVector(_nd, 0.8), o.clone().addScaledVector(_nd, 70), w.tracer || w.tint || 0xffe0a0, 0.07);
  AUDIO.shot(w, a.pos); a.kick = 0.5;
}

// ----- events (batched, ~10 a second) ----------------------------------------
function netQueue(op) { if (NET.live && !NET.applying && !NET.setup) NET.out.push(op); }
function netFlush() {
  if (!NET.out.length || !NET.mroom) return;
  let ops = [], size = 2;
  while (NET.out.length) { const s = JSON.stringify(NET.out[0]).length + 1; if (ops.length && size + s > 3600) break; ops.push(NET.out.shift()); size += s; }
  NET.mroom.emit('m', { o: ops }).catch(() => { });
}
function netActor(nid) { return NET.byNid.get(nid | 0) || null; }
function netApplyOps(ops, fromPeer) {
  if (!MATCH) return; NET.applying = true;
  try {
    for (const o of ops.slice(0, 200)) {
      if (!Array.isArray(o)) continue;
      try { netApplyOp(o, fromPeer); } catch (e) { console.warn('net op', o[0], e); }
    }
  } finally { NET.applying = false; }
}
function netApplyOp(o, fromPeer) {
  const k = o[0];
  if (k === 'h') { // [h, target, amount, src, head, weapon]
    const t = netActor(o[1]), src = netActor(o[3]); if (!t || !netOwns(t)) return;
    const amt = Math.max(0, Math.min(400, +o[2] || 0));
    damageActor(t, amt, src, { head: !!o[4], weapon: typeof o[5] === 'string' ? o[5].slice(0, 40) : '', from: src ? src.pos : null });
  } else if (k === 'e') { const t = netActor(o[1]); if (t && t.alive && !netOwns(t)) eliminate(t, netActor(o[2]), { kind: String(o[3] || ''), weapon: typeof o[4] === 'string' ? o[4].slice(0, 40) : '' }); }
  else if (k === 'k') { const t = netActor(o[1]); if (t && t.alive && t.state !== 'downed' && !netOwns(t)) downActor(t, netActor(o[2])); }
  else if (k === 'r') { const t = netActor(o[1]); if (t && t.state === 'downed') revive(t); }
  else if (k === 's') { // [s, nid, kind, data, x, y, z, toss]
    if (!['weapon', 'ammo', 'heal', 'mats'].includes(o[2]) || !o[3] || typeof o[3] !== 'object') return;
    if (PICKUPS.some(p => p.nid === o[1])) return;
    const d = o[3]; if (o[2] === 'weapon' && (!WEAPONS[d.wid] || !RARITY[d.rarity])) return; if (o[2] === 'heal' && !HEALS[d.hid]) return;
    const p = spawnPickup(o[2], d, new THREE.Vector3(+o[4] || 0, +o[5] || 0, +o[6] || 0), !!o[7]); p.nid = o[1];
  }
  else if (k === 'p') { const p = PICKUPS.find(q => q.nid === o[1]); if (p) removePickup(p, netActor(o[2])); }
  else if (k === 'c') { const ch = CHESTS[o[1] | 0], a = netActor(o[2]); if (ch && !ch.opened) { ch.opened = true; ch.openT = 0; if (ch.mesh) ch.mesh.userData.glow.visible = false; if (a) actGesture(a, 'interact', 0.9); AUDIO.tone('sfx', { f: 520, fEnd: 1040, dur: 0.4, vol: 0.2, type: 'triangle', pos: ch.pos }); } }
  else if (k === 'sd') { if (!NET.isHost) spawnSupplyDrop(+o[1] || 0, +o[2] || 0); }
  else if (k === 'do') { const d = DROPS[o[1] | 0]; if (d && !d.opened) { d.opened = true; scene.remove(d.mesh); } }
  else if (k === 'b') { // [b, type, gx, gy, gz, dir, oy, mat, owner]
    if (!['wall', 'floor', 'ramp', 'roof'].includes(o[1]) || !['wood', 'stone', 'metal'].includes(o[7])) return;
    const s = BUILD.spec(o[1], o[2] | 0, o[3] | 0, o[4] | 0, o[5] | 0, +o[6] || 0); BUILD.placeSpec(s, netActor(o[8]), o[7]);
  }
  else if (k === 'pd') { // [pd, key, dmg, src]
    const key = String(o[1]); const ref = key[0] === 'b' ? BUILD.byKey.get(key.slice(1)) : WORLD.pieces.get(+key.slice(1));
    if (ref && ref.alive) damageRef(ref, Math.max(0, Math.min(2000, +o[2] || 0)), netActor(o[3]));
  }
}

// ----- hooks used by the game code -------------------------------------------
// damageActor: a hit on someone this client does not simulate goes to whoever does
function netRemoteHit(t, amount, src, info) {
  if (!src || !netOwns(src)) return 0;
  amount = Math.round(amount); if (amount <= 0) return 0;
  netQueue(['h', t.nid, amount, src.nid, info.head ? 1 : 0, info.weapon || '']);
  if (src === PLAYER) { damageNumber(_v1.copy(t.pos).setY(t.pos.y + 1.9 * actorK(t)), amount, info.head ? 'hd' : ''); hitMarker(info.head); }
  src.stats.damage += amount; return amount;
}
function netOnElim(t, src, info) { if (NET.live && !NET.applying && t.nid != null) netQueue(['e', t.nid, src && src.nid != null ? src.nid : -1, info.kind || '', info.weapon || '']); }
function netOnDown(t, src) { if (NET.live && !NET.applying && t.nid != null) netQueue(['k', t.nid, src && src.nid != null ? src.nid : -1]); }
function netPickupId(p) { if (!NET.live) return; if (NET.setup) p.nid = 'i' + (NET.pickN++); else if (!NET.applying) { p.nid = NET.mySlot + '.' + (NET.pickN++); } }
function netOnSpawn(p, toss) { if (NET.live && !NET.applying && !NET.setup && p.nid) netQueue(['s', p.nid, p.kind, p.data, Math.round(p.pos.x * 100) / 100, Math.round(p.pos.y * 100) / 100, Math.round(p.pos.z * 100) / 100, toss ? 1 : 0]); }
function netOnTake(p, a) { if (NET.live && !NET.applying && p.nid && a && netOwns(a)) netQueue(['p', p.nid, a.nid]); }
function netOnChest(ch, a) { if (NET.live && !NET.applying) netQueue(['c', CHESTS.indexOf(ch), a ? a.nid : -1]); }
function netOnDropOpen(d) { if (NET.live && !NET.applying) netQueue(['do', DROPS.indexOf(d)]); }
function netOnSupplyDrop(x, z) { if (NET.live && !NET.applying && NET.isHost) netQueue(['sd', Math.round(x * 10) / 10, Math.round(z * 10) / 10]); }
function netOnBuild(s, owner, mat) { if (NET.live && !NET.applying && owner && netOwns(owner) && s && s.type) netQueue(['b', s.type, s.gx, s.gy, s.gz, s.dir, s.oy || 0, mat, owner.nid]); }
function netOnPieceDamage(ref, dmg, src) {
  if (!NET.live || NET.applying || !src || !netOwns(src) || ref.vehicle || ref.prop) return;
  const key = ref.building && ref.key ? 'b' + ref.key : ref.env && ref.id ? 'e' + ref.id : null; if (key) netQueue(['pd', key, Math.round(dmg), src.nid]);
}
function netOnRevive(t) { if (NET.live && !NET.applying && !netOwns(t)) { netQueue(['r', t.nid]); return true; } return false; }

// per frame, from updateMatch
function netTick(dt) {
  if (!NET.live || !MATCH) return;
  for (const a of ACTORS) if (!netOwns(a) && a.alive) netPuppet(a, dt);
  NET.presT -= dt; if (NET.presT <= 0) { NET.presT = 1 / 15; netPresenceTick(); }
  NET.flushT -= dt; if (NET.flushT <= 0) { NET.flushT = 0.1; netFlush(); }
}
// the storm as the host sees it
function netZoneApply(z) {
  const Z = NET.zone; if (!Z) return;
  const prev = z.state; z.phase = Z[0]; z.state = NET_ZST[Z[1]] || z.state; z.timer = Z[2] / 10;
  z.cur = { x: Z[3], z: Z[4], r: Z[5] }; z.next = Z[8] ? { x: Z[6], z: Z[7], r: Z[8] } : null; z.dur = Z[9] / 10; z.from = { x: Z[10], z: Z[11], r: Z[12] };
  if (prev === 'wait' && z.state === 'shrink') { announce('THE STORM IS CLOSING', '', 2); AUDIO.alert(); }
}

// Settings → Network
function netSettingsHTML() {
  const row = (k, v) => `<tr><td>${k}</td><td>${esc(String(v))}</td></tr>`;
  const real = NET.mroom ? NET.mroom.peers().filter(p => p.kind === 'viewer').length : 0;
  const cloud = netCloudReady() ? (NET.lastCloud ? 'Saved ' + new Date(NET.lastCloud).toLocaleTimeString() : 'On') : NET.uid ? 'Connecting…' : 'Off (this device only)';
  return `<table class="stats">${row('Account', NET.uid ? (NET.me && NET.me.name ? NET.me.name : 'Signed in') + ' (Claude account)' : 'Not signed in')}${row('Connection', NET.room ? (NET.connected ? 'Online' : 'Connecting…') : 'Offline')}${row('Cloud save', cloud)}${row('Party', NET.partyId ? `${netPartySize()} player${netPartySize() > 1 ? 's' : ''}${NET.leader ? ' · you lead' : ''}` : 'Just you')}${row('Players online now', NET.room ? NET.lobbyPeers.length + 1 : '—')}${row('Match server', NET.live ? `${real} real players · ${NET.isHost ? 'you are hosting' : 'hosted by another player'}` : '—')}</table>
  <p class="notice" style="margin-top:10px">Online play runs on the Claude artifact: your account is your Claude sign-in, and your progress is saved to the cloud so it follows you to any device. To play with friends, share this game with them (they need at least "can interact" access), then invite them from the Players panel on the Play tab. Parties hold up to 4 in Battle Royale and up to 10 in the Playground. Each server takes up to 100 real players, bots fill every empty place, and a new server opens once one fills.</p>`;
}
