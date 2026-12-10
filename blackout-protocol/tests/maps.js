// Validates every map: objectives reachable, spawns clear, stairs usable.
// node tests/maps.js            -> checks
// node tests/maps.js dump <id>  -> ASCII plan of each storey
import { MAPS, buildMap } from '../shared/maps.js';
import { C, E } from '../shared/world.js';
import { Nav } from '../shared/nav.js';
import { CELL, SURVIVOR, HUNTER } from '../shared/constants.js';

function dump(w) {
  for (let f = 0; f < w.F; f++) {
    const lines = [];
    for (let z = 0; z <= 2 * w.D; z++) {
      let s = '';
      for (let x = 0; x <= 2 * w.W; x++) {
        const cx = (x - 1) >> 1, cz = (z - 1) >> 1;
        if (x % 2 === 1 && z % 2 === 1) {
          const t = w.cell(f, cx, cz);
          let ch = { [C.SOLID]: '#', [C.FLOOR]: ' ', [C.VOID]: '~', [C.STAIR]: 's', [C.DUCT]: '=', [C.OUT]: 'O' }[t];
          if (t === C.STAIR) ch = '>v<^'[w.sdir[f][cz * w.W + cx]];
          const at = (list) => list.some(o => o.f === f && Math.floor(o.x / CELL) === cx && Math.floor(o.z / CELL) === cz);
          if (at(w.comps)) ch = 'C'; else if (at(w.pods)) ch = 'P'; else if (at(w.lockers)) ch = 'L'; else if (at(w.spawnS)) ch = 'S';
          else if (w.spawnH.f === f && at([w.spawnH])) ch = 'H';
          else if (t === C.FLOOR && w.blocked.has(`${f},${cx},${cz}`)) ch = 'o';
          s += ch;
        } else if (x % 2 === 0 && z % 2 === 1) {
          const t = cx + 1 <= w.W ? w.edges[f][cz * (w.W + 1) + (x >> 1)] : 1;
          s += { [E.NONE]: ' ', [E.WALL]: '|', [E.DOOR]: 'D', [E.WINDOW]: 'W', [E.VENT]: 'V', [E.EXIT]: 'X', [E.RAIL]: ':' }[t] ?? '?';
        } else if (x % 2 === 1 && z % 2 === 0) {
          const t = w.edges[f][w.nEx + (z >> 1) * w.W + cx];
          s += { [E.NONE]: ' ', [E.WALL]: '-', [E.DOOR]: 'D', [E.WINDOW]: 'W', [E.VENT]: 'V', [E.EXIT]: 'X', [E.RAIL]: '.' }[t] ?? '?';
        } else s += '+';
      }
      lines.push(s);
    }
    console.log(`--- ${w.id} floor ${f} ---\n` + lines.join('\n'));
  }
}

let failures = 0;
const fail = (m) => { failures++; console.log('  FAIL ' + m); };

function check(w) {
  const nav = new Nav(w);
  const s0 = w.spawnS[0];
  const start = nav.nodeOf(s0.x, s0.f * 4 + 0.1, s0.z);
  const rs = nav.reachable(start, 's'), rh = nav.reachable(nav.nodeOf(w.spawnH.x, w.spawnH.f * 4 + 0.1, w.spawnH.z), 'h');
  const node = (x, f, z) => nav.nodeOf(x, f * 4 + 0.1, z);
  for (const s of w.spawnS) {
    if (!rs.has(node(s.x, s.f, s.z))) fail(`${w.id}: survivor spawn ${s.x},${s.z} unreachable`);
    const g = w.groundAt(s.x, s.z, s.f * 4 + 0.5);
    if (w.collides(s.x, g, s.z, SURVIVOR.radius, SURVIVOR.height)) fail(`${w.id}: survivor spawn blocked at ${s.x},${s.z}`);
  }
  { const s = w.spawnH, g = w.groundAt(s.x, s.z, s.f * 4 + 0.5); if (w.collides(s.x, g, s.z, HUNTER.radius, HUNTER.height)) fail(`${w.id}: hunter spawn blocked`); }
  for (const c of w.comps) {
    const n = node(c.hx, c.f, c.hz);
    if (!rs.has(n)) fail(`${w.id}: computer ${c.id} (f${c.f} ${c.cx},${c.cz}) unreachable for survivors`);
    if (!rh.has(n)) fail(`${w.id}: computer ${c.id} unreachable for hunter`);
    const g = w.groundAt(c.hx, c.hz, c.f * 4 + 0.5);
    if (w.collides(c.hx, g, c.hz, SURVIVOR.radius, SURVIVOR.height)) fail(`${w.id}: computer ${c.id} hack spot blocked (f${c.f} ${c.cx},${c.cz} dir ${c.dir})`);
    if (w.cell(c.f, c.cx, c.cz) !== C.FLOOR) fail(`${w.id}: computer ${c.id} not on floor cell`);
  }
  for (const p of w.pods) {
    let ok = false;
    for (let d = 0; d < 4; d++) { const n = node(p.x + [3, 0, -3, 0][d], p.f, p.z + [0, 3, 0, -3][d]); if (rh.has(n) && rs.has(n)) ok = true; }
    if (!ok) fail(`${w.id}: pod ${p.id} unreachable`);
    if (w.cell(p.f, p.cx, p.cz) !== C.FLOOR) fail(`${w.id}: pod ${p.id} not on floor`);
  }
  for (const x of w.exits) {
    const n = nav.id(0, x.cx, x.cz);
    if (!rs.has(n) || !rh.has(n)) fail(`${w.id}: exit ${x.id} unreachable`);
  }
  for (const l of w.lockers) {
    const fx = l.x - Math.sin(l.yaw) * 0.9, fz = l.z - Math.cos(l.yaw) * 0.9;
    const g = w.groundAt(fx, fz, l.f * 4 + 0.5);
    if (w.collides(fx, g, fz, SURVIVOR.radius, SURVIVOR.height)) fail(`${w.id}: locker ${l.id} front blocked (f${l.f} ${l.cx},${l.cz})`);
  }
  // every walkable floor cell reachable for survivors (no orphan rooms)
  let orphan = 0; const orphans = [];
  for (let f = 0; f < w.F; f++) for (let z = 0; z < w.D; z++) for (let x = 0; x < w.W; x++) {
    const t = w.cell(f, x, z);
    if ((t === C.FLOOR) && !w.blocked.has(`${f},${x},${z}`) && !rs.has(nav.id(f, x, z))) { orphan++; if (orphans.length < 6) orphans.push(`f${f}:${x},${z}`); }
  }
  if (orphan) fail(`${w.id}: ${orphan} unreachable floor cells e.g. ${orphans.join(' ')}`);
  if (w.comps.length < 7) fail(`${w.id}: only ${w.comps.length} computer spots`);
  if (w.pods.length < 4) fail(`${w.id}: only ${w.pods.length} pods`);
  if (w.exits.length !== 2) fail(`${w.id}: ${w.exits.length} exits`);
  console.log(`${w.id}: ${w.W}x${w.D}x${w.F} comps=${w.comps.length} pods=${w.pods.length} lockers=${w.lockers.length} doors=${w.doors.length} windows=${w.windows.length} vents=${w.vents.length} props=${w.props.length} lights=${w.lights.length}`);
}

if (process.argv[2] === 'dump') {
  dump(buildMap(process.argv[3] || 'research'));
} else {
  for (const m of MAPS) { try { check(buildMap(m.id)); } catch (e) { fail(`${m.id}: ${e.stack}`); } }

  console.log(failures ? `${failures} map problems` : 'all maps OK');
  process.exit(failures ? 1 : 0);
}
