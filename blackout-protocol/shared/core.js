// Authority core: clients, rooms, matchmaking, the round state machine,
// persistence, shop and trading. Transport-agnostic: the Node server feeds it
// WebSocket messages; offline mode feeds it messages inside the browser.
import { RULES, ABILITIES, FH, CELL } from './constants.js';
import { MAPS, buildMap } from './maps.js';
import { Match } from './match.js';
import { BotBrain } from './bots.js';
import { stepMove, newBody, unstick } from './physics.js';
import { CATALOG, ITEM, DEFAULTS, SLOTS, defaultProfile, sanitizeProfile, levelFromXp, computeReward } from './cosmetics.js';

const CODE_CH = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const BOT_NAMES = ['Vesper', 'Halloway', 'Mercer', 'Quill', 'Orrin', 'Juno', 'Sable', 'Teague', 'Wren', 'Calloway', 'Ivo', 'Marlow', 'Ness', 'Pike', 'Rook', 'Sol', 'Tamsin', 'Ulla', 'Vance', 'Yara'];

function cleanName(s) { return String(s || '').replace(/[^\w \-.']/g, '').trim().slice(0, 16) || 'Survivor'; }
function randToken() { let s = ''; for (let i = 0; i < 24; i++) s += 'abcdefghijklmnopqrstuvwxyz0123456789'[Math.floor(Math.random() * 36)]; return s; }
const clamp = (v, a, b) => Math.max(a, Math.min(b, +v || 0));

export class Core {
  constructor({ store, now, offline = false }) {
    this.store = store; this.now = now || (() => performance.now() / 1000);
    this.offline = offline;
    this.clients = new Map(); this.rooms = new Map(); this.nid = 1;
  }
  connect(send) {
    const id = 'p' + (this.nid++);
    this.clients.set(id, { id, send, room: null, profile: null, rtt: 0.08, chatAt: 0 });
    return id;
  }
  disconnect(cid) {
    const c = this.clients.get(cid); if (!c) return;
    if (c.room) this.rooms.get(c.room)?.drop(c, false);
    this.clients.delete(cid);
  }
  send(cid, m) { const c = this.clients.get(cid); if (c) try { c.send(m); } catch { } }
  profileOut(p) { return { ...p, level: levelFromXp(p.xp), rewarded: undefined }; }
  saveProfile(p) { this.store.put(p); }

  message(cid, m) {
    const c = this.clients.get(cid); if (!c || !m || typeof m.t !== 'string') return;
    if (m.t !== 'hello' && !c.profile) return;
    const room = c.room ? this.rooms.get(c.room) : null;
    switch (m.t) {
      case 'hello': {
        let p = m.token ? this.store.get(String(m.token)) : null;
        if (!p) p = defaultProfile(randToken(), cleanName(m.name));
        p = sanitizeProfile(p);
        if (m.name) p.name = cleanName(m.name);
        this.saveProfile(p);
        // one live connection per profile
        for (const [oid, o] of this.clients) if (oid !== cid && o.profile?.token === p.token) { this.send(oid, { t: 'kicked', why: 'Signed in elsewhere' }); this.disconnect(oid); }
        c.profile = p;
        this.send(cid, { t: 'welcome', id: cid, token: p.token, profile: this.profileOut(p), maps: MAPS.map(({ id, name, blurb }) => ({ id, name, blurb })), offline: this.offline });
        // reconnection into a running match
        for (const r of this.rooms.values()) {
          const pl = [...r.players.values()].find(x => !x.bot && !x.connected && x.token === p.token);
          if (pl) { r.reattach(c, pl); break; }
        }
        break;
      }
      case 'ping': this.send(cid, { t: 'pong', ct: m.ct, st: this.now() }); if (m.rtt) c.rtt = clamp(m.rtt, 0, 1); break;
      case 'quick': {
        if (room) room.drop(c, true);
        let best = null;
        for (const r of this.rooms.values()) {
          if (!r.isPublic || r.humans() >= RULES.maxPlayers) continue;
          const joinable = ['lobby', 'intermission'].includes(r.phase);
          if (!best || (joinable && !best.j) || (joinable === best.j && r.humans() > best.r.humans())) best = { r, j: joinable };
        }
        const r = best && best.j ? best.r : this.createRoom(true, cid);
        r.join(c);
        break;
      }
      case 'create': { if (room) room.drop(c, true); const r = this.createRoom(false, cid); r.join(c); break; }
      case 'join': {
        const r = this.rooms.get(String(m.code || '').toUpperCase());
        if (!r) { this.send(cid, { t: 'error', msg: 'No match with that code.' }); break; }
        if (r.humans() >= RULES.maxPlayers) { this.send(cid, { t: 'error', msg: 'That match is full.' }); break; }
        if (room && room !== r) room.drop(c, true);
        if (room !== r) r.join(c);
        break;
      }
      case 'leave': if (room) room.drop(c, true); this.send(cid, { t: 'left' }); break;
      case 'buy': this.buy(c, String(m.id)); break;
      case 'equip': this.equip(c, String(m.slot), String(m.id)); break;
      case 'lb': this.send(cid, { t: 'lb', rows: this.store.top(15).map(p => ({ name: p.name, level: levelFromXp(p.xp), xp: p.xp, wins: (p.stats?.survivorWins || 0) + (p.stats?.hunterWins || 0), escapes: p.stats?.escapes || 0, captures: p.stats?.captures || 0, title: p.equipped?.title, nameplate: p.equipped?.nameplate, you: p.token === c.profile.token })) }); break;
      case 'rename': c.profile.name = cleanName(m.name); this.saveProfile(c.profile); this.send(cid, { t: 'profile', profile: this.profileOut(c.profile) }); room?.pushInfo(); break;
      default: if (room) room.message(c, m);
    }
  }
  createRoom(isPublic, hostCid) {
    let code; do { code = ''; for (let i = 0; i < 5; i++) code += CODE_CH[Math.floor(Math.random() * CODE_CH.length)]; } while (this.rooms.has(code));
    const r = new Room(this, code, isPublic, hostCid);
    this.rooms.set(code, r);
    return r;
  }
  buy(c, id) {
    const it = ITEM[id], p = c.profile;
    if (!it || it.price <= 0) return this.send(c.id, { t: 'error', msg: 'That item is not for sale.' });
    if (p.owned.includes(id)) return this.send(c.id, { t: 'error', msg: 'You already own that.' });
    if (p.shards < it.price) return this.send(c.id, { t: 'error', msg: 'Not enough shards.' });
    p.shards -= it.price; p.owned.push(id);
    this.saveProfile(p);
    this.send(c.id, { t: 'profile', profile: this.profileOut(p), bought: id });
  }
  equip(c, slot, id) {
    const it = ITEM[id], p = c.profile;
    if (!it || it.slot !== slot || !p.owned.includes(id)) return;
    p.equipped[slot] = id; this.saveProfile(p);
    this.send(c.id, { t: 'profile', profile: this.profileOut(p) });
    if (c.room) this.rooms.get(c.room)?.refreshCosmetics(c);
  }
  tick(dt) {
    for (const [code, r] of this.rooms) {
      try { r.tick(dt); } catch (err) { console.error('room tick failed', code, err); }
      if (r.dead) this.rooms.delete(code);
    }
  }
}

class Room {
  constructor(core, code, isPublic, hostCid) {
    this.core = core; this.code = code; this.isPublic = isPublic; this.host = hostCid;
    this.players = new Map();
    this.phase = 'lobby'; this.phaseEnd = 0;
    this.votes = new Map(); this.choices = [];
    this.match = null; this.lastMap = null;
    this.settings = { bots: true, rolePref: 'random', roundTime: RULES.roundTime };
    this.rot = new Map();
    this.lobby = buildMap('lobby');
    this.snapAt = 0; this.chat = []; this.trades = new Map(); this.tradeSeq = 1;
    this.botSeq = 1; this.dead = false; this.created = core.now();
  }
  now() { return this.core.now(); }
  humans() { let n = 0; for (const p of this.players.values()) if (!p.bot) n++; return n; }
  connectedHumans() { let n = 0; for (const p of this.players.values()) if (!p.bot && p.connected) n++; return n; }
  isBot(pid) { const p = this.players.get(pid); return !p || p.bot || !p.connected; }
  rttOf(pid) { const p = this.players.get(pid); const c = p?.cid ? this.core.clients.get(p.cid) : null; return c ? c.rtt : 0; }
  sendTo(pid, m) { const p = this.players.get(pid); if (p && p.cid && p.connected) this.core.send(p.cid, m); }
  broadcast(m, filter) { for (const p of this.players.values()) if (!p.bot && p.connected && (!filter || filter(p))) this.core.send(p.cid, m); }

  lobbyBody(i) {
    const s = this.lobby.spawnS[i % this.lobby.spawnS.length];
    const b = newBody('s', s.x + (Math.random() - 0.5), 0, s.z + (Math.random() - 0.5), Math.PI);
    return Object.assign(b, { mode: 'free' });
  }
  join(c) {
    const prof = c.profile;
    // a human takes a bot's seat
    if (this.players.size >= RULES.maxPlayers) {
      const bot = [...this.players.values()].find(p => p.bot && p.world === 'lobby');
      if (bot) this.players.delete(bot.id);
    }
    const p = { id: c.id, cid: c.id, bot: false, connected: true, token: prof.token, name: prof.name, cos: { ...prof.equipped }, level: levelFromXp(prof.xp),
      world: 'lobby', ent: this.lobbyBody(this.players.size), inq: [], budget: 0.3, seq: 0, lastIn: this.now(), ai: null, ready: false, forfeit: false };
    this.players.set(c.id, p);
    c.room = this.code;
    if (!this.host || !this.players.has(this.host)) this.host = c.id;
    this.core.send(c.id, { t: 'joined', code: this.code, pub: this.isPublic, you: c.id });
    this.sys(`${p.name} joined.`);
    if (this.match && ['loading', 'roles', 'headstart', 'active', 'escape', 'ended'].includes(this.phase))
      this.core.send(c.id, { t: 'notice', msg: 'A round is in progress. You will join the next one from the staging hall.' });
    this.fillBots(); this.pushInfo();
  }
  reattach(c, p) {
    p.cid = c.id; p.connected = true; p.ai = null; p.inq = []; p.budget = 0.3; p.lastIn = this.now();
    // the client id changes on reconnect; keep the player id stable
    c.room = this.code; c.pid = p.id;
    this.core.clients.get(c.id).pidAlias = p.id;
    this.core.send(c.id, { t: 'joined', code: this.code, pub: this.isPublic, you: p.id, rejoin: true });
    if (this.match && p.world === 'match') this.sendStart(p);
    this.sys(`${p.name} reconnected.`);
    this.pushInfo();
  }
  pidOf(c) { return c.pidAlias || c.id; }
  // explicit leave (true) or lost connection (false)
  drop(c, explicit) {
    const pid = this.pidOf(c), p = this.players.get(pid);
    c.room = null;
    if (!p) return;
    if (this.match && p.world === 'match' && !this.match.ended) {
      // keep the character alive under AI control; the player can reconnect
      p.connected = false; p.cid = null; p.ai = new BotBrain(pid, pid + 'x');
      if (explicit) { p.forfeit = true; p.token = null; }
      this.sys(`${p.name} ${explicit ? 'left' : 'disconnected'}; AI is covering.`);
    } else {
      this.players.delete(pid);
      this.sys(`${p.name} left.`);
    }
    if (this.host === pid) this.host = [...this.players.values()].find(x => !x.bot && x.connected)?.id || null;
    if (!this.connectedHumans()) { this.dead = true; return; }
    this.fillBots(); this.pushInfo();
  }
  fillBots() {
    const inMatch = this.match && !['lobby', 'intermission', 'mapselect'].includes(this.phase);
    if (inMatch) return;
    const want = this.settings.bots ? RULES.maxPlayers : 0;
    while (this.players.size < want) {
      const id = 'b' + (this.botSeq++);
      const used = new Set([...this.players.values()].map(p => p.name));
      const name = BOT_NAMES.filter(n => !used.has(n))[Math.floor(Math.random() * 10)] || 'Unit ' + id;
      const pick = slot => { const opts = CATALOG.filter(i => i.slot === slot); return Math.random() < 0.5 ? DEFAULTS[slot] : opts[Math.floor(Math.random() * opts.length)].id; };
      const cos = Object.fromEntries(Object.keys(SLOTS).map(s => [s, pick(s)]));
      const inv = CATALOG.filter(i => i.price > 0 && Math.random() < 0.18).map(i => i.id);
      this.players.set(id, { id, bot: true, connected: true, name, cos, level: 1 + Math.floor(Math.random() * 30), world: 'lobby', ent: this.lobbyBody(this.players.size),
        inq: [], budget: 0, ai: new BotBrain(id), ready: true, inv, shards: 500 + Math.floor(Math.random() * 3000) });
    }
    while (this.players.size > want && [...this.players.values()].some(p => p.bot)) {
      const b = [...this.players.values()].reverse().find(p => p.bot); this.players.delete(b.id);
    }
  }
  refreshCosmetics(c) {
    const p = this.players.get(this.pidOf(c)); if (!p) return;
    p.cos = { ...c.profile.equipped }; p.name = c.profile.name; p.level = levelFromXp(c.profile.xp);
    this.pushInfo();
  }
  info(forPid) {
    const counts = {}; for (const v of this.votes.values()) counts[v] = (counts[v] || 0) + 1;
    return {
      t: 'room', code: this.code, pub: this.isPublic, host: this.host, phase: this.phase, phaseEnd: this.phaseEnd, settings: this.settings,
      players: [...this.players.values()].map(p => ({ id: p.id, name: p.name, bot: p.bot, conn: p.connected, cos: p.cos, level: p.level, world: p.world, inv: this.invOf(p) })),
      choices: this.choices, votes: counts, myVote: this.votes.get(forPid) || null, map: this.match?.mapId || null,
      roles: this.match && this.match.hunterId ? { hunter: this.match.hunterId, survivors: this.match.survivorIds } : null,
    };
  }
  invOf(p) {
    if (p.bot) return p.inv || [];
    const prof = p.cid && this.core.clients.get(p.cid)?.profile;
    return prof ? prof.owned.filter(i => ITEM[i]?.price > 0) : [];
  }
  pushInfo() { for (const p of this.players.values()) if (!p.bot && p.connected) this.core.send(p.cid, this.info(p.id)); }
  sys(text) { this.chat.push({ sys: true, text }); this.chat = this.chat.slice(-40); this.broadcast({ t: 'chat', sys: true, text }); }

  message(c, m) {
    const pid = this.pidOf(c), p = this.players.get(pid); if (!p) return;
    const now = this.now();
    switch (m.t) {
      case 'in': {
        if (!Array.isArray(m.q)) return;
        for (const q of m.q.slice(0, 20)) p.inq.push(q);
        if (p.inq.length > 60) p.inq.splice(0, p.inq.length - 60);
        break;
      }
      case 'ready': if (this.match && m.match === this.match.id) p.ready = true; break;
      case 'vote': if (this.phase === 'intermission' && this.choices.includes(m.map)) { this.votes.set(pid, m.map); this.pushInfo(); } break;
      case 'pick': if (this.match && this.match.pickAbility(pid, m.name)) this.sendTo(pid, { t: 'picked', name: m.name }); break;
      case 'sc': if (this.match) this.match.skillAnswer(pid, m.id, clamp(m.pos, -1, 2), now); break;
      case 'chat': {
        if (now - c.chatAt < 0.8) return; c.chatAt = now;
        const text = String(m.text || '').replace(/[<>]/g, '').slice(0, 140).trim(); if (!text) return;
        this.broadcast({ t: 'chat', from: p.name, text, id: pid });
        break;
      }
      case 'settings': {
        if (pid !== this.host || this.isPublic) return;
        if (typeof m.bots === 'boolean') this.settings.bots = m.bots;
        if (['random', 'survivor', 'hunter'].includes(m.rolePref)) this.settings.rolePref = m.rolePref;
        if ([300, 480, 720, 900].includes(m.roundTime)) this.settings.roundTime = m.roundTime;
        this.fillBots(); this.pushInfo();
        break;
      }
      case 'startNow': if (pid === this.host && !this.isPublic && this.phase === 'intermission') { this.phaseEnd = Math.min(this.phaseEnd, now + 3); this.pushInfo(); } break;
      case 'trade': this.trade(c, p, m); break;
      case 'tradeReply': this.tradeReply(c, p, m); break;
    }
  }

  // ---------- trading ----------
  trade(c, p, m) {
    const to = this.players.get(String(m.to)); if (!to || to === p) return;
    const give = (Array.isArray(m.give) ? m.give : []).map(String).slice(0, 6), want = (Array.isArray(m.want) ? m.want : []).map(String).slice(0, 6);
    const sg = Math.floor(clamp(m.shardsGive, 0, 1e7)), sw = Math.floor(clamp(m.shardsWant, 0, 1e7));
    const prof = c.profile;
    const reply = (ok, msg) => this.core.send(c.id, { t: 'tradeResult', ok, msg });
    if (!give.length && !want.length && !sg && !sw) return reply(false, 'Empty offer.');
    if (give.some(id => !prof.owned.includes(id) || !ITEM[id] || ITEM[id].price <= 0)) return reply(false, 'You can only trade items you own (starter items cannot be traded).');
    if (prof.shards < sg) return reply(false, 'Not enough shards.');
    const val = ids => ids.reduce((a, id) => a + (ITEM[id]?.price || 0), 0);
    if (to.bot) {
      if (want.some(id => !to.inv.includes(id))) return reply(false, `${to.name} does not have that.`);
      if (to.shards < sw) return reply(false, `${to.name} cannot pay that many shards.`);
      const gets = val(give) + sg, pays = val(want) + sw;
      if (gets < pays * 1.1) return reply(false, `${to.name} declines: "Sweeten it a little."`);
      if (want.some(id => prof.owned.includes(id))) return reply(false, 'You already own one of those.');
      this.applyTrade(prof, give, want, sg, sw);
      to.inv = to.inv.filter(i => !want.includes(i)).concat(give); to.shards += sg - sw;
      this.core.saveProfile(prof);
      this.core.send(c.id, { t: 'profile', profile: this.core.profileOut(prof) });
      reply(true, `${to.name} accepted the trade.`);
      this.sys(`${p.name} traded with ${to.name}.`);
      return;
    }
    const id = this.tradeSeq++;
    this.trades.set(id, { id, from: p.id, to: to.id, give, want, sg, sw, at: this.now() });
    this.sendTo(to.id, { t: 'tradeOffer', id, from: p.id, fromName: p.name, give, want, shardsGive: sg, shardsWant: sw });
    reply(true, `Offer sent to ${to.name}.`);
  }
  tradeReply(c, p, m) {
    const tr = this.trades.get(+m.id); if (!tr || tr.to !== p.id) return;
    this.trades.delete(tr.id);
    const fromP = this.players.get(tr.from); const fromC = fromP?.cid && this.core.clients.get(fromP.cid);
    if (!m.accept || !fromC) { if (fromC) this.core.send(fromC.id, { t: 'tradeResult', ok: false, msg: `${p.name} declined.` }); return; }
    const a = fromC.profile, b = c.profile;
    const ok = tr.give.every(i => a.owned.includes(i) && !b.owned.includes(i)) && tr.want.every(i => b.owned.includes(i) && !a.owned.includes(i) && ITEM[i].price > 0) && a.shards >= tr.sg && b.shards >= tr.sw;
    if (!ok) { this.core.send(c.id, { t: 'tradeResult', ok: false, msg: 'Trade no longer valid.' }); this.core.send(fromC.id, { t: 'tradeResult', ok: false, msg: 'Trade no longer valid.' }); return; }
    this.applyTrade(a, tr.give, tr.want, tr.sg, tr.sw);
    this.applyTrade(b, tr.want, tr.give, tr.sw, tr.sg);
    this.core.saveProfile(a); this.core.saveProfile(b);
    for (const [cc, pr] of [[fromC, a], [c, b]]) { this.core.send(cc.id, { t: 'profile', profile: this.core.profileOut(pr) }); this.core.send(cc.id, { t: 'tradeResult', ok: true, msg: 'Trade complete.' }); }
    this.sys(`${fromP.name} and ${p.name} traded.`);
  }
  applyTrade(prof, give, want, sg, sw) {
    prof.owned = prof.owned.filter(i => !give.includes(i)).concat(want.filter(i => !prof.owned.includes(i)));
    prof.shards += sw - sg;
    for (const [slot, id] of Object.entries(prof.equipped)) if (!prof.owned.includes(id)) prof.equipped[slot] = DEFAULTS[slot];
  }

  // ---------- phases ----------
  setPhase(ph, dur) {
    this.phase = ph; this.phaseEnd = this.now() + (dur || 0);
    this.pushInfo();
  }
  canStart() { return this.connectedHumans() >= 1 && this.players.size >= 2; }
  tick(dt) {
    const now = this.now();
    for (const p of this.players.values()) p.budget = Math.min(0.5, p.budget + dt);
    this.processLobby(dt, now);
    switch (this.phase) {
      case 'lobby':
        if (this.canStart()) {
          const pool = MAPS.map(m => m.id).filter(id => id !== this.lastMap);
          this.choices = pool.sort(() => Math.random() - 0.5).slice(0, 3);
          this.votes.clear();
          this.setPhase('intermission', RULES.intermission);
        }
        break;
      case 'intermission':
        if (!this.canStart()) { this.setPhase('lobby'); break; }
        if (now >= this.phaseEnd) {
          const counts = new Map(this.choices.map(c => [c, 0]));
          for (const v of this.votes.values()) counts.set(v, counts.get(v) + 1);
          // bots vote too, a little randomly
          for (const p of this.players.values()) if (p.bot) { const c = this.choices[Math.floor(Math.random() * 3)]; counts.set(c, counts.get(c) + 0.5); }
          const top = Math.max(...counts.values());
          const tied = [...counts].filter(([, n]) => n === top).map(([k]) => k);
          this.chosen = tied[Math.floor(Math.random() * tied.length)];
          this.setPhase('mapselect', RULES.mapReveal);
          this.broadcast({ t: 'mapChosen', map: this.chosen, votes: Object.fromEntries(counts) });
        }
        break;
      case 'mapselect':
        if (now >= this.phaseEnd) this.startMatch(now);
        break;
      case 'loading': {
        const parts = [...this.players.values()].filter(p => p.world === 'match');
        const allReady = parts.every(p => p.bot || !p.connected || p.ready);
        if (allReady || now >= this.phaseEnd) {
          this.match.assignRoles(this.rot, this.isPublic ? null : { mode: this.settings.rolePref, pid: this.host });
          for (const p of parts) { if (p.ai) p.ai = new BotBrain(p.id, p.id + this.match.id); }
          this.broadcast({ t: 'roles', hunter: this.match.hunterId, survivors: this.match.survivorIds, required: this.match.required, comps: [...this.match.comps.keys()] }, p => p.world === 'match');
          this.setPhase('roles', RULES.roleReveal);
        }
        break;
      }
      case 'roles':
        this.simMatch(dt, now);
        if (now >= this.phaseEnd) {
          const h = this.players.get(this.match.hunterId);
          if (h && (h.bot || !h.connected)) this.match.pickAbility(h.id, ['runner', 'stalker', 'seer'][Math.floor(Math.random() * 3)]);
          this.match.begin(now);
          this.setPhase('headstart', RULES.headStart);
        }
        break;
      case 'headstart':
        this.simMatch(dt, now);
        if (now >= this.phaseEnd) { this.match.release(now); this.setPhase('active', 0); this.phaseEnd = this.match.roundEnd; this.pushInfo(); }
        break;
      case 'active': case 'escape':
        this.simMatch(dt, now);
        if (this.phase === 'active' && this.match.powered) { this.phase = 'escape'; this.pushInfo(); }
        if (this.match.checkEnd(now)) this.endMatch(now);
        break;
      case 'ended':
        this.simMatch(dt, now);
        if (now >= this.phaseEnd) this.toLobby();
        break;
    }
    if (now >= this.snapAt) { this.snapAt = now + 0.05; this.snapshots(now); }
    // expire stale trade offers
    for (const [id, t] of this.trades) if (now - t.at > 60) this.trades.delete(id);
  }
  startMatch(now) {
    const parts = [...this.players.values()];
    this.match = new Match(this, this.chosen, parts, now);
    for (const p of parts) { p.world = 'match'; p.ready = false; p.inq = []; }
    this.lastMap = this.chosen;
    this.setPhase('loading', RULES.loadingMax);
    for (const p of parts) this.sendStart(p);
  }
  sendStart(p) { this.sendTo(p.id, { t: 'start', map: this.match.mapId, match: this.match.id, hunter: this.match.hunterId, survivors: this.match.survivorIds, required: this.match.required, comps: this.match.comps ? [...this.match.comps.keys()] : null }); }

  // inputs -> movement for every body in either world
  processLobby(dt, now) {
    for (const p of this.players.values()) {
      if (p.world !== 'lobby') continue;
      if (p.bot || p.auto) { if (!p.ai) p.ai = new BotBrain(p.id); stepMove(p.ent, p.ai.lobbyThink(p.ent, this.lobby, now), dt, this.lobby); continue; }
      this.drain(p, (inp, d) => stepMove(p.ent, inp, d, this.lobby), now);
    }
  }
  drain(p, fn, now) {
    let n = 0;
    while (p.inq.length) {
      const q = p.inq.shift();
      const d = clamp(q.dt, 0, 0.05);
      if (p.budget < d - 0.002) { p.inq.unshift(q); break; } // speed-hack guard: no more sim time than real time
      p.budget -= d;
      const inp = { mx: clamp(q.mx, -1, 1), mz: clamp(q.mz, -1, 1), yaw: +q.yw || 0, pitch: clamp(q.pt, -1.5, 1.5), run: !!q.r, jump: !!q.j, crouch: !!q.c, ap: !!q.ap, k: !!q.k, b: !!q.b };
      fn(inp, d);
      p.seq = q.s | 0; p.lastIn = now; n++;
    }
    // a silent client still falls and stays in sync
    if (!n && now - p.lastIn > 0.3 && p.budget > 0.05) { const d = Math.min(0.05, p.budget); p.budget -= d; fn({ mx: 0, mz: 0, yaw: p.ent?.yaw || 0, pitch: 0 }, d); }
  }
  simMatch(dt, now) {
    const m = this.match; if (!m || !m.hunterId) return;
    for (const p of this.players.values()) {
      if (p.world !== 'match') continue;
      const e = m.ents.get(p.id); if (!e) continue;
      if (p.bot || !p.connected || p.auto) {
        if (!p.ai) p.ai = new BotBrain(p.id);
        const inp = p.ai.think(m, now);
        if (inp.use) inp.ap = true;
        m.applyInput(p.id, inp, dt, now);
      } else this.drain(p, (inp, d) => m.applyInput(p.id, inp, d, now), now);
    }
    m.tick(dt, now);
    // events go out right away
    if (m.events.length) {
      const evs = m.events; m.events = [];
      for (const pl of this.players.values()) {
        if (pl.bot || !pl.connected || pl.world !== 'match') continue;
        const mine = evs.filter(ev => ev.to == null || ev.to === pl.id);
        if (mine.length) this.core.send(pl.cid, { t: 'ev', list: mine });
      }
    }
  }
  snapshots(now) {
    const lobbyEnts = [];
    for (const p of this.players.values()) if (p.world === 'lobby') { const e = p.ent; lobbyEnts.push({ i: p.id, x: +e.x.toFixed(2), y: +e.y.toFixed(2), z: +e.z.toFixed(2), yw: +e.yaw.toFixed(3), m: 'free', c: e.crouch ? 1 : 0, g: e.grounded ? 1 : 0, dj: e.dj > 0 ? 1 : 0, vx: +e.vx.toFixed(1), vz: +e.vz.toFixed(1), vy: +e.vy.toFixed(1), r: 's' }); }
    for (const p of this.players.values()) {
      if (p.bot || !p.connected) continue;
      const msg = { t: 's', now, ph: this.phase, pe: this.phaseEnd, seq: p.seq };
      if (p.world === 'match' && this.match && this.match.hunterId) {
        const v = this.match.snapshotFor(p.id);
        msg.ents = v.ents; msg.M = v.M; msg.w = 'match';
      } else { msg.ents = lobbyEnts; msg.w = 'lobby'; }
      const me = p.world === 'match' && this.match?.ents.get(p.id) || (p.world === 'lobby' ? p.ent : null);
      if (me) msg.me = { x: me.x, y: me.y, z: me.z, vx: me.vx, vy: me.vy, vz: me.vz, g: me.grounded, j: me.jumps, c: me.crouch, m: me.mode || 'free', jh: me.jumpHeld, sm: me.speedMul || 1 };
      this.core.send(p.cid, msg);
    }
  }
  endMatch(now) {
    const m = this.match, res = m.result;
    this.setPhase('ended', RULES.resultsTime);
    const rows = [];
    for (const pid of [m.hunterId, ...m.survivorIds]) {
      const p = this.players.get(pid), st = m.stats.get(pid), e = m.ents.get(pid);
      const role = pid === m.hunterId ? 'h' : 's';
      const won = role === 'h' ? res.winner === 'hunter' : !!st.escaped;
      const outcome = role === 'h' ? (res.winner === 'hunter' ? 'Victory' : 'Defeat') : st.escaped ? 'Escaped' : e.mode === 'out' ? 'Frozen' : e.mode === 'left' ? 'Left' : 'Caught at time';
      const rw = computeReward(st, role, won);
      rows.push({ id: pid, name: p?.name || '?', bot: !p || p.bot, role, outcome, won, xp: rw.xp, shards: rw.shards, cos: p?.cos,
        stats: role === 's' ? { hacked: +st.hack.toFixed(2), rescues: st.rescues, caught: st.timesCaught, skill: `${st.skillHits}/${st.skillHits + st.skillMiss}`, hp: Math.round(e.hp) } : { captures: st.captures, eliminations: st.elims, hits: st.hits } });
      // rewards: once per match per profile, server-side only
      if (p && !p.bot && p.token && !p.forfeit && !m.rewarded) {
        const prof = this.core.store.get(p.token);
        if (prof && !prof.rewarded.includes(m.id)) {
          prof.rewarded.push(m.id); prof.rewarded = prof.rewarded.slice(-30);
          const before = levelFromXp(prof.xp);
          prof.xp += rw.xp; prof.shards += rw.shards;
          const after = levelFromXp(prof.xp);
          if (after > before) prof.shards += 100 * (after - before);
          const S = prof.stats;
          S.matches++; S.playtime += res.dur;
          if (role === 's') { S.hacked += st.hack; S.rescues += st.rescues; S.captured += st.timesCaught; if (st.escaped) S.escapes++; if (won) S.survivorWins++; S.skillHits += st.skillHits; S.skillMiss += st.skillMiss; }
          else { S.hunterRounds++; S.captures += st.captures; S.eliminations += st.elims; if (won) S.hunterWins++; }
          this.core.saveProfile(prof);
          const c = p.cid && this.core.clients.get(p.cid);
          if (c) { c.profile = prof; this.core.send(c.id, { t: 'profile', profile: this.core.profileOut(prof), levelUp: after > before ? after : 0 }); }
          rows[rows.length - 1].levelUp = after > before ? after : 0;
        }
      }
    }
    m.rewarded = true;
    this.broadcast({ t: 'end', result: { ...res, rows } });
  }
  toLobby() {
    const m = this.match;
    this.match = null;
    let i = 0;
    for (const [pid, p] of [...this.players]) {
      if (!p.bot && !p.connected) { this.players.delete(pid); continue; } // dropped players leave after the round
      if (p.forfeit) { this.players.delete(pid); continue; }
      p.world = 'lobby'; p.ent = this.lobbyBody(i++); p.inq = []; p.ready = false;
      if (p.bot) p.ai = new BotBrain(pid);
    }
    if (!this.connectedHumans()) { this.dead = true; return; }
    this.fillBots();
    this.setPhase('lobby');
    this.broadcast({ t: 'lobby' });
  }
}
