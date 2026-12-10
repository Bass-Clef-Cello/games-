// Client entry: transport, prediction/reconciliation, interpolation, camera,
// HUD and game event presentation.
import * as THREE from 'three';
import { Core } from '/shared/core.js';
import { buildMap, THEMES } from '/shared/maps.js';
import { stepMove, newBody } from '/shared/physics.js';
import { findInteraction, exitSpot } from '/shared/interact.js';
import { RULES, ABILITIES, FH, CELL, HUNTER, SURVIVOR } from '/shared/constants.js';
import { DX, DZ } from '/shared/world.js';
import { ITEM, levelProgress } from '/shared/cosmetics.js';
import { Renderer } from './render.js';
import { HunterArms, Character } from './models.js';
import { Sound } from './audio.js';
import { Input } from './input.js';
import { $, esc, toast, banner, chatLine, fadeChat, Panels, showRoleReveal, showResults, nameplate } from './ui.js';

const TIPS = [
  'Skill checks: press when the needle crosses the green arc. Misses set off an alarm the Hunter can see.',
  'Two survivors on one terminal hack it much faster.',
  'Survivors can double-jump. The Hunter cannot fit through vents.',
  'Windows are fast for survivors and slow for the Hunter.',
  'A rescued survivor keeps the damage the cradle already did.',
  'Exit doors take a while to open, and they stay open.',
  'The heartbeat gets faster the closer the Hunter is.',
  'Hunter: a miss leaves you open. Time your strikes.',
  'Lockers hide you from the Seer, but not from a search.',
];
const lerp = (a, b, t) => a + (b - a) * t;
const angLerp = (a, b, t) => { let d = b - a; d = Math.atan2(Math.sin(d), Math.cos(d)); return a + d * t; };
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// ------------------------------------------------------------------ stores
class LocalStore { // offline profiles live in localStorage
  constructor() { try { this.m = JSON.parse(localStorage.getItem('bp_offline_profiles') || '{}'); } catch { this.m = {}; } }
  get(t) { const p = this.m[t]; return p ? JSON.parse(JSON.stringify(p)) : null; }
  put(p) { this.m[p.token] = JSON.parse(JSON.stringify(p)); clearTimeout(this.t); this.t = setTimeout(() => localStorage.setItem('bp_offline_profiles', JSON.stringify(this.m)), 300); }
  top(n) { return Object.values(this.m).sort((a, b) => b.xp - a.xp).slice(0, n); }
}

// ------------------------------------------------------------------ app
class App {
  constructor() {
    this.canvas = $('view');
    this.renderer = new Renderer(this.canvas);
    this.sound = new Sound();
    this.input = new Input(this.canvas);
    this.panels = new Panels(this);
    this.fov = 72;
    this.loadSettings();
    this.clock = 0; this.offset = null; this.rtt = 0.08;
    this.mode = 'title'; this.view = null; // 'lobby' | 'match'
    this.ents = new Map(); this.chars = new Map();
    this.pending = []; this.seq = 0; this.outq = [];
    this.body = null; this.myMode = 'free'; this.corr = new THREE.Vector3();
    this.yaw = 0; this.pitch = -0.15; this.faceYaw = 0; this.camDist = 3.4;
    this.maps = []; this.M = null; this.room = null; this.profile = null;
    this.spect = 0; this.sc = null; this.hunterLight = new THREE.PointLight(0xff2a10, 0, 10, 2); this.renderer.scene.add(this.hunterLight);
    this.markers = new Map();
    if (this.input.touch) document.body.classList.add('touch');
    this.bindTitle(); this.bindMenus();
    $('nameIn').value = localStorage.getItem('bp_name') || '';
    this.showTitleScene();
    this.connectOnline();
    let last = performance.now();
    const loop = t => { const dt = Math.min(0.1, (t - last) / 1000); last = t; try { this.frame(dt); } catch (e) { console.error(e); } requestAnimationFrame(loop); };
    requestAnimationFrame(loop);
    setInterval(() => { if (this.net) this.send({ t: 'ping', ct: this.clock, rtt: this.rtt }); }, 2000);
    addEventListener('beforeunload', () => this.flushOffline());
  }
  loadSettings() {
    try {
      const s = JSON.parse(localStorage.getItem('bp_settings') || '{}');
      if (s.vol) Object.assign(this.sound.vol, s.vol);
      if (s.sens) this.input.sens = s.sens; this.input.invertY = !!s.inv;
      if (s.quality) this.renderer.setQuality(s.quality); else if (this.input.touch) this.renderer.setQuality('low');
      if (s.fov) this.fov = s.fov;
    } catch { }
  }
  saveSettings() { localStorage.setItem('bp_settings', JSON.stringify({ vol: this.sound.vol, sens: this.input.sens, inv: this.input.invertY, quality: this.renderer.quality, fov: this.fov })); }

  // ---------------------------------------------------------------- transport
  connectOnline() {
    if (window.BP_STATIC) { document.body.classList.add('static'); this.setStatus('This copy plays offline against AI players. Run the game server for online matches.', ''); return; }
    if (location.protocol === 'file:') { this.setStatus('Online play needs the game server. Offline play works.', 'bad'); return; }
    let ws;
    try { ws = new WebSocket((location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host + '/ws'); } catch { this.setStatus('No server found — offline play available.', 'bad'); return; }
    this.ws = ws;
    ws.onopen = () => {
      this.net = { kind: 'online', send: m => ws.readyState === 1 && ws.send(JSON.stringify(m)) };
      this.offline = false; this.retry = 0;
      this.hello();
    };
    ws.onmessage = e => { let m; try { m = JSON.parse(e.data); } catch { return; } this.onMsg(m); };
    ws.onclose = () => {
      if (this.net?.kind !== 'online' && this.net) return;
      const wasIn = this.mode !== 'title';
      this.net = null; this.profile && this.setStatus('Connection lost. Reconnecting…', 'bad');
      if (wasIn) toast('Connection lost — reconnecting…', 'bad');
      this.retry = (this.retry || 0) + 1;
      if (this.retry > 8) { this.setStatus('Server unreachable — offline play available.', 'bad'); if (wasIn) this.toTitle(); return; }
      setTimeout(() => { if (!this.net) this.connectOnline(); }, Math.min(8000, 600 * 2 ** this.retry));
    };
    ws.onerror = () => { if (!this.net) this.setStatus('Server unreachable — offline play available.', 'bad'); };
  }
  startOffline() {
    if (this.ws) { this.ws.onclose = null; this.ws.close(); this.ws = null; }
    this.store = new LocalStore();
    const core = this.core = new Core({ store: this.store, offline: true, now: () => performance.now() / 1000 });
    const inbox = [];
    const cid = core.connect(m => inbox.push(JSON.stringify(m)));
    this.net = { kind: 'offline', send: m => core.message(cid, JSON.parse(JSON.stringify(m))) };
    this.offline = true;
    let last = performance.now();
    this.offTimer = setInterval(() => { const t = performance.now(); let el = Math.min(0.5, (t - last) / 1000); last = t; while (el > 1e-4) { const d = Math.min(0.05, el); core.tick(d); el -= d; } this.drainOffline(); }, 1000 / 30);
    this.offInbox = inbox;
    this.hello('offline');
  }
  drainOffline() { if (this.offInbox) { const q = this.offInbox.splice(0); for (const s of q) { try { this.onMsg(JSON.parse(s)); } catch (e) { console.error(e); } } } }
  flushOffline() { if (this.store) localStorage.setItem('bp_offline_profiles', JSON.stringify(this.store.m)); }
  send(m) { this.net?.send(m); }
  hello(kind) {
    const name = ($('nameIn').value || '').trim();
    const key = this.offline ? 'bp_token_off' : 'bp_token';
    this.send({ t: 'hello', token: localStorage.getItem(key) || undefined, name: name || undefined });
  }
  setStatus(t, cls = '') { const s = $('netStatus'); s.textContent = t; s.className = 'status ' + cls; }

  // ---------------------------------------------------------------- title
  bindTitle() {
    const go = (msg) => {
      this.sound.unlock(); this.sound.play('ui');
      const n = $('nameIn').value.trim(); if (n) { localStorage.setItem('bp_name', n); this.send({ t: 'rename', name: n }); }
      if (!this.net) { toast('Not connected to a server. Try Play Offline.', 'bad'); return; }
      this.send(msg);
    };
    $('bQuick').onclick = () => go({ t: 'quick' });
    $('bCreate').onclick = () => go({ t: 'create' });
    $('bJoin').onclick = () => { const c = $('codeIn').value.trim().toUpperCase(); if (c.length !== 5) return toast('Room codes are 5 characters.', 'bad'); go({ t: 'join', code: c }); };
    $('bOffline').onclick = () => {
      this.sound.unlock(); this.sound.play('ui');
      const n = $('nameIn').value.trim(); if (n) localStorage.setItem('bp_name', n);
      this.pendingOffline = true; this.startOffline();
    };
    $('bSettingsT').onclick = () => { this.sound.unlock(); this.panels.open('settings'); };
    $('codeIn').addEventListener('keydown', e => { if (e.key === 'Enter') $('bJoin').click(); });
    for (const b of document.querySelectorAll('button')) b.addEventListener('pointerenter', () => this.sound.play('uiHover'));
  }
  bindMenus() {
    $('mResume').onclick = () => this.closeMenu();
    $('mSettings').onclick = () => { this.closeMenu(true); this.panels.open('settings'); };
    $('mLeave').onclick = () => this.confirm('Leave this match? You will forfeit this round\'s rewards.', () => { this.closeMenu(true); this.leaveRoom(); });
    $('chatIn').addEventListener('keydown', e => {
      if (e.key === 'Enter') { const t = e.target.value.trim(); if (t) this.send({ t: 'chat', text: t }); e.target.value = ''; this.closeChat(); }
      if (e.key === 'Escape') this.closeChat();
      e.stopPropagation();
    });
    document.addEventListener('pointerlockchange', () => {
      if (!this.input.locked && this.inWorld() && !this.panels.isOpen && $('menu').classList.contains('hidden') && $('chatIn').classList.contains('hidden') && !this.input.touch) $('clickToPlay').classList.remove('hidden');
      else $('clickToPlay').classList.add('hidden');
    });
    this.canvas.addEventListener('click', () => { this.sound.unlock(); });
    $('roomCode').onclick = () => { navigator.clipboard?.writeText(this.room?.code || ''); toast('Room code copied.'); };
  }
  inWorld() { return this.mode === 'lobby' || this.mode === 'match'; }
  openMenu() { $('menu').classList.remove('hidden'); this.input.enabled = false; this.input.unlock(); $('mLeave').textContent = this.mode === 'match' ? 'Leave Match' : 'Leave Room'; }
  closeMenu(stay) { $('menu').classList.add('hidden'); if (!stay) this.resumeControls(); }
  openChat() { $('chatIn').classList.remove('hidden'); $('chatIn').focus(); this.input.enabled = false; this.input.unlock(); }
  closeChat() { $('chatIn').classList.add('hidden'); $('chatIn').blur(); this.resumeControls(); }
  resumeControls() {
    if (!this.inWorld()) return;
    if (this.panels.isOpen || !$('menu').classList.contains('hidden') || !$('modal').classList.contains('hidden')) return;
    this.input.enabled = true; this.input.clearEdges(); this.input.lock();
  }
  confirm(text, yes, no, yesLabel = 'Confirm', noLabel = 'Cancel') {
    const m = $('modal');
    m.innerHTML = `<div class="menu-card"><p>${esc(text)}</p><button class="btn primary" id="cYes">${esc(yesLabel)}</button><button class="btn ghost" id="cNo">${esc(noLabel)}</button></div>`;
    m.classList.remove('hidden'); this.input.enabled = false; this.input.unlock();
    const close = () => { m.classList.add('hidden'); this.resumeControls(); };
    $('cYes').onclick = () => { close(); yes?.(); }; $('cNo').onclick = () => { close(); no?.(); };
  }
  leaveRoom() { this.send({ t: 'leave' }); }
  playerName(id) { return this.room?.players.find(p => p.id === id)?.name || this.names?.get(id) || '?'; }
  playerCos(id) { return this.room?.players.find(p => p.id === id)?.cos || this.cosCache?.get(id) || {}; }
  mapName(id) { return this.maps.find(m => m.id === id)?.name || id; }

  showTitleScene() {
    // a slow fly-through of a random map behind the title card
    const ids = ['research', 'airport', 'prison', 'school', 'underground', 'liminal'];
    const id = ids[Math.floor(Math.random() * ids.length)];
    setTimeout(() => {
      if (this.mode !== 'title') return;
      this.titleWorld = buildMap(id); this.renderer.setWorld(this.titleWorld); this.sound.setTheme(this.titleWorld.theme);
      this.titlePath = this.titleWorld.spawnS[0];
    }, 30);
  }
  toTitle() {
    this.mode = 'title'; this.view = null; this.room = null; this.M = null;
    for (const id of ['hud', 'lobbyHud', 'results', 'roleReveal', 'loading', 'menu', 'lockerSlits', 'clickToPlay']) $(id).classList.add('hidden');
    $('title').classList.remove('hidden'); this.panels.close(); this.input.enabled = false; this.input.unlock();
    this.clearChars(); this.showTitleScene(); this.sound.setMood('menu');
  }

  // ---------------------------------------------------------------- messages
  onMsg(m) {
    switch (m.t) {
      case 'welcome': {
        this.profile = m.profile; this.maps = m.maps; this.myCid = m.id;
        localStorage.setItem(this.offline ? 'bp_token_off' : 'bp_token', m.token);
        this.setStatus(m.offline ? 'Offline mode — progress saved on this device.' : 'Connected to server.', 'ok');
        if (!$('nameIn').value) $('nameIn').value = m.profile.name;
        if (this.pendingOffline) { this.pendingOffline = false; this.send({ t: 'create' }); }
        if (this.retry === 0 && this.mode !== 'title' && !this.rejoining) { /* fresh connect while in a room: server reattaches if it can */ }
        break;
      }
      case 'joined': {
        this.myId = m.you; this.roomCode = m.code;
        if (m.rejoin) toast('Reconnected.', 'good');
        if (this.mode === 'title' || !m.rejoin) this.enterLobby();
        break;
      }
      case 'room': {
        const prev = this.room; this.room = m;
        this.names = this.names || new Map(); this.cosCache = this.cosCache || new Map();
        for (const p of m.players) { this.names.set(p.id, p.name); this.cosCache.set(p.id, p.cos); }
        if (prev && prev.phase !== m.phase && m.phase === 'intermission' && this.mode === 'lobby') { banner('Intermission', 'Vote for the next map at the orange kiosk', '#ffb020'); this.sound.play('ready'); }
        this.updateLobbyHud(); this.panels.refresh(['vote', 'match', 'trade']);
        break;
      }
      case 'chat': chatLine(m); if (!m.sys) this.sound.play('chat'); break;
      case 'notice': toast(m.msg, 'warn', 6000); break;
      case 'error': toast(m.msg, 'bad'); this.sound.play('error'); break;
      case 'profile': {
        const before = this.profile?.level;
        this.profile = m.profile; this.updateLobbyHud(); this.panels.refresh(['shop', 'locker', 'stats', 'trade']);
        if (m.bought) { this.sound.play('buy'); toast(`Unlocked ${ITEM[m.bought].name}!`, 'good'); }
        if (m.levelUp) { setTimeout(() => { this.sound.play('levelup'); banner(`Level ${m.levelUp}`, '+100 shard bonus', '#ffb020', 3500); }, 2500); }
        break;
      }
      case 'lb': this.lb = m.rows; this.panels.refresh(['board']); setTimeout(() => { this.lb = null; }, 10000); break;
      case 'mapChosen': if (this.mode === 'lobby') { banner(this.mapName(m.map), 'Next map', '#38e0ff', 3500); this.sound.play('go'); this.panels.close(); } break;
      case 'start': this.onStart(m); break;
      case 'roles': this.onRoles(m); break;
      case 'picked': break;
      case 's': this.onSnap(m); break;
      case 'ev': for (const ev of m.list) this.onEvent(ev); break;
      case 'sc': if (this.mode === 'match') { this.sc = { id: m.id, zone: m.zone, w: m.w, period: m.period, t0: performance.now() / 1000, done: false }; this.sound.play('tick'); } break;
      case 'end': this.onEnd(m.result); break;
      case 'lobby': this.enterLobby(); break;
      case 'tradeOffer': {
        const desc = a => a.map(i => ITEM[i]?.name || i).join(', ') || 'nothing';
        this.confirm(`${m.fromName} offers ${desc(m.give)}${m.shardsGive ? ` + ${m.shardsGive} shards` : ''} for your ${desc(m.want)}${m.shardsWant ? ` + ${m.shardsWant} shards` : ''}.`,
          () => this.send({ t: 'tradeReply', id: m.id, accept: true }), () => this.send({ t: 'tradeReply', id: m.id, accept: false }), 'Accept', 'Decline');
        break;
      }
      case 'tradeResult': toast(m.msg, m.ok ? 'good' : 'bad'); if (m.ok) { this.panels.trade.give = []; this.panels.trade.want = []; this.panels.trade.sg = this.panels.trade.sw = 0; } break;
      case 'left': this.toTitle(); break;
      case 'kicked': toast(m.why, 'bad'); this.toTitle(); break;
      case 'pong': this.rtt = lerp(this.rtt, clamp(this.clock - m.ct, 0, 2), 0.3); break;
    }
  }

  // ---------------------------------------------------------------- lobby
  enterLobby() {
    const fromMatch = this.mode === 'match';
    this.mode = 'lobby'; this.view = 'lobby';
    $('title').classList.add('hidden'); $('hud').classList.add('hidden'); $('loading').classList.add('hidden'); $('roleReveal').classList.add('hidden');
    $('lockerSlits').classList.add('hidden');
    $('lobbyHud').classList.remove('hidden');
    if (fromMatch) setTimeout(() => $('results').classList.add('hidden'), 400); else $('results').classList.add('hidden');
    this.clearChars();
    this.world = buildMap('lobby'); this.renderer.setWorld(this.world);
    this.sound.setTheme('lobby'); this.sound.setMood('lobby');
    this.body = null; this.pending = []; this.M = null; this.sc = null; this.role = 's';
    this.detachArms(); document.body.classList.remove('role-h'); document.body.classList.add('role-s');
    this.updateLobbyHud();
    this.resumeControls();
  }
  updateLobbyHud() {
    const R = this.room, P = this.profile;
    if (P) {
      const lp = levelProgress(P.xp);
      $('profileChip').innerHTML = `${nameplate(P.name, P.equipped)}<div style="display:flex;justify-content:space-between;align-items:center;margin-top:4px"><span class="lv">LV ${lp.level}</span><span class="shards">◆ ${P.shards}</span></div><div class="bar"><i style="width:${100 * lp.into / lp.need}%"></i></div>`;
    }
    if (!R) return;
    $('roomCode').textContent = R.code;
    $('lobbyPlayers').innerHTML = R.players.map(p => `<div class="lp ${p.id === this.myId ? 'me' : ''}"><span>${nameplate(p.name, p.cos)}${p.bot ? ' <span class="tag">bot</span>' : ''}${p.conn ? '' : ' <span class="tag">away</span>'}</span><span class="lvl">${p.world === 'match' ? '⚑ ' : ''}LV${p.level}</span></div>`).join('');
  }
  lobbyPhaseText() {
    const R = this.room; if (!R) return '';
    const left = Math.max(0, Math.ceil(R.phaseEnd - this.srvNow()));
    switch (R.phase) {
      case 'lobby': return 'Waiting for players…';
      case 'intermission': return `Intermission <b>${left}s</b> · vote at the orange kiosk`;
      case 'mapselect': return `Next: <b>${esc(this.mapName(R.map || ''))}</b>`;
      default: return this.mode === 'lobby' ? `Round in progress <b>${left > 0 && left < 2000 ? Math.floor(left / 60) + ':' + String(left % 60).padStart(2, '0') : ''}</b> · you'll join the next one` : '';
    }
  }

  // ---------------------------------------------------------------- match setup
  onStart(m) {
    this.mode = 'loading'; this.mapId = m.map; this.matchId = m.match;
    this.panels.close(); $('lobbyHud').classList.add('hidden'); $('results').classList.add('hidden');
    const info = this.maps.find(x => x.id === m.map) || { name: m.map, blurb: '' };
    $('loadMap').textContent = info.name; $('loadBlurb').textContent = info.blurb; $('loadTip').textContent = TIPS[Math.floor(Math.random() * TIPS.length)];
    $('loadBar').style.width = '15%'; $('loading').classList.remove('hidden');
    this.input.enabled = false;
    setTimeout(() => {
      this.clearChars();
      this.world = buildMap(m.map, true);
      $('loadBar').style.width = '60%';
      this.renderer.setWorld(this.world);
      // warm up shaders so the first frame does not hitch
      this.renderer.r.compile(this.renderer.scene, this.renderer.camera);
      $('loadBar').style.width = '100%';
      this.sound.setTheme(this.world.theme);
      this.view = 'match'; this.body = null; this.pending = []; this.M = null; this.sc = null;
      this.send({ t: 'ready', match: m.match });
      if (m.hunter) this.onRoles({ hunter: m.hunter, survivors: m.survivors, required: m.required, comps: m.comps, rejoin: true });
      else this.mode = 'loading-wait';
    }, 60);
  }
  onRoles(m) {
    this.hunterId = m.hunter; this.survivorIds = m.survivors; this.required = m.required;
    this.role = m.hunter === this.myId ? 'h' : 's';
    document.body.classList.toggle('role-h', this.role === 'h'); document.body.classList.toggle('role-s', this.role === 's');
    const pod = this.playerCos(m.hunter).podTheme;
    if (this.world && this.view === 'match') this.renderer.setupMatch(this.world, m.comps || [], pod);
    $('loading').classList.add('hidden');
    this.mode = 'match';
    $('hud').classList.remove('hidden');
    $('crosshair').className = this.role === 'h' ? 'hunter' : '';
    $('ability').classList.toggle('hidden', this.role !== 'h');
    if (this.role === 'h') this.attachArms(); else this.detachArms();
    this.sound.setMood('match', { theme: this.world.theme });
    if (!m.rejoin) { showRoleReveal(this, m); this.sound.play(this.role === 'h' ? 'roar' : 'go'); }
    this.yaw = this.role === 'h' ? 0 : this.yaw;
    this.resumeControls();
  }
  attachArms() { this.detachArms(); this.arms = new HunterArms(this.profile?.equipped); this.renderer.camera.add(this.arms.group); }
  detachArms() { if (this.arms) { this.renderer.camera.remove(this.arms.group); this.arms = null; } }
  clearChars() { for (const [, c] of this.renderer.chars) this.renderer.removeChar(c); this.renderer.chars.clear(); this.ents.clear(); this.podium?.forEach(c => this.renderer.scene.remove(c.root)); this.podium = null; }

  onEnd(res) {
    this.result = res;
    const mine = res.rows.find(r => r.id === this.myId);
    showResults(this, res);
    this.sound.setMood('match', { ended: true, theme: this.world?.theme });
    this.sound.play(mine?.won ? 'victory' : 'defeat');
    this.sc = null; $('skill').classList.add('hidden');
    // victory scene: winners celebrate outside an exit, or the hunter stands over the cradles
    const W = this.world; if (!W) return;
    this.podium = [];
    if (res.winner === 'survivors' && res.escaped.length) {
      const ex = W.exits.find((x, i) => this.M?.x[i]?.[1]) || W.exits[0];
      const nx = DX[ex.dir], nz = DZ[ex.dir];
      const cx = ex.x + nx * 5, cz = ex.z + nz * 5;
      res.escaped.forEach((id, k) => {
        const c = new Character('s', this.playerCos(id)); const off = (k - (res.escaped.length - 1) / 2) * 1.3;
        c.root.position.set(cx - nz * off, W.groundAt(cx, cz, 1), cz + nx * off); c.root.rotation.y = Math.atan2(nx, nz);
        c.victoryAnim = ITEM[this.playerCos(id).victory]?.data.anim || 'wave';
        this.renderer.scene.add(c.root); this.podium.push(c);
      });
      this.podiumFocus = new THREE.Vector3(cx, W.groundAt(cx, cz, 1) + 1, cz);
    } else {
      const h = this.ents.get(this.hunterId)?.cur;
      if (h) this.podiumFocus = new THREE.Vector3(h.x, h.y + 1.5, h.z);
      const hc = this.renderer.chars.get(this.hunterId); if (hc) hc.victoryAnim = 'roar';
    }
  }

  // ---------------------------------------------------------------- snapshots
  srvNow() { return this.clock + (this.offset ?? 0); }
  onSnap(m) {
    const off = m.now - this.clock;
    if (this.offset == null || Math.abs(off - this.offset) > 1) this.offset = off;
    else this.offset = off > this.offset ? lerp(this.offset, off, 0.5) : lerp(this.offset, off, 0.03);
    if (m.w !== this.view) return;
    this.phase = m.ph; this.phaseEnd = m.pe;
    const seen = new Set();
    for (const e of m.ents) {
      seen.add(e.i);
      let st = this.ents.get(e.i);
      if (!st) { st = { buf: [], cur: null, last: 0, stepD: 0, typeT: 0, fx: 0 }; this.ents.set(e.i, st); }
      e.t = m.now; st.buf.push(e); if (st.buf.length > 30) st.buf.shift(); st.last = m.now; st.latest = e;
    }
    for (const [id, st] of this.ents) if (!seen.has(id) && m.now - st.last > 0.25) { this.ents.delete(id); const c = this.renderer.chars.get(id); if (c) this.renderer.removeChar(c); }
    if (m.M) this.applyM(m.M);
    if (m.me) this.reconcile(m.me, m.seq);
  }
  reconcile(sm, ack) {
    const W = this.world; if (!W) return;
    const role = this.view === 'match' ? this.role : 's';
    if (!this.body || this.body.role !== role) { this.body = newBody(role, sm.x, sm.y, sm.z, this.yaw); this.pending = []; this.corr.set(0, 0, 0); this.faceYaw = this.yaw; }
    const b = this.body, prevMode = this.myMode;
    this.myMode = sm.m;
    const px = b.x, py = b.y, pz = b.z;
    Object.assign(b, { x: sm.x, y: sm.y, z: sm.z, vx: sm.vx, vy: sm.vy, vz: sm.vz, grounded: sm.g, jumps: sm.j, crouch: sm.c, jumpHeld: sm.jh, speedMul: sm.sm });
    this.pending = this.pending.filter(p => p.s > ack);
    if (sm.m === 'free') for (const p of this.pending) stepMove(b, p.inp, p.dt, W);
    else this.pending = [];
    const dx = px - b.x, dy = py - b.y, dz = pz - b.z;
    if (prevMode === sm.m && Math.hypot(dx, dy, dz) < 2.5) this.corr.add(new THREE.Vector3(dx, dy, dz)); else this.corr.set(0, 0, 0);
  }
  applyM(M) {
    const prev = this.M; this.M = M;
    const W = this.world, R = this.renderer;
    W.doorOpen.fill(0); for (const d of M.d) W.doorOpen[d] = 1;
    if (R.doors) R.doors.forEach((d, i) => d.set(W.doorOpen[i]));
    M.x.forEach(([p, o], i) => { W.exitOpen[i] = o; R.exitDoors[i]?.set(!!M.pw, p, !!o, this.clock); });
    for (const [id, p, done, n, err] of M.c) R.terminals.get(id)?.set(done ? 'done' : err ? 'error' : n ? 'hack' : 'idle', p);
    M.p.forEach(([occ], i) => {
      const cr = R.cradles[i]; if (!cr) return;
      const o = occ != null ? this.ents.get(occ)?.latest : null;
      const key = occ == null ? 'v' : `${occ}:${o?.hp}:${o?.m}`;
      if (cr.key !== key) { cr.key = key; cr.setState(occ != null ? this.playerName(occ) : null, o?.hp ?? 100, o?.m === 'out'); if (occ != null) cr.setFrost?.(1 - (o?.hp ?? 100) / 100); }
    });
    if (prev && !prev.pw && M.pw) { /* handled by the 'powered' event */ }
  }

  // ---------------------------------------------------------------- events
  entPos(id) { const s = this.ents.get(id)?.cur || this.ents.get(id)?.latest; return s ? { x: s.x, y: s.y, z: s.z } : null; }
  onEvent(ev) {
    const W = this.world, me = this.myId, S = this.sound, name = id => this.playerName(id);
    const at = id => this.entPos(id) || {};
    const isMe = ev.id === me;
    switch (ev.e) {
      case 'hunterReleased': S.play('release'); banner(this.role === 'h' ? 'HUNT' : 'THE HUNTER IS LOOSE', this.role === 'h' ? 'Find them.' : 'Stay hidden. Stay quiet.', '#ff3a3a', 3000); $('roleReveal').classList.add('hidden'); break;
      case 'hackStart': if (isMe) S.play('type'); break;
      case 'skillOk': S.play('scOk'); $('skill').classList.add('ok'); setTimeout(() => { $('skill').classList.add('hidden'); $('skill').classList.remove('ok'); }, 250); this.sc = null; break;
      case 'skillFail': {
        const c = W.comps[ev.c];
        S.play('scFail', c ? { x: c.x, y: c.f * FH, z: c.z, range: 60 } : {});
        if (isMe) { $('skill').classList.add('bad'); setTimeout(() => { $('skill').classList.add('hidden'); $('skill').classList.remove('bad'); }, 400); this.sc = null; this.flash(0.25, '#ffb020'); toast('Skill check missed — the Hunter heard that!', 'bad'); }
        else if (this.role === 'h') { toast('A terminal alarm went off!', 'warn'); S.play('alarm'); }
        break;
      }
      case 'compDone': {
        const c = W.comps[ev.c]; S.play('compDone', c ? { x: c.x, y: c.f * FH, z: c.z, range: 80, vol: 1 } : {});
        const n = (this.M?.dn || 0) + 1, rq = this.M?.rq || this.required;
        toast(`Terminal hacked (${Math.min(n, rq)}/${rq})`, this.role === 'h' ? 'warn' : 'good');
        break;
      }
      case 'powered':
        S.play('powered'); banner('Exits powered', this.role === 'h' ? 'Guard the exit doors!' : 'Open an exit door and escape!', '#40ff80', 4000);
        break;
      case 'door': { const d = W.doors[ev.d]; if (d) S.play(ev.o ? 'doorOpen' : 'doorClose', { x: d.x, y: d.y, z: d.z }); break; }
      case 'locker': { const l = W.lockers[ev.l]; if (l) S.play('locker', { x: l.x, y: l.f * FH, z: l.z, vol: this.role === 'h' ? 0.8 : 1 }); if (isMe && ev.in) toast('Hidden. Press E to step out.', ''); break; }
      case 'lockerFull': if (isMe) toast('Someone is already in there.', 'warn'); break;
      case 'searching': { const l = W.lockers[ev.l]; if (l) S.play('lockerBang', { x: l.x, y: l.f * FH, z: l.z }); break; }
      case 'found': S.play('lockerBang', at(ev.id)); if (isMe) { this.flash(0.5); banner('FOUND YOU', '', '#ff3a3a', 1500); } else if (this.role === 'h') toast(`Found ${name(ev.id)}!`, 'good'); break;
      case 'lockerEmpty': toast('Empty.', ''); break;
      case 'vault': { const w = W.windows[ev.w]; if (w) S.play('vault', { x: w.x, y: w.y, z: w.z }); break; }
      case 'ability': {
        const A = ABILITIES[ev.a]; const c = this.renderer.chars.get(ev.id); if (c) c.roarT = this.clock;
        S.play(ev.a, isMe ? {} : { ...at(ev.id), range: ev.a === 'stalker' ? 12 : 45 });
        if (ev.a !== 'stalker' || isMe) S.play('roar', isMe ? { vol: 0.5 } : { ...at(ev.id), range: 50 });
        if (isMe) banner(A.name, A.desc, '#ff5050', 2000); else if (this.role === 's' && ev.a === 'seer') toast('The Hunter is searching for you…', 'bad');
        break;
      }
      case 'swing': { const c = this.renderer.chars.get(ev.id); if (c) c.swingT = this.clock; if (isMe) this.swingT = this.clock; S.play('swing', isMe ? {} : at(ev.id)); break; }
      case 'hit':
        S.play('hit', at(ev.id));
        if (ev.id === me) { this.flash(0.7); this.shake = 0.5; banner('DOWNED', 'The Hunter got you', '#ff3a3a', 1800); }
        else if (this.role === 'h') toast(`Struck ${name(ev.id)}! Pick them up (E).`, 'good');
        else toast(`${name(ev.id)} was struck down!`, 'bad');
        break;
      case 'carried': S.play('bind', at(ev.id)); if (ev.id === me) toast('You are being carried! Struggle free before you reach a cradle.', 'bad'); break;
      case 'podded': {
        const p = W.pods[ev.p]; S.play('podClose', p ? { x: p.x, y: p.f * FH, z: p.z, range: 50 } : {});
        if (ev.id === me) banner('SEALED IN', 'Wait for a teammate to free you', '#ff3a3a', 3000);
        else toast(`${name(ev.id)} was sealed in a cradle!`, this.role === 'h' ? 'good' : 'bad');
        break;
      }
      case 'wriggle': S.play('wriggle', at(ev.id)); toast(ev.id === me ? 'You broke free!' : `${name(ev.id)} wriggled free!`, this.role === 'h' ? 'bad' : 'good'); break;
      case 'recovered': if (isMe) toast('Back on your feet.', 'good'); break;
      case 'eliminated': { const p = W.pods[ev.p]; S.play('freeze', p ? { x: p.x, y: p.f * FH, z: p.z, range: 60 } : {}); toast(ev.id === me ? 'You froze solid.' : `${name(ev.id)} froze in the cradle.`, this.role === 'h' ? 'good' : 'bad'); if (isMe) banner('FROZEN', 'Spectating — click to switch view', '#a0e0ff', 3000); break; }
      case 'rescueStart': break;
      case 'rescued': { S.play('podOpen', at(ev.id)); S.play('rescue', at(ev.id)); toast(ev.id === me ? `${name(ev.by)} freed you! Run!` : `${name(ev.by)} freed ${name(ev.id)}.`, this.role === 'h' ? 'bad' : 'good'); if (ev.id === me) banner('FREED', 'Run!', '#40ff80', 1600); break; }
      case 'exitWork': break;
      case 'exitOpen': { const x = W.exits[ev.x]; S.play('exitOpen', x ? { x: x.x, y: 0, z: x.z, range: 120, vol: 1 } : {}); banner('Exit open', x?.name || '', '#40ff80', 2500); break; }
      case 'escaped': S.play('escape', isMe ? {} : { ...at(ev.id), range: 40 }); toast(isMe ? 'You escaped!' : `${name(ev.id)} escaped!`, this.role === 'h' ? 'bad' : 'good'); if (isMe) banner('ESCAPED', 'Spectating the rest of the round', '#40ff80', 3000); break;
      case 'left': toast(`${name(ev.id)} left the round.`, 'warn'); break;
      case 'workStop': break;
    }
  }
  flash(a = 0.6, col = '#ff2020') { const f = $('flash'); f.style.background = col; f.style.transition = 'none'; f.style.opacity = a; void f.offsetWidth; f.style.transition = 'opacity .6s'; f.style.opacity = 0; }

  // ---------------------------------------------------------------- per-frame
  frame(dt) {
    this.clock = performance.now() / 1000;
    this.drainOffline();
    this.input.pollPad();
    this.handleGlobalKeys();
    const R = this.renderer, cam = R.camera;
    if (this.mode === 'title' || !this.world) {
      if (this.titleWorld && this.titlePath) {
        const t = this.clock * 0.08, W = this.titleWorld;
        const cx = W.W * CELL / 2, cz = W.D * CELL / 2;
        const x = cx + Math.cos(t) * cx * 0.35, z = cz + Math.sin(t * 0.8) * cz * 0.35;
        cam.position.set(x, 1.7, z); cam.rotation.set(-0.05, t * 1.3, 0, 'YXZ');
        this.sound.listener = { x, y: 1.7, z, yaw: t * 1.3 };
      }
      cam.fov = this.fov; cam.updateProjectionMatrix();
      R.frame(dt, cam.position);
      this.sound.update(dt);
      return;
    }
    const playing = (this.mode === 'lobby' || this.mode === 'match') && this.view;
    if (playing) this.control(dt);
    this.updateEnts(dt);
    this.updateCamera(dt);
    if (this.view === 'match') this.updateHud(dt); else if (this.mode === 'lobby') this.updateLobbyFrame();
    // camera bob/shake
    if (this.shake > 0) { this.shake -= dt; cam.position.x += (Math.random() - 0.5) * this.shake * 0.2; cam.position.y += (Math.random() - 0.5) * this.shake * 0.2; }
    cam.fov = lerp(cam.fov, this.fov + (this.body && Math.hypot(this.body.vx, this.body.vz) > 6.2 ? 6 : 0), 1 - Math.exp(-6 * dt)); cam.updateProjectionMatrix();
    this.sound.listener = { x: cam.position.x, y: cam.position.y, z: cam.position.z, yaw: this.yaw };
    this.sound.update(dt);
    R.frame(dt, cam.position);
    fadeChat();
  }
  handleGlobalKeys() {
    const I = this.input;
    if (I.take('menu')) {
      if (!$('modal').classList.contains('hidden')) { /* modal handles itself */ }
      else if (this.panels.isOpen) this.panels.close();
      else if (!$('menu').classList.contains('hidden')) this.closeMenu();
      else if (this.inWorld()) this.openMenu();
    }
    if (I.take('chat') && this.inWorld() && !this.panels.isOpen) this.openChat();
    if (I.take('camera')) this.camDist = this.camDist > 4 ? 2.4 : this.camDist + 1;
    if (I.wheel) { this.camDist = clamp(this.camDist + I.wheel * 0.4, 1.8, 6); I.wheel = 0; }
    if (I.take('board') && this.mode === 'lobby') this.panels.open('board');
  }

  // build and send one input sample; predict locally
  control(dt) {
    const I = this.input, W = this.world;
    const [lx, ly] = I.takeLook();
    if (I.enabled) { const fp = this.view === 'match' && this.role === 'h'; this.yaw -= lx; this.pitch = clamp(this.pitch - ly, fp ? -1.35 : -1.1, fp ? 1.2 : 0.75); }
    if (!this.body) return;
    const mv = I.state();
    let ap = false, k = false, b = false;
    if (I.enabled) {
      const actT = I.edgeT.act;
      const act = I.take('act');
      const prim = I.take('primary');
      const abil = I.take('ability');
      // skill check takes priority over the interact press
      if (this.sc && !this.sc.done && (act || (prim && this.role === 's'))) this.answerSkill(act ? actT : I.edgeT.primary);
      else if (this.mode === 'lobby') { if (act || prim) this.useKiosk(); }
      else {
        ap = act || (prim && this.role === 's');
        if (this.role === 'h') { k = prim; b = abil; }
        if (this.spectating && (prim || I.take('right') || I.take('jump'))) this.spect++;
        if (this.spectating && I.take('left')) this.spect--;
      }
    } else I.clearEdges();
    const frozen = this.view === 'match' && ['frozen', 'caged'].includes(this.myMode);
    const inp = { mx: frozen ? 0 : mv.mx, mz: frozen ? 0 : mv.mz, yaw: this.yaw, pitch: this.pitch, run: mv.run, jump: mv.jump, crouch: mv.crouch };
    // split long frames so the server's real-time budget matches
    let left = Math.min(dt, 0.25), first = true;
    while (left > 1e-4) {
      const d = Math.min(0.05, left); left -= d;
      const s = ++this.seq;
      if (this.myMode === 'free') stepMove(this.body, inp, d, W);
      this.pending.push({ s, dt: d, inp: { ...inp } });
      this.outq.push({ s, dt: +d.toFixed(4), mx: +inp.mx.toFixed(2), mz: +inp.mz.toFixed(2), yw: +inp.yaw.toFixed(3), pt: +inp.pitch.toFixed(2), r: inp.run ? 1 : 0, j: inp.jump ? 1 : 0, c: inp.crouch ? 1 : 0, ap: first && ap ? 1 : 0, k: first && k ? 1 : 0, b: first && b ? 1 : 0 });
      first = false;
    }
    if (this.pending.length > 120) this.pending.splice(0, this.pending.length - 120);
    if (this.outq.length >= 2 || ap || k || b || this.clock - (this.sentAt || 0) > 0.05) { this.send({ t: 'in', q: this.outq.splice(0, 20) }); this.sentAt = this.clock; }
    // decay prediction error smoothly
    this.corr.multiplyScalar(Math.exp(-12 * dt));
  }
  answerSkill(at) {
    const sc = this.sc, pos = ((at || this.clock) - sc.t0) / sc.period;
    sc.done = true;
    this.send({ t: 'sc', id: sc.id, pos: +pos.toFixed(4) });
  }
  useKiosk() {
    const k = this.nearKiosk(); if (!k) return;
    const map = { vote: 'vote', shop: 'shop', locker: 'locker', trade: 'trade', board: 'board', stats: 'stats', match: 'match' };
    this.sound.play('ui'); this.panels.open(map[k.kind]);
  }
  nearKiosk() {
    const b = this.body; if (!b || !this.world.kiosks) return null;
    let best = null, bd = 2.4;
    for (const k of this.world.kiosks) { const d = Math.hypot(b.x - k.x, b.z - k.z); if (d < bd) { bd = d; best = k; } }
    return best;
  }

  // interpolate remote entities and animate every character
  updateEnts(dt) {
    const R = this.renderer, rt = this.srvNow() - 0.11;
    const keep = new Set();
    const hunterView = this.view === 'match' && this.role === 'h';
    const myEnt = this.ents.get(this.myId)?.latest;
    const seerOn = hunterView && myEnt && myEnt.ab === 'seer' && myEnt.au > this.srvNow();
    let hunterPos = null;
    for (const [id, st] of this.ents) {
      const buf = st.buf; if (!buf.length) continue;
      let a = buf[0], b = buf[buf.length - 1];
      for (let i = buf.length - 1; i > 0; i--) if (buf[i - 1].t <= rt) { a = buf[i - 1]; b = buf[i]; break; }
      const span = b.t - a.t, k = span > 0 ? clamp((rt - a.t) / span, 0, 1.2) : 1;
      const cur = st.cur = { ...b, x: lerp(a.x, b.x, k), y: lerp(a.y, b.y, k), z: lerp(a.z, b.z, k), yw: angLerp(a.yw, b.yw, Math.min(1, k)) };
      const isMe = id === this.myId;
      if (isMe && this.body) { // my character follows prediction
        cur.x = this.body.x + this.corr.x; cur.y = this.body.y + this.corr.y; cur.z = this.body.z + this.corr.z;
        cur.vx = this.body.vx; cur.vz = this.body.vz; cur.vy = this.body.vy; cur.g = this.body.grounded; cur.c = this.body.crouch; cur.m = st.latest.m;
        if (this.myMode !== 'free') { cur.x = st.latest.x; cur.y = st.latest.y; cur.z = st.latest.z; }
      }
      const role = cur.r || 's';
      if (role === 'h') hunterPos = cur;
      const c = R.getChar(id, role, this.playerCos(id));
      keep.add(id);
      // facing: hunters face their aim; survivors face where they move
      let face = cur.yw;
      if (role === 's') {
        const sp = Math.hypot(cur.vx, cur.vz);
        if (cur.m === 'free' || cur.m === 'lobby' || !cur.m) { if (sp > 0.4) st.face = angLerp(st.face ?? face, Math.atan2(-cur.vx, -cur.vz), 1 - Math.exp(-12 * dt)); face = st.face ?? face; }
        else if (cur.m === 'work') face = this.workFacing(cur) ?? st.face ?? face;
        else if (cur.m === 'carried' || cur.m === 'vault' || cur.m === 'locker') st.face = face;
        else face = st.face ?? face;
      }
      c.root.position.set(cur.x, cur.y, cur.z); c.root.rotation.y = face;
      c.root.visible = !(isMe && hunterView) && !(isMe && this.myMode === 'locker');
      c.shadow.position.set(cur.x, this.world.groundAt(cur.x, cur.z, cur.y + 0.3) + 0.02, cur.z); c.shadow.visible = c.root.visible && cur.m !== 'carried';
      const speed = Math.hypot(cur.vx || 0, cur.vz || 0);
      const mode = this.mode === 'lobby' ? 'lobby' : (this.phase === 'ended' && c.victoryAnim ? 'victory' : cur.m === 'frozen' ? 'free' : cur.m);
      c.update(dt, { speed: ['free', 'lobby', 'caged', 'frozen'].includes(cur.m || 'free') || this.mode === 'lobby' ? speed : 0, vy: cur.vy, grounded: !!cur.g, crouch: !!cur.c, mode, dj: cur.dj, job: cur.jb, swingT: c.swingT, roarT: c.roarT, yaw: face, now: this.clock, carry: cur.cr != null, hp: cur.hp, landV: 0.5, victory: c.victoryAnim });
      if (role === 's') c.setFrost(cur.m === 'out' ? 1 : cur.m === 'pod' ? 0.35 * (1 - (cur.hp ?? 100) / 100) : 0);
      c.setXray(!!seerOn && role === 's' && !isMe);
      if (role === 'h' && this.mode === 'match') { // eye glow light
        this.hunterLight.position.set(cur.x - Math.sin(face) * 0.4, cur.y + 2.4, cur.z - Math.cos(face) * 0.4);
        this.hunterLight.intensity = hunterView ? 0 : 3;
      }
      // tether from hunter rod to carried survivor
      if (role === 's' && cur.m === 'carried' && cur.cb) {
        const hc = R.chars.get(cur.cb);
        if (hc) R.tether(c, new THREE.Vector3(hc.root.position.x, hc.root.position.y + 1.4, hc.root.position.z), new THREE.Vector3(cur.x, cur.y + 0.8, cur.z));
      } else if (c.tether) c.tether.visible = false;
      this.footsteps(id, st, cur, c, speed, dt, role, isMe);
      // keyboard clatter while hacking, ratchet while opening an exit
      if (cur.m === 'work') { st.typeT -= dt; if (st.typeT <= 0) { st.typeT = cur.jb === 'exit' ? 0.45 : 0.22; this.sound.play(cur.jb === 'exit' ? 'exitWork' : cur.jb === 'hack' ? 'type' : 'tick', { x: cur.x, y: cur.y, z: cur.z, range: 18, vol: 0.6 }); } }
    }
    R.pruneChars(keep);
    if (!hunterPos || this.mode !== 'match') this.hunterLight.intensity = 0;
    this.hunterPos = hunterPos;
    if (this.podium) for (const c of this.podium) c.update(dt, { mode: 'victory', victory: c.victoryAnim, now: this.clock, grounded: true, speed: 0 });
  }
  workFacing(cur) {
    const W = this.world;
    let best = null, bd = 3.5;
    const cand = cur.jb === 'hack' ? W.comps : cur.jb === 'rescue' ? W.pods : W.exits.map(e => ({ ...e, ...exitSpot(W, e), tx: e.x, tz: e.z }));
    for (const o of cand) { const d = Math.hypot(o.x - cur.x, o.z - cur.z); if (d < bd) { bd = d; best = o; } }
    if (!best) return null;
    const tx = best.tx ?? best.x, tz = best.tz ?? best.z;
    return Math.atan2(-(tx - cur.x), -(tz - cur.z));
  }
  footsteps(id, st, cur, c, speed, dt, role, isMe) {
    if (!cur.g || speed < 0.6 || (cur.m && !['free', 'lobby'].includes(cur.m) && this.mode !== 'lobby')) { if (cur.g && !st.wasG) this.sound.play('land', { x: cur.x, y: cur.y, z: cur.z, vol: role === 'h' ? 1 : 0.6 }); st.wasG = cur.g; return; }
    if (!st.wasG) this.sound.play('land', { x: cur.x, y: cur.y, z: cur.z, vol: role === 'h' ? 1 : 0.6 });
    st.wasG = cur.g;
    const stride = role === 'h' ? 2.6 : cur.c ? 0.9 : 1.55;
    st.stepD += speed * dt;
    if (st.stepD < stride) return;
    st.stepD = 0;
    const W = this.world, inDuct = W.inDuct?.(cur.x, cur.y + 0.3, cur.z);
    const H = this.view === 'match' && this.hunterId;
    const hunterStalk = role === 'h' && cur.ab === 'stalker' && cur.au > this.srvNow();
    if (role === 'h') { if (!hunterStalk || isMe) this.sound.play('hstep', { x: cur.x, y: cur.y, z: cur.z, range: 40, vol: isMe ? 0.5 : 1 }); }
    else this.sound.play('step', { x: cur.x, y: cur.y, z: cur.z, soft: cur.c || speed < 4, surface: inDuct ? 'vent' : (this.mode === 'lobby' ? 'lobby' : W.theme), range: 24, vol: isMe ? 0.5 : 0.8 });
    if (inDuct && role === 's') this.sound.play('vent', { x: cur.x, y: cur.y, z: cur.z, range: 20, vol: 0.5 });
    // cosmetic trails
    const fs = ITEM[this.playerCos(id).footsteps]?.data;
    if (fs?.kind && role === 's' && !inDuct) this.renderer.burst(cur.x, cur.y, cur.z, fs.color, fs.kind === 'glitch' ? 5 : 4, fs.kind);
    // the hunter sees fresh scuff marks from running survivors
    if (H && this.role === 'h' && role === 's' && speed > 5 && !isMe) this.renderer.footprint(cur.x, cur.y, cur.z, Math.atan2(-cur.vx, -cur.vz));
  }

  // ---------------------------------------------------------------- camera
  updateCamera(dt) {
    const cam = this.renderer.camera, W = this.world;
    $('lockerSlits').classList.toggle('hidden', !(this.view === 'match' && this.myMode === 'locker'));
    const meSt = this.ents.get(this.myId);
    const me = meSt?.cur;
    this.spectating = this.view === 'match' && ['out', 'escaped', 'left'].includes(this.myMode);
    $('spectate').classList.toggle('hidden', !this.spectating);
    if (this.phase === 'ended' && this.podiumFocus && this.view === 'match') {
      const t = this.clock * 0.25, f = this.podiumFocus;
      const p = new THREE.Vector3(f.x + Math.sin(t) * 5.5, f.y + 1.2, f.z + Math.cos(t) * 5.5);
      this.safeCam(f, p, cam); cam.lookAt(f); return;
    }
    if (this.spectating) {
      const list = [...this.ents.entries()].filter(([id, s]) => id !== this.myId && s.cur && !['out'].includes(s.cur.m));
      if (list.length) {
        const [tid, ts] = list[((this.spect % list.length) + list.length) % list.length];
        $('spectate').innerHTML = `Spectating <b>${esc(this.playerName(tid))}</b> · click to switch`;
        const piv = new THREE.Vector3(ts.cur.x, ts.cur.y + (ts.cur.r === 'h' ? 2.2 : 1.4), ts.cur.z);
        const fw = new THREE.Vector3(-Math.sin(this.yaw) * Math.cos(this.pitch), Math.sin(this.pitch), -Math.cos(this.yaw) * Math.cos(this.pitch));
        this.safeCam(piv, piv.clone().addScaledVector(fw, -4.5), cam); cam.lookAt(piv);
      } else $('spectate').textContent = 'Waiting for the round to finish…';
      return;
    }
    if (!me && !this.body) return;
    const b = me || this.body;
    if (this.mirror && this.mode === 'lobby') { // locker preview: look at yourself
      const c = this.renderer.chars.get(this.myId);
      const fy = c ? c.root.rotation.y : 0;
      const piv = new THREE.Vector3(b.x, b.y + 1.0, b.z);
      cam.position.set(b.x - Math.sin(fy) * 2.6 + Math.cos(fy) * 0.9, b.y + 1.3, b.z - Math.cos(fy) * 2.6 - Math.sin(fy) * 0.9);
      cam.lookAt(piv); return;
    }
    if (this.view === 'match' && this.role === 'h' && this.myMode !== 'carried') {
      // first person
      const eye = HUNTER.eye - (this.myMode === 'vault' ? 0.6 : 0);
      cam.position.set(b.x, b.y + eye, b.z);
      const bob = this.body ? Math.sin(this.clock * 7.5) * Math.min(1, Math.hypot(this.body.vx, this.body.vz) / 7) * 0.05 : 0;
      cam.position.y += bob;
      cam.rotation.set(this.pitch, this.yaw, 0, 'YXZ');
      if (this.arms) this.arms.update(dt, { speed: this.body ? Math.hypot(this.body.vx, this.body.vz) : 0, now: this.clock, swingT: this.swingT, roarT: this.renderer.chars.get(this.myId)?.roarT, carry: me?.cr != null });
      return;
    }
    if (this.view === 'match' && this.myMode === 'locker') { // peek out through the slits
      const yw = meSt.latest.yw;
      cam.position.set(b.x - Math.sin(yw) * 0.15, b.y + SURVIVOR.eye, b.z - Math.cos(yw) * 0.15);
      cam.rotation.set(clamp(this.pitch, -0.4, 0.4), yw + clamp(Math.atan2(Math.sin(this.yaw - yw), Math.cos(this.yaw - yw)), -0.6, 0.6), 0, 'YXZ');
      return;
    }
    // third person over the shoulder
    const low = b.c || this.myMode === 'downed' || this.myMode === 'carried';
    const piv = new THREE.Vector3(b.x, b.y + (low ? 0.75 : 1.5), b.z);
    if (this.myMode === 'pod') piv.y = b.y + 1.6;
    const fw = new THREE.Vector3(-Math.sin(this.yaw) * Math.cos(this.pitch), Math.sin(this.pitch), -Math.cos(this.yaw) * Math.cos(this.pitch));
    const right = new THREE.Vector3(Math.cos(this.yaw), 0, -Math.sin(this.yaw));
    const dist = low ? Math.min(this.camDist, 2.6) : this.camDist;
    const want = piv.clone().addScaledVector(fw, -dist).addScaledVector(right, 0.45);
    this.safeCam(piv, want, cam);
    cam.lookAt(piv.clone().addScaledVector(fw, 3).addScaledVector(right, 0.45));
  }
  safeCam(from, to, cam) {
    // march toward the wanted camera spot and stop before walls
    const W = this.world, d = to.clone().sub(from), L = d.length(); d.normalize();
    let ok = 0;
    for (let s = 0.1; s <= L; s += 0.1) { const p = from.clone().addScaledVector(d, s); if (W.pointBlocked(p.x, p.y, p.z) || p.y < W.groundAt(p.x, p.z, p.y + 0.6) + 0.25 || p.y > W.ceilAt(p.x, p.z, p.y - 0.6) - 0.15) break; ok = s; }
    const target = from.clone().addScaledVector(d, Math.max(0.15, ok - 0.2));
    if (!this.camInit || cam.position.distanceTo(target) > 8) cam.position.copy(target); else cam.position.lerp(target, 0.5);
    this.camInit = true;
  }

  // ---------------------------------------------------------------- HUD
  updateLobbyFrame() {
    $('roomPhase').innerHTML = this.lobbyPhaseText();
    const k = this.nearKiosk();
    const labels = { vote: 'Vote for the next map', shop: 'Browse the shop', locker: 'Open your locker', trade: 'Trading post', board: 'Leaderboard', stats: 'Your record', match: 'Match settings' };
    this.showPrompt(k && !this.panels.isOpen ? labels[k.kind] : null);
    for (const b of document.querySelectorAll('#lobbyNav button')) b.classList.toggle('hot', !!k && b.dataset.panel === k.kind);
    this.sound.setMood('lobby');
  }
  showPrompt(text) {
    const p = $('prompt');
    if (!text) { p.classList.add('hidden'); return; }
    $('promptKey').textContent = this.input.lastDevice === 'pad' ? 'X' : this.input.lastDevice === 'touch' ? '✋' : 'E';
    $('promptText').textContent = text; p.classList.remove('hidden');
    if (this.input.touch && !p.onclick) p.onclick = () => this.input.mark('act');
  }

  stateView() {
    const M = this.M;
    const comps = new Map(M.c.map(([id, p, d, n]) => [id, { prog: p, done: !!d, hackers: { size: n } }]));
    const pods = M.p.map(([occ]) => ({ occ }));
    const exits = M.x.map(([p, o]) => ({ prog: p, open: !!o }));
    const ents = new Map();
    for (const [id, s] of this.ents) if (s.cur) ents.set(id, { role: s.cur.r, mode: s.cur.m, x: s.cur.x, y: s.cur.y, z: s.cur.z });
    return { comps, pods, exits, powered: !!M.pw, ents };
  }
  updateHud(dt) {
    const M = this.M, me = this.ents.get(this.myId)?.latest, now = this.srvNow();
    // phase and timer
    const names = { loading: 'Loading', roles: 'Get ready', headstart: this.role === 'h' ? 'Hunter released in' : 'Head start', active: 'Time left', escape: 'Escape!', ended: 'Round over' };
    $('phaseName').textContent = names[this.phase] || '';
    const left = Math.max(0, Math.ceil((this.phaseEnd || 0) - now));
    $('phaseTime').textContent = this.phase === 'ended' ? '' : `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`;
    if (this.phase === 'roles' && !$('roleReveal').classList.contains('hidden')) { const c = $('rrCount'); if (c) c.textContent = left; }
    if (this.phase === 'headstart') $('roleReveal').classList.add('hidden');
    if (this.phase === 'headstart' && this.role === 'h' && left <= 3 && left !== this.lastTick) { this.lastTick = left; if (left > 0) this.sound.play('tick'); }
    if (!M || !me) { this.sound.setMood('match', { theme: this.world.theme }); return; }
    // objective
    const obj = $('objective');
    obj.classList.toggle('powered', !!M.pw);
    const icons = M.c.map(([id, p, d, n, err]) => `<div class="term ${d ? 'done' : ''} ${err ? 'err' : ''}"><i style="transform:scaleX(${d ? 1 : p})"></i></div>`).join('');
    obj.innerHTML = M.pw ? `<span class="obj-text">EXITS POWERED — ${this.role === 'h' ? 'guard the exits' : 'escape!'}</span>` : `${icons}<span class="obj-text">${Math.max(0, M.rq - M.dn)} more to hack</span>`;
    // team list
    const ids = [this.hunterId, ...(this.survivorIds || [])];
    const modeLabel = { free: '', frozen: 'waiting', caged: 'caged', work: 'busy', locker: '', vault: '', busy: '', downed: 'downed', carried: 'carried', pod: 'CAPTURED', out: 'frozen', escaped: 'escaped', left: 'left' };
    $('team').innerHTML = ids.map(id => {
      const s = this.ents.get(id)?.latest; const H = id === this.hunterId;
      const m = s?.m || (H ? '' : 'escaped?');
      let st = modeLabel[m] ?? '';
      if (!s && !H) st = this.result?.escaped?.includes(id) ? 'escaped' : 'hidden';
      if (s?.jb === 'hack') st = 'hacking'; if (s?.jb === 'rescue') st = 'rescuing'; if (s?.jb === 'exit') st = 'opening exit';
      const cls = H ? 'hunter' : (m === 'pod' ? 'pod' : m === 'out' ? 'out' : m === 'escaped' ? 'escaped' : m === 'downed' || m === 'carried' ? m : '');
      const hp = !H && s?.hp != null ? `<div class="hpbar"><i style="width:${s.hp}%"></i></div>` : '';
      return `<div class="mate ${cls}"><div class="row"><span>${H ? '☠ ' : ''}${esc(this.playerName(id))}${id === this.myId ? ' (you)' : ''}</span><span class="st">${esc(st)}</span></div>${hp}</div>`;
    }).join('');
    // interaction prompt
    const W = this.world;
    let prompt = null;
    if (this.body && !this.spectating && this.phase !== 'ended') {
      const meV = { role: this.role, mode: this.myMode, x: this.body.x, y: this.body.y, z: this.body.z, carry: me.cr, job: me.jb, lockerId: 0 };
      const it = findInteraction(W, this.stateView(), meV, this.myId);
      if (it && !(this.sc && !this.sc.done)) prompt = it.kind === 'stop' ? (me.jb === 'hack' ? 'Stop hacking' : 'Stop') : it.label;
    }
    this.showPrompt(prompt);
    // work progress
    let work = null;
    if (me.jb === 'hack') { let best = null, bd = 3; for (const [id, p, d, n] of M.c) { const c = W.comps[id]; const dd = Math.hypot(c.hx - this.body.x, c.hz - this.body.z); if (dd < bd) { bd = dd; best = [p, n]; } } if (best) work = [`Hacking${best[1] > 1 ? ` with ${best[1] - 1} other${best[1] > 2 ? 's' : ''} (faster!)` : ''}`, best[0]]; }
    if (me.jb === 'exit') { let best = null, bd = 4; W.exits.forEach((x, i) => { const s = exitSpot(W, x); const dd = Math.hypot(s.x - this.body.x, s.z - this.body.z); if (dd < bd) { bd = dd; best = M.x[i][0]; } }); if (best != null) work = ['Opening exit door', best]; }
    if (me.jb === 'rescue') work = ['Releasing…', null];
    $('workBar').classList.toggle('hidden', !work);
    if (work) { $('workLabel').textContent = work[0]; $('workFill').style.width = work[1] == null ? '100%' : (work[1] * 100).toFixed(1) + '%'; }
    // skill check
    const sk = $('skill');
    if (this.sc && !this.sc.done) {
      const pos = (this.clock - this.sc.t0) / this.sc.period;
      if (pos > 1.15 || me.m !== 'work') { this.sc = null; sk.classList.add('hidden'); }
      else {
        sk.classList.remove('hidden');
        const a0 = this.sc.zone * Math.PI * 2, a1 = (this.sc.zone + this.sc.w) * Math.PI * 2, r = 46;
        const P = a => `${(Math.sin(a) * r).toFixed(2)} ${(-Math.cos(a) * r).toFixed(2)}`;
        $('skZone').setAttribute('d', `M ${P(a0)} A ${r} ${r} 0 0 1 ${P(a1)}`);
        $('skNeedle').setAttribute('transform', `rotate(${(Math.min(1, pos) * 360).toFixed(1)})`);
        $('skKey').textContent = this.input.lastDevice === 'pad' ? 'X' : this.input.lastDevice === 'touch' ? '✋' : 'E';
      }
    } else if (!this.sc && !sk.classList.contains('ok') && !sk.classList.contains('bad')) sk.classList.add('hidden');
    // status box
    const stEl = $('status'); let st = null;
    const hp = me.hp ?? 100;
    switch (me.m) {
      case 'downed': st = `<b style="color:var(--amb)">DOWNED</b>Getting back up…`; break;
      case 'carried': st = `<b style="color:var(--red)">CARRIED</b>Struggling free…`; break;
      case 'pod': st = `<b style="color:var(--red)">SEALED IN A CRADLE</b>A teammate can free you<div class="bar"><i style="width:${hp}%;background:linear-gradient(90deg,#a0e0ff,#fff)"></i></div>`; break;
      case 'frozen': st = this.role === 's' ? 'Get ready…' : null; break;
      case 'caged': st = `<b style="color:var(--red)">CAGED</b>Survivors have a head start`; break;
    }
    if (this.role === 'h' && me.cr != null && me.m === 'free') st = `<b>Carrying ${esc(this.playerName(me.cr))}</b>Seal them in a cradle (E) before they wriggle free`;
    stEl.classList.toggle('hidden', !st); if (st) stEl.innerHTML = st;
    // hunter ability
    if (this.role === 'h') {
      const A = ABILITIES[me.ab] || ABILITIES.runner, cd = (me.cd || 0) - now, active = (me.au || 0) > now;
      const el = $('ability');
      el.classList.toggle('ready', cd <= 0 && M.st);
      $('abIcon').textContent = { runner: '»', stalker: '◌', seer: '◉' }[me.ab] || '✦';
      $('abIcon').style.setProperty('--cd', cd > 0 ? (100 * cd / A.cooldown).toFixed(1) + '%' : '0%');
      $('abName').textContent = A.name;
      $('abState').textContent = active ? `Active ${Math.ceil(me.au - now)}s` : cd > 0 ? `Ready in ${Math.ceil(cd)}s` : !M.st ? 'Locked until release' : `Ready — ${this.input.lastDevice === 'pad' ? 'RB' : this.input.lastDevice === 'touch' ? '✦' : 'Q / right-click'}`;
      $('crosshair').classList.toggle('ready', me.m === 'free' && this.clock - (this.swingT || -9) > HUNTER.swingCooldown);
    }
    // markers: exits once powered, captured teammates, alarms for the hunter
    const marks = [];
    if (M.pw && this.role === 's') W.exits.forEach((x, i) => marks.push({ k: 'x' + i, cls: 'exit', x: x.x, y: 2.5, z: x.z, text: M.x[i][1] ? 'EXIT OPEN' : `EXIT ${Math.round(M.x[i][0] * 100)}%` }));
    if (this.role === 's') M.p.forEach(([occ], i) => { if (occ != null && occ !== this.myId && this.ents.get(occ)?.latest?.m === 'pod') { const p = W.pods[i]; marks.push({ k: 'p' + i, cls: 'pod', x: p.x, y: p.f * FH + 2.6, z: p.z, text: this.playerName(occ) }); } });
    if (this.role === 'h' && M.al) M.al.forEach(([x, z, f], i) => marks.push({ k: 'a' + i + x, cls: 'alarm', x, y: f * FH + 1.5, z, text: '!' }));
    this.drawMarkers(marks);
    // threat, chase and music
    let threat = 0, stalked = false;
    if (this.role === 's' && this.hunterPos && this.body && ['free', 'work', 'locker', 'downed', 'vault'].includes(this.myMode)) {
      const h = this.hunterPos, d = Math.hypot(h.x - this.body.x, h.z - this.body.z) + Math.abs(h.y - this.body.y) * 1.5;
      threat = clamp(1 - d / 32, 0, 1);
      stalked = h.ab === 'stalker' && h.au > now;
    }
    const chase = this.role === 's' ? (me.ch ? 1 : 0) : ([...this.ents.values()].some(s => s.latest?.ch) ? 0.8 : 0);
    this.chaseLv = lerp(this.chaseLv || 0, chase, 1 - Math.exp(-3 * dt));
    $('vignette').style.opacity = this.role === 's' ? Math.max(stalked ? 0 : threat * threat * 0.6, me.m === 'pod' ? 0.5 : 0, this.chaseLv * 0.5) : (me.ab === 'seer' && me.au > now ? 0.25 : 0);
    if (this.role === 'h' && me.ab === 'seer' && me.au > now) $('vignette').style.background = 'radial-gradient(ellipse at center, transparent 45%, rgba(140,40,255,.6) 100%)'; else $('vignette').style.background = '';
    this.sound.setMood('match', { theme: W.theme, chase: this.chaseLv * (this.phase === 'ended' ? 0 : 1), escape: !!M.pw, threat, survivor: this.role === 's' && !this.spectating, stalked, ended: this.phase === 'ended' });
  }
  drawMarkers(list) {
    const box = $('alarms'), cam = this.renderer.camera, seen = new Set();
    for (const m of list) {
      seen.add(m.k);
      let el = this.markers.get(m.k);
      if (!el) { el = document.createElement('div'); el.className = m.cls === 'alarm' ? 'alarm' : 'marker ' + m.cls; box.append(el); this.markers.set(m.k, el); }
      el.textContent = m.text;
      const v = new THREE.Vector3(m.x, m.y, m.z).project(cam);
      let x = (v.x + 1) / 2 * innerWidth, y = (1 - v.y) / 2 * innerHeight;
      if (v.z > 1) { x = innerWidth - x; y = innerHeight - 40; }
      x = clamp(x, 30, innerWidth - 30); y = clamp(y, 40, innerHeight - 40);
      el.style.left = x + 'px'; el.style.top = y + 'px';
    }
    for (const [k, el] of this.markers) if (!seen.has(k)) { el.remove(); this.markers.delete(k); }
  }
}

window.app = new App();
