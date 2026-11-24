# Outlands: Breakpoint

A new 3D battle royale built from the master design spec (`../MASTER_DESIGN.md`). It's one file you open in a browser: **`../breakpoint.html`**. It needs an internet connection the first time, to download the Three.js engine. Progress is saved in the browser's local storage.

The original `../outbreak.html` is untouched.

## Playing

Pick a mode in the lobby and press **PLAY**. Click the game to capture the mouse; press **Esc** to pause.

| Action | Keyboard / mouse | Controller (Builder-Pro-style default) |
|---|---|---|
| Move / look | WASD / mouse | Left stick / right stick |
| Jump (also: leave the Vanguard, open glider) | Space | A / Cross |
| Sprint / crouch & slide | Shift / C | L3 (toggle) / R3 |
| Fire or M1 / aim | Left / right mouse | RT / LT |
| Reload / interact | R / E | X / Square (interact if something is in reach, otherwise reload) |
| Harvesting tool | F | Y / Triangle |
| Slots / elemental power | 1–5 / 6, mouse wheel | D-pad left & right |
| Elemental abilities | Z, X, V | LB, RB, D-pad up |
| Super Attack | T | D-pad down (tap) |
| Emote & spray wheel | B | D-pad down (hold) |
| Build mode | Q (then 1 wall, 2 floor, 3 ramp, 4 roof, Tab material, R rotate, hold left mouse to place) | B / Circle (then RT wall, LT ramp, LB floor, RB roof) |
| Map / ping | M / G or middle mouse | View / — |

Every key and controller button can be remapped in **Settings**.

## What's in it

- **The Frontier:** an island with all 24 named locations from the spec, plus Haunted Manor and Northstar Village for the seasonal events, joined by roads. It has houses with working doors, destructible walls, roofs that cave in, glass, containers, trees and rocks to harvest, chests and floor loot.
- **Movement:** walk, sprint with the spec's stamina numbers (100 max, 14/s drain, 1.2 s delay, 20/s regen, 20 to start), jump, crouch, slide, swim, mantle onto ledges, fall damage. Hold, toggle and auto sprint are all supported.
- **Weapons:** all 35 named weapons across seven categories, plus the six seasonal ones. Rarities run from Common to Exotic using the spec's drop rates. Includes hitscan and projectile weapons, scopes, damage fall-off, headshots, reloading and ammo types.
- **Healing and shields:** small and full med kits, shield cells and batteries, and a field stim. Duos and squads have downed states and revives.
- **Building:** wood, stone and metal walls, floors, ramps and roofs on a 4 m grid. Includes a placement preview, support checks, and build-up time. Pieces that lose their connection to the ground collapse, with debris specific to each material.
- **The Vanguard:** a transport aircraft with a random route, a rear cargo ramp, freefall and gliders.
- **The storm:** six shrinking phases. A supply drop arrives with each of phases 2–5.
- **Bots:** 59 per match, five skill tiers drawn with the spec's odds (30/30/22/15/3%). Bots obey line of sight, view cones, reaction time, range, ammo, fire rate and projectile travel. In testing, measured accuracy was roughly 15–25%, 30–35%, 40–50% and 55–65% for the lower four tiers, and about 90% for elite bots (from a smaller sample). Bots loot, open doors, heal, build cover, follow the storm, revive teammates, chase artifacts and use elemental powers.
- **Elemental powers:**
  - Four permanent artifacts, at most one of each per match, appearing with the spec's 40/40/17/3% odds. They wake 90 seconds after the drop, and an artifact drops when its holder is eliminated.
  - Every power has its M1 attack at the spec's damage and fire rate, plus three abilities with their own cooldowns.
  - Each power also has an Elemental Supremacy Super Attack. It charges with 5 eliminations while carrying the power and has a 100-second cooldown. It shows a warning ring before it lands, and its damage is capped below a full-health kill.
- **Seasonal events (UTC calendar, editable in `CONFIG.events`):**
  - Haunted Frontier: Pumpkin Warden boss, Spectral Core, Nightfall look.
  - Winterfront Festival: Frostbound Sentinel boss, Aurora Core, snow and gifts.
  - Independence: 1776: flags and fireworks.
  - Both bosses have 100 health and 1,000 shield.
  - **Settings → Gameplay → Seasonal event** lets you preview any event.
- **Vehicles:**
  - Land: sedan, sports car, off-road truck, armored transport, motorcycle, dirt bike, ATV, and an amphibious hovercraft.
  - Water: speedboat and motorboat.
  - They have durability, collisions, ramming damage, and explode when destroyed.
- **Life on the map:**
  - Wildlife: deer, rabbits, boars, wolves (which attack), birds and fish.
  - Merchants trade materials for weapons, and researchers reveal where the artifacts are.
  - Mechanics hand out metal and repair vehicles.
  - Explorers give location quests worth XP and shield.
  - There's also a security chief and seasonal characters.
- **Modes:** Solo, Duos, Squads, Zero Build, Elemental Chaos, and Training Grounds. Training has target dummies with adjustable health and shields, every weapon on a rack, all six powers, and nothing counts toward progression.
- **Progression:**
  - Levels, XP and earned Credits, three daily and three weekly challenges, and a career page with bot eliminations counted separately.
  - **The Outbreak Pass** (20 tiers) and **The Elemental Pass** (200 tiers). They share XP, every tier has a real reward, and tier 200 is The Primordial.
  - A daily rotating Credit shop with the spec's prices, plus bundles and event shops.
  - **The Vault**, a Locker with presets, emotes and sprays, and save export/import.
- **Settings:** gameplay, graphics, audio buses, keyboard remapping, controller (sensitivities, dead zones, curves, vibration, full remapping) and accessibility (colour-blind modes, text and HUD size, shake, flashes, high contrast, visual audio cues).

## Characters

There are 65 outfits. The 12 "Spotlight Collection" characters keep the performer and athlete roles from the character sheet. They have **original names, colours and outfits**, with no real faces, jersey numbers or logos. The spec's own §47 notes that parody names of real people aren't cleared for commercial use. The Independence outfits are stylised historical figures with descriptive names. Zeyro and The Primordial are in the Elemental Pass.

## Not included (needs a server or wasn't built)

- **Online multiplayer.** Matches are offline: you against 59 bots, all labelled `BOT`. Real players, matchmaking, parties, voice chat, friends, and cloud accounts (Supabase) need a backend.
- **Real-money payments.** Credit packs, a paid Elemental Pass and donations need a payment provider (e.g. Stripe) and a server. The passes are free in this build, and no checkout is faked.
- Bots don't drive vehicles. There's no editing or repair of built pieces, no weapon attachments, and no touch controls.
- The spec named both Water's third ability and its Super "Leviathan's Wrath". The ability is called **Abyssal Crest** here.

## Editing the game

The source is in `src/`, numbered in load order:

| Files | Contents |
|---|---|
| `01-core` | config and content |
| `03-world` | terrain and locations |
| `05-combat` | combat |
| `06-build-loot` | building and loot |
| `08-elements` | elemental powers |
| `09-bots` | bot AI |
| `11-match` | match flow |
| `14-menus` | menus |

Run `./build.sh` to rebuild `../breakpoint.html`. Balance numbers such as prices, drop rates, storm timings, bot skill and event dates all live in `CONFIG` in `src/01-core.js`.
