// Cosmetic catalog, rarities, profiles, levels and match rewards.
// Cosmetics change looks and sounds only; none of them touch gameplay values.

export const RARITY = {
  common: { name: 'Common', color: '#b8c2cc', rank: 0 },
  uncommon: { name: 'Uncommon', color: '#5fd36a', rank: 1 },
  rare: { name: 'Rare', color: '#3aa0ff', rank: 2 },
  epic: { name: 'Epic', color: '#b05cff', rank: 3 },
  legendary: { name: 'Legendary', color: '#ffb020', rank: 4 },
  mythical: { name: 'Mythical', color: '#ff3d6e', rank: 5 },
};

export const SLOTS = {
  outfit: 'Survivor Outfit', hunterSkin: 'Hunter Appearance', gem: 'Core Gem', podTheme: 'Cradle Theme',
  footsteps: 'Footstep Effect', victory: 'Victory Animation', title: 'Title', nameplate: 'Nameplate',
};

const I = (id, slot, name, rarity, price, data = {}) => ({ id, slot, name, rarity, price, data });

export const CATALOG = [
  // survivor outfits
  I('o_scrubs', 'outfit', 'Night Shift Scrubs', 'common', 0, { body: 0x3d6f8f, legs: 0x2a3d4f, accent: 0xd0e4f0, skin: 0xe0b090, hair: 0x2a1a10 }),
  I('o_janitor', 'outfit', 'Custodian', 'common', 200, { body: 0x5a6a3a, legs: 0x3a4028, accent: 0xe8d070, skin: 0xc89070, hair: 0x101010, cap: 0x5a6a3a }),
  I('o_hazmat', 'outfit', 'Hazmat Yellow', 'uncommon', 400, { body: 0xe8c020, legs: 0xd0aa18, accent: 0x202020, skin: 0xf0c8a0, hair: 0x603010, visor: 0x80d0ff }),
  I('o_ground', 'outfit', 'Ground Crew', 'uncommon', 450, { body: 0xff7a1a, legs: 0x283040, accent: 0xe0f0ff, skin: 0x8a5a3a, hair: 0x101010, stripes: 0xe0f0ff }),
  I('o_overalls', 'outfit', 'Orange Overalls', 'rare', 900, { body: 0xff6a10, legs: 0xff6a10, accent: 0x202020, skin: 0xd8a080, hair: 0x806040, stripes: 0x202020 }),
  I('o_varsity', 'outfit', 'Varsity Jacket', 'rare', 950, { body: 0x8a1a2a, legs: 0x283a6a, accent: 0xf0e8d0, skin: 0xf0c8a8, hair: 0xd0a050 }),
  I('o_spelunker', 'outfit', 'Deep Spelunker', 'epic', 1800, { body: 0x5a4a3a, legs: 0x3a3028, accent: 0xffd070, skin: 0xb07850, hair: 0x201008, cap: 0xd0a030, lamp: 0xfff0a0 }),
  I('o_neon', 'outfit', 'Neon Runner', 'legendary', 4000, { body: 0x101418, legs: 0x101418, accent: 0x20ffd0, skin: 0xe0b090, hair: 0xff20a0, glow: 0x20ffd0 }),
  I('o_static', 'outfit', 'Static Wanderer', 'mythical', 9000, { body: 0x202028, legs: 0x18181e, accent: 0xffffff, skin: 0xd0d0d8, hair: 0xffffff, glow: 0xffffff, glitch: true }),
  // hunter appearances
  I('h_iron', 'hunterSkin', 'Iron Warden', 'common', 0, { body: 0x2a2e34, plate: 0x4a5058, eyes: 0xff2a1a, coat: 0x1a1c20 }),
  I('h_rust', 'hunterSkin', 'Rustbound', 'uncommon', 500, { body: 0x4a2a1a, plate: 0x8a4a22, eyes: 0xffa020, coat: 0x2a1a10 }),
  I('h_bone', 'hunterSkin', 'Ossuary', 'rare', 1200, { body: 0x2a2620, plate: 0xd8d0b8, eyes: 0x60ff90, coat: 0x1a1812 }),
  I('h_ember', 'hunterSkin', 'Ember Husk', 'epic', 2500, { body: 0x1a0c08, plate: 0x3a1a10, eyes: 0xffd040, coat: 0x200a04, glow: 0xff5010 }),
  I('h_rime', 'hunterSkin', 'Rime Colossus', 'legendary', 5000, { body: 0x2a3a4a, plate: 0xb8e0ff, eyes: 0x60d0ff, coat: 0x18222c, glow: 0x80d8ff }),
  I('h_eclipse', 'hunterSkin', 'Eclipse', 'mythical', 10000, { body: 0x08060c, plate: 0x18101e, eyes: 0xd060ff, coat: 0x050308, glow: 0xa040ff, halo: true }),
  // core gems
  I('g_quartz', 'gem', 'Quartz Core', 'common', 0, { color: 0xe8f4ff }),
  I('g_amber', 'gem', 'Amber Core', 'uncommon', 350, { color: 0xffa020 }),
  I('g_emerald', 'gem', 'Emerald Core', 'rare', 800, { color: 0x20e070 }),
  I('g_sapphire', 'gem', 'Sapphire Core', 'rare', 800, { color: 0x2060ff }),
  I('g_amethyst', 'gem', 'Amethyst Core', 'epic', 1600, { color: 0xb040ff, sparkle: true }),
  I('g_ruby', 'gem', 'Heart Ruby', 'legendary', 3500, { color: 0xff1030, pulse: true, sparkle: true }),
  I('g_prism', 'gem', 'Prism Shard', 'mythical', 8000, { color: 0xffffff, cycle: true, sparkle: true }),
  // cradle themes
  I('p_standard', 'podTheme', 'Standard Issue', 'common', 0, { color: 0x38e0ff }),
  I('p_bio', 'podTheme', 'Biohazard', 'uncommon', 400, { color: 0x60ff40 }),
  I('p_furnace', 'podTheme', 'Furnace', 'rare', 1000, { color: 0xff7020 }),
  I('p_void', 'podTheme', 'Void Tank', 'epic', 2200, { color: 0xa040ff }),
  I('p_gilded', 'podTheme', 'Gilded Cradle', 'legendary', 4500, { color: 0xffd040, gold: true }),
  // footstep effects
  I('f_plain', 'footsteps', 'Plain Steps', 'common', 0, {}),
  I('f_dust', 'footsteps', 'Dust Puffs', 'common', 150, { color: 0xb0a080, kind: 'dust' }),
  I('f_sparks', 'footsteps', 'Sparks', 'rare', 900, { color: 0xffd060, kind: 'spark' }),
  I('f_frost', 'footsteps', 'Frost Prints', 'epic', 1800, { color: 0xa0e8ff, kind: 'frost' }),
  I('f_embers', 'footsteps', 'Embers', 'legendary', 3800, { color: 0xff6020, kind: 'ember' }),
  I('f_glitch', 'footsteps', 'Glitch Trail', 'mythical', 7500, { color: 0xff40ff, kind: 'glitch' }),
  // victory animations
  I('v_wave', 'victory', 'Wave', 'common', 0, { anim: 'wave' }),
  I('v_salute', 'victory', 'Salute', 'common', 200, { anim: 'salute' }),
  I('v_flex', 'victory', 'Flex', 'uncommon', 500, { anim: 'flex' }),
  I('v_spin', 'victory', 'Spin', 'rare', 1000, { anim: 'spin' }),
  I('v_flip', 'victory', 'Backflip', 'epic', 2000, { anim: 'flip' }),
  I('v_levitate', 'victory', 'Levitate', 'legendary', 4200, { anim: 'levitate' }),
  // titles
  I('t_rookie', 'title', 'Rookie', 'common', 0, {}),
  I('t_ghost', 'title', 'Keyboard Ghost', 'uncommon', 300, {}),
  I('t_breaker', 'title', 'Cradle Breaker', 'rare', 700, {}),
  I('t_unseen', 'title', 'The Unseen', 'epic', 1500, {}),
  I('t_apex', 'title', 'Apex Predator', 'legendary', 3000, {}),
  I('t_lost', 'title', 'Signal Lost', 'mythical', 6000, {}),
  // nameplates
  I('n_plain', 'nameplate', 'Plain', 'common', 0, { bg: '#1c2026', fg: '#d8e0e8' }),
  I('n_steel', 'nameplate', 'Brushed Steel', 'uncommon', 300, { bg: 'linear-gradient(90deg,#4a5260,#8a94a2,#4a5260)', fg: '#ffffff' }),
  I('n_hazard', 'nameplate', 'Hazard Stripe', 'rare', 700, { bg: 'repeating-linear-gradient(45deg,#f0c020 0 8px,#202020 8px 16px)', fg: '#ffffff' }),
  I('n_circuit', 'nameplate', 'Circuit', 'epic', 1500, { bg: 'linear-gradient(90deg,#062a1e,#0a5a3a)', fg: '#40ffb0', border: '#40ffb0' }),
  I('n_aurora', 'nameplate', 'Aurora', 'legendary', 3200, { bg: 'linear-gradient(90deg,#20d0a0,#4060ff,#c040ff)', fg: '#ffffff' }),
  I('n_singularity', 'nameplate', 'Singularity', 'mythical', 7000, { bg: 'radial-gradient(circle,#ff3d6e,#200010)', fg: '#ffffff', border: '#ff3d6e', anim: true }),
];

export const ITEM = Object.fromEntries(CATALOG.map(i => [i.id, i]));
export const DEFAULTS = { outfit: 'o_scrubs', hunterSkin: 'h_iron', gem: 'g_quartz', podTheme: 'p_standard', footsteps: 'f_plain', victory: 'v_wave', title: 't_rookie', nameplate: 'n_plain' };

export function defaultProfile(token, name) {
  return {
    token, name: name || 'Survivor', created: Date.now(), xp: 0, shards: 250,
    owned: Object.values(DEFAULTS), equipped: { ...DEFAULTS },
    stats: { matches: 0, survivorWins: 0, hunterWins: 0, hacked: 0, rescues: 0, captured: 0, escapes: 0, captures: 0, eliminations: 0, hunterRounds: 0, playtime: 0, skillHits: 0, skillMiss: 0 },
    rewarded: [],
  };
}

// keep old or hand-edited saves loadable
export function sanitizeProfile(p) {
  const d = defaultProfile(p.token, p.name);
  const out = { ...d, ...p, stats: { ...d.stats, ...(p.stats || {}) }, equipped: { ...d.equipped, ...(p.equipped || {}) } };
  out.owned = [...new Set([...(Array.isArray(p.owned) ? p.owned : []), ...Object.values(DEFAULTS)])].filter(id => ITEM[id]);
  for (const s of Object.keys(DEFAULTS)) if (!out.owned.includes(out.equipped[s]) || ITEM[out.equipped[s]]?.slot !== s) out.equipped[s] = DEFAULTS[s];
  out.rewarded = Array.isArray(p.rewarded) ? p.rewarded.slice(-30) : [];
  out.xp = Math.max(0, Math.floor(+out.xp || 0)); out.shards = Math.max(0, Math.floor(+out.shards || 0));
  return out;
}

export function xpForLevel(L) { return 60 * L * L + 40 * L; } // total xp needed to reach level L+1
export function levelFromXp(xp) { let L = 0; while (xp >= xpForLevel(L + 1)) L++; return L + 1; }
export function levelProgress(xp) {
  const L = levelFromXp(xp), a = xpForLevel(L - 1), b = xpForLevel(L);
  return { level: L, into: xp - a, need: b - a };
}

export function publicCosmetics(profile) {
  return { ...profile.equipped };
}

// Reward table. Applied once per match per player on the server.
export const REWARD = {
  participate: [20, 10], hack: [35, 18], rescue: [30, 18], escape: [60, 35], survivorWin: [30, 15],
  capture: [25, 14], eliminate: [35, 18], hunterWin: [70, 40], skill: [2, 0],
};
export function computeReward(st, role, won) {
  let xp = REWARD.participate[0], sh = REWARD.participate[1];
  const add = (k, n = 1) => { xp += REWARD[k][0] * n; sh += REWARD[k][1] * n; };
  if (role === 's') {
    add('hack', Math.round(st.hack * 10) / 10);
    add('rescue', st.rescues);
    add('skill', st.skillHits);
    if (st.escaped) add('escape');
    if (won) add('survivorWin');
  } else {
    add('capture', st.captures);
    add('eliminate', st.elims);
    if (won) add('hunterWin');
  }
  return { xp: Math.round(xp), shards: Math.round(sh) };
}
