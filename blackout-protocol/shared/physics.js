// Character movement shared by server authority, client prediction and bots.
import { SURVIVOR, HUNTER, GRAVITY, STEP } from './constants.js';

export function stats(p) { return p.role === 'h' ? HUNTER : SURVIVOR; }
export function bodyHeight(p) { const S = stats(p); return p.crouch ? (S.crouchHeight || S.height) : S.height; }

export function newBody(role, x, y, z, yaw = 0) {
  return { role, x, y, z, vx: 0, vy: 0, vz: 0, yaw, pitch: 0, grounded: true, jumps: 0, jumpHeld: false, crouch: false,
    speedMul: 1, landV: 0, dj: 0 };
}

// inp: {mx, mz, yaw, pitch, run, jump, crouch}
export function stepMove(p, inp, dt, world) {
  const S = stats(p), r = S.radius;
  p.yaw = inp.yaw; p.pitch = inp.pitch || 0;
  // crouch / crawl
  let crouch = false;
  if (p.role === 's') {
    crouch = !!inp.crouch || world.inDuct(p.x, p.y + 0.3, p.z);
    if (!crouch && p.crouch) {
      if (world.ceilAt(p.x, p.z, p.y) - p.y < S.height || world.collides(p.x, p.y, p.z, r, S.height)) crouch = true;
    }
    // auto-crawl when pushing into a low opening the body only fits through crouched
    if (!crouch && p.grounded && (inp.mx || inp.mz)) {
      const [dx, dz] = moveDir(inp, p.yaw);
      const tx = p.x + dx * 0.3, tz = p.z + dz * 0.3;
      if (world.collides(tx, p.y, tz, r, S.height) && !world.collides(tx, p.y, tz, r, S.crouchHeight)) crouch = true;
    }
  }
  p.crouch = crouch;
  const h = crouch ? S.crouchHeight : S.height;
  let speed = crouch ? S.crawl : (inp.run ? S.run : S.walk);
  speed *= p.speedMul || 1;
  let [dx, dz] = moveDir(inp, p.yaw);
  const m = Math.hypot(dx, dz);
  if (m > 1) { dx /= m; dz /= m; }
  const tvx = dx * speed, tvz = dz * speed;
  const blend = 1 - Math.exp(-(p.grounded ? 14 : 3.5) * dt);
  p.vx += (tvx - p.vx) * blend;
  p.vz += (tvz - p.vz) * blend;

  // horizontal move in sub-steps so fast movers never tunnel through thin walls
  const dist = Math.hypot(p.vx, p.vz) * dt, n = Math.max(1, Math.ceil(dist / 0.15));
  for (let i = 0; i < n; i++) {
    const nx = p.x + p.vx * dt / n;
    if (!world.collides(nx, p.y, p.z, r, h)) p.x = nx; else p.vx = 0;
    const nz = p.z + p.vz * dt / n;
    if (!world.collides(p.x, p.y, nz, r, h)) p.z = nz; else p.vz = 0;
  }

  // jumping: survivors get a second jump in the air
  p.dj = Math.max(0, p.dj - dt);
  if (inp.jump && !p.jumpHeld && !crouch) {
    if (p.grounded) { p.vy = S.jump; p.jumps = 1; p.grounded = false; }
    else if (p.role === 's' && p.jumps < 2) { p.vy = S.jump2; p.jumps = 2; p.dj = 0.55; }
  }
  p.jumpHeld = !!inp.jump;

  p.vy -= GRAVITY * dt;
  if (p.vy < -30) p.vy = -30;
  let ny = p.y + p.vy * dt;
  const ground = world.groundAt(p.x, p.z, p.y + STEP);
  if (p.grounded && p.vy <= 0 && ground > p.y - 0.7 && ground <= p.y + STEP) ny = ground;
  if (ny <= ground) {
    if (!p.grounded) p.landV = Math.min(1, -p.vy / 12);
    ny = ground; p.vy = 0; p.grounded = true; p.jumps = 0;
  } else if (ny < p.y - 0.001 || p.vy > 0) {
    if (p.grounded && p.vy <= 0 && ground < p.y - 0.7) p.jumps = Math.max(p.jumps, 1); // walked off a ledge
    p.grounded = false;
  }
  const ceil = world.ceilAt(p.x, p.z, p.y);
  if (ny + h > ceil) { ny = Math.max(Math.min(ny, ceil - h), ground); if (p.vy > 0) p.vy = 0; }
  p.y = ny;
}

export function moveDir(inp, yaw) {
  const s = Math.sin(yaw), c = Math.cos(yaw), mx = inp.mx || 0, mz = inp.mz || 0;
  return [-s * mz + c * mx, -c * mz - s * mx];
}

// Push a body out of geometry that closed around it (doors, spawns).
export function unstick(p, world) {
  const S = stats(p), h = bodyHeight(p);
  if (!world.collides(p.x, p.y, p.z, S.radius, h)) return;
  for (let rad = 0.2; rad < 3; rad += 0.2) for (let a = 0; a < 8; a++) {
    const x = p.x + Math.cos(a * Math.PI / 4) * rad, z = p.z + Math.sin(a * Math.PI / 4) * rad;
    const g = world.groundAt(x, z, p.y + STEP);
    if (g > p.y - 1.5 && !world.collides(x, g, z, S.radius, h)) { p.x = x; p.z = z; p.y = g; return; }
  }
}
