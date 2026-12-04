// ============================================================================
// 01-core — imports, utilities, configuration and all content definitions.
// Every tunable number (prices, probabilities, weapon stats, event dates) lives
// here so gameplay code never hard-codes balance values.
// ============================================================================
// every person (players, bots, bosses, NPCs) is drawn and collides at twice the old size, and so are chests
const ACTOR_K = 2, CHEST_K = 2, PICK_K = 2; // (dropped weapons, ammo, heals and materials too)
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const lerp = (a, b, t) => a + (b - a) * t;
const rand = (a = 0, b = 1) => a + Math.random() * (b - a);
const randi = (a, b) => Math.floor(rand(a, b + 1));
const pick = arr => arr[Math.floor(Math.random() * arr.length)];
const dist2 = (ax, az, bx, bz) => { const dx = ax - bx, dz = az - bz; return dx * dx + dz * dz; };
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmtTime = s => { s = Math.max(0, Math.ceil(s)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
function weighted(entries) { // entries: [[value, weight], ...]
  let total = 0; for (const e of entries) total += e[1];
  let r = Math.random() * total;
  for (const e of entries) { r -= e[1]; if (r <= 0) return e[0]; }
  return entries[entries.length - 1][0];
}
function mulberry32(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
function hashStr(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
const utcDayKey = (d = new Date()) => d.toISOString().slice(0, 10);
const utcWeekKey = (d = new Date()) => { const t = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate())); const day = (t.getUTCDay() + 6) % 7; t.setUTCDate(t.getUTCDate() - day); return 'w' + t.toISOString().slice(0, 10); };

// ---------------------------------------------------------------------------
// CONFIG
// ---------------------------------------------------------------------------
const CONFIG = {
  maxParticipants: 100,
  stamina: { max: 100, drain: 14, regenDelay: 1.2, regen: 20, minToSprint: 20 },
  move: { walk: 7.2, sprint: 10.8, crouch: 3.4, ads: 4.6, swim: 9.5, jump: 10.5, gravity: 28, slide: 15 },
  lootRarity: [['common', 45], ['uncommon', 28], ['rare', 16], ['epic', 8], ['legendary', 2.5], ['exotic', 0.5]], // (legacy; the tables below are used)
  // weapon rarity by loot source (weights, %). Every weapon can roll every rarity.
  loot: {
    floor: [['common', 30], ['uncommon', 30], ['rare', 30], ['epic', 10]],
    chest: [['common', 30], ['uncommon', 29], ['rare', 30], ['epic', 10], ['legendary', 1]], // 59% Common/Uncommon, 30% Rare, 10% Epic, 1% Legendary
    legendaryChest: [['epic', 60], ['legendary', 40]], // the second weapon; the first is always Exotic
    drop: [['epic', 20], ['legendary', 45], ['mythic', 35]],
    merchant: [['rare', 40], ['epic', 35], ['legendary', 20], ['mythic', 5]],
  },
  elementCount: [[1, 40], [2, 40], [3, 17], [4, 3]],
  elementAwakenDelay: 90,
  superElims: 5, superCooldown: 100, superDamageCap: 95,
  botDifficulty: [['reallyBad', 30], ['bad', 30], ['ok', 22], ['good', 15], ['elite', 3]],
  storm: [ // radius is a fraction of the starting circle
    { wait: 100, shrink: 70, frac: 0.6, dps: 1 },
    { wait: 70, shrink: 50, frac: 0.36, dps: 2 },
    { wait: 45, shrink: 35, frac: 0.2, dps: 5 },
    { wait: 35, shrink: 30, frac: 0.1, dps: 8 },
    { wait: 25, shrink: 25, frac: 0.04, dps: 10 },
    { wait: 20, shrink: 25, frac: 0.0, dps: 14 },
  ],
  credits: { perElim: 15, win: 150, top10: 60, top25: 25, daily: [75, 150], weekly: [250, 500] },
  xp: { perElim: 120, survivalPerMin: 60, win: 900, top10: 300, top25: 120, perDamage: 0.4, playedMatch: 150 },
  prices: { common: 250, uncommon: 500, rare: 750, epic: 1000, rareSkin: 1500, legendarySkin: 2500, bundle: 3500 },
  passes: {
    outbreak: { tiers: 20, xpPerTier: 1000, weeks: 4 },
    elemental: { tiers: 200, xpPerTier: 300, weeks: 12 },
  },
  events: { // UTC month/day windows; end is exclusive. Edit freely.
    halloween: { name: 'The Haunted Frontier', mode: 'Nightfall Royale', start: [10, 1], end: [11, 1] },
    christmas: { name: 'The Winterfront Festival', mode: 'Frostfront', start: [12, 1], end: [1, 7] },
    independence: { name: 'Independence: 1776', mode: 'Battle Royale', start: [7, 1], end: [7, 8] },
  },
  build: { grid: 4.6, cost: 10, hp: { wood: 150, stone: 300, metal: 500 }, buildTime: { wood: 0.24, stone: 0.45, metal: 0.7 } }, // a wall is about twice a player's height
  matName: { wood: 'Wood', stone: 'Brick', metal: 'Metal' },
  chests: { legendaryChance: 0.05, hiddenLegendaryChance: 0.35, dropExoticChance: 0.2 }, // legendary chests replace 5% of chests (35% of hidden cave caches)
  harvest: { perHit: { wood: 8, stone: 7, metal: 6 }, rate: 2.2, structDmg: 50 },
};

const RARITY = {
  common: { name: 'Common', color: '#a3abb6', hex: 0xa3abb6, mult: 1.0, order: 0 },
  uncommon: { name: 'Uncommon', color: '#5fd36e', hex: 0x5fd36e, mult: 1.07, order: 1 },
  rare: { name: 'Rare', color: '#43a0ff', hex: 0x43a0ff, mult: 1.14, order: 2 },
  epic: { name: 'Epic', color: '#b85cff', hex: 0xb85cff, mult: 1.22, order: 3 },
  legendary: { name: 'Legendary', color: '#ff8a1e', hex: 0xff8a1e, mult: 1.3, order: 4 },
  mythic: { name: 'Mythic', color: '#ffd23a', hex: 0xffd23a, mult: 1.38, order: 5 }, // weapons, and the elemental artifacts
  exotic: { name: 'Exotic', color: '#1fe8ff', hex: 0x1fe8ff, mult: 1.46, order: 6 }, // the top tier: cyan, radiating energy
};
const RARITY_IDS = Object.keys(RARITY);
// rarity symbols, so rarity never depends on colour alone
Object.assign(RARITY.common, { sym: '●' }); Object.assign(RARITY.uncommon, { sym: '◆' }); Object.assign(RARITY.rare, { sym: '▲' }); Object.assign(RARITY.epic, { sym: '★' }); Object.assign(RARITY.legendary, { sym: '♛' }); Object.assign(RARITY.exotic, { sym: '✦' }); Object.assign(RARITY.mythic, { sym: '☀' });

// ---------------------------------------------------------------------------
// WEAPONS — category templates + per-weapon tweaks
// ---------------------------------------------------------------------------
const AMMO = { light: 'Light', medium: 'Medium', heavy: 'Heavy', shells: 'Shells', rockets: 'Rockets', bolts: 'Bolts', cells: 'Energy Cells' };
const CAT = {
  ar: { label: 'Assault Rifle', icon: '🔫', dmg: 30, rate: 5.5, mag: 30, reload: 2.2, spread: 0.028, ads: 0.008, range: 260, ammo: 'medium', auto: true, pellets: 1, head: 1.5 },
  smg: { label: 'SMG', icon: '🔫', dmg: 18, rate: 11, mag: 30, reload: 2.0, spread: 0.045, ads: 0.024, range: 120, ammo: 'light', auto: true, pellets: 1, head: 1.5 },
  shotgun: { label: 'Shotgun', icon: '💥', dmg: 9.5, rate: 1.0, mag: 5, reload: 4.0, spread: 0.085, ads: 0.06, range: 45, ammo: 'shells', auto: false, pellets: 10, head: 1.5 },
  sniper: { label: 'Sniper Rifle', icon: '🎯', dmg: 100, rate: 0.45, mag: 1, reload: 2.6, spread: 0.12, ads: 0.0, range: 700, ammo: 'heavy', auto: false, pellets: 1, head: 2.0, scope: true },
  pistol: { label: 'Pistol', icon: '🔫', dmg: 24, rate: 6.5, mag: 16, reload: 1.4, spread: 0.03, ads: 0.012, range: 120, ammo: 'light', auto: false, pellets: 1, head: 1.5 },
  special: { label: 'Special', icon: '✴️', dmg: 70, rate: 1, mag: 1, reload: 3, spread: 0.01, ads: 0.004, range: 300, ammo: 'rockets', auto: false, pellets: 1, head: 1 },
  melee: { label: 'Melee', icon: '🗡️', dmg: 35, rate: 1.6, mag: 0, reload: 0, spread: 0, ads: 0, range: 3.4, ammo: null, auto: true, pellets: 1, head: 1 },
};
// [id, name, cat, overrides]
const WEAPON_LIST = [
  ['striker', 'AR-7 Striker', 'ar', {}],
  ['vektor', 'Vektor Pulse', 'ar', { rate: 7, dmg: 26, spread: 0.032 }],
  ['raptor', 'Raptor-56', 'ar', { rate: 4.6, dmg: 34, spread: 0.024 }],
  ['helix', 'Helix Rifle', 'ar', { rate: 3.8, dmg: 38, mag: 20, ads: 0.004, scopeZoom: 2 }],
  ['longshot', 'Longshot AR', 'ar', { rate: 3.2, dmg: 40, mag: 20, ads: 0.002, range: 380, scope: true, scopeZoom: 3 }],
  ['viper', 'Viper-9', 'smg', {}],
  ['streetstorm', 'Streetstorm', 'smg', { rate: 13, dmg: 16 }],
  ['rapidfire', 'Rapidfire X', 'smg', { rate: 15, dmg: 14, mag: 40 }],
  ['ripper', 'Compact Ripper', 'smg', { rate: 10, dmg: 21, mag: 25 }],
  ['echo', 'Echo SMG', 'smg', { rate: 9, dmg: 22, spread: 0.035 }],
  ['breacher', 'Breacher 12', 'shotgun', {}],
  ['ironclad', 'Ironclad', 'shotgun', { dmg: 11, rate: 0.75, mag: 4 }],
  ['doubleclap', 'Doubleclap', 'shotgun', { dmg: 8, rate: 1.6, mag: 2, reload: 2.6 }],
  ['thunderpump', 'Thunderpump', 'shotgun', { dmg: 12, rate: 0.7, mag: 5, spread: 0.07 }],
  ['scatter8', 'Scatter-8', 'shotgun', { dmg: 7, rate: 1.4, mag: 8, auto: true }],
  ['sentinel', 'Sentinel', 'sniper', {}],
  ['coldshot', 'Coldshot', 'sniper', { dmg: 90, rate: 0.6, mag: 3 }],
  ['atlas', 'Atlas Precision', 'sniper', { dmg: 110, rate: 0.4 }],
  ['ghostline', 'Ghostline', 'sniper', { dmg: 85, rate: 0.75, mag: 5 }],
  ['horizon', 'Horizon 90', 'sniper', { dmg: 120, rate: 0.33, reload: 3.2 }],
  ['sidekick', 'Sidekick', 'pistol', {}],
  ['outlaw', 'Outlaw', 'pistol', { dmg: 42, rate: 2.2, mag: 6, reload: 2.4 }],
  ['burstline', 'Burstline', 'pistol', { dmg: 20, rate: 9, auto: true, mag: 18 }],
  ['talon', 'Talon', 'pistol', { dmg: 28, rate: 5, mag: 12 }],
  ['magnumx', 'Magnum X', 'pistol', { dmg: 55, rate: 1.6, mag: 6, ammo: 'heavy', reload: 2.2 }],
  ['arc', 'Arc Launcher', 'special', { dmg: 75, proj: { speed: 70, aoe: 6, grav: 2, struct: 3, kind: 'rocket' } }],
  ['shockwave', 'Shockwave Cannon', 'special', { dmg: 45, rate: 0.8, mag: 3, ammo: 'cells', proj: { speed: 55, aoe: 7, grav: 0, struct: 2, knock: 22, kind: 'pulse' } }],
  ['pulsebow', 'Pulse Crossbow', 'special', { dmg: 80, rate: 0.9, mag: 1, reload: 1.6, ammo: 'bolts', proj: { speed: 120, aoe: 0, grav: 9, struct: 1, kind: 'bolt' } }],
  ['seismic', 'Seismic Blaster', 'special', { dmg: 55, rate: 0.7, mag: 2, ammo: 'cells', proj: { speed: 45, aoe: 8, grav: 18, struct: 4, kind: 'grenade' } }],
  ['energy', 'Experimental Energy Rifle', 'special', { dmg: 34, rate: 4.5, mag: 24, reload: 2.4, auto: true, ammo: 'cells', spread: 0.012, ads: 0.004, range: 320, beam: true }],
  ['knife', 'Combat Knife', 'melee', { dmg: 30, rate: 2.4 }],
  ['eblade', 'Energy Blade', 'melee', { dmg: 42, rate: 1.8 }],
  ['baton', 'Tactical Baton', 'melee', { dmg: 32, rate: 2.0, knock: 6 }],
  ['hammer', 'Heavy Hammer', 'melee', { dmg: 60, rate: 0.9, knock: 10, structMult: 3 }],
  ['staff', 'Mechanical Staff', 'melee', { dmg: 38, rate: 1.5, range: 4.4 }],
  // seasonal (event loot pools only)
  ['popper', 'Pumpkin Popper', 'special', { event: 'halloween', dmg: 60, rate: 1.1, mag: 3, proj: { speed: 50, aoe: 6, grav: 16, struct: 2, kind: 'pumpkin' } }],
  ['graveglow', 'Graveglow Repeater', 'ar', { event: 'halloween', dmg: 28, rate: 7, mag: 35, tint: 0x8a3dff }],
  ['hexbolt', 'Hexbolt Crossbow', 'special', { event: 'halloween', dmg: 85, rate: 0.9, mag: 1, reload: 1.5, ammo: 'bolts', proj: { speed: 130, aoe: 3, grav: 8, struct: 1, kind: 'hexbolt' } }],
  ['icicle', 'Icicle Repeater', 'ar', { event: 'christmas', dmg: 27, rate: 7, mag: 35, tint: 0x9fe8ff, slow: 0.15 }],
  ['northstar', 'Northstar Bow', 'special', { event: 'christmas', dmg: 90, rate: 0.85, mag: 1, reload: 1.4, ammo: 'bolts', proj: { speed: 125, aoe: 0, grav: 8, struct: 1, kind: 'star' } }],
  ['snowburst', 'Snowburst Launcher', 'special', { event: 'christmas', dmg: 55, rate: 1.2, mag: 4, proj: { speed: 55, aoe: 6, grav: 12, struct: 2, kind: 'snow', slow: 0.4 } }],
  // EXOTICS — one of a kind, each with a working special mechanic (06b-exotics). Final stats; no rarity multiplier.
  ['solar', 'Solar Vengeance', 'ar', { dmg: 38, rate: 5.5, mag: 30, reload: 2.1, spread: 0.026, ads: 0.007, exotic: { fx: 'solar', col: 0xffa020, ability: 'Solar Overcharge', desc: 'Consecutive hits on enemies build solar charge (5). The next hit releases a 2.5 m energy burst for 22 damage. A miss drains the charge.' } }],
  ['riftbreaker', 'Riftbreaker AR', 'ar', { dmg: 36, rate: 5.0, mag: 28, reload: 2.2, exotic: { fx: 'rift', col: 0xd84aff, ability: 'Phase Impact', desc: 'Hits tear a brief rift on the target that collapses 0.35 s later for 7 extra damage. At most once every 0.4 s per target.' } }],
  ['aegis', 'Aegis Carbine', 'ar', { dmg: 34, rate: 5.5, mag: 25, reload: 2.0, exotic: { fx: 'aegis', col: 0x4ab8ff, ability: 'Kinetic Ward', desc: 'Each hit on an enemy adds 2 points of Ward, up to 30. Ward absorbs damage before your shield and fades 4 s after your last hit.' } }],
  ['voltage9', 'Voltage-9', 'smg', { dmg: 23, rate: 11, mag: 32, reload: 2.0, exotic: { fx: 'arc', col: 0x6ab8ff, ability: 'Arc Cascade', desc: 'Every 8th hit is charged: it arcs to the nearest other enemy within 10 m for 55% damage. One jump only.' } }],
  ['ghostfire', 'Ghostfire SMG', 'smg', { dmg: 21, rate: 12, mag: 35, reload: 2.1, exotic: { fx: 'thermal', col: 0x3affb0, ability: 'Thermal Surge', desc: 'Hits landed less than 0.5 s apart heat the barrel by +4% damage each, up to +28%. The heat drains away 1 s after you stop hitting.' } }],
  ['earthshatter', 'Earthshatter', 'shotgun', { dmg: 12.5, rate: 0.9, mag: 5, reload: 3.8, exotic: { fx: 'seismic', col: 0xd89a3a, ability: 'Seismic Impact', desc: 'A blast that lands 3 or more pellets on an enemy within 9 m sends a 4 m ground shockwave: 15 damage, a knock-up and a 0.4 s stagger to everyone caught. Once per shot.' } }],
  ['frostbite', 'Frostbite-12', 'shotgun', { dmg: 12, rate: 1.0, mag: 6, reload: 3.6, exotic: { fx: 'cryo', col: 0x9fe8ff, ability: 'Cryogenic Impact', desc: 'Hits slow the target by 40% for 1.6 s. Re-applying it within 4 s halves the duration each time (down to 0.4 s).' } }],
  ['horizonzero', 'Horizon Zero', 'sniper', { dmg: 150, rate: 0.45, mag: 3, reload: 2.6, exotic: { fx: 'focus', col: 0xfff0c0, ability: 'Precision Focus', desc: 'Each consecutive hit adds a Focus stack (max 2): -30% hip-fire spread and -30% recoil per stack. A miss clears Focus.' } }],
  ['phantomsight', 'Phantom Sight', 'sniper', { dmg: 140, rate: 0.5, mag: 4, reload: 2.8, exotic: { fx: 'mark', col: 0xb07aff, ability: 'Spectral Mark', desc: 'A hit marks the target for 5 s: only you can see their position through walls and on your minimap. 10 s cooldown between marks.' } }],
  ['reaper', "Reaper's Touch", 'pistol', { dmg: 36, rate: 5, mag: 12, reload: 1.4, exotic: { fx: 'rebound', col: 0xff3a4a, ability: 'Energy Rebound', desc: 'Eliminating or knocking down an enemy with this pistol instantly refills half of its magazine (free rounds).' } }],
  ['starfall', 'Starfall Magnum', 'pistol', { dmg: 74, rate: 1.6, mag: 6, reload: 2.2, ammo: 'heavy', exotic: { fx: 'celestial', col: 0xffe24a, ability: 'Celestial Impact', desc: 'The final round in the magazine deals +40% damage and detonates in a 3 m starburst for 20 damage.' } }],
  ['singularity', 'Singularity Cannon', 'special', { dmg: 90, rate: 0.8, mag: 2, reload: 3.2, ammo: 'cells', proj: { speed: 60, aoe: 5, grav: 0, struct: 2.5, kind: 'void' }, exotic: { fx: 'gravity', col: 0x8a4aff, ability: 'Gravity Pulse', desc: 'The impact collapses into a gravity well that drags enemies within 9 m toward its centre for 0.6 s. The pull is gentle and never deals damage itself.' } }],
  ['tempest', 'Tempest Launcher', 'special', { dmg: 75, rate: 0.9, mag: 3, reload: 3.0, proj: { speed: 75, aoe: 5, grav: 6, struct: 2, kind: 'tempest' }, exotic: { fx: 'storm', col: 0x3af0ff, ability: 'Storm Detonation', desc: 'The impact leaves a 5 m storm field for 3 s: 6 damage a second and a 30% slow to enemies inside.' } }],
  ['cinderfang', 'Cinderfang', 'melee', { dmg: 40, rate: 2.2, exotic: { fx: 'ember', col: 0xff6a1a, ability: 'Searing Edge', desc: 'Hits set the target ablaze for 3 s (4 damage a second). It refreshes rather than stacks.' } }],
  ['ar42', 'Tactical AR-42', 'ar', { dmg: 22, rate: 6, mag: 30, reload: 2.3, spread: 0.022, noLoot: true, boss: 'Commander Hale', bossAt: 'Ironwatch Outpost' }],
  ['frostcleaver', 'Frostcleaver', 'melee', { dmg: 40, rate: 0.85, range: 3.9, knock: 5, noLoot: true, boss: 'Ragnar', bossAt: 'Frostfang Keep' }],
  ['relicburst', 'Relic Burst Rifle', 'ar', { dmg: 21, rate: 11, burst: 3, burstCd: 0.42, auto: false, mag: 24, reload: 2.4, spread: 0.014, ads: 0.004, noLoot: true, boss: 'Morrow', bossAt: 'Gloamwatch Ruins' }],
  ['marshfang', 'Marshfang', 'special', { dmg: 32, rate: 2.2, mag: 6, reload: 2.6, ammo: 'bolts', auto: true, proj: { speed: 115, aoe: 0, grav: 6, struct: 1, kind: 'bolt' }, noLoot: true, boss: 'Vexa', bossAt: 'Mirefang Camp' }],
  ['gearstorm', 'Gearstorm-9', 'ar', { dmg: 23, rate: 4, mag: 30, reload: 2.5, spread: 0.024, noLoot: true, boss: 'Voltar, the Mechanical Enforcer', bossAt: 'Meridian City after the first storm circle', exotic: { fx: 'calibrate', col: 0x3aff8a, ability: 'Precision Calibration', desc: 'Each consecutive hit calibrates the targeting servos: -15% spread and recoil per hit (max 4, -60%). Two misses in a row reset it. Only dropped by Voltar, the Mechanical Enforcer.' } }],
  // default harvesting tool
  ['harvester', 'Harvesting Tool', 'melee', { dmg: 12, rate: CONFIG.harvest.rate, tool: true, noLoot: true, pvpRate: 1.2 }],
];
const WEAPONS = {};
const SHOTGUN_CONE = 1.55; // shotguns spread their pellets over a far wider circle than other guns
const RECOIL = { ar: 0.012, smg: 0.008, shotgun: 0.05, sniper: 0.06, pistol: 0.018, special: 0.03, melee: 0 };
const CAT_DESC = { ar: 'A dependable automatic rifle for mid-range fights.', smg: 'Very fast fire, strongest up close.', shotgun: 'Fires a spread of pellets: devastating at close range, weak far away.', sniper: 'Slow, powerful shots. Aim down sights for perfect accuracy.', pistol: 'A light sidearm with a quick reload.', special: 'An unusual weapon with its own projectile.', melee: 'Close-quarters weapon. Swings chain into a combo.' };
for (const [id, name, cat, o] of WEAPON_LIST) {
  const t = CAT[cat];
  WEAPONS[id] = Object.assign({ id, name, cat, icon: t.icon, structMult: 1, knock: 0, recoil: RECOIL[cat], desc: CAT_DESC[cat] }, t, o, { label: t.label });
  if (o.exotic) Object.assign(WEAPONS[id], { tracer: o.exotic.col, desc: o.exotic.desc }); // named Exotics: found at every rarity, their ability always works
}
for (const w of Object.values(WEAPONS)) if (w.cat === 'shotgun') { w.spread *= SHOTGUN_CONE; w.ads *= SHOTGUN_CONE; }
const EXOTIC_IDS = Object.keys(WEAPONS).filter(id => WEAPONS[id].exotic);
// where each exotic can turn up (shown in the Armory)
const EXOTIC_SOURCES = 'Any rarity from chests and floor loot; Exotic rarity from Legendary chests (always one), supply drops and the seasonal bosses.';
const lootWeapons = (event) => Object.values(WEAPONS).filter(w => !w.noLoot && (!w.event || w.event === event));

// ---------------------------------------------------------------------------
// HEALING
// ---------------------------------------------------------------------------
const HEALS = {
  medsmall: { id: 'medsmall', name: 'Small Med Kit', icon: '🩹', time: 2.4, hp: 25, hpCap: 75, stack: 10, rarity: 'common' },
  medfull: { id: 'medfull', name: 'Full Med Kit', icon: '⛑️', time: 7, hp: 100, hpCap: 100, stack: 3, rarity: 'uncommon' },
  shieldcell: { id: 'shieldcell', name: 'Mini', icon: '🔹', time: 2, sh: 25, shCap: 50, stack: 6, rarity: 'uncommon' },
  shieldbat: { id: 'shieldbat', name: 'Shield Pot', icon: '🔷', time: 5, sh: 50, shCap: 100, stack: 3, rarity: 'rare' },
  stim: { id: 'stim', name: 'Field Stim', icon: '💉', time: 3, hp: 50, hpCap: 100, sh: 25, shCap: 100, stack: 2, rarity: 'epic' },
};

// ---------------------------------------------------------------------------
// ELEMENTAL POWERS
// ability types: blast | wave | burst | barrier | vortex | dash | grasp | slam
// ---------------------------------------------------------------------------
const ELEMENTS = {
  fire: {
    id: 'fire', name: 'Fire', artifact: 'The Inferno Core', color: 0xff6a1a, css: '#ff6a1a', icon: '🔥', permanent: true,
    poi: 'Ashen Peak', shrine: 'Inferno Altar',
    m1: { name: 'Ember Shot', dmg: 22, rate: 1.2, speed: 70, size: 0.45, burn: 4, kind: 'ember' },
    abilities: [
      { name: 'Infernal Blast', cd: 9, type: 'blast', dmg: 55, aoe: 6, speed: 60, size: 0.9, struct: 120 },
      { name: 'Flame Rift', cd: 13, type: 'wave', dmg: 40, width: 9, length: 32, speed: 34, struct: 80, burn: 6 },
      { name: 'Phoenix Ascension', cd: 22, type: 'burst', dmg: 60, aoe: 10, lift: 18, struct: 150 },
    ],
    super: { name: 'Sun of Destruction', radius: 24, dmg: 95, struct: 500, tint: 0xff7a1a, burn: 8 },
  },
  earth: {
    id: 'earth', name: 'Earth', artifact: 'The Ancient Heartstone', color: 0x7fd65a, css: '#7fd65a', icon: '🪨', permanent: true,
    poi: 'Hollowpoint Ruins', shrine: 'Ancient Heartstone',
    m1: { name: 'Stone Shard', dmg: 30, rate: 0.8, speed: 62, size: 0.5, kind: 'stone' },
    abilities: [
      { name: 'Tectonic Strike', cd: 10, type: 'wave', dmg: 45, width: 8, length: 28, speed: 30, struct: 160, knock: 10 },
      { name: 'Bastion Rise', cd: 16, type: 'barrier', walls: 3, hp: 400, mat: 'stone', life: 18 },
      { name: 'World Breaker', cd: 24, type: 'burst', dmg: 70, aoe: 11, lift: 0, struct: 300, knock: 16 },
    ],
    super: { name: 'World Collapse', radius: 22, dmg: 95, struct: 900, tint: 0x8fbf4a, knock: 18 },
  },
  air: {
    id: 'air', name: 'Air', artifact: 'The Tempest Crown', color: 0xbff6ff, css: '#bff6ff', icon: '🌪️', permanent: true,
    poi: 'Skybreak Airport', shrine: 'Skyspire',
    m1: { name: 'Wind Cutter', dmg: 17, rate: 1.8, speed: 110, size: 0.4, knock: 3, kind: 'wind' },
    abilities: [
      { name: 'Wind Burst', cd: 5, type: 'windburst', dmg: 12, radius: 7.5, knock: 16, dash: 52, up: 10 },
      { name: 'Cyclone', cd: 15, type: 'vortex', dmg: 9, radius: 7, life: 5, pull: 9, lift: 6, struct: 20, travel: 10 },
      { name: 'Skyfall Tempest', cd: 20, type: 'slam', dmg: 60, aoe: 9, lift: 22, struct: 140, knock: 12 },
    ],
    super: { name: 'God of the Storm', radius: 26, dmg: 90, struct: 450, tint: 0x8fd8ff, lift: 14 },
  },
  water: {
    id: 'water', name: 'Water', artifact: 'The Tidal Heart', color: 0x2fa8ff, css: '#2fa8ff', icon: '🌊', permanent: true,
    poi: 'Rustwater Docks', shrine: 'Tidal Sanctuary',
    m1: { name: 'Hydro Burst', dmg: 23, rate: 1.1, speed: 72, size: 0.5, knock: 4, kind: 'water' },
    abilities: [
      { name: 'Tidal Surge', cd: 10, type: 'wave', dmg: 38, width: 10, length: 34, speed: 30, struct: 90, knock: 14 },
      { name: 'Tidal Barrier', cd: 18, type: 'shield', absorb: 125, life: 8 },
      { name: 'Abyssal Crest', cd: 22, type: 'burst', dmg: 62, aoe: 11, lift: 0, struct: 160, knock: 18 },
    ],
    super: { name: "Leviathan's Wrath", radius: 24, dmg: 92, struct: 500, tint: 0x2f8fff, knock: 22 },
  },
  spectral: {
    id: 'spectral', name: 'Spectral', artifact: 'The Spectral Core', color: 0x9b4dff, css: '#9b4dff', icon: '👻', seasonal: 'halloween',
    m1: { name: 'Wraith Bolt', dmg: 22, rate: 1.2, speed: 75, size: 0.45, kind: 'wraith' },
    abilities: [
      { name: 'Wraithstep', cd: 8, type: 'dash', dist: 16, invis: 1.5 },
      { name: 'Phantom Grasp', cd: 13, type: 'grasp', dmg: 30, speed: 70, root: 1.6, size: 0.6 },
      { name: 'Phantom Eclipse', cd: 22, type: 'burst', dmg: 60, aoe: 11, lift: 0, struct: 140, slow: 0.5 },
    ],
    super: { name: 'Eternal Night', radius: 25, dmg: 92, struct: 420, tint: 0x6a2dbf, slow: 0.5 },
  },
  aurora: {
    id: 'aurora', name: 'Aurora', artifact: 'The Aurora Core', color: 0x9ff3ff, css: '#9ff3ff', icon: '❄️', seasonal: 'christmas',
    m1: { name: 'Frost Shard', dmg: 25, rate: 0.95, speed: 80, size: 0.45, slow: 0.25, kind: 'frost' },
    abilities: [
      { name: 'Glacial Lance', cd: 9, type: 'blast', dmg: 52, aoe: 4, speed: 120, size: 0.55, struct: 100, slow: 0.4, pierce: true },
      { name: 'Crystal Bastion', cd: 16, type: 'barrier', walls: 3, hp: 380, mat: 'ice', life: 18 },
      { name: 'Polar Vortex', cd: 18, type: 'vortex', dmg: 10, radius: 9, life: 5, pull: 6, lift: 0, struct: 25, travel: 0, slow: 0.5 },
    ],
    super: { name: 'Absolute Zero', radius: 25, dmg: 92, struct: 450, tint: 0xbff4ff, slow: 0.6 },
  },
};
ELEMENTS.lightning = {
  id: 'lightning', name: 'Electricity', artifact: 'The Storm Coil', color: 0x9fb8ff, css: '#9fb8ff', icon: '⚡', permanent: true,
  poi: 'Thunder Ridge', shrine: 'Storm Spire',
  m1: { name: 'Arc Bolt', dmg: 12, rate: 2.6, speed: 190, size: 0.3, kind: 'spark' },
  abilities: [
    { name: 'Chain Lightning', cd: 8, type: 'chain', dmg: 30, range: 44, jumps: 3, jumpR: 12, struct: 40 },
    { name: 'Static Field', cd: 14, type: 'field', dmg: 6, radius: 8, life: 4, stun: 0.5, slow: 0.5 },
    { name: 'Voltaic Dash', cd: 10, type: 'bolt', dist: 18, dmg: 25, width: 2.6 },
  ],
  super: { name: 'Thunder God', radius: 24, dmg: 92, struct: 420, tint: 0x5a7aff },
};
// Fire = offence · Water = defence · Air = mobility · Electricity = speed & precision · Earth = durability & control
const PERMANENT_ELEMENTS = ['fire', 'earth', 'air', 'water', 'lightning'];

// ---------------------------------------------------------------------------
// BOTS
// ---------------------------------------------------------------------------
const BOT_LEVELS = {
  reallyBad: { name: 'Really Bad', aggro: 0.2, acc: 0.2, react: 1.4, detect: 60, cone: 0.35, build: 0.0, strafe: 0.15, heal: 0.3, loot: 0.6, think: 0.35 },
  bad: { name: 'Bad', aggro: 0.3, acc: 0.35, react: 1.0, detect: 80, cone: 0.2, build: 0.05, strafe: 0.35, heal: 0.5, loot: 0.75, think: 0.3 },
  ok: { name: 'OK', aggro: 0.4, acc: 0.5, react: 0.7, detect: 100, cone: 0.1, build: 0.25, strafe: 0.55, heal: 0.75, loot: 0.9, think: 0.25 },
  good: { name: 'Good', aggro: 0.55, acc: 0.68, react: 0.45, detect: 130, cone: 0.0, build: 0.5, strafe: 0.75, heal: 0.9, loot: 1, think: 0.2 },
  elite: { name: 'Really Good', aggro: 0.7, acc: 0.9, react: 0.25, detect: 160, cone: -0.1, build: 0.8, strafe: 0.9, heal: 1, loot: 1, think: 0.15 },
  hale: { name: 'Commander Hale', aggro: 1, acc: 0.65, react: 0.45, detect: 130, cone: -0.2, build: 0, strafe: 0.6, heal: 0, loot: 0, think: 0.2 },
  ragnar: { name: 'Ragnar', aggro: 1, acc: 0.8, react: 0.35, detect: 120, cone: -0.2, build: 0, strafe: 0.3, heal: 0, loot: 0, think: 0.18 },
  morrow: { name: 'Morrow', aggro: 1, acc: 0.7, react: 0.5, detect: 140, cone: -0.2, build: 0, strafe: 0.5, heal: 0, loot: 0, think: 0.2 },
  vexa: { name: 'Vexa', aggro: 1, acc: 0.6, react: 0.45, detect: 120, cone: -0.2, build: 0, strafe: 0.9, heal: 0, loot: 0, think: 0.2 },
  voltar: { name: 'Voltar', aggro: 1, acc: 0.65, react: 0.7, detect: 150, cone: -0.2, build: 0, strafe: 0.65, heal: 0, loot: 0, think: 0.2 },
  boss: { name: 'Boss', aggro: 1, acc: 0.75, react: 0.3, detect: 150, cone: -0.2, build: 0, strafe: 0.6, heal: 0, loot: 0, think: 0.18 },
};
const BOT_NAMES = ['Kestrel', 'Rook', 'Juniper', 'Talon', 'Mesa', 'Quill', 'Harbor', 'Cinder', 'Vesper', 'Sable', 'Orbit', 'Fable', 'Gravel', 'Nimbus', 'Pike', 'Lark', 'Rivet', 'Thistle', 'Comet', 'Drift', 'Ember', 'Flint', 'Glacier', 'Haze', 'Indigo', 'Jolt', 'Koda', 'Lumen', 'Moss', 'Nova', 'Onyx', 'Pebble', 'Quasar', 'Ridge', 'Spruce', 'Tundra', 'Umber', 'Vale', 'Wren', 'Yarrow', 'Zephyr', 'Atlas', 'Birch', 'Cobalt', 'Dune', 'Echo', 'Fern', 'Gust', 'Hollow', 'Ion', 'Jasper', 'Kite', 'Lotus', 'Marrow', 'Nettle', 'Opal', 'Prism', 'Quartz', 'Rune', 'Slate', 'Topaz', 'Ursa', 'Vortex', 'Willow'];

// ---------------------------------------------------------------------------
// COSMETICS
// Outfit fields: skin, top, topType, accent, pants, pantsType, shoes, shoeType,
// hair, hairStyle + optional extras (gloves, glasses, chain, hat, socks, glow…)
// ---------------------------------------------------------------------------
function O(skin, top, topType, accent, pants, pantsType, shoes, shoeType, hair, hairStyle, x = {}) {
  return Object.assign({ skin, top, topType, accent, pants, pantsType, shoes, shoeType, hair, hairStyle }, x);
}
const SK = { a: 0xf1c7a3, b: 0xd9a47c, c: 0xb57a53, d: 0x8d5a3b, e: 0x5e3a26, f: 0x3f2618 };
const SKINS = [
  // id, name, rarity, source, outfit, set
  ['recruit', 'Frontier Recruit', 'common', 'default', O(SK.b, 0x4f6b52, 'jacket', 0xffb020, 0x2e3a44, 'pants', 0x2a2a2a, 'boot', 0x3a2a1c, 'fade', { hat: 'cap', hatCol: 0xffb020 })],
  ['scout', 'Ridge Scout', 'common', 'default', O(SK.d, 0x2f5a7a, 'tee', 0x2ee6c5, 0x3c3c44, 'pants', 0xdddddd, 'sneaker', 0x111111, 'buzz')],
  // Spotlight Collection — original performer & athlete archetypes
  ['crooner', 'Velvet Vance', 'legendary', 'shop', O(SK.c, 0xd0202a, 'jacket', 0x111111, 0xd0202a, 'pants', 0x111111, 'dress', 0x161616, 'afro', { glasses: 0xe0b040, chain: 0xe8c25a, gloves: 0x111111 }), 'spotlight'],
  ['novaspark', 'Nova Spark', 'legendary', 'shop', O(SK.a, 0x9a4ad8, 'bodysuit', 0xd8a8ff, 0x9a4ad8, 'shorts', 0xb070e8, 'kneeboot', 0xe8c060, 'ponytail', { glasses: 0xd8a040, sparkle: true }), 'spotlight'],
  ['midnight', 'Midnight Strut', 'epic', 'shop', O(SK.b, 0xc0202a, 'band', 0xe8c25a, 0x111111, 'cargo', 0x111111, 'boot', 0x111111, 'curls', { glasses: 0x111111, gloves: 0x1a1a1a, chain: 0xc8ccd0 }), 'spotlight'],
  ['empress', 'Empress Aurel', 'legendary', 'shop', O(SK.c, 0x161616, 'bodysuit', 0xe8b84a, 0x161616, 'bare', 0x161616, 'kneeboot', 0xc8902a, 'long', { sparkle: true, gloves: 0x1a1a1a, chain: 0xe8b84a }), 'spotlight'],
  ['blazekick', 'Blaze Kicker', 'rare', 'shop', O(SK.c, 0xc81e2a, 'jersey', 0x1f7a3a, 0x1f7a3a, 'shorts', 0x111111, 'sneaker', 0x1a1a1a, 'fade', { socks: 0xc81e2a, gloves: 0x1f7a3a }), 'spotlight'],
  ['dribble', 'Dribble Vale', 'rare', 'shop', O(SK.b, 0xffffff, 'stripes', 0x7ac0ee, 0x141a2a, 'shorts', 0x222222, 'sneaker', 0x6b4a2e, 'short', { socks: 0xffffff }), 'spotlight'],
  ['skyhook', 'Skyhook Sully', 'epic', 'shop', O(SK.e, 0xc81e2a, 'tank', 0xffffff, 0xc81e2a, 'shorts', 0xc81e2a, 'sneaker', 0x111111, 'bald', { socks: 0xffffff, gloves: 0xc81e2a }), 'spotlight'],
  ['acequeen', 'Ace Royale', 'epic', 'shop', O(SK.e, 0x161616, 'dress', 0x2a2a2a, 0x161616, 'skirt', 0xf4f4f4, 'sneaker', 0x1a1a1a, 'ponytail', { band: 0x161616, socks: 0xf4f4f4, gloves: 0x161616 }), 'spotlight'],
  ['statichex', 'Static Hex', 'rare', 'shop', O(SK.d, 0x161616, 'hoodie', 0x2a2a2a, 0x161616, 'cargo', 0x1a1a1a, 'sneaker', 0xe8c050, 'dreads', { tips: 0x161616, chain: 0xcfd6dc, gloves: 0x161616 }), 'spotlight'],
  ['cometdrip', 'Comet Drip', 'rare', 'shop', O(SK.c, 0x161616, 'tee', 0x8a4ad8, 0x5a2a8a, 'cargo', 0x111111, 'boot', 0x3a2410, 'locs', { chain: 0xcfd6dc, gloves: 0x161616 }), 'spotlight'],
  ['luckyhare', 'Lucky Hare', 'epic', 'shop', O(SK.b, 0x161616, 'bomber', 0x6a4a2a, 0x161616, 'cargo', 0xf4f4f4, 'sneaker', 0x111111, 'fade', { glasses: 0x111111, chain: 0xcfd6dc, gloves: 0x161616 }), 'spotlight'],
  ['sugarcomet', 'Sugar Comet', 'legendary', 'shop', O(SK.a, 0x8ec4f0, 'dress', 0xffffff, 0x8ec4f0, 'skirt', 0xffffff, 'kneeboot', 0xf0d890, 'long', { sparkle: true, gloves: 0xf4f4f4 }), 'spotlight'],
  // Military
  ['recon', 'Recon Operator', 'rare', 'shop', O(SK.c, 0x5b6b45, 'armor', 0x3a432c, 0x4a5638, 'cargo', 0x2a241c, 'boot', 0x111111, 'buzz', { hat: 'helmet', hatCol: 0x4a5638, gloves: 0x222222, glasses: 0x111111 })],
  ['arctic', 'Arctic Specialist', 'rare', 'shop', O(SK.a, 0xe8eef2, 'armor', 0x9fb4c4, 0xd8e2ea, 'cargo', 0x6f7f8c, 'boot', 0x3a2a1c, 'short', { hat: 'beanie', hatCol: 0xb4c6d6, gloves: 0x9fb4c4 })],
  ['desert', 'Desert Ranger', 'uncommon', 'shop', O(SK.d, 0xc9a46a, 'armor', 0x8c6b3a, 0xb08a52, 'cargo', 0x6b4a2a, 'boot', 0x111111, 'buzz', { hat: 'wrap', hatCol: 0xd8c09a, glasses: 0x222222 })],
  ['explorer', 'Armored Explorer', 'epic', 'shop', O(SK.b, 0x3f4a56, 'armor', 0xffb020, 0x2e353d, 'cargo', 0x1d1d1d, 'boot', 0x5a3a22, 'short', { hat: 'helmet', hatCol: 0x3f4a56, gloves: 0xffb020, back: 'pack' })],
  // Futuristic
  ['neon', 'Neon Circuit', 'epic', 'shop', O(SK.b, 0x15151f, 'armor', 0x00f0d0, 0x15151f, 'pants', 0x15151f, 'boot', 0x00f0d0, 'spiky', { glow: 0x00f0d0, glasses: 0x00f0d0 })],
  ['voyager', 'Void Voyager', 'legendary', 'shop', O(SK.c, 0xe6e9ef, 'armor', 0x5a7bff, 0xe6e9ef, 'pants', 0xbfc6d0, 'boot', 0x222222, 'bald', { hat: 'spacehelm', hatCol: 0xe6e9ef, glow: 0x5a7bff })],
  ['labspec', 'Lab Specialist', 'uncommon', 'shop', O(SK.a, 0xf6f6f6, 'coat', 0x2ee6c5, 0x2f3b4a, 'pants', 0x111111, 'sneaker', 0x8a5a2a, 'bun', { glasses: 0x2ee6c5 })],
  // Fantasy
  ['knight', 'Iron Knight', 'epic', 'shop', O(SK.b, 0x9aa3ad, 'armor', 0xc23a3a, 0x7a838c, 'pants', 0x6a737c, 'boot', 0x3a2a1c, 'short', { hat: 'knighthelm', hatCol: 0x9aa3ad, gloves: 0x7a838c, back: 'cape', backCol: 0xc23a3a })],
  ['guardian', 'Ancient Guardian', 'legendary', 'shop', O(SK.d, 0x3c5a4a, 'armor', 0xe0b84a, 0x2e463a, 'pants', 0xe0b84a, 'boot', 0x111111, 'long', { glow: 0xe0b84a, gloves: 0xe0b84a })],
  // Casual
  ['traveler', 'Weekend Traveler', 'common', 'shop', O(SK.c, 0xe85a4a, 'tee', 0xffffff, 0x4a6a9a, 'pants', 0xffffff, 'sneaker', 0x3a2414, 'short', { hat: 'cap', hatCol: 0x4a6a9a, back: 'pack' })],
  ['skater', 'Kickflip Kai', 'uncommon', 'shop', O(SK.b, 0x2a2a2a, 'hoodie', 0xffd24a, 0x7a8a9a, 'shorts', 0x111111, 'sneaker', 0x1a1a1a, 'fade', { hat: 'beanie', hatCol: 0xffd24a, socks: 0xffffff })],
  // Humorous
  ['taco', 'Taco Titan', 'epic', 'shop', O(0xf3c34a, 0xf3c34a, 'mascot', 0x5fc24a, 0xf3c34a, 'bare', 0x6a4a2a, 'boot', 0xc0392b, 'bald', { hat: 'taco', hatCol: 0xf3c34a })],
  ['moose', 'Mascot Moose', 'rare', 'shop', O(0x7a5236, 0x2a5aa8, 'jersey', 0xffffff, 0x2a5aa8, 'shorts', 0x5a3a22, 'boot', 0x5a3a22, 'bald', { hat: 'antlers', hatCol: 0xc8a070, socks: 0xffffff })],
  // Halloween (event)
  ['lanternwarden', 'Lantern Warden', 'epic', 'event:halloween', O(SK.b, 0x2a2232, 'coat', 0xff8c1a, 0x1a1620, 'pants', 0x1a1a1a, 'boot', 0x111111, 'short', { hat: 'tophat', hatCol: 0x1a1620, back: 'lantern' })],
  ['patchwork', 'Patchwork Phantom', 'rare', 'event:halloween', O(0xb8c8b0, 0x5a4a6a, 'tee', 0xff8c1a, 0x3a3a4a, 'pants', 0x222222, 'boot', 0x2a2a2a, 'spiky')],
  ['moonlit', 'Moonlit Wanderer', 'rare', 'event:halloween', O(SK.a, 0x3a4a8a, 'coat', 0xcfd8ff, 0x22284a, 'pants', 0x111111, 'boot', 0xdfe6ff, 'long', { glow: 0xcfd8ff })],
  ['hollowknight', 'Hollow Knight', 'legendary', 'event:halloween', O(0x222222, 0x2a2a30, 'armor', 0xff8c1a, 0x1a1a1f, 'pants', 0x111111, 'boot', 0x111111, 'bald', { hat: 'pumpkin', hatCol: 0xff8c1a, glow: 0xff8c1a, back: 'cape', backCol: 0x1a1a1f })],
  ['gravex', 'Graveyard Explorer', 'uncommon', 'event:halloween', O(SK.c, 0x4a5a3a, 'jacket', 0xa0a080, 0x3a3a2a, 'cargo', 0x2a2a1a, 'boot', 0x2a1a10, 'short', { hat: 'cap', hatCol: 0x3a3a2a })],
  ['specguard', 'Spectral Guardian', 'legendary', 'event:halloween', O(0xc8b8ff, 0x6a3dbf, 'armor', 0xe0d0ff, 0x4a2a8a, 'pants', 0x2a1a4a, 'boot', 0xe0d0ff, 'long', { glow: 0xb08aff })],
  ['pumpkinmon', 'Pumpkin Monarch', 'epic', 'event:halloween', O(SK.b, 0xff8c1a, 'coat', 0x2a7a2a, 0x2a1a10, 'pants', 0x111111, 'boot', 0x2a7a2a, 'bald', { hat: 'pumpkin', hatCol: 0xff8c1a, back: 'cape', backCol: 0x5a1a8a })],
  ['midcreature', 'Midnight Creature', 'rare', 'event:halloween', O(0x5a4a5a, 0x3a2a3a, 'mascot', 0x9a7aff, 0x3a2a3a, 'bare', 0x2a1a2a, 'boot', 0x2a1a2a, 'bald', { hat: 'ears', hatCol: 0x3a2a3a, glasses: 0xffd24a })],
  // Christmas (event)
  ['auroravan', 'Aurora Vanguard', 'legendary', 'event:christmas', O(SK.b, 0x1a4a6a, 'armor', 0x7fffd4, 0x123a52, 'pants', 0xdff6ff, 'boot', 0xffffff, 'long', { glow: 0x7fffd4 })],
  ['snowglobe', 'Snowglobe Explorer', 'rare', 'event:christmas', O(SK.a, 0xd8e8f8, 'coat', 0xc23a3a, 0x4a6a8a, 'pants', 0x3a2a1c, 'boot', 0xc8a070, 'short', { hat: 'beanie', hatCol: 0xc23a3a, back: 'globe' })],
  ['frostguard', 'Frostline Guardian', 'epic', 'event:christmas', O(SK.c, 0x8fd8ff, 'armor', 0xffffff, 0x5a9ac8, 'pants', 0xffffff, 'boot', 0xffffff, 'buzz', { hat: 'helmet', hatCol: 0xdff6ff })],
  ['winterfox', 'Winter Fox', 'rare', 'event:christmas', O(0xf6f6f6, 0xf6f6f6, 'mascot', 0xff8c3a, 0xe6e6e6, 'bare', 0x2a2a2a, 'boot', 0xffffff, 'bald', { hat: 'ears', hatCol: 0xff8c3a })],
  ['northpilot', 'Northstar Pilot', 'epic', 'event:christmas', O(SK.b, 0x6a4a2a, 'bomber', 0xffd24a, 0x3a2a1c, 'pants', 0x2a1a10, 'boot', 0x8a5a2a, 'short', { hat: 'aviator', hatCol: 0x6a4a2a, glasses: 0x9fd7ff })],
  ['toymaker', 'Toymaker Titan', 'legendary', 'event:christmas', O(SK.a, 0xc23a3a, 'coat', 0xffffff, 0xc23a3a, 'pants', 0x111111, 'boot', 0xf6f6f6, 'beard', { hat: 'santa', hatCol: 0xc23a3a, back: 'gift' })],
  ['glacierknight', 'Glacier Knight', 'epic', 'event:christmas', O(SK.b, 0xbfe6ff, 'armor', 0x5ab4ff, 0x8fbfdf, 'pants', 0x5ab4ff, 'boot', 0x1a1a1a, 'short', { hat: 'knighthelm', hatCol: 0xbfe6ff, glow: 0x9ff3ff })],
  ['polar', 'Polar Expeditioner', 'uncommon', 'event:christmas', O(SK.c, 0xff6a3a, 'coat', 0xffffff, 0x2a3a4a, 'cargo', 0x2a2a2a, 'boot', 0x2a1a10, 'short', { hat: 'hood', hatCol: 0xff6a3a, back: 'pack' })],
  // Independence: 1776 (stylised historical figures — public-domain history)
  ['washington', 'General of the Continentals', 'legendary', 'event:independence', O(SK.a, 0x1f3a7a, 'coat', 0xe8c25a, 0xe8dcc0, 'pants', 0x111111, 'kneeboot', 0xf4f4f4, 'wig', { hat: 'tricorn', hatCol: 0x1a1a1a })],
  ['franklin', 'The Printer-Inventor', 'epic', 'event:independence', O(SK.a, 0x6a4a2a, 'coat', 0xd8c8a0, 0x5a3a22, 'pants', 0x3a2a1c, 'dress', 0xd8d8d8, 'long', { glasses: 0xd8c8a0 })],
  ['jefferson', 'The Declaration Author', 'epic', 'event:independence', O(SK.a, 0x7a2a2a, 'coat', 0xe8dcc0, 0xe8dcc0, 'pants', 0x2a1a10, 'dress', 0xc87a4a, 'wig')],
  ['adams', 'The Diplomat of Braintree', 'rare', 'event:independence', O(SK.a, 0x3a3a3a, 'coat', 0xe8dcc0, 0x3a3a3a, 'pants', 0x111111, 'dress', 0xe8e8e8, 'wig')],
  ['hamilton', 'The Treasury Founder', 'epic', 'event:independence', O(SK.a, 0x2a5a3a, 'coat', 0xe8c25a, 0xe8dcc0, 'pants', 0x111111, 'kneeboot', 0xc87a4a, 'wig')],
  ['madison', 'The Constitution Drafter', 'rare', 'event:independence', O(SK.a, 0x1a1a1a, 'coat', 0xe8dcc0, 0x1a1a1a, 'pants', 0x111111, 'dress', 0xe0e0e0, 'wig')],
  // Outbreak Pass
  ['quarantine', 'Quarantine Ranger', 'rare', 'pass:outbreak', O(SK.c, 0xffd200, 'armor', 0x111111, 0xffd200, 'pants', 0x111111, 'boot', 0x111111, 'bald', { hat: 'gasmask', hatCol: 0x222222, gloves: 0x111111 })],
  ['biobruiser', 'Biohazard Bruiser', 'epic', 'pass:outbreak', O(SK.d, 0x3a6a2a, 'armor', 0x9cff3a, 0x2a3a1a, 'cargo', 0x111111, 'boot', 0x111111, 'fade', { glow: 0x9cff3a, gloves: 0x9cff3a })],
  ['patientzero', 'Patient Zero', 'epic', 'pass:outbreak', O(SK.a, 0xf6f6f6, 'coat', 0xff3a5a, 0x2a2a2a, 'pants', 0x111111, 'sneaker', 0x1a1a1a, 'spiky', { glasses: 0xff3a5a })],
  ['outbreakprime', 'Outbreak Prime', 'legendary', 'pass:outbreak', O(SK.c, 0x111a14, 'armor', 0x9cff3a, 0x0e140f, 'pants', 0x9cff3a, 'boot', 0xd0ff9a, 'spiky', { glow: 0x9cff3a, back: 'wings', backCol: 0x9cff3a, glasses: 0x9cff3a })],
  // Elemental Pass
  ['embervan', 'Ember Vanguard', 'epic', 'pass:elemental', O(SK.c, 0x3a1a10, 'armor', 0xff6a1a, 0x2a1a10, 'pants', 0x111111, 'boot', 0x1a1a1a, 'spiky', { glow: 0xff6a1a })],
  ['stoneheart', 'Stoneheart', 'epic', 'pass:elemental', O(SK.d, 0x5a5a4a, 'armor', 0x7fd65a, 0x4a4a3a, 'pants', 0x2a2a1a, 'boot', 0x2a2a1a, 'bald', { glow: 0x7fd65a, gloves: 0x6a6a5a })],
  ['galeborn', 'Galeborn', 'epic', 'pass:elemental', O(SK.a, 0xe8f6ff, 'coat', 0x8fdfff, 0xbfe6f6, 'pants', 0xffffff, 'boot', 0xdff6ff, 'ponytail', { glow: 0xbff6ff })],
  ['tidecaller', 'Tidecaller', 'epic', 'pass:elemental', O(SK.b, 0x1a4a7a, 'armor', 0x2fa8ff, 0x123a5a, 'pants', 0x2fa8ff, 'boot', 0x1a8a9a, 'braids', { glow: 0x2fa8ff })],
  ['wraithweaver', 'Wraithweaver', 'legendary', 'pass:elemental', O(0xd0c8ff, 0x2a1a4a, 'coat', 0x9b4dff, 0x1a1030, 'pants', 0x111111, 'boot', 0xf0f0ff, 'long', { glow: 0x9b4dff, back: 'cape', backCol: 0x2a1a4a })],
  ['aurorasent', 'Aurora Sentinel', 'legendary', 'pass:elemental', O(SK.c, 0x0f2a3a, 'armor', 0x9ff3ff, 0x0a1e2a, 'pants', 0x9ff3ff, 'boot', 0xffffff, 'short', { glow: 0x9ff3ff, hat: 'crown', hatCol: 0x9ff3ff })],
  ['magmamonarch', 'Magma Monarch', 'legendary', 'pass:elemental', O(0x3a2a2a, 0x1a0a0a, 'armor', 0xff3a1a, 0x1a0a0a, 'pants', 0xff3a1a, 'boot', 0xff8a3a, 'spiky', { glow: 0xff3a1a, hat: 'crown', hatCol: 0xff8a3a })],
  ['zeyro', 'Zeyro, the Last Windkeeper', 'legendary', 'pass:elemental', O(SK.b, 0x1a8a8a, 'coat', 0xe8f6f6, 0xe8f6f6, 'pants', 0x1a5a5a, 'boot', 0x2a2a2a, 'windswept', { mark: 0x9ff3ff, back: 'wings', backCol: 0xcfeff2, gloves: 0xbfc6cc, glow: 0xbff6ff })],
  ['maelstromq', 'Maelstrom Queen', 'legendary', 'pass:elemental', O(SK.e, 0x0a3a5a, 'dress', 0x2fe0ff, 0x0a3a5a, 'skirt', 0x2fe0ff, 'kneeboot', 0xe8f6ff, 'curls', { glow: 0x2fe0ff, hat: 'crown', hatCol: 0x2fe0ff })],
  // a living display mannequin (smooth, faceless) in an open black sequin jacket with white sleeve bands, white crew-neck tee, black trousers, belt and polished shoes
  ['moonwalker', 'The Moonwalker', 'mythic', 'pass:elemental', O(0xdcdcd8, 0x0a0a0c, 'jacket', 0xf4f4f2, 0x0b0b0d, 'pants', 0x060606, 'dress', 0x000000, 'bald', { mannequin: true, sequin: true, openFront: true, silverBuckle: true, hat: 'fedora', hatCol: 0x121212, armband: 0xeeeeee, socks: 0x0a0a0a, body: 'mlean' })],
  // Vault
  ['founder', "Founder's Vanguard", 'legendary', 'vault', O(SK.c, 0x2a3a4a, 'armor', 0xffb020, 0x1a2a3a, 'pants', 0xffb020, 'boot', 0x111111, 'short', { glow: 0xffb020, back: 'crest', backCol: 0xffb020 })],
  ['champion', 'Breakpoint Champion', 'mythic', 'vault', O(SK.d, 0xf6f6f6, 'armor', 0xffe04a, 0xd8d8d8, 'pants', 0xffe04a, 'boot', 0xffe04a, 'fade', { glow: 0xffe04a, hat: 'crown', hatCol: 0xffe04a, back: 'cape', backCol: 0xffe04a })],
];
const COSMETICS = {}; // id -> item
function addItem(it) { COSMETICS[it.id] = it; return it; }
for (const [id, name, rarity, src, outfit, set] of SKINS) addItem({ id, type: 'skin', name, rarity, src, outfit, set });

// Back accessories, gliders, wraps, emotes, sprays, banners
const BACKS = [['b_pack', 'Field Pack', 'common', 'pack', 0x6a5a3a], ['b_cape', 'Drifter Cape', 'uncommon', 'cape', 0x8a2a2a], ['b_jet', 'Thruster Pack', 'epic', 'jet', 0x9aa3ad], ['b_quiver', 'Hunter Quiver', 'rare', 'quiver', 0x6a4a2a], ['b_orb', 'Ember Orb', 'epic', 'orb', 0xff6a1a], ['b_crest', 'Breakpoint Crest', 'rare', 'crest', 0x2ee6c5]];
const GLIDERS = [['g_wing', 'Frontier Wing', 'common', 'wing', 0xffb020], ['g_sail', 'Sky Sail', 'uncommon', 'sail', 0x2ee6c5], ['g_kite', 'Storm Kite', 'rare', 'kite', 0x4da3ff], ['g_delta', 'Delta Strike', 'epic', 'wing', 0xff4d5e]];
const WRAPS = [['w_none', 'Factory Finish', 'common', null, 0], ['w_carbon', 'Carbon', 'uncommon', 0x222428, 0], ['w_gold', 'Gilded', 'legendary', 0xe8c25a, 0.15], ['w_teal', 'Tidewater', 'rare', 0x2ee6c5, 0.25], ['w_crimson', 'Crimson', 'rare', 0xc23a3a, 0], ['w_neon', 'Neon Pulse', 'epic', 0xff3af0, 0.6]];
const EMOTES = [['e_wave', 'Hello There', 'common', 'wave'], ['e_bounce', 'Bounce Back', 'uncommon', 'bounce'], ['e_flex', 'Big Flex', 'rare', 'flex'], ['e_spin', 'Whirlwind', 'epic', 'spin'], ['e_salute', 'Frontier Salute', 'common', 'salute'], ['e_jacks', 'Jumping Jacks', 'uncommon', 'jacks'], ['e_groove', 'Side Groove', 'rare', 'groove'], ['e_laugh', 'Belly Laugh', 'common', 'laugh'], ['e_sit', 'Take a Seat', 'uncommon', 'sit'], ['e_robot', 'Servo Shuffle', 'epic', 'robot']];
const SPRAYS = [['s_gg', 'GG', 'common', '🤝', 0x2ee6c5], ['s_crown', 'Crowned', 'uncommon', '👑', 0xffb020], ['s_bolt', 'Charged', 'rare', '⚡', 0xffd24a], ['s_skull', 'Wipeout', 'rare', '💀', 0xdddddd], ['s_heart', 'Much Love', 'common', '💖', 0xff6ab4]];
const BANNERS = [['ban_default', 'Frontier', 'common', '⛰️', '#24384a', '#0f1a24'], ['ban_storm', 'Stormchaser', 'uncommon', '🌩️', '#3b2a6a', '#140f24'], ['ban_flame', 'Firebrand', 'rare', '🔥', '#7a2a10', '#240f08']];
for (const [id, name, rarity, kind, col] of BACKS) addItem({ id, type: 'back', name, rarity, src: id === 'b_pack' ? 'default' : 'shop', kind, col });
for (const [id, name, rarity, kind, col] of GLIDERS) addItem({ id, type: 'glider', name, rarity, src: id === 'g_wing' ? 'default' : 'shop', kind, col });
for (const [id, name, rarity, col, glow] of WRAPS) addItem({ id, type: 'wrap', name, rarity, src: id === 'w_none' ? 'default' : 'shop', col, glow });
for (const [id, name, rarity, anim] of EMOTES) addItem({ id, type: 'emote', name, rarity, src: ['e_wave', 'e_salute', 'e_laugh'].includes(id) ? 'default' : 'shop', anim });
for (const [id, name, rarity, icon, col] of SPRAYS) addItem({ id, type: 'spray', name, rarity, src: id === 's_gg' ? 'default' : 'shop', icon, col });
for (const [id, name, rarity, icon, c1, c2] of BANNERS) addItem({ id, type: 'banner', name, rarity, src: id === 'ban_default' ? 'default' : 'shop', icon, c1, c2 });
// event cosmetics
[['b_hauntpack', 'Haunted Backpack', 'rare', 'back', { kind: 'pack', col: 0x3a2a4a, glow: 0x9b4dff }],
 ['b_minipump', 'Mini Pumpkin Companion', 'epic', 'back', { kind: 'pumpkin', col: 0xff8c1a }],
 ['b_lantern', 'Floating Lantern', 'rare', 'back', { kind: 'lantern', col: 0xff8c1a }],
 ['g_bat', 'Batwing Glider', 'epic', 'glider', { kind: 'bat', col: 0x2a1a3a }],
 ['w_pumpkin', 'Pumpkin Finish', 'rare', 'wrap', { col: 0xff8c1a, glow: 0.4 }],
 ['w_ghost', 'Ghostly Finish', 'epic', 'wrap', { col: 0xb08aff, glow: 0.6 }],
 ['e_haunt', 'Haunting Hover', 'epic', 'emote', { anim: 'hover' }],
].forEach(([id, name, rarity, type, x]) => addItem(Object.assign({ id, name, rarity, type, src: 'event:halloween' }, x)));
[['b_globe', 'Snow Globe Pack', 'rare', 'back', { kind: 'globe', col: 0xbfe6ff }],
 ['b_gift', 'Gift Backpack', 'uncommon', 'back', { kind: 'gift', col: 0xc23a3a }],
 ['g_snowflake', 'Snowflake Glider', 'epic', 'glider', { kind: 'snowflake', col: 0xdff6ff }],
 ['g_sleigh', 'Sleigh Glider', 'legendary', 'glider', { kind: 'sleigh', col: 0xc23a3a }],
 ['w_frost', 'Frostbite Finish', 'rare', 'wrap', { col: 0x9ff3ff, glow: 0.4 }],
 ['e_snowman', 'Build a Snowman', 'epic', 'emote', { anim: 'snowman' }],
].forEach(([id, name, rarity, type, x]) => addItem(Object.assign({ id, name, rarity, type, src: 'event:christmas' }, x)));
[['b_colonial', 'Colonial Satchel', 'rare', 'back', { kind: 'pack', col: 0x7a5a3a }],
 ['g_liberty', 'Independence Glider', 'epic', 'glider', { kind: 'sail', col: 0xc23a3a }],
 ['w_flag', 'Stars & Stripes Finish', 'rare', 'wrap', { col: 0x1f3a7a, glow: 0.1 }],
 ['e_firework', 'Fireworks Show', 'epic', 'emote', { anim: 'firework' }],
].forEach(([id, name, rarity, type, x]) => addItem(Object.assign({ id, name, rarity, type, src: 'event:independence' }, x)));
// vault extras
addItem({ id: 'ban_founder', type: 'banner', name: 'Founder', rarity: 'legendary', src: 'vault', icon: '🛡️', c1: '#7a5a10', c2: '#241a08' });
addItem({ id: 'ban_first', type: 'banner', name: 'First Victory', rarity: 'epic', src: 'vault', icon: '🏆', c1: '#5a4a10', c2: '#1a1408' });
addItem({ id: 'g_founder', type: 'glider', name: "Founder's Wing", rarity: 'legendary', src: 'vault', kind: 'wing', col: 0xffb020 });
addItem({ id: 'e_champ', type: 'emote', name: 'Champion Pose', rarity: 'mythic', src: 'vault', anim: 'flex' });

const VAULT = [
  { id: 'founder', how: 'Granted to everyone who played the first build of Outlands: Breakpoint.', grant: 'firstLaunch', exclusive: 'Permanently exclusive', date: '2026-11' },
  { id: 'ban_founder', how: 'Granted with the Founder pack on first launch.', grant: 'firstLaunch', exclusive: 'Permanently exclusive', date: '2026-11' },
  { id: 'g_founder', how: 'Granted with the Founder pack on first launch.', grant: 'firstLaunch', exclusive: 'Permanently exclusive', date: '2026-11' },
  { id: 'ban_first', how: 'Win your first Battle Royale match.', grant: 'wins1', exclusive: 'Earnable any time', date: '2026-11' },
  { id: 'champion', how: 'Win 10 Battle Royale matches.', grant: 'wins10', exclusive: 'Earnable any time', date: '2026-11' },
  { id: 'e_champ', how: 'Reach 100 career eliminations.', grant: 'elims100', exclusive: 'Earnable any time', date: '2026-11' },
];

// Pass reward generation: every tier has a real item.
const PASS_ADJ = { outbreak: ['Toxic', 'Hazard', 'Quarantine', 'Viral', 'Containment', 'Spore', 'Biolume', 'Contagion'], elemental: ['Ember', 'Magma', 'Cinder', 'Stone', 'Granite', 'Moss', 'Gale', 'Zephyr', 'Cloud', 'Tide', 'Coral', 'Abyss', 'Wraith', 'Phantom', 'Aurora', 'Frost', 'Prism', 'Tempest'] };
const ELEM_COL = { Ember: 0xff6a1a, Magma: 0xff3a1a, Cinder: 0xc8502a, Stone: 0x8a8a7a, Granite: 0x6a6a6a, Moss: 0x7fd65a, Gale: 0xbff6ff, Zephyr: 0x9fe8ff, Cloud: 0xe8f0f6, Tide: 0x2fa8ff, Coral: 0xff7f6a, Abyss: 0x1a3a6a, Wraith: 0x9b4dff, Phantom: 0x6a3dbf, Aurora: 0x9ff3ff, Frost: 0xbfe6ff, Prism: 0xff3af0, Tempest: 0x5a7bff, Toxic: 0x9cff3a, Hazard: 0xffd200, Quarantine: 0xff3a5a, Viral: 0x3aff9c, Containment: 0x2ee6c5, Spore: 0xb0ff6a, Biolume: 0x3af0ff, Contagion: 0xc0ff3a };
const ANIMS = ['wave', 'bounce', 'flex', 'spin', 'salute', 'jacks', 'groove', 'laugh', 'sit', 'robot', 'hover'];
const SPRAY_ICONS = ['☣️', '⚠️', '🧪', '🦠', '🔥', '🪨', '🌪️', '🌊', '👻', '❄️', '⚡', '🌋', '💎', '🌀', '☄️', '🌙'];
const BANNER_ICONS = ['☣️', '🔥', '⛰️', '🌪️', '🌊', '👻', '❄️', '💠', '🜂', '🜃', '🜁', '🜄'];
function buildPass(passId) {
  const cfg = CONFIG.passes[passId], tiers = [], rng = mulberry32(hashStr(passId));
  const skins = SKINS.filter(s => s[3] === 'pass:' + passId).map(s => s[0]);
  const skinTiers = passId === 'outbreak' ? { 6: skins[0], 13: skins[2], 20: skins[3], 17: skins[1] } :
    { 26: 'embervan', 50: 'stoneheart', 76: 'galeborn', 100: 'tidecaller', 126: 'wraithweaver', 150: 'aurorasent', 170: 'magmamonarch', 185: 'zeyro', 195: 'maelstromq', 200: 'moonwalker' };
  const adj = PASS_ADJ[passId];
  for (let t = 1; t <= cfg.tiers; t++) {
    let id;
    if (skinTiers[t]) id = skinTiers[t];
    else {
      const a = adj[Math.floor(rng() * adj.length)], col = ELEM_COL[a] || 0xffffff;
      const kinds = passId === 'elemental' && t > 150 ? ['glider', 'back', 'wrap', 'emote'] : passId === 'elemental' && t <= 25 ? ['emote', 'spray', 'banner', 'spray'] : ['emote', 'spray', 'banner', 'wrap', 'back', 'glider', 'credits'];
      const kind = kinds[Math.floor(rng() * kinds.length)];
      const rar = t > cfg.tiers * 0.75 ? (rng() < 0.5 ? 'legendary' : 'epic') : t > cfg.tiers * 0.4 ? (rng() < 0.5 ? 'epic' : 'rare') : (rng() < 0.5 ? 'rare' : 'uncommon');
      id = `${passId}_${t}`;
      const base = { id, rarity: rar, src: 'pass:' + passId };
      if (kind === 'emote') addItem(Object.assign(base, { type: 'emote', name: `${a} ${pick(['Shuffle', 'Groove', 'Stomp', 'Pose', 'Bounce', 'Strut', 'Twirl'])}`, anim: ANIMS[Math.floor(rng() * ANIMS.length)] }));
      else if (kind === 'spray') addItem(Object.assign(base, { type: 'spray', name: `${a} Tag`, icon: SPRAY_ICONS[Math.floor(rng() * SPRAY_ICONS.length)], col }));
      else if (kind === 'banner') addItem(Object.assign(base, { type: 'banner', name: `${a} Standard`, icon: BANNER_ICONS[Math.floor(rng() * BANNER_ICONS.length)], c1: '#' + new THREE.Color(col).multiplyScalar(0.5).getHexString(), c2: '#0d1118' }));
      else if (kind === 'wrap') addItem(Object.assign(base, { type: 'wrap', name: `${a} Finish`, col, glow: rng() * 0.6 }));
      else if (kind === 'back') addItem(Object.assign(base, { type: 'back', name: `${a} ${pick(['Pack', 'Mantle', 'Core', 'Relic'])}`, kind: pick(['pack', 'orb', 'cape', 'crest', 'jet', 'wings']), col }));
      else if (kind === 'glider') addItem(Object.assign(base, { type: 'glider', name: `${a} ${pick(['Glider', 'Wing', 'Kite', 'Sail'])}`, kind: pick(['wing', 'sail', 'kite']), col }));
      else addItem(Object.assign(base, { type: 'credits', name: `${t % 5 === 0 ? 300 : 150} Credits`, amount: t % 5 === 0 ? 300 : 150 }));
    }
    tiers.push({ tier: t, item: id });
  }
  return tiers;
}
const PASSES = { outbreak: { id: 'outbreak', name: 'The Outbreak Pass', tiers: buildPass('outbreak') }, elemental: { id: 'elemental', name: 'The Elemental Pass', tiers: buildPass('elemental') } };

function itemPrice(it) {
  const p = CONFIG.prices;
  if (it.type === 'skin') return it.rarity === 'legendary' || it.rarity === 'mythic' ? p.legendarySkin : it.rarity === 'epic' ? 2000 : it.rarity === 'rare' ? p.rareSkin : 1000;
  if (it.type === 'emote') return it.rarity === 'common' ? p.common : it.rarity === 'uncommon' ? 500 : it.rarity === 'rare' ? 750 : p.epic;
  if (it.type === 'wrap') return it.rarity === 'common' || it.rarity === 'uncommon' ? p.uncommon : it.rarity === 'rare' ? p.rare : 1000;
  if (it.type === 'back' || it.type === 'glider') return it.rarity === 'common' ? 250 : it.rarity === 'uncommon' ? p.uncommon : it.rarity === 'rare' ? 750 : 1200;
  return it.rarity === 'common' ? 200 : 400;
}
const TYPE_ICON = { skin: '🧍', back: '🎒', glider: '🪂', wrap: '🎨', emote: '💃', spray: '🖌️', banner: '🏳️', credits: '◈' };
const TYPE_NAME = { skin: 'Outfit', back: 'Back Bling', glider: 'Glider', wrap: 'Weapon Finish', emote: 'Emote', spray: 'Spray', banner: 'Banner', credits: 'Credits' };

// Challenges
const CHALLENGE_POOL = [
  { id: 'elims', text: 'Eliminate {n} opponents', stat: 'elims', n: [3, 5, 8] },
  { id: 'damage', text: 'Deal {n} damage to opponents', stat: 'damage', n: [500, 1000, 2000] },
  { id: 'chests', text: 'Open {n} supply chests', stat: 'chests', n: [5, 10, 15] },
  { id: 'build', text: 'Build {n} structures', stat: 'built', n: [20, 50, 100] },
  { id: 'harvest', text: 'Collect {n} building materials', stat: 'mats', n: [200, 500, 1000] },
  { id: 'survive', text: 'Survive {n} storm phases', stat: 'phases', n: [3, 6, 10] },
  { id: 'distance', text: 'Travel {n} metres on foot', stat: 'distance', n: [1500, 3000, 6000] },
  { id: 'top10', text: 'Finish in the top 10 {n} times', stat: 'top10', n: [1, 2, 3] },
  { id: 'artifact', text: 'Pick up an elemental artifact {n} times', stat: 'artifacts', n: [1, 2, 3] },
  { id: 'abilities', text: 'Use elemental abilities {n} times', stat: 'abilityUses', n: [5, 15, 30] },
  { id: 'destroy', text: 'Destroy {n} structures', stat: 'destroyed', n: [10, 25, 50] },
  { id: 'heal', text: 'Restore {n} health or shield', stat: 'healed', n: [100, 250, 500] },
];

// The Frontier — 24 named locations
const POIS = [
  { name: 'Meridian City', x: 0, z: 0, r: 108, theme: 'city' },
  { name: 'Rustwater Docks', x: -330, z: 250, r: 55, theme: 'docks', h: 2.5 },
  { name: 'Verdant Valley', x: -150, z: 185, r: 55, theme: 'farm' },
  { name: 'Ashen Peak', x: 300, z: -310, r: 45, theme: 'volcano', h: 52 },
  { name: 'Neon Harbor', x: 375, z: 235, r: 55, theme: 'neon', h: 3 },
  { name: 'Timberfall Forest', x: -255, z: -120, r: 60, theme: 'forest' },
  { name: 'Sunstone Desert', x: 155, z: 330, r: 55, theme: 'desert' },
  { name: 'Frostline Station', x: -120, z: -385, r: 50, theme: 'snow', h: 26 },
  { name: 'Grand Stadium', x: 190, z: 65, r: 50, theme: 'stadium' },
  { name: 'Hollowpoint Ruins', x: -385, z: -10, r: 50, theme: 'ruins' },
  { name: 'Skybreak Airport', x: 60, z: -235, r: 60, theme: 'airport' },
  { name: 'The Shattered Zone', x: -20, z: 310, r: 45, theme: 'shattered' },
  { name: 'Ironclad Airbase', x: 335, z: -65, r: 50, theme: 'airbase' },
  { name: 'Redwood Crossing', x: -185, z: 40, r: 45, theme: 'crossing' },
  { name: 'Copper Canyon', x: 265, z: 385, r: 40, theme: 'canyon' },
  { name: 'Glasswater Bay', x: -440, z: 150, r: 40, theme: 'bay', h: 3 },
  { name: 'Stormbreak Dam', x: -300, z: -285, r: 45, theme: 'dam' },
  { name: 'Grand Observatory', x: 100, z: -430, r: 35, theme: 'observatory', h: 30 },
  { name: 'Blackstone Quarry', x: 440, z: -190, r: 40, theme: 'quarry' },
  { name: 'Solstice Village', x: 70, z: 198, r: 40, theme: 'village' },
  { name: 'Rustfield Outpost', x: 225, z: -150, r: 35, theme: 'outpost' },
  { name: 'Coral Coast', x: 455, z: 90, r: 38, theme: 'coral', h: 2.5 },
  { name: "Warden's Keep", x: -205, z: 405, r: 42, theme: 'keep' },
  { name: 'Emberworks Foundry', x: -108, z: -186, r: 38, theme: 'foundry' },
  // the four outer islets (reach them by gliding, swimming or boat)
  { name: 'Gull Rock', x: -102, z: 582, r: 26, theme: 'islet', h: 3.2, fr: 46 },
  { name: 'Driftwood Key', x: -556, z: -198, r: 26, theme: 'islet', h: 3.2, fr: 46 },
  { name: 'Lantern Isle', x: 205, z: -556, r: 26, theme: 'islet', h: 3.6, fr: 46, lighthouse: true },
  { name: 'Sunset Atoll', x: 556, z: 205, r: 26, theme: 'islet', h: 3.2, fr: 46 },
  // ---- the outer lands (map expansion) ----
  { name: 'Glacier Pass', x: -132, z: -748, r: 45, theme: 'snow' },
  { name: 'Summit Lodge', x: 156, z: -886, r: 40, theme: 'village' },
  { name: 'Echo Grotto', x: -161, z: -911, r: 30, theme: 'grotto' },
  { name: 'Mirror Lake', x: 103, z: -735, r: 62, theme: 'lakeside' },
  { name: 'Magma Crater', x: 631, z: -458, r: 45, theme: 'lava' },
  { name: 'Cinder Hollow', x: 637, z: -367, r: 35, theme: 'outpost' },
  { name: 'Obsidian Forge', x: 366, z: -689, r: 38, theme: 'foundry' },
  { name: 'Meadowbrook', x: 753, z: -106, r: 42, theme: 'village' },
  { name: 'Windmill Fields', x: 861, z: 183, r: 45, theme: 'farm' },
  { name: 'Thunder Ridge', x: 954, z: 33, r: 35, theme: 'spire' },
  { name: 'Mirage Mesa', x: 605, z: 508, r: 50, theme: 'desert' },
  { name: 'Dustbowl Ranch', x: 506, z: 750, r: 40, theme: 'farm' },
  { name: 'Scorpion Canyon', x: 805, z: 465, r: 40, theme: 'canyon' },
  { name: 'Sandstone Vault', x: 384, z: 639, r: 28, theme: 'grotto' },
  { name: 'Palm Paradise', x: -99, z: 945, r: 45, theme: 'resort' },
  { name: 'Cascade Falls', x: 227, z: 793, r: 35, theme: 'falls' },
  { name: 'Emerald Temple', x: -555, z: 617, r: 45, theme: 'ruins' },
  { name: 'Sunken Vault', x: -747, z: 563, r: 28, theme: 'grotto' },
  { name: 'Canopy Village', x: -333, z: 683, r: 40, theme: 'stilts' },
  { name: 'Murkwater Bayou', x: -840, z: 15, r: 45, theme: 'stilts', h: 1.6 },
  { name: 'Bogwood Mill', x: -734, z: -197, r: 35, theme: 'outpost' },
  { name: 'Maplewood', x: -597, z: -577, r: 45, theme: 'village' },
  { name: 'Harvest Hollow', x: -851, z: -361, r: 45, theme: 'farm' },
  { name: 'Amber Lake', x: -426, z: -608, r: 55, theme: 'lakeside' },
  { name: 'Turtle Isle', x: 281, z: 1048, r: 26, theme: 'islet', h: 3.2, fr: 46 },
  { name: 'Coconut Key', x: -371, z: 1020, r: 26, theme: 'islet', h: 3.2, fr: 46 },
  { name: 'Frostfang Isle', x: 543, z: -940, r: 26, theme: 'islet', h: 3.2, fr: 46 },
  { name: 'Dunerock Isle', x: 1020, z: 371, r: 26, theme: 'islet', h: 3.2, fr: 46 },
  // seasonal-only locations (decorated only during their events)
  { name: 'Haunted Manor', x: -320, z: 70, r: 26, theme: 'manor', event: 'halloween' },
  { name: 'Northstar Village', x: -40, z: -300, r: 28, theme: 'northstar', event: 'christmas' },
  // mini-boss locations: small, own architecture, orange on the map
  { name: 'Ironwatch Outpost', x: 452, z: -28, r: 24, fr: 50, theme: 'ironwatch', mini: 'hale' },
  { name: 'Frostfang Keep', x: 296, z: -820, r: 24, fr: 50, theme: 'frostfang', mini: 'ragnar' },
  { name: 'Gloamwatch Ruins', x: 236, z: 200, r: 24, fr: 50, theme: 'gloamwatch', mini: 'morrow' },
  { name: 'Mirefang Camp', x: -868, z: -112, r: 24, fr: 50, theme: 'mirefang', mini: 'vexa' },
];

// Game modes
const MODES = {
  solo: { name: 'Battle Royale', sub: 'Solo', team: 1, build: true, br: true },
  duos: { name: 'Battle Royale', sub: 'Duos', team: 2, build: true, br: true },
  trios: { name: 'Battle Royale', sub: 'Trios', team: 3, build: true, br: true },
  squads: { name: 'Battle Royale', sub: 'Squads', team: 4, build: true, br: true },
  zerobuild: { name: 'Zero Build', sub: 'Solo · no building', team: 1, build: false, br: true },
  chaos: { name: 'Elemental Chaos', sub: 'All five artifacts, awake at once', team: 1, build: true, br: true, chaos: true },
  training: { name: 'Playground', sub: 'Free practice', team: 1, build: true, br: false, training: true },
  tutorial: { name: 'Tutorial', sub: 'Learn every control, step by step', team: 1, build: true, br: false, training: true, tutorial: true },
};
