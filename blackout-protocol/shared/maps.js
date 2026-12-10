// Six original maps plus the lobby. Layouts are authored in code with the
// Builder; props and lights are decorated deterministically from each map's
// seed, so every client builds the identical world from just the map id.
import { Builder, C, E, DX, DZ } from './world.js';
import { CELL, FH } from './constants.js';

export const THEMES = {
  lab: { fog: 0x0b1418, fogD: 0.032, amb: 0x5a7a88, ambI: 0.55, wall: 'labwall', floor: 'labtile', ceil: 'ceilpanel', trim: 0x2a3a44, light: 0xcfeaff, accent: 0x38e0ff, sky: 0x020507 },
  airport: { fog: 0x14161c, fogD: 0.024, amb: 0x6b7080, ambI: 0.5, wall: 'airwall', floor: 'terrazzo', ceil: 'ceilgrid', trim: 0x3a3f4a, light: 0xfff0d8, accent: 0xffb347, sky: 0x05060a },
  prison: { fog: 0x0d0f0c, fogD: 0.036, amb: 0x5a6152, ambI: 0.45, wall: 'cinder', floor: 'concrete', ceil: 'concrete', trim: 0x343a30, light: 0xd8f0c0, accent: 0xff5a36, sky: 0x030403 },
  school: { fog: 0x15110e, fogD: 0.03, amb: 0x7a6a5a, ambI: 0.5, wall: 'schoolwall', floor: 'linoleum', ceil: 'ceiltile', trim: 0x5a3a28, light: 0xfff2d0, accent: 0x7ad06a, sky: 0x060403 },
  underground: { fog: 0x0a0806, fogD: 0.04, amb: 0x5a4636, ambI: 0.42, wall: 'rock', floor: 'grate', ceil: 'rock', trim: 0x3a2a1a, light: 0xffb060, accent: 0xff7a1a, sky: 0x020101 },
  liminal: { fog: 0x1e1a0c, fogD: 0.03, amb: 0x9a8a50, ambI: 0.62, wall: 'yellowpaper', floor: 'carpet', ceil: 'ceiltile', trim: 0x8a7a40, light: 0xfff6c0, accent: 0xfff06a, sky: 0x0a0904 },
  lobby: { fog: 0x0c0f14, fogD: 0.02, amb: 0x7080a0, ambI: 0.7, wall: 'labwall', floor: 'terrazzo', ceil: 'ceilpanel', trim: 0x283040, light: 0xd8e8ff, accent: 0x6aa8ff, sky: 0x030407 },
};

// Light colour and decoration per room tag.
const TAGS = {
  hall: { light: 0xdfefff, spacing: 3 },
  lab: { light: 0xd6f4ff, wall: [['labbench', 2.4, 0.9, 0.95, 0.7], ['cabinet', 1.2, 0.6, 2.0, 0.4], ['shelf', 1.6, 0.5, 2.1, 0.3]], center: [['labtable', 1.3, 1.3, 0.95, 0.35]] },
  chamber: { light: 0xa8ecff, wall: [['tank', 1.4, 1.2, 2.6, 0.5], ['machine', 2.2, 1.0, 2.2, 0.5]], center: [['crate', 1.2, 1.2, 1.0, 0.25], ['tank', 1.2, 1.2, 2.6, 0.2]] },
  observation: { light: 0xbfe6ff, wall: [['console', 1.8, 0.7, 1.0, 0.5]] },
  server: { light: 0x7ab8ff, wall: [['server', 1.2, 0.9, 2.3, 0.8]], center: [['server', 1.0, 1.0, 2.3, 0.5]] },
  decon: { light: 0xb8ffd8, wall: [['shower', 1.2, 0.5, 2.3, 0.5], ['cabinet', 1.2, 0.6, 2.0, 0.3]] },
  office: { light: 0xfff2dc, wall: [['cabinet', 1.0, 0.6, 1.4, 0.5], ['shelf', 1.6, 0.5, 2.0, 0.3]], center: [['officedesk', 1.4, 0.9, 0.78, 0.4]] },
  maint: { light: 0xffc890, flicker: 0.4, wall: [['pipes', 2.4, 0.5, 3.4, 0.6], ['barrel', 0.8, 0.8, 1.1, 0.5], ['crate', 1.2, 1.0, 1.0, 0.4]], center: [['crate', 1.2, 1.2, 1.0, 0.3]] },
  storage: { light: 0xffe0b0, wall: [['shelf', 2.0, 0.7, 2.4, 0.8]], center: [['crate', 1.3, 1.3, 1.2, 0.5]] },
  terminal: { light: 0xfff2dc, spacing: 4, center: [['seats', 1.8, 0.9, 0.9, 0.55]] },
  checkin: { light: 0xfff2dc, wall: [['counter', 2.6, 0.9, 1.1, 0.7]], center: [['rope', 1.4, 0.3, 1.0, 0.3]] },
  security: { light: 0xe8f4ff, wall: [['cabinet', 1.0, 0.6, 1.6, 0.3]], center: [['scanner', 1.2, 1.4, 2.2, 0.5]] },
  baggage: { light: 0xffe6c0, wall: [['conveyor', 2.8, 1.1, 0.8, 0.7]], center: [['cart', 1.4, 0.9, 1.0, 0.4]] },
  gate: { light: 0xfff2dc, wall: [['counter', 2.0, 0.8, 1.1, 0.4]], center: [['seats', 1.8, 0.9, 0.9, 0.6]] },
  hangar: { light: 0xfff0c8, spacing: 4, wall: [['crate', 1.6, 1.4, 1.6, 0.5], ['barrel', 0.8, 0.8, 1.1, 0.5]], center: [['crate', 1.5, 1.5, 1.4, 0.35], ['cart', 1.4, 0.9, 1.0, 0.2]] },
  lounge: { light: 0xffe0c0, wall: [['sofa', 2.0, 0.9, 0.8, 0.6]], center: [['table', 1.0, 1.0, 0.75, 0.4]] },
  control: { light: 0x9ad0ff, wall: [['console', 2.2, 0.8, 1.0, 0.8]] },
  jetway: { light: 0xe0e8ff, spacing: 3 },
  cellblock: { light: 0xd8f0c0, spacing: 3, flicker: 0.25 },
  cell: { light: 0xd8f0c0, off: 0.4, wall: [['bed', 2.0, 0.9, 0.55, 0.9], ['toilet', 0.6, 0.6, 0.5, 0.6]] },
  guard: { light: 0xfff0d0, wall: [['console', 1.8, 0.8, 1.0, 0.6], ['cabinet', 1.0, 0.6, 2.0, 0.4]], center: [['table', 1.2, 1.2, 0.75, 0.4]] },
  checkpoint: { light: 0xffd0a0, wall: [['counter', 2.4, 0.9, 1.1, 0.6]] },
  mess: { light: 0xe8ffd0, spacing: 3, center: [['table', 1.6, 1.0, 0.75, 0.7]] },
  yard: { light: 0xbfd6ff, spacing: 5 },
  laundry: { light: 0xe0f0ff, wall: [['washer', 1.0, 0.9, 1.1, 0.8]], center: [['cart', 1.2, 0.8, 1.0, 0.3]] },
  classroom: { light: 0xfff2d0, wall: [['shelf', 1.8, 0.5, 1.3, 0.3], ['board', 3.0, 0.2, 1.4, 0.0]], center: [['schooldesk', 1.0, 0.7, 0.75, 0.75]] },
  library: { light: 0xffe8c0, wall: [['bookshelf', 2.4, 0.6, 2.4, 0.9]], center: [['bookshelf', 2.4, 0.6, 2.0, 0.35], ['table', 1.4, 1.0, 0.75, 0.3]] },
  cafeteria: { light: 0xfff6e0, spacing: 3, wall: [['counter', 2.8, 0.9, 1.0, 0.5]], center: [['table', 1.6, 1.0, 0.75, 0.6]] },
  gym: { light: 0xffffff, spacing: 4, wall: [['bleacher', 2.8, 1.4, 1.2, 0.6]] },
  admin: { light: 0xfff2dc, wall: [['cabinet', 1.0, 0.6, 1.5, 0.6]], center: [['officedesk', 1.4, 0.9, 0.78, 0.45]] },
  schoolhall: { light: 0xfff6e0, spacing: 3 },
  tunnel: { light: 0xffb060, spacing: 3, off: 0.25, flicker: 0.3, wall: [['pipes', 2.6, 0.5, 3.4, 0.35]] },
  generator: { light: 0xff9a40, spacing: 4, center: [['generator', 1.8, 1.8, 2.6, 0.5]], wall: [['machine', 2.4, 1.2, 2.6, 0.5]] },
  pump: { light: 0x90c8ff, wall: [['tank', 1.6, 1.4, 3.0, 0.6], ['pipes', 2.4, 0.5, 3.4, 0.4]], center: [['tank', 1.4, 1.4, 3.0, 0.4]] },
  control2: { light: 0xffd080, wall: [['console', 2.2, 0.8, 1.0, 0.8]] },
  barracks: { light: 0xffd8a0, off: 0.3, wall: [['bed', 2.0, 0.9, 0.55, 0.8], ['cabinet', 1.0, 0.6, 1.8, 0.3]] },
  cavern: { light: 0xff9050, spacing: 4, off: 0.4, center: [['rock', 1.4, 1.4, 1.2, 0.35], ['barrel', 0.8, 0.8, 1.1, 0.3]] },
  liminal: { light: 0xfff6c0, spacing: 2, off: 0.12, flicker: 0.15 },
  liminal2: { light: 0xfff0a0, spacing: 2, off: 0.3, flicker: 0.3, center: [['pillar', 0.8, 0.8, 4.0, 0.3]] },
  pool: { light: 0xc8f4ff, spacing: 3, center: [['pillar', 0.8, 0.8, 4.0, 0.25]] },
  lobbyhall: { light: 0xd8e8ff, spacing: 3 },
  stairs: { light: 0xffffff },
  duct: { light: 0 },
};

function finish(b) {
  const r = b.r;
  for (const room of b.rooms) {
    const T = TAGS[room.tag] || {};
    const sp = T.spacing || 3, f = room.f;
    // lights on a grid over the room's ceiling
    const lc = room.light ?? T.light ?? THEMES[b.theme].light;
    for (let z = room.z + Math.floor((room.d % sp) / 2 + sp / 2 - 0.5); z < room.z + room.d; z += sp) {
      for (let x = room.x + Math.floor((room.w % sp) / 2 + sp / 2 - 0.5); x < room.x + room.w; x += sp) {
        const ct = b.cell(f, x, z);
        if (ct !== C.FLOOR && ct !== C.STAIR) continue;
        let ff = f; while (ff + 1 < b.F && b.cell(ff + 1, x, z) === C.VOID) ff++;
        const h = (ff - f) * FH + FH - 0.08;
        const off = room.dark ? r() < 0.75 : r() < (T.off || 0.06);
        b.light(f, x, z, { color: lc, h, flicker: r() < (T.flicker || 0.1) ? 0.5 + r() * 0.5 : 0, off, kind: b.theme === 'underground' || room.tag === 'cell' ? 'cage' : (b.theme === 'school' || b.theme === 'liminal') ? 'panel' : 'strip' });
      }
    }
    // wall props
    if (T.wall) for (let z = room.z; z < room.z + room.d; z++) for (let x = room.x; x < room.x + room.w; x++) {
      if (b.cell(f, x, z) !== C.FLOOR || b.isBusy(f, x, z) || b.blocked.has(`${f},${x},${z}`)) continue;
      for (let d = 0; d < 4; d++) {
        if (!b.isPlainWall(f, x, z, d)) continue;
        const pick = T.wall[Math.floor(r() * T.wall.length)];
        if (r() > pick[4]) continue;
        // keep corners clear for the perpendicular wall
        const p = b.wallProp(pick[0], f, x, z, d, pick[1], pick[2], pick[3]);
        b.busy.add(`${f},${x},${z}`);
        break;
      }
    }
    // centre props, never splitting a room
    if (T.center && room.w >= 4 && room.d >= 4) for (let z = room.z + 1; z < room.z + room.d - 1; z++) for (let x = room.x + 1; x < room.x + room.w - 1; x++) {
      if ((x - room.x) % 2 !== 1 || (z - room.z) % 2 !== 1) continue;
      const pick = T.center[Math.floor(r() * T.center.length)];
      if (r() > pick[4]) continue;
      b.tryCenterProp(room, x, z, (cx, cz) => b.addProp(pick[0], f, cx, f * FH, cz, pick[1], pick[2], pick[3], r() < 0.5 ? 0 : Math.PI / 2));
    }
  }
  // corridor lighting in ducts: faint emergency strips
  for (const dct of b.ducts || []) for (let i = 0; i < dct.path.length; i += 3) {
    const [x, z] = dct.path[i];
    b.light(dct.f, x, z, { color: 0xff3020, h: 0.85, power: 0.35, kind: 'tiny' });
  }
  return b.build();
}

// ---------- helpers ----------
function row(b, f, x0, z, d, widths, tags, doorSide, opts = {}) {
  let x = x0; const out = [];
  widths.forEach((w, i) => {
    const rm = b.room(f, x, z, w, d, tags[i % tags.length], { name: opts.names?.[i] });
    const dz = doorSide === 1 ? z + d - 1 : z;
    const dx = x + Math.floor(w / 2) - (opts.doorOff?.[i] ?? 0);
    if (doorSide !== null) {
      if (opts.open?.[i]) b.openSpan(f, x + 1, dz, doorSide, Math.max(1, w - 2));
      else b.door(f, dx, dz, doorSide);
    }
    out.push(rm); x += w;
  });
  return out;
}
const half = n => Math.floor(n / 2);

// ================= MAP 1: RESEARCH FACILITY =================
function research() {
  const b = new Builder({ id: 'research', name: 'Helix Research Facility', W: 46, D: 36, F: 2, theme: 'lab' });
  // ground floor ring corridors
  b.room(0, 2, 9, 42, 2, 'hall'); b.room(0, 2, 25, 42, 2, 'hall');
  b.room(0, 2, 11, 2, 14, 'hall'); b.room(0, 42, 11, 2, 14, 'hall');
  for (const x of [2, 3]) { b.open(0, x, 10, 1); b.open(0, x, 24, 1); }
  for (const x of [42, 43]) { b.open(0, x, 10, 1); b.open(0, x, 24, 1); }
  // north labs
  const n = row(b, 0, 2, 2, 7, [8, 8, 10, 8, 8], ['lab', 'lab', 'observation', 'server', 'lab'], 1, { names: ['Genetics Lab', 'Specimen Lab', 'Observation', 'Data Core', 'Chem Lab'] });
  b.win(0, 9, 5, 0); b.win(0, 17, 4, 0); b.win(0, 27, 4, 0); b.door(0, 35, 6, 0);
  // south rooms
  row(b, 0, 2, 27, 7, [9, 8, 8, 8, 9], ['maint', 'lab', 'storage', 'lab', 'maint'], 3, { names: ['Boiler Room', 'Isolation Lab', 'Cold Storage', 'Pathology', 'Pump Room'] });
  b.win(0, 18, 29, 0); b.door(0, 10, 31, 2);
  // middle: west & east blocks, central testing chamber
  b.room(0, 4, 11, 9, 6, 'lab', { name: 'Clean Room' }); b.room(0, 4, 17, 9, 8, 'server', { name: 'Server Hall' });
  b.door(0, 4, 13, 2); b.door(0, 4, 21, 2); b.door(0, 8, 16, 1); b.win(0, 12, 19, 0);
  b.room(0, 14, 11, 18, 14, 'chamber', { name: 'Testing Chamber' });
  b.room(0, 33, 11, 9, 7, 'lab', { name: 'Cryo Lab' }); b.room(0, 33, 18, 9, 7, 'decon', { name: 'Decontamination' });
  b.door(0, 41, 14, 0); b.door(0, 41, 21, 0); b.door(0, 37, 17, 1); b.win(0, 33, 13, 2);
  // chamber openings to the corridors
  b.door(0, 18, 11, 3); b.door(0, 27, 11, 3); b.door(0, 22, 24, 1); b.openSpan(0, 15, 24, 1, 2);
  b.door(0, 31, 22, 0); b.win(0, 31, 15, 0);
  // solid column x=13 holds a vent from the clean room into the chamber; x=32 another
  b.duct(0, [12, 12], [13, 12], [13, 23], [14, 23]);
  b.duct(0, [33, 23], [32, 23], [32, 12], [31, 12]);

  // upper floor
  b.room(1, 2, 9, 42, 2, 'hall'); b.room(1, 2, 25, 42, 2, 'hall');
  b.room(1, 2, 11, 2, 14, 'hall'); b.room(1, 42, 11, 2, 14, 'hall');
  for (const x of [2, 3]) { b.open(1, x, 10, 1); b.open(1, x, 24, 1); }
  for (const x of [42, 43]) { b.open(1, x, 10, 1); b.open(1, x, 24, 1); }
  row(b, 1, 2, 2, 7, [10, 10, 10, 14], ['office', 'lab', 'office', 'lab'], 1, { names: ['Director Office', 'Neuro Lab', 'Records', 'Prototype Lab'] });
  b.win(1, 11, 4, 0); b.win(1, 31, 4, 0);
  row(b, 1, 2, 27, 7, [14, 14, 14], ['maint', 'office', 'lab'], 3, { names: ['Ventilation Plant', 'Staff Quarters', 'Radiation Lab'] });
  b.room(1, 4, 11, 9, 14, 'lab', { name: 'Upper Lab West' }); b.door(1, 4, 17, 2); b.door(1, 12, 14, 0);
  b.room(1, 33, 11, 9, 14, 'server', { name: 'Upper Server Bay' }); b.door(1, 41, 18, 0); b.door(1, 33, 20, 2);
  b.room(1, 13, 11, 20, 14, 'observation', { name: 'Observation Ring' });
  b.atrium(1, 15, 13, 16, 10);
  b.door(1, 18, 11, 3); b.door(1, 28, 11, 3); b.door(1, 22, 24, 1);
  // stairs
  b.stairs(0, 2, 13, 1, 4); b.stairs(0, 43, 22, 3, 4);
  b.stairs(0, 16, 22, 3, 4);
  // objectives
  b.comp(0, 3, 3, 3); b.comp(0, 13, 3, 3); b.comp(0, 32, 3, 3); b.comp(0, 40, 3, 0);
  b.comp(0, 6, 22, 2); b.comp(0, 39, 12, 3); b.comp(0, 22, 18, 1); b.comp(0, 14, 32, 1); b.comp(0, 30, 32, 1);
  b.comp(1, 6, 3, 3); b.comp(1, 26, 3, 3); b.comp(1, 9, 23, 1); b.comp(1, 38, 13, 0); b.comp(1, 22, 32, 1); b.comp(1, 40, 32, 1);
  b.pod(0, 28, 14); b.pod(0, 7, 30); b.pod(0, 37, 30); b.pod(1, 36, 22); b.pod(1, 7, 5);
  b.exit(2, 30, 2, 'West Exit'); b.exit(43, 4, 0, 'East Exit');
  b.addLockers(0, 2, 20, 2, 2); b.addLockers(0, 43, 16, 0, 2); b.addLockers(0, 20, 26, 1, 3); b.addLockers(0, 30, 9, 3, 2);
  b.addLockers(0, 11, 11, 3, 2); b.addLockers(0, 40, 24, 1, 2); b.addLockers(0, 25, 7, 1, 2);
  b.addLockers(1, 7, 9, 3, 3); b.addLockers(1, 36, 26, 1, 2); b.addLockers(1, 13, 12, 2, 1); b.addLockers(1, 12, 30, 0, 2);
  b.spawn(0, 22, 9); b.spawn(0, 24, 9); b.spawn(0, 22, 25); b.spawn(0, 24, 25);
  b.hunter(0, 22, 15);
  return finish(b);
}

// ================= MAP 2: AIRPORT =================
function airport() {
  const b = new Builder({ id: 'airport', name: 'Meridian Airport', W: 54, D: 40, F: 2, theme: 'airport' });
  // ---- ground floor ----
  row(b, 0, 2, 2, 9, [12, 8, 10, 8], ['security', 'office', 'security', 'office'], 1, { names: ['Security A', 'Police Office', 'Security B', 'Customs'] });
  b.room(0, 40, 2, 12, 9, 'baggage', { name: 'Baggage Claim' });
  b.win(0, 13, 5, 0); b.door(0, 31, 6, 0); b.door(0, 39, 6, 0);
  b.room(0, 2, 11, 36, 1, 'hall', { name: 'Concourse' });
  b.room(0, 2, 12, 10, 14, 'checkin', { name: 'Check-in Hall' });
  b.room(0, 12, 12, 26, 14, 'terminal', { name: 'Departure Terminal' });
  b.openSpan(0, 11, 14, 0, 9);
  b.openSpan(0, 2, 11, 1, 10); b.openSpan(0, 14, 11, 1, 22);
  b.room(0, 38, 11, 2, 24, 'hall', { name: 'Service Corridor' }); b.open(0, 37, 11, 0);
  b.door(0, 37, 17, 0); b.door(0, 37, 23, 0); b.door(0, 45, 10, 1);
  b.room(0, 40, 11, 12, 2, 'hall'); b.open(0, 39, 11, 0); b.open(0, 39, 12, 0); b.openSpan(0, 41, 12, 1, 3); b.door(0, 48, 12, 1);
  b.room(0, 40, 13, 12, 22, 'hangar', { name: 'Hangar 3' });
  b.door(0, 39, 16, 0); b.door(0, 39, 26, 0); b.win(0, 39, 21, 0);
  b.openSpan(0, 41, 12, 1, 3);
  row(b, 0, 12, 26, 7, [7, 6, 7, 6], ['gate', 'gate', 'gate', 'gate'], 3, { open: [true, false, true, false], names: ['Gate 11', 'Gate 12', 'Gate 13', 'Gate 14'] });
  b.win(0, 18, 29, 0); b.win(0, 31, 29, 0); b.door(0, 24, 30, 0);
  b.room(0, 12, 33, 26, 2, 'jetway', { name: 'Jet Bridge' });
  b.door(0, 15, 32, 1); b.door(0, 28, 32, 1); b.door(0, 37, 34, 0);
  b.room(0, 2, 26, 10, 10, 'maint', { name: 'Ground Crew' }); b.door(0, 6, 26, 3); b.door(0, 11, 34, 0); b.win(0, 11, 29, 0);
  // maintenance crawlspace inside the outer wall: ground crew -> security A
  b.duct(0, [2, 33], [1, 33], [1, 4], [2, 4]);
  // under the concourse floor: baggage claim -> hangar-side hall
  b.duct(0, [51, 9], [52, 9], [52, 14], [51, 14]);
  // ---- upper floor ----
  row(b, 1, 2, 2, 9, [12, 14, 12], ['lounge', 'office', 'control'], 1, { names: ['VIP Lounge', 'Airline Offices', 'Control Room'] });
  b.win(1, 13, 5, 0); b.door(1, 27, 6, 0);
  b.room(1, 38, 2, 14, 9, 'control', { name: 'Tower Base' }); b.door(1, 38, 9, 2);
  b.room(1, 2, 11, 38, 1, 'hall', { name: 'Upper Concourse' });
  b.room(1, 2, 12, 10, 14, 'office', { name: 'Operations' }); b.door(1, 5, 12, 3); b.door(1, 11, 18, 0);
  b.room(1, 12, 12, 26, 14, 'lounge', { name: 'Mezzanine' });
  b.atrium(1, 15, 15, 20, 8);
  b.openSpan(1, 14, 11, 1, 5); b.openSpan(1, 28, 11, 1, 5);
  b.room(1, 38, 12, 2, 23, 'hall', { name: 'Catwalk' }); b.open(1, 38, 11, 1); b.open(1, 39, 11, 1); b.open(1, 37, 11, 0);
  b.door(1, 37, 20, 0);
  b.room(1, 40, 13, 12, 22, 'hangar'); b.atrium(1, 40, 13, 12, 22);
  b.room(1, 12, 26, 26, 7, 'office', { name: 'Gate Offices' }); b.door(1, 20, 26, 3); b.door(1, 30, 26, 3); b.door(1, 37, 30, 0);
  b.room(1, 2, 26, 10, 10, 'storage', { name: 'Upper Storage' }); b.door(1, 11, 28, 0); b.door(1, 6, 26, 3);
  // stairs
  b.stairs(0, 3, 21, 3, 4);
  b.stairs(0, 36, 15, 1, 4);
  b.stairs(0, 39, 33, 3, 4);
  // ---- objectives ----
  b.comp(0, 3, 3, 3); b.comp(0, 18, 3, 3); b.comp(0, 27, 3, 3); b.comp(0, 50, 4, 0); b.comp(0, 2, 15, 2);
  b.comp(0, 13, 28, 2); b.comp(0, 50, 30, 0); b.comp(0, 5, 34, 1); b.comp(0, 30, 34, 1);
  b.comp(1, 3, 3, 3); b.comp(1, 20, 3, 3); b.comp(1, 33, 3, 3); b.comp(1, 3, 14, 2); b.comp(1, 25, 31, 1); b.comp(1, 47, 4, 3);
  b.pod(0, 24, 13); b.pod(0, 45, 28); b.pod(0, 7, 30); b.pod(1, 6, 31); b.pod(1, 44, 6);
  b.exit(2, 20, 2, 'Terminal Doors'); b.exit(51, 30, 0, 'Hangar Gate');
  b.addLockers(0, 12, 2, 3, 2); b.addLockers(0, 40, 4, 2, 2); b.addLockers(0, 41, 34, 1, 3); b.addLockers(0, 33, 34, 1, 2); b.addLockers(0, 2, 32, 2, 2);
  b.addLockers(1, 13, 2, 3, 2); b.addLockers(1, 25, 32, 1, 2); b.addLockers(1, 2, 34, 2, 2); b.addLockers(1, 50, 2, 3, 2);
  b.spawn(0, 20, 18); b.spawn(0, 26, 18); b.spawn(0, 6, 18); b.spawn(0, 30, 23);
  b.hunter(0, 46, 20);
  return finish(b);
}

// ================= MAP 3: PRISON =================
function prison() {
  const b = new Builder({ id: 'prison', name: 'Blackwater Penitentiary', W: 50, D: 38, F: 2, theme: 'prison' });
  // two cell blocks: double-height halls with cells on both sides in two tiers
  const block = (z0, name) => {
    b.room(0, 8, z0 + 3, 32, 3, 'cellblock', { name });
    b.room(1, 8, z0 + 3, 32, 3, 'cellblock');
    for (let f = 0; f < 2; f++) for (let i = 0; i < 8; i++) {
      const x = 8 + i * 4;
      b.room(f, x, z0, 4, 3, 'cell'); b.room(f, x, z0 + 6, 4, 3, 'cell');
      b.door(f, x + 1, z0 + 2, 1); b.door(f, x + 2, z0 + 6, 3);
      if (i % 3 === 1) { b.win(f, x + 3, z0 + 1, 0); b.hole(f, x + 3, z0 + 7, 0); }
    }
    b.atrium(1, 10, z0 + 4, 28, 1);
  };
  block(2, 'Cell Block A'); block(21, 'Cell Block B');
  for (let f = 0; f < 2; f++) {
    b.room(f, 2, 11, 46, 2, 'hall'); b.room(f, 2, 19, 46, 2, 'hall');
  }
  // ground spine rooms
  b.room(0, 8, 13, 12, 6, 'mess', { name: 'Mess Hall' }); b.room(0, 20, 13, 8, 6, 'checkpoint', { name: 'Central Checkpoint' });
  b.room(0, 28, 13, 12, 6, 'laundry', { name: 'Laundry' });
  b.door(0, 12, 13, 3); b.door(0, 16, 18, 1); b.door(0, 24, 13, 3); b.door(0, 24, 18, 1); b.door(0, 32, 13, 3); b.door(0, 36, 18, 1);
  b.win(0, 19, 15, 0); b.hole(0, 27, 16, 0);
  b.room(0, 2, 2, 6, 9, 'guard', { name: 'West Guard Post' }); b.room(0, 40, 2, 8, 9, 'guard', { name: 'Armory' });
  b.room(0, 2, 21, 6, 9, 'guard', { name: 'Visitation' }); b.room(0, 40, 21, 8, 9, 'guard', { name: 'Warden Office' });
  b.door(0, 7, 6, 0); b.door(0, 40, 6, 2); b.door(0, 7, 25, 0); b.door(0, 40, 25, 2);
  b.door(0, 4, 10, 1); b.door(0, 44, 10, 1); b.door(0, 4, 21, 3); b.door(0, 44, 21, 3);
  b.room(0, 2, 13, 6, 6, 'yard', { name: 'Exercise Yard' }); b.room(0, 40, 13, 8, 6, 'yard', { name: 'Infirmary' });
  b.openSpan(0, 3, 13, 3, 3); b.door(0, 5, 18, 1); b.door(0, 7, 15, 0); b.door(0, 43, 13, 3); b.door(0, 45, 18, 1); b.door(0, 40, 16, 2);
  b.room(0, 2, 31, 46, 5, 'checkpoint', { name: 'Intake' }); b.door(0, 6, 30, 1); b.door(0, 44, 30, 1);
  b.room(0, 8, 30, 32, 1, 'hall'); b.door(0, 20, 30, 1); b.door(0, 28, 30, 1); b.door(0, 14, 29, 1); b.door(0, 34, 29, 1); b.open(0, 8, 30, 2); b.open(0, 39, 30, 0);
  // upper spine
  b.room(1, 8, 13, 32, 6, 'guard', { name: 'Overwatch' }); b.door(1, 14, 13, 3); b.door(1, 34, 18, 1); b.win(1, 24, 13, 3); b.win(1, 20, 18, 1);
  b.room(1, 2, 2, 6, 9, 'guard', { name: 'Records' }); b.room(1, 40, 2, 8, 9, 'guard', { name: 'Control Tower' });
  b.door(1, 7, 5, 0); b.door(1, 40, 5, 2); b.door(1, 4, 10, 1); b.door(1, 44, 10, 1);
  b.room(1, 2, 21, 6, 9, 'guard', { name: 'Chapel' }); b.room(1, 40, 21, 8, 9, 'guard', { name: 'Solitary' });
  b.door(1, 7, 24, 0); b.door(1, 40, 24, 2); b.door(1, 4, 21, 3); b.door(1, 44, 21, 3);
  b.room(1, 2, 13, 6, 6, 'laundry', { name: 'Storage' }); b.door(1, 5, 13, 3); b.room(1, 40, 13, 8, 6, 'guard', { name: 'Security Hub' }); b.door(1, 43, 18, 1);
  b.room(1, 21, 31, 8, 5, 'guard', { name: 'Gallery' }); b.door(1, 25, 31, 3);
  b.room(1, 8, 30, 32, 1, 'hall'); b.door(1, 14, 29, 1); b.door(1, 34, 29, 1);
  // stairs
  b.stairs(0, 46, 12, 2, 4); b.stairs(0, 3, 20, 0, 4); b.stairs(0, 27, 34, 2, 4);
  // crawlspaces inside the outer walls
  b.duct(0, [2, 9], [1, 9], [1, 22], [2, 22]);
  b.duct(0, [47, 9], [48, 9], [48, 22], [47, 22]);
  b.duct(1, [2, 3], [1, 3], [1, 28], [2, 28]);
  // objectives
  b.comp(0, 2, 4, 2); b.comp(0, 47, 4, 0); b.comp(0, 2, 27, 2); b.comp(0, 47, 27, 0); b.comp(0, 9, 14, 3); b.comp(0, 38, 17, 1);
  b.comp(0, 12, 34, 1); b.comp(0, 40, 34, 1); b.comp(0, 21, 2, 3);
  b.comp(1, 2, 5, 2); b.comp(1, 47, 7, 0); b.comp(1, 24, 15, 3); b.comp(1, 2, 26, 2); b.comp(1, 47, 28, 0); b.comp(1, 34, 29, 1);
  b.pod(0, 24, 15); b.pod(0, 44, 15); b.pod(0, 5, 16); b.pod(0, 34, 33); b.pod(1, 44, 6);
  b.exit(2, 33, 2, 'Sally Port'); b.exit(47, 33, 0, 'Loading Gate');
  b.addLockers(0, 2, 8, 2, 2); b.addLockers(0, 41, 9, 1, 2); b.addLockers(0, 8, 16, 2, 1); b.addLockers(0, 30, 34, 1, 3); b.addLockers(0, 47, 24, 0, 2);
  b.addLockers(1, 3, 2, 3, 2); b.addLockers(1, 30, 16, 3, 2); b.addLockers(1, 47, 23, 0, 2);
  b.spawn(0, 24, 11); b.spawn(0, 14, 20); b.spawn(0, 34, 12); b.spawn(0, 24, 20);
  b.hunter(0, 24, 33);
  return finish(b);
}

// ================= MAP 4: SCHOOL =================
function school() {
  const b = new Builder({ id: 'school', name: 'Ashgrove High School', W: 50, D: 36, F: 2, theme: 'school' });
  for (let f = 0; f < 2; f++) {
    b.room(f, 2, 15, 32, 3, 'schoolhall', { name: f ? 'Upper Hall' : 'Main Hall' });
    row(b, f, 2, 7, 8, [8, 8, 8, 8], f ? ['classroom', 'classroom', 'library', 'library'] : ['classroom', 'classroom', 'classroom', 'admin'], 1,
      { names: f ? ['Room 201', 'Room 202', 'Library', 'Archive'] : ['Room 101', 'Room 102', 'Science Room', 'Principal'] });
    row(b, f, 2, 18, 8, [8, 8, 8, 8], f ? ['classroom', 'classroom', 'classroom', 'admin'] : ['classroom', 'cafeteria', 'cafeteria', 'admin'], 3,
      { names: f ? ['Room 203', 'Art Room', 'Music Room', 'Counsellor'] : ['Room 103', 'Cafeteria', 'Kitchen', 'Nurse'] });
    b.win(f, 9, 10, 0); b.win(f, 25, 21, 0); b.hole(f, 17, 22, 0);
    b.room(f, 2, 2, 32, 5, f ? 'classroom' : 'admin', { name: f ? 'Computer Lab' : 'Reception' }); b.door(f, 10, 6, 1); b.door(f, 26, 6, 1);
    b.room(f, 2, 26, 32, 8, f ? 'library' : 'classroom', { name: f ? 'Reading Room' : 'Workshop' }); b.door(f, 6, 26, 3); b.door(f, 30, 26, 3);
  }
  b.open(0, 13, 18, 0); b.open(0, 13, 20, 0); b.open(0, 13, 22, 0);
  b.open(1, 25, 9, 0); b.open(1, 25, 11, 0);
  // gymnasium: east, double height with a running track balcony
  b.room(0, 34, 2, 14, 20, 'gym', { name: 'Gymnasium' }); b.room(1, 34, 2, 14, 20, 'gym'); b.atrium(1, 36, 4, 10, 16);
  b.door(0, 34, 16, 2); b.door(0, 34, 8, 2); b.door(1, 34, 16, 2);
  b.room(0, 34, 22, 14, 12, 'admin', { name: 'Locker Rooms' }); b.door(0, 40, 22, 3); b.door(0, 34, 30, 2);
  b.room(1, 34, 22, 14, 12, 'classroom', { name: 'Drama Studio' }); b.door(1, 40, 22, 3);
  b.stairs(0, 3, 16, 0, 4); b.stairs(0, 32, 15, 2, 4); b.stairs(0, 46, 20, 3, 4);
  b.duct(0, [2, 10], [1, 10], [1, 30], [2, 30]);
  b.duct(1, [47, 30], [48, 30], [48, 8], [47, 8]);
  b.comp(0, 3, 8, 2); b.comp(0, 20, 8, 3); b.comp(0, 30, 10, 0); b.comp(0, 3, 23, 2); b.comp(0, 27, 24, 1); b.comp(0, 20, 32, 1);
  b.comp(0, 12, 3, 3); b.comp(0, 47, 10, 0); b.comp(0, 47, 30, 0);
  b.comp(1, 3, 3, 3); b.comp(1, 30, 3, 3); b.comp(1, 12, 10, 3); b.comp(1, 27, 9, 3); b.comp(1, 6, 23, 2); b.comp(1, 20, 32, 1); b.comp(1, 46, 31, 0);
  b.pod(0, 41, 12); b.pod(0, 21, 21); b.pod(0, 13, 29); b.pod(1, 21, 11); b.pod(1, 40, 28);
  b.exit(2, 4, 2, 'Front Doors'); b.exit(47, 27, 0, 'Loading Bay');
  b.addLockers(0, 8, 15, 3, 3); b.addLockers(0, 22, 15, 3, 3); b.addLockers(0, 12, 17, 1, 2); b.addLockers(0, 28, 17, 1, 3); b.addLockers(0, 44, 33, 1, 3);
  b.addLockers(1, 8, 15, 3, 3); b.addLockers(1, 22, 15, 3, 3); b.addLockers(1, 12, 17, 1, 3); b.addLockers(1, 44, 33, 1, 2);
  b.spawn(0, 10, 16); b.spawn(0, 14, 16); b.spawn(0, 20, 16); b.spawn(0, 24, 16);
  b.hunter(0, 41, 6);
  return finish(b);
}

// ================= MAP 5: UNDERGROUND COMPLEX =================
function underground() {
  const b = new Builder({ id: 'underground', name: 'Deepcore Complex', W: 52, D: 40, F: 2, theme: 'underground' });
  for (let f = 0; f < 2; f++) {
    b.room(f, 14, 10, 24, 2, 'tunnel'); b.room(f, 14, 28, 24, 2, 'tunnel');
    b.room(f, 14, 12, 2, 16, 'tunnel'); b.room(f, 36, 12, 2, 16, 'tunnel');
    for (const x of [14, 15]) { b.open(f, x, 11, 1); b.open(f, x, 27, 1); } for (const x of [36, 37]) { b.open(f, x, 11, 1); b.open(f, x, 27, 1); }
    b.room(f, 16, 12, 20, 2, 'tunnel'); b.open(f, 16, 12, 2); b.open(f, 35, 12, 0); b.open(f, 16, 13, 2); b.open(f, 35, 13, 0);
    b.room(f, 16, 26, 20, 2, 'tunnel'); b.open(f, 16, 26, 2); b.open(f, 35, 26, 0); b.open(f, 16, 27, 2); b.open(f, 35, 27, 0);
    for (let x = 18; x < 34; x += 5) { b.open(f, x, 11, 1); b.open(f, x, 27, 1); }
  }
  b.room(0, 16, 14, 20, 12, 'generator', { name: 'Generator Hall' });
  b.room(1, 16, 14, 20, 12, 'control2', { name: 'Generator Gantry' }); b.atrium(1, 18, 16, 16, 8);
  b.door(0, 25, 14, 3); b.door(0, 16, 20, 2); b.door(0, 35, 20, 0); b.openSpan(0, 24, 25, 1, 3);
  b.door(1, 25, 14, 3); b.door(1, 25, 25, 1); b.door(1, 16, 20, 2); b.door(1, 35, 20, 0);
  b.room(0, 2, 18, 12, 2, 'tunnel', { name: 'West Adit' }); b.open(0, 13, 18, 0); b.open(0, 13, 19, 0);
  b.room(0, 38, 18, 12, 2, 'tunnel', { name: 'East Adit' }); b.open(0, 38, 18, 2); b.open(0, 38, 19, 2);
  b.room(0, 25, 2, 2, 8, 'tunnel', { name: 'North Shaft' }); b.open(0, 25, 9, 1); b.open(0, 26, 9, 1);
  b.room(0, 25, 30, 2, 8, 'tunnel', { name: 'South Shaft' }); b.open(0, 25, 30, 3); b.open(0, 26, 30, 3);
  b.room(0, 2, 2, 11, 9, 'pump', { name: 'Pump Station' }); b.door(0, 7, 10, 1);
  b.room(0, 2, 11, 2, 7, 'tunnel'); b.open(0, 2, 17, 1); b.open(0, 3, 17, 1); b.door(0, 2, 10, 1);
  b.room(0, 39, 2, 11, 9, 'barracks', { name: 'Miner Barracks' }); b.door(0, 44, 10, 1);
  b.room(0, 48, 11, 2, 7, 'tunnel'); b.open(0, 48, 17, 1); b.open(0, 49, 17, 1); b.door(0, 48, 10, 1);
  b.room(0, 2, 21, 11, 9, 'cavern', { name: 'Collapsed Cavern' }); b.door(0, 7, 21, 3);
  b.room(0, 39, 21, 11, 9, 'pump', { name: 'Coolant Plant' }); b.door(0, 44, 21, 3);
  b.room(0, 2, 30, 23, 8, 'cavern', { name: 'Ore Cavern' }); b.door(0, 24, 33, 0); b.door(0, 6, 30, 3);
  b.room(0, 27, 30, 23, 8, 'generator', { name: 'Transformer Yard' }); b.door(0, 27, 34, 2); b.door(0, 44, 30, 3);
  b.room(0, 13, 2, 12, 8, 'control2', { name: 'Shift Office' }); b.door(0, 24, 6, 0); b.win(0, 13, 5, 2);
  b.room(0, 27, 2, 12, 8, 'storage', { name: 'Explosives Store' }); b.door(0, 27, 6, 2); b.win(0, 38, 5, 0);
  b.hole(0, 18, 9, 1); b.hole(0, 33, 9, 1); b.hole(0, 12, 25, 0);
  // upper level
  b.room(1, 2, 2, 12, 16, 'control2', { name: 'Overseer Deck' }); b.door(1, 13, 10, 0);
  b.room(1, 38, 2, 12, 16, 'barracks', { name: 'Officer Quarters' }); b.door(1, 38, 10, 2);
  b.room(1, 2, 22, 12, 16, 'pump', { name: 'Water Treatment' }); b.door(1, 13, 28, 0);
  b.room(1, 38, 22, 12, 16, 'control2', { name: 'Comms Relay' }); b.door(1, 38, 28, 2);
  b.room(1, 16, 2, 20, 8, 'storage', { name: 'Upper Depot' }); b.door(1, 20, 9, 1); b.door(1, 31, 9, 1);
  b.room(1, 16, 30, 20, 8, 'tunnel', { name: 'Ventilation Gallery' }); b.door(1, 20, 30, 3); b.door(1, 31, 30, 3);
  b.stairs(0, 14, 23, 3, 4); b.stairs(0, 37, 16, 1, 4); b.stairs(0, 9, 8, 2, 4);
  // crawlways bored through the rock
  b.duct(0, [2, 35], [1, 35], [1, 25], [2, 25]);
  b.duct(0, [49, 35], [50, 35], [50, 25], [49, 25]);
  b.duct(1, [13, 4], [15, 4], [15, 5], [16, 5]); b.duct(1, [35, 34], [37, 34], [37, 33], [38, 33]);
  b.comp(0, 3, 3, 3); b.comp(0, 49, 3, 0); b.comp(0, 3, 29, 1); b.comp(0, 49, 29, 0); b.comp(0, 26, 22, 1);
  b.comp(0, 14, 7, 1); b.comp(0, 37, 7, 1); b.comp(0, 12, 36, 1); b.comp(0, 45, 36, 1);
  b.comp(1, 3, 3, 3); b.comp(1, 49, 17, 0); b.comp(1, 3, 37, 1); b.comp(1, 49, 37, 1); b.comp(1, 25, 3, 3); b.comp(1, 25, 36, 1);
  b.pod(0, 21, 22); b.pod(0, 31, 17); b.pod(0, 8, 34); b.pod(0, 44, 25); b.pod(1, 44, 6);
  b.exit(2, 33, 2, 'Lift Shaft'); b.exit(49, 33, 0, 'Drainage Outlet');
  b.addLockers(0, 13, 2, 3, 2); b.addLockers(0, 39, 2, 3, 2); b.addLockers(0, 25, 37, 1, 2); b.addLockers(0, 2, 12, 2, 2); b.addLockers(0, 49, 13, 0, 2); b.addLockers(0, 33, 37, 1, 2);
  b.addLockers(1, 2, 13, 2, 2); b.addLockers(1, 49, 6, 0, 2); b.addLockers(1, 16, 37, 1, 3); b.addLockers(1, 35, 2, 3, 2);
  b.spawn(0, 25, 11); b.spawn(0, 26, 28); b.spawn(0, 8, 19); b.spawn(0, 44, 19);
  b.hunter(0, 26, 19);
  return finish(b);
}

// ================= MAP 6: LIMINAL COMPLEX =================
function liminal() {
  const b = new Builder({ id: 'liminal', name: 'The Yellow Interval', W: 48, D: 40, F: 2, theme: 'liminal', seed: 'liminal-7' });
  const r = b.r, S = 5, NX = 9, NZ = 7; // 9x7 lattice of near-identical rooms
  for (let gz = 0; gz < NZ; gz++) for (let gx = 0; gx < NX; gx++) b.room(0, 2 + gx * S, 2 + gz * S, S, S, (gx * 3 + gz) % 5 === 0 ? 'liminal2' : 'liminal');
  for (let gz = 0; gz < NZ; gz++) for (let gx = 0; gx < NX; gx++) {
    const x = 2 + gx * S, z = 2 + gz * S;
    const link = (d) => {
      const k = r.int(0, S - 1), t = r();
      const cx = d === 0 ? x + S - 1 : x + k, cz = d === 0 ? z + k : z + S - 1;
      if (t < 0.5) b.open(0, cx, cz, d);
      else if (t < 0.68) b.openSpan(0, d === 0 ? cx : x, d === 0 ? z : cz, d, S);
      else if (t < 0.8) b.win(0, cx, cz, d);
      else if (t < 0.9) b.hole(0, cx, cz, d);
      else b.door(0, cx, cz, d);
    };
    if (gx < NX - 1) link(0);
    if (gz < NZ - 1) link(1);
  }
  b.room(1, 7, 7, 15, 15, 'pool', { name: 'Pale Rooms' }); b.room(1, 27, 17, 15, 15, 'pool', { name: 'Echo Rooms' });
  b.room(1, 22, 12, 5, 2, 'liminal'); b.open(1, 21, 12, 0); b.room(1, 27, 12, 2, 5, 'liminal'); b.open(1, 26, 12, 0); b.open(1, 27, 16, 1);
  b.atrium(1, 12, 12, 5, 5);
  b.stairs(0, 8, 21, 3, 4); b.stairs(0, 40, 18, 1, 4);
  b.duct(0, [2, 8], [1, 8], [1, 30], [2, 30]);
  b.duct(0, [46, 33], [47, 33], [47, 6], [46, 6]);
  b.comp(0, 2, 2, 3); b.comp(0, 46, 2, 0); b.comp(0, 2, 36, 2); b.comp(0, 41, 36, 1); b.comp(0, 22, 18, 3); b.comp(0, 13, 25, 1);
  b.comp(0, 32, 9, 3); b.comp(0, 27, 31, 3); b.comp(0, 7, 13, 2);
  b.comp(1, 8, 8, 3); b.comp(1, 20, 20, 1); b.comp(1, 40, 30, 1); b.comp(1, 28, 18, 3);
  b.pod(0, 19, 4); b.pod(0, 34, 24); b.pod(0, 14, 34); b.pod(0, 43, 14); b.pod(1, 34, 24);
  b.exit(19, 2, 3, 'Fire Door'); b.exit(46, 29, 0, 'Out Of Bounds');
  b.addLockers(0, 6, 6, 1, 2); b.addLockers(0, 26, 11, 1, 2); b.addLockers(0, 36, 31, 3, 2); b.addLockers(0, 16, 21, 1, 2); b.addLockers(0, 41, 6, 3, 2); b.addLockers(0, 2, 26, 2, 2);
  b.addLockers(1, 14, 7, 3, 2); b.addLockers(1, 34, 31, 1, 2);
  b.spawn(0, 4, 4); b.spawn(0, 44, 4); b.spawn(0, 4, 34); b.spawn(0, 24, 4);
  b.hunter(0, 24, 24);
  return finish(b);
}

// ================= LOBBY =================
function lobby() {
  const b = new Builder({ id: 'lobby', name: 'Staging Hall', W: 22, D: 18, F: 1, theme: 'lobby' });
  b.room(0, 2, 2, 18, 14, 'lobbyhall', { name: 'Staging Hall' });
  const kiosks = [['vote', 10, 2, 3], ['shop', 2, 7, 2], ['locker', 2, 11, 2], ['trade', 19, 7, 0], ['board', 19, 11, 0], ['stats', 6, 15, 1], ['match', 15, 15, 1]];
  b.kiosks = kiosks.map(([kind, x, z, d]) => { const p = b.wallProp('kiosk', 0, x, z, d, 1.6, 0.7, 2.1, { v: kind }); return { kind, x: p.x, z: p.z, yaw: p.yaw }; });
  b.addProp('plinth', 0, 11 * CELL, 0, 9 * CELL, 3, 3, 0.5);
  for (let i = 0; i < 5; i++) b.spawn(0, 7 + i * 2, 9);
  b.hunter(0, 11, 12);
  const w = finish(b);
  w.kiosks = b.kiosks;
  return w;
}

export const MAPS = [
  { id: 'research', name: 'Helix Research Facility', blurb: 'Laboratories ring a two-storey testing chamber. Observation balconies overlook everything.', build: research },
  { id: 'airport', name: 'Meridian Airport', blurb: 'An empty terminal under a mezzanine, security halls, gates and a cavernous hangar.', build: airport },
  { id: 'prison', name: 'Blackwater Penitentiary', blurb: 'Two tiered cell blocks, a guarded spine and a hundred doors that all look alike.', build: prison },
  { id: 'school', name: 'Ashgrove High School', blurb: 'Classrooms, a library, cafeteria and a double-height gym along one long hallway.', build: school },
  { id: 'underground', name: 'Deepcore Complex', blurb: 'Tunnels and machinery around a roaring generator hall, far below ground.', build: underground },
  { id: 'liminal', name: 'The Yellow Interval', blurb: 'Endless near-identical rooms under humming lights. Learn it or get lost.', build: liminal },
];

const cache = new Map();
export function buildMap(id, fresh = false) {
  if (!fresh && cache.has(id)) return cache.get(id);
  const def = id === 'lobby' ? { build: lobby } : MAPS.find(m => m.id === id);
  if (!def) throw new Error('unknown map ' + id);
  const w = def.build();
  if (!fresh) cache.set(id, w);
  return w;
}
