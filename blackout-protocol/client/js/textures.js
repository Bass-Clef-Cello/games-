// Procedural canvas textures: every surface in the game is generated here,
// so the game ships no image assets.
import * as THREE from 'three';

const cache = new Map();
function rnd(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

function canvas(n = 256) { const c = document.createElement('canvas'); c.width = c.height = n; return [c, c.getContext('2d')]; }
function noise(g, n, amt, r, alpha = 0.08, size = 2) {
  for (let i = 0; i < amt; i++) { const v = Math.floor(r() * 255); g.fillStyle = `rgba(${v},${v},${v},${alpha})`; g.fillRect(r() * n, r() * n, size * (0.5 + r()), size * (0.5 + r())); }
}
function grime(g, n, r, strength = 0.25) {
  for (let i = 0; i < 14; i++) {
    const x = r() * n, y = r() * n, rad = 20 + r() * 70;
    const gr = g.createRadialGradient(x, y, 0, x, y, rad);
    gr.addColorStop(0, `rgba(20,16,10,${strength * r()})`); gr.addColorStop(1, 'rgba(20,16,10,0)');
    g.fillStyle = gr; g.fillRect(0, 0, n, n);
  }
  // drips
  for (let i = 0; i < 10; i++) { g.fillStyle = `rgba(30,24,16,${0.08 + r() * 0.1})`; const x = r() * n; g.fillRect(x, r() * n * 0.3, 1 + r() * 2, 20 + r() * 80); }
}

const MAKERS = {
  labwall(g, n, r) { g.fillStyle = '#b9c6cc'; g.fillRect(0, 0, n, n); noise(g, n, 3000, r, 0.05); g.strokeStyle = '#8a989f'; g.lineWidth = 3; g.strokeRect(2, 2, n - 4, n / 2 - 4); g.strokeRect(2, n / 2 + 2, n - 4, n / 2 - 4); g.fillStyle = '#5d6c74'; g.fillRect(0, n - 22, n, 22); g.fillStyle = '#3ad0e0'; g.fillRect(0, n - 26, n, 3); grime(g, n, r, 0.22); },
  labtile(g, n, r) { g.fillStyle = '#d6dde0'; g.fillRect(0, 0, n, n); for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) { const v = 205 + Math.floor(r() * 30); g.fillStyle = `rgb(${v},${v + 4},${v + 6})`; g.fillRect(x * 64 + 2, y * 64 + 2, 60, 60); } noise(g, n, 2500, r, 0.05); grime(g, n, r, 0.18); },
  ceilpanel(g, n, r) { g.fillStyle = '#9aa4a8'; g.fillRect(0, 0, n, n); g.strokeStyle = '#6a7478'; g.lineWidth = 4; for (let i = 0; i <= 2; i++) { g.beginPath(); g.moveTo(i * n / 2, 0); g.lineTo(i * n / 2, n); g.moveTo(0, i * n / 2); g.lineTo(n, i * n / 2); g.stroke(); } noise(g, n, 2000, r, 0.05); grime(g, n, r, 0.2); },
  airwall(g, n, r) { g.fillStyle = '#c9c0ae'; g.fillRect(0, 0, n, n); noise(g, n, 2500, r, 0.04); g.fillStyle = '#2b5f8a'; g.fillRect(0, n * 0.62, n, 10); g.fillStyle = '#e0a030'; g.fillRect(0, n * 0.62 + 12, n, 4); g.fillStyle = '#6a6458'; g.fillRect(0, n - 18, n, 18); grime(g, n, r, 0.2); },
  terrazzo(g, n, r) { g.fillStyle = '#a69f92'; g.fillRect(0, 0, n, n); for (let i = 0; i < 1600; i++) { const c = ['#e8e2d6', '#6a6258', '#c9b89a', '#8a8a8a', '#d8d0c0'][Math.floor(r() * 5)]; g.fillStyle = c; g.fillRect(r() * n, r() * n, 2 + r() * 4, 2 + r() * 4); } g.strokeStyle = 'rgba(60,50,40,0.5)'; g.lineWidth = 2; g.strokeRect(0, 0, n, n); grime(g, n, r, 0.18); },
  ceilgrid(g, n, r) { g.fillStyle = '#b8b4aa'; g.fillRect(0, 0, n, n); noise(g, n, 3000, r, 0.06, 1); g.strokeStyle = '#7a766c'; g.lineWidth = 5; for (let i = 0; i <= 4; i++) { g.beginPath(); g.moveTo(i * n / 4, 0); g.lineTo(i * n / 4, n); g.moveTo(0, i * n / 4); g.lineTo(n, i * n / 4); g.stroke(); } grime(g, n, r, 0.25); },
  cinder(g, n, r) { g.fillStyle = '#7d8275'; g.fillRect(0, 0, n, n); const bh = n / 8, bw = n / 4; for (let y = 0; y < 8; y++) for (let x = -1; x < 5; x++) { const ox = (y % 2) * bw / 2; const v = 110 + Math.floor(r() * 30); g.fillStyle = `rgb(${v},${v + 6},${v - 4})`; g.fillRect(x * bw + ox + 2, y * bh + 2, bw - 4, bh - 4); } noise(g, n, 4000, r, 0.07); g.fillStyle = '#4d5a44'; g.fillRect(0, n * 0.55, n, n * 0.45); for (let y = 4; y < 8; y++) for (let x = -1; x < 5; x++) { const ox = (y % 2) * bw / 2; g.fillStyle = 'rgba(30,40,25,0.25)'; g.fillRect(x * bw + ox, y * bh, 3, bh); } grime(g, n, r, 0.3); },
  concrete(g, n, r) { g.fillStyle = '#6c6e68'; g.fillRect(0, 0, n, n); noise(g, n, 6000, r, 0.08, 2); for (let i = 0; i < 6; i++) { g.strokeStyle = 'rgba(30,30,28,0.35)'; g.lineWidth = 1; g.beginPath(); let x = r() * n, y = r() * n; g.moveTo(x, y); for (let k = 0; k < 8; k++) { x += (r() - 0.5) * 30; y += (r() - 0.5) * 30; g.lineTo(x, y); } g.stroke(); } grime(g, n, r, 0.3); },
  schoolwall(g, n, r) { g.fillStyle = '#d8cdb0'; g.fillRect(0, 0, n, n); noise(g, n, 2500, r, 0.04); g.fillStyle = '#4f7a58'; g.fillRect(0, n * 0.6, n, n * 0.4); g.fillStyle = '#3a2a1c'; g.fillRect(0, n * 0.58, n, 7); noise(g, n, 1000, r, 0.05); grime(g, n, r, 0.22); },
  linoleum(g, n, r) { const s = n / 4; for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) { g.fillStyle = (x + y) % 2 ? '#c8b890' : '#8a3a30'; g.fillRect(x * s, y * s, s, s); } noise(g, n, 3000, r, 0.06); grime(g, n, r, 0.22); },
  ceiltile(g, n, r) { g.fillStyle = '#cfc8b2'; g.fillRect(0, 0, n, n); for (let i = 0; i < 2500; i++) { g.fillStyle = `rgba(90,80,60,${r() * 0.25})`; g.fillRect(r() * n, r() * n, 1.5, 1.5); } g.strokeStyle = '#9a927a'; g.lineWidth = 5; g.strokeRect(0, 0, n, n); g.beginPath(); g.moveTo(n / 2, 0); g.lineTo(n / 2, n); g.moveTo(0, n / 2); g.lineTo(n, n / 2); g.stroke(); for (let i = 0; i < 3; i++) { const x = r() * n, y = r() * n, rad = 10 + r() * 30; const gr = g.createRadialGradient(x, y, 0, x, y, rad); gr.addColorStop(0, 'rgba(130,100,40,0.5)'); gr.addColorStop(1, 'rgba(130,100,40,0)'); g.fillStyle = gr; g.fillRect(0, 0, n, n); } },
  rock(g, n, r) { g.fillStyle = '#4e4236'; g.fillRect(0, 0, n, n); for (let i = 0; i < 260; i++) { const v = 50 + Math.floor(r() * 50); g.fillStyle = `rgba(${v + 20},${v + 8},${v - 6},0.5)`; g.beginPath(); g.ellipse(r() * n, r() * n, 6 + r() * 26, 4 + r() * 14, r() * 3, 0, 6.3); g.fill(); } noise(g, n, 5000, r, 0.1); grime(g, n, r, 0.35); },
  grate(g, n, r) { g.fillStyle = '#2a2622'; g.fillRect(0, 0, n, n); g.fillStyle = '#5a544c'; for (let i = 0; i < n; i += 16) { g.fillRect(i, 0, 6, n); g.fillRect(0, i, n, 4); } noise(g, n, 2000, r, 0.1); g.fillStyle = 'rgba(140,70,20,0.18)'; for (let i = 0; i < 40; i++) g.fillRect(r() * n, r() * n, 10 + r() * 30, 6 + r() * 20); },
  yellowpaper(g, n, r) { g.fillStyle = '#c8b660'; g.fillRect(0, 0, n, n); for (let x = 0; x < n; x += 16) { g.fillStyle = 'rgba(150,130,50,0.35)'; g.fillRect(x, 0, 3, n); g.fillStyle = 'rgba(230,215,130,0.25)'; g.fillRect(x + 7, 0, 2, n); } for (let y = 8; y < n; y += 32) for (let x = 4; x < n; x += 16) { g.fillStyle = 'rgba(140,120,40,0.35)'; g.fillRect(x, y, 4, 6); } noise(g, n, 1800, r, 0.04); grime(g, n, r, 0.15); },
  carpet(g, n, r) { g.fillStyle = '#8c7a46'; g.fillRect(0, 0, n, n); for (let i = 0; i < 9000; i++) { const v = r(); g.fillStyle = `rgba(${v > 0.5 ? '170,150,90' : '90,78,40'},0.25)`; g.fillRect(r() * n, r() * n, 1.5, 1.5); } for (let i = 0; i < 4; i++) { const x = r() * n, y = r() * n, rad = 20 + r() * 40; const gr = g.createRadialGradient(x, y, 0, x, y, rad); gr.addColorStop(0, 'rgba(70,55,25,0.45)'); gr.addColorStop(1, 'rgba(70,55,25,0)'); g.fillStyle = gr; g.fillRect(0, 0, n, n); } },
  metal(g, n, r) { g.fillStyle = '#6a7076'; g.fillRect(0, 0, n, n); for (let y = 0; y < n; y++) { g.fillStyle = `rgba(255,255,255,${r() * 0.05})`; g.fillRect(0, y, n, 1); } noise(g, n, 1500, r, 0.06); grime(g, n, r, 0.2); },
  wood(g, n, r) { g.fillStyle = '#7a5434'; g.fillRect(0, 0, n, n); for (let y = 0; y < n; y += 2) { g.fillStyle = `rgba(${40 + r() * 40},${25 + r() * 20},10,${0.15 + r() * 0.2})`; g.fillRect(0, y, n, 1 + r() * 2); } for (let x = 0; x < n; x += 64) { g.fillStyle = 'rgba(30,18,8,0.6)'; g.fillRect(x, 0, 2, n); } },
  fabric(g, n, r) { g.fillStyle = '#5a5a60'; g.fillRect(0, 0, n, n); for (let y = 0; y < n; y += 3) for (let x = 0; x < n; x += 3) { g.fillStyle = `rgba(255,255,255,${r() * 0.06})`; g.fillRect(x, y, 2, 2); } },
  hazard(g, n, r) { for (let i = -n; i < n * 2; i += 32) { g.fillStyle = '#e8b818'; g.beginPath(); g.moveTo(i, 0); g.lineTo(i + 16, 0); g.lineTo(i + 16 - n, n); g.lineTo(i - n, n); g.fill(); g.fillStyle = '#181818'; g.beginPath(); g.moveTo(i + 16, 0); g.lineTo(i + 32, 0); g.lineTo(i + 32 - n, n); g.lineTo(i + 16 - n, n); g.fill(); } noise(g, n, 1500, r, 0.1); grime(g, n, r, 0.3); },
};

export function tex(name, repeat = true) {
  if (cache.has(name)) return cache.get(name);
  const [c, g] = canvas(256);
  (MAKERS[name] || MAKERS.concrete)(g, 256, rnd(name.length * 7919 + name.charCodeAt(0)));
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 4;
  cache.set(name, t);
  return t;
}

// Animated terminal screens share a few canvases redrawn each frame.
export class ScreenTex {
  constructor(kind) {
    this.kind = kind; [this.c, this.g] = canvas(128);
    this.t = new THREE.CanvasTexture(this.c); this.t.colorSpace = THREE.SRGBColorSpace;
    this.lines = []; this.acc = 0; this.draw(0, 0);
  }
  draw(time, prog) {
    const g = this.g, n = 128;
    if (this.kind === 'idle') {
      g.fillStyle = '#061420'; g.fillRect(0, 0, n, n);
      g.fillStyle = '#1e6a9a'; g.font = 'bold 13px monospace'; g.fillText('LOCKED', 38, 52);
      g.fillStyle = (Math.floor(time * 2) % 2) ? '#3ab0ff' : '#0a3050'; g.fillRect(30, 62, 68, 4);
      g.fillStyle = '#0d2a3e'; for (let i = 0; i < 6; i++) g.fillRect(12, 80 + i * 6, 40 + (i * 37 % 60), 3);
    } else if (this.kind === 'hack') {
      g.fillStyle = '#020a06'; g.fillRect(0, 0, n, n);
      g.fillStyle = '#20ff80'; g.font = '9px monospace';
      if (time - this.acc > 0.08) { this.acc = time; this.lines.push(Array.from({ length: 14 }, () => '0123456789ABCDEF{}<>/#$'[Math.floor(Math.random() * 23)]).join('')); if (this.lines.length > 11) this.lines.shift(); }
      this.lines.forEach((l, i) => g.fillText(l, 6, 12 + i * 10));
    } else if (this.kind === 'error') {
      g.fillStyle = (Math.floor(time * 6) % 2) ? '#5a0808' : '#200000'; g.fillRect(0, 0, n, n);
      g.fillStyle = '#ff4040'; g.font = 'bold 16px monospace'; g.fillText('ERROR', 38, 60); g.font = '9px monospace'; g.fillText('INTRUSION LOGGED', 18, 80);
    } else if (this.kind === 'done') {
      g.fillStyle = '#04200c'; g.fillRect(0, 0, n, n);
      g.fillStyle = '#40ff70'; g.font = 'bold 14px monospace'; g.fillText('ACCESS', 36, 54); g.fillText('GRANTED', 32, 72);
      g.strokeStyle = '#40ff70'; g.lineWidth = 3; g.strokeRect(10, 10, 108, 108);
    }
    this.t.needsUpdate = true;
  }
}

// Text sprites for status panels (cradle displays, exit consoles).
export function labelCanvas(w = 256, h = 64) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
