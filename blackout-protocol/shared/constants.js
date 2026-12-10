// Shared tuning values. Server and client both import these, so prediction and
// authority always agree on the numbers.

export const CELL = 3;          // metres per grid cell
export const FH = 4;            // metres per storey
export const STEP = 0.45;       // highest ledge a character walks up without jumping
export const GRAVITY = 22;
export const WALL_T = 0.12;     // half thickness of a thin wall

export const SURVIVOR = {
  radius: 0.32, height: 1.75, crouchHeight: 0.8, eye: 1.55,
  walk: 3.6, run: 6.6, crawl: 2.1,
  jump: 6.6, jump2: 6.0,
  vaultTime: 0.5,
};

export const HUNTER = {
  radius: 0.42, height: 2.6, eye: 2.35,
  walk: 3.8, run: 7.0, carryMul: 0.95,
  jump: 5.2,
  vaultTime: 1.2,
  doorTime: 0.6,
  swingCooldown: 1.15, swingRange: 2.7, swingArc: 0.9, // radians half angle
};

export const ABILITIES = {
  runner: { name: 'Runner', cooldown: 35, duration: 6, desc: 'Surge forward: +35% speed for 6 s.', mul: 1.35 },
  stalker: { name: 'Stalker', cooldown: 40, duration: 14, desc: 'Go silent for 14 s: no heartbeat warning, silent steps, fast window vaults and doors.' },
  seer: { name: 'Seer', cooldown: 45, duration: 6, desc: 'See every Survivor who is not hiding in a locker for 6 s.' },
};

export const RULES = {
  maxPlayers: 5,
  intermission: 20,
  mapReveal: 4,
  loadingMax: 10,
  roleReveal: 9,
  headStart: 15,
  roundTime: 12 * 60,
  resultsTime: 14,
  hackTime: 42,            // seconds for one survivor to hack a terminal alone
  coopBonus: 0.6,          // each extra hacker adds this fraction of a solo rate
  skillMin: 2.6, skillMax: 6.5,
  skillPeriod: 1.5,        // seconds for the needle to cross the bar
  skillFailPenalty: 0.04,
  exitTime: 12,
  podDrain: 100 / 48,      // condition lost per second inside a cradle
  rescueTime: 1.1,
  carryBreak: 32,          // a carried survivor wriggles free after this long
  downedTime: 12,
  rescueShield: 3,
  interactRange: 2.2,
  podRange: 2.7,
};

// required terminals = survivors + 1, spawned = required + 1
export function terminalsRequired(survivors) { return Math.max(2, survivors + 1); }
export function terminalsSpawned(survivors) { return terminalsRequired(survivors) + 1; }

export const PHASES = ['lobby', 'intermission', 'mapselect', 'loading', 'roles', 'headstart', 'active', 'escape', 'ended'];
