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

## Look and feel

The art direction follows the FortDay reference: a colourful, slightly exaggerated island adventure rather than a military look. Every asset is original.

- **World:**
  - smooth, vertex-coloured terrain with grass, dry patches, dirt, beaches, wet sand, cliffs, snow and paved plazas
  - depth-tinted water with shoreline foam and moving ripples
  - a gradient sky with a sun glow, drifting puffy clouds and pollen motes
  - four outer islets (Gull Rock, Driftwood Key, Lantern Isle and Sunset Atoll) around the main island
- **Plants:**
  - seven tree types: pine, broadleaf, birch, autumn, fruit trees, palms with drooping fronds, and snow-capped pines
  - cacti, mossy rocks and crystals
  - grass, flowers, ferns, bushes, reeds, pebbles and shells that sway in the wind and fade in around the camera
- **Buildings:**
  - procedural planks, bricks, metal panels and roof shingles
  - gabled roofs with chimneys
  - corner trim, eaves and foundations; window frames and sills; doorsteps and panelled doors
  - awnings and signs (neon at Neon Harbor), and rooftop clutter
  - city towers with bases, parapets and antennas
- **Characters:**
  - a shaped torso, muscled limbs, rounded shoes, hands with thumbs, and a face with eyes, brows, nose, mouth and ears
  - the same rig and hitbox for every outfit
- **Animation:**
  - Strides match ground speed, so feet don't slide, and walking, running and sprinting blend into each other.
  - Running adds torso twist, forward lean and lean under acceleration.
  - Idle has weight shifts, breathing and a glance around.
  - Jumps have a take-off crouch, an airborne pose and a landing squash scaled to the fall.
  - Crouching and sliding are smooth, and freefall uses a spread pose.
  - Gliding uses a hanging pose; the glider unfolds with a spring, banks into turns and flexes in the wind.
- **Camera:** spring-smoothed follow, eye height that eases when you crouch, a small dip on landing, wider framing for gliding and emotes, and no clipping into walls or terrain.
- **Effects:**
  - footstep dust on dry ground, landing puffs, water splashes and wakes, vehicle dust and spray
  - glowing rarity rings and sparkles on loot; items fly into the player when picked up
  - chests whose lids spring open
  - build pieces that grow with a puff and wobble when hit; destroyed pieces tip and crumble
  - a swirling storm wall with lightning, violet fog inside the storm, and drifting storm particles
- **Vehicles:** shaped car bodies with glass, bumpers, grilles and lights; wheels that spin and steer; body roll; bikes, an ATV, a hovercraft, and boats with real hulls.
- **Interface:**
  - one style across lobby, menus and HUD: blue glass panels, condensed italic headings, a raised orange PLAY button, rarity-gradient cards
  - smooth panel and hover animations, and a segmented health/shield HUD
  - a lobby on floating islands with drifting clouds and seasonal decorations

## Graphics settings

Settings → Graphics has three modes. None of them change gameplay.

| Mode | Shadows | Grass & flowers | Resolution | View distance | Effects |
|---|---|---|---|---|---|
| **Performance** (default on Chromebooks/phones) | off | off | 75% | 380 m | reduced; still clouds, no wind sway, simple water |
| **Balanced** (default elsewhere) | 1024 | medium | 90% | 480 m | most |
| **High** | 2048 | full | 100% | 600 m | all |

Each setting can also be changed on its own. If a match drops below about 28 fps, the game lowers detail by itself: shadows first, then grass, then resolution.

## Characters

There are 65 outfits. The 12 "Spotlight Collection" characters keep the performer and athlete roles from the character sheet. They have **original names, colours and outfits**, with no real faces, jersey numbers or logos. The spec's own §47 notes that parody names of real people aren't cleared for commercial use. The Independence outfits are stylised historical figures with descriptive names. Zeyro and The Primordial are in the Elemental Pass.

Every character, whether player, bot, NPC, training dummy, boss, or in the lobby or locker, is built by one system (`src/04b-human.js` and `src/04c-body.js`) on the same skeleton and hitbox. Outfits change only looks, never gameplay.

- **One continuous body.** Each body is sculpted from anatomical volumes: ribcage, abdomen, pelvis, glutes, chest, lats, trapezius, deltoids, biceps, triceps, forearms, quads, kneecaps and calves. These are blended into a single smooth skin and bound to the skeleton, so shoulders, elbows, the waist, hips and knees bend without seams. There are six body types: slim, athletic and broad, plus slim, athletic and curvy feminine builds.
- **Clothing on the skin.** Each outfit is painted onto the body as fabric, with crisp hems, stitching, folds at the elbows, knees and waist, and a little thickness. Shirts, jackets, hoodies, jerseys (stripes and hoops), tank tops, sequin halter tops, shorts, trousers, skirts, socks and belts are all done this way. Fabrics include cotton, denim, leather, athletic mesh, knit, canvas, sparkling sequins and metal. Skirts, coat tails, collars, chains, buttons and armour plates are separate pieces.
- **Faces.** Each head is sculpted in one piece in five shapes: skull, jaw, chin, cheekbones, brow, nose and lips. Eyes have a fibrous iris, pupil, glossy cornea and highlight, and the lids blink. Brows and lashes sit on top. Eyes glance around and follow your aim, and expressions change for effort, a wince when hit, a squint when aiming and a smile when emoting.
- **Hair.** Flowing styles (long waves, ponytails, short cuts, buns) are layered cards of fine strands. Curls, afros, braids, locs and dreads (with coloured tips) are individual strands. Long hair, skirts and coat tails swing with movement.
- **Movement.** The legs point where the body travels, so strafing and backpedalling look different from running forward. Characters shuffle their feet when turning on the spot, flinch when hit, and reach to interact. Hands grip whatever they hold.
- **Level of detail.** There are three detail levels: close-up (within about 11 m), near (within about 38 m) and far. Faces, fingers and strand hair are hidden on far characters. Every body and head is sculpted ahead of time while the menus are open, so nothing stalls mid-match.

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
| `02b-art` | art kit: palette, quality presets, foliage/building/water/storm materials, trees, clouds, ground cover |
| `03-world` | terrain and locations |
| `04-character`, `04b-human`, `04c-body` | hats, gliders, weapons and animation; characters, faces and hair; the sculpted skinned body, head and cloth shader |
| `05-combat` | combat |
| `06-build-loot` | building and loot |
| `08-elements` | elemental powers |
| `09-bots` | bot AI |
| `11-match` | match flow |
| `14-menus` | menus |

Run `./build.sh` to rebuild `../breakpoint.html`. Balance numbers such as prices, drop rates, storm timings, bot skill and event dates all live in `CONFIG` in `src/01-core.js`.
