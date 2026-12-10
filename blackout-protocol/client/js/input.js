// Unified input: keyboard + mouse (pointer lock), touch (virtual stick and
// buttons) and gamepads. Produces one movement state plus edge-triggered actions.
export class Input {
  constructor(canvas) {
    this.canvas = canvas;
    this.keys = new Set();
    this.look = [0, 0];
    this.edges = new Set();
    this.edgeT = {}; // when each edge happened (performance clock, seconds)
    this.sens = +(localStorage.getItem('bp_sens') || 1);
    this.invertY = localStorage.getItem('bp_inv') === '1';
    this.enabled = false; // game controls active (not typing / in menus)
    this.touch = matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window && navigator.maxTouchPoints > 0;
    this.stick = { id: null, x: 0, y: 0, ox: 0, oy: 0 };
    this.lookTouch = { id: null, x: 0, y: 0 };
    this.tbtn = {};
    this.runToggle = false;
    this.pad = null; this.padPrev = [];
    this.lastDevice = this.touch ? 'touch' : 'kbm';
    addEventListener('keydown', e => this.onKey(e, true));
    addEventListener('keyup', e => this.onKey(e, false));
    addEventListener('blur', () => this.keys.clear());
    canvas.addEventListener('mousedown', e => {
      if (!this.enabled) return;
      if (document.pointerLockElement !== canvas && !this.touch) { this.lock(); return; }
      if (e.button === 0) this.mark('primary');
      if (e.button === 2) this.mark('ability');
      this.lastDevice = 'kbm';
    });
    canvas.addEventListener('contextmenu', e => e.preventDefault());
    addEventListener('mousemove', e => {
      if (document.pointerLockElement === canvas) { this.look[0] += e.movementX * 0.0022 * this.sens; this.look[1] += e.movementY * 0.0022 * this.sens * (this.invertY ? -1 : 1); }
    });
    this.wheel = 0;
    addEventListener('wheel', e => { if (this.enabled) this.wheel += Math.sign(e.deltaY); }, { passive: true });
    if (this.touch) this.buildTouch();
  }
  lock() { if (!this.touch && this.canvas.requestPointerLock) { try { const p = this.canvas.requestPointerLock(); if (p && p.catch) p.catch(() => { }); } catch { } } }
  unlock() { if (document.pointerLockElement) document.exitPointerLock(); }
  get locked() { return document.pointerLockElement === this.canvas || this.touch; }
  onKey(e, down) {
    const tag = document.activeElement?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
    const k = e.code;
    if (down) {
      if (!this.keys.has(k)) {
        const map = { KeyE: 'act', KeyF: 'act', KeyQ: 'ability', KeyR: 'ability', Space: 'jump', Escape: 'menu', Enter: 'chat', Tab: 'board', KeyV: 'camera', KeyT: 'chat' };
        if (map[k]) this.mark(map[k]);
        if (k === 'Tab') e.preventDefault();
      }
      this.keys.add(k); this.lastDevice = 'kbm';
      if (['Space', 'ArrowUp', 'ArrowDown'].includes(k) && this.enabled) e.preventDefault();
    } else this.keys.delete(k);
  }
  mark(name) { this.edges.add(name); this.edgeT[name] = performance.now() / 1000; }
  take(name) { const h = this.edges.has(name); this.edges.delete(name); return h; }
  peek(name) { return this.edges.has(name); }

  // ---------- touch ----------
  buildTouch() {
    const root = document.getElementById('touch');
    root.classList.remove('hidden');
    root.innerHTML = `<div id="tstick"><div id="tknob"></div></div>
      <div id="tbtns">
        <button data-b="jump" class="tb big">⤒</button><button data-b="act" class="tb big">✋</button>
        <button data-b="primary" class="tb hunter-only">⚔</button><button data-b="ability" class="tb hunter-only">✦</button>
        <button data-b="crouch" class="tb survivor-only">⇩</button><button data-b="run" class="tb">»</button>
      </div><button id="tmenu" data-b="menu" class="tb small">☰</button>`;
    this.knob = root.querySelector('#tknob'); this.stickEl = root.querySelector('#tstick');
    for (const b of root.querySelectorAll('[data-b]')) {
      const name = b.dataset.b;
      b.addEventListener('touchstart', e => {
        e.preventDefault(); e.stopPropagation(); this.lastDevice = 'touch';
        if (name === 'run') { this.runToggle = !this.runToggle; b.classList.toggle('on', this.runToggle); return; }
        if (name === 'crouch') { this.tbtn.crouch = !this.tbtn.crouch; b.classList.toggle('on', this.tbtn.crouch); return; }
        this.tbtn[name] = true; this.mark(name);
      }, { passive: false });
      b.addEventListener('touchend', e => { e.preventDefault(); if (name !== 'crouch') this.tbtn[name] = false; }, { passive: false });
    }
    const area = this.canvas;
    area.addEventListener('touchstart', e => {
      for (const t of e.changedTouches) {
        if (t.clientX < innerWidth * 0.42 && this.stick.id == null) { this.stick = { id: t.identifier, x: 0, y: 0, ox: t.clientX, oy: t.clientY }; this.stickEl.style.left = (t.clientX - 60) + 'px'; this.stickEl.style.top = (t.clientY - 60) + 'px'; this.stickEl.classList.add('on'); }
        else if (this.lookTouch.id == null) this.lookTouch = { id: t.identifier, x: t.clientX, y: t.clientY };
      }
      e.preventDefault();
    }, { passive: false });
    area.addEventListener('touchmove', e => {
      for (const t of e.changedTouches) {
        if (t.identifier === this.stick.id) {
          let dx = t.clientX - this.stick.ox, dy = t.clientY - this.stick.oy; const m = Math.hypot(dx, dy); if (m > 55) { dx *= 55 / m; dy *= 55 / m; }
          this.stick.x = dx / 55; this.stick.y = dy / 55; this.knob.style.transform = `translate(${dx}px,${dy}px)`;
        } else if (t.identifier === this.lookTouch.id) {
          this.look[0] += (t.clientX - this.lookTouch.x) * 0.006 * this.sens; this.look[1] += (t.clientY - this.lookTouch.y) * 0.006 * this.sens * (this.invertY ? -1 : 1);
          this.lookTouch.x = t.clientX; this.lookTouch.y = t.clientY;
        }
      }
      e.preventDefault();
    }, { passive: false });
    const end = e => {
      for (const t of e.changedTouches) {
        if (t.identifier === this.stick.id) { this.stick = { id: null, x: 0, y: 0 }; this.knob.style.transform = ''; this.stickEl.classList.remove('on'); }
        if (t.identifier === this.lookTouch.id) this.lookTouch.id = null;
      }
    };
    area.addEventListener('touchend', end); area.addEventListener('touchcancel', end);
  }

  // ---------- gamepad ----------
  pollPad() {
    const pads = navigator.getGamepads ? navigator.getGamepads() : [];
    const p = [...pads].find(x => x && x.connected);
    this.pad = p || null;
    if (!p) return;
    const b = i => p.buttons[i]?.pressed;
    const edge = (i, name) => { if (b(i) && !this.padPrev[i]) { this.mark(name); this.lastDevice = 'pad'; } };
    edge(0, 'jump'); edge(2, 'act'); edge(7, 'primary'); edge(5, 'ability'); edge(3, 'ability'); edge(9, 'menu'); edge(8, 'board'); edge(1, 'crouchTap');
    edge(12, 'up'); edge(13, 'down'); edge(14, 'left'); edge(15, 'right');
    this.padPrev = p.buttons.map(x => x.pressed);
    const dz = v => Math.abs(v) < 0.15 ? 0 : v;
    const rx = dz(p.axes[2] || 0), ry = dz(p.axes[3] || 0);
    if (rx || ry) { this.look[0] += rx * Math.abs(rx) * 0.06 * this.sens; this.look[1] += ry * Math.abs(ry) * 0.045 * this.sens * (this.invertY ? -1 : 1); this.lastDevice = 'pad'; }
  }

  // movement state for this frame
  state() {
    const K = this.keys;
    let mx = (K.has('KeyD') || K.has('ArrowRight') ? 1 : 0) - (K.has('KeyA') || K.has('ArrowLeft') ? 1 : 0);
    let mz = (K.has('KeyW') || K.has('ArrowUp') ? 1 : 0) - (K.has('KeyS') || K.has('ArrowDown') ? 1 : 0);
    let run = K.has('ShiftLeft') || K.has('ShiftRight');
    let crouch = K.has('KeyC') || K.has('ControlLeft');
    let jump = K.has('Space');
    if (this.stick.id != null) { mx = this.stick.x; mz = -this.stick.y; run = run || this.runToggle || Math.hypot(mx, mz) > 0.92; }
    if (this.touch) { jump = jump || !!this.tbtn.jump; crouch = crouch || !!this.tbtn.crouch; run = run || this.runToggle; }
    const p = this.pad;
    if (p) {
      const dz = v => Math.abs(v) < 0.18 ? 0 : v;
      const ax = dz(p.axes[0] || 0), ay = dz(p.axes[1] || 0);
      if (ax || ay) { mx = ax; mz = -ay; }
      run = run || p.buttons[6]?.pressed || p.buttons[10]?.pressed;
      jump = jump || p.buttons[0]?.pressed;
      if (this.take('crouchTap')) this.padCrouch = !this.padCrouch;
      crouch = crouch || !!this.padCrouch;
    }
    if (!this.enabled) return { mx: 0, mz: 0, run: false, jump: false, crouch: false };
    return { mx, mz, run, jump, crouch };
  }
  takeLook() { const l = this.look; this.look = [0, 0]; return l; }
  clearEdges() { this.edges.clear(); }
}
