# Outlands: Breakpoint

A new 3D battle royale built from the master design spec (`../MASTER_DESIGN.md`). It's one file you open in a browser: **`../breakpoint.html`**. It needs an internet connection the first time, to download the Three.js engine. Progress is saved in the browser's local storage.

The original `../outbreak.html` is untouched.

## Playing

Pick a mode in the lobby and press **PLAY**. Click the game to capture the mouse; press **Esc** to pause.

| Action | Keyboard / mouse | Controller (Builder Pro, the default) |
|---|---|---|
| Move / look | WASD / mouse | Left stick / right stick |
| Jump (also: leave the Skybus, open glider) | Space | A / Cross |
| Skybus: far third-person / cabin / close outside | R or right mouse | LT / L2 |
| Sprint / auto-run | Shift | L3 (tap: sprint; double-tap: auto-run) |
| Crouch / slide | C | R3 (tap: crouch; hold while sprinting: slide) |
| Primary attack or elemental M1 / aim | Left / right mouse | RT / R2 (hold to keep attacking) / LT / L2 |
| Reload / interact | R / E | X / Square (interact if something is in reach, otherwise reload) |
| Switch weapon | 1–5, 6 (elemental), mouse wheel | Y / Triangle |
| Elemental abilities 1 / 2 / 3 | Z / X / V | LB / RB / LB + RB together (L1 / R1 / L1 + R1) |
| Elemental Super Attack | T | D-pad down (tap) |
| Emote & spray wheel | B | D-pad down (hold) |
| Inventory | I | D-pad up |
| Ping / team communication | G or middle mouse / J | D-pad left / D-pad right |
| Map / pause | M / Esc | View / Touchpad · Menu / Options |
| Build mode | Q (then 1 wall, 2 floor, 3 ramp, 4 roof, Tab material, R rotate, hold left mouse to place) | B / Circle (tap). Then RT wall, LT ramp, RB floor, LB roof, R3 rotate, D-pad right material, Y back to weapons |
| Edit a structure | G in build mode, sweep with left mouse, release to confirm, R reset | Hold B / Circle on your piece, sweep with RT / R2, release to confirm, R3 reset, tap B to leave |
| Elevator | E at the doors to call it, E inside to pick a floor | X / Square |

Every key and controller button can be remapped in **Settings**.

### Controllers

Xbox, PlayStation and other standard PC controllers work through the browser's Gamepad API. Button names and icons switch automatically to match the controller, or you can pick Xbox or PlayStation icons yourself.

- **Four layouts:** Builder Pro (the default), Combat Pro (crouch on B / Circle, build and edit on R3, bumpers cycle pieces), Quick Builder (pieces on the D-pad and X / Square, RT places) and Custom.
- **Separate contexts.** Combat, building and editing each have their own bindings, so building mode overrides combat (the bumpers build roofs and floors, never cast abilities) and editing overrides building. Menus are a fourth context. A button you are holding when the context changes does nothing until you let go, so a press in the lobby or a menu can never fire an ability in the match.
- **Elemental controls follow the artifact.** LB / L1 is ability 1, RB / R1 ability 2, and pressing both together is ability 3 for every power: Fire, Earth, Air, Water, Spectral (Halloween) and Aurora (Christmas), plus Electricity. A single bumper waits about 0.09 s for its partner, so a deliberate LB + RB never fires ability 1 or 2 as well. Holding RT repeats M1 at the power's own attack rate. Cooldowns apply, and the Super needs a full charge.
- **Lobby:** the D-pad or left stick moves the highlight, A / Cross selects, B / Circle goes back, and LB / RB switch tabs (Play, Locker, Pass, Challenges, Career, Armory, Vault, Shop) and Settings pages. The right stick turns the character, RT / LT or the right stick zoom it, X / Square opens the party panel, View / Touchpad opens Settings, and Y / Triangle readies up and starts matchmaking (B / Circle cancels). Arrow keys and Enter do the same with a keyboard.
- **Settings** (Settings → Controller) are laid out like the Breakpoint key art. A side menu holds Controller Settings, Keyboard & Mouse, Controller Presets, Custom Bindings, Sensitivity and Advanced. The overview shows a lit controller with the Breakpoint crest and a callout for every button in each context, a sensitivity panel, a preset picker with Aim Assist, Vibration, Auto-Run and Turbo Building switches, and Reset to Default and Save Settings buttons. Everything saves permanently:
  - look and ADS speed, horizontal and vertical
  - building and editing multipliers
  - deadzones for each stick
  - response curve (exponential, smooth or linear)
  - aim assist strength, vibration, invert look
  - auto-run, Turbo Building, Build Immediately, edit hold time, slide hold time
  - The recommended values are the defaults: look 43 % / 43 %, ADS 15 % / 15 %, build 2.1×, edit 2.2×, deadzones 5 %, aim assist 100 %, vibration off, auto-run on, Turbo Building on, Build Immediately on, edit hold 0.10 s, slide hold 0.15 s.
- **Remapping:**
  - Pick any action and press the new button on the controller (or choose it from a list). Changing a binding switches you to Custom.
  - Conflicting bindings are flagged. Tap / hold pairs, such as B for build and edit or D-pad down for Super and emotes, are allowed.
  - Ability 3 can stay a chord or move to a single button.
  - Save as many named layouts as you like and load them later. Restore the default bindings, or the recommended settings, at any time.
  - An on-screen controller diagram shows what every button does in each context.
- **Aim assist** (controllers only): near a target the look slows down and gently follows it, and pulling the aim trigger snaps partway on. Walls block it.
- **Disconnects:** if the controller drops out mid-match, the game pauses with a message. You can reconnect and press Menu / Options, or carry on with mouse and keyboard.

## What's in it

- **100 players a match:** you and 99 bots (50 duos, 25 squads).
- **The whole map is twice the size (4800 m across).** Every location, building and skyscraper, and the space between them, is exactly twice as big. The world is laid out as before and then doubled as one piece, so nothing that fitted before can overlap or sink. Then, in full-size units:
  - **Bridges** are rebuilt at their size (still 32 m decks).
  - **Forests** are filled with huge trees, about twice as tall as before, and more of them. Trees outside the woods stay small.
  - **The storm** starts at 2200 m, and the plane flies a 5 km route.
  - **The terrain** is rebuilt to match.
  - **Houses** sit on their highest corner on a stone foundation with a real floor, and get steps down to the ground wherever the door stands above it. They never build on slopes too steep for that, and grass never grows inside buildings.
- **Detailed guns and heals:** every gun has its own model, in this game's own designs.
  - Gun parts: receivers, ribbed handguards, rails, scopes with lenses, red dots, carry handles, curved magazines and drums, pumps with ribbed fore-ends, double barrels, bolts, folding and wooden stocks, revolver cylinders, launcher tubes with warheads, and crossbows.
  - Each weapon's stock, optic, furniture and finish come from its stats, and a rarity band on the receiver shows its rarity.
  - Heals: a bandage roll, a hard first-aid case, the Mini (a small glowing shield capsule; packs of 3 show all three), the Shield Pot (a caged glass canister) and the Field Stim (an auto-injector).
  - Each model is merged into a few meshes and shared by everyone carrying the same item, so 100 players stay cheap.
- **The Frontier (expanded about 3×):** the original island with all 24 named locations from the spec sits unchanged in the middle, ringed by an **inner sea** holding its four islets. Around it lie **four new landmasses** split by straits, with **eight biomes** between them: snowfields, volcanic wastes, grassland, desert, tropics, jungle, swamp and autumn woods. Each biome has its own ground colours, trees and plants, terrain shape, weather and ambient sound.
  - 24 new named locations: lakeside cabins, a stilt-village bayou, a jungle temple, a beach resort, a mesa town, ranches, a volcanic forge, Thunder Ridge's lightning spire and three cave **grottos**. There are also four more islands at sea.
  - **Water:** eight rivers that run downhill from the high ground to the sea (so each drops where the land does), four waterfalls, three lakes (Mirror Lake is frozen and walkable), dozens of wadeable swamp ponds, a lava crater (it burns) and three wadeable sandbars. You can swim in any river or lake, and boats work on them.
  - **Bridges:** steel road bridges join every landmass and every island, so you can drive the whole map. There are 15: the eight across the inner sea and straits, plus one for each outer island (the map finds any island without a link and bridges it to the nearest landmass by the shortest crossing).
    - Each is a 32 m four-lane deck with lane markings, steel box girders on concrete piers, steel guardrails that keep cars on, and lamp posts.
    - Shorter crossings get a steel through-truss. Spans over 170 m are suspension bridges with twin 46 m towers, main cables and hangers.
    - Gentle approach slopes rise to about 16 m over the water, so they can be walked and driven end to end. Trees, rocks and houses are kept off them.
  - **Buildings never overlap.** Every house and tower checks for free ground (moving a few metres if needed), keeps a clear space around its door, and trees and rocks are cleared from inside buildings.
  - **Meridian City is twice the size:** a 9 × 9 grid of blocks around the central plaza (it used to be 7 × 7), ringed by skyscrapers up to 13 storeys. Solstice Village and Emberworks Foundry moved outward to make room.
  - **Every skyscraper has a full interior** (Meridian City and Neon Harbor, 74 towers and about 630 floors in all). Each has a glass curtain wall you can see and shoot through but not walk through, a lobby with doors on two sides (a reception desk, plants and a sofa), and a switchback stair running from the lobby to the roof. Every floor is decorated:
    - **storage / office:** white-painted brick, a blue-grey checkered floor, a long counter, crates, metal shelving and ceiling lights
    - **rustic:** plank walls and floors, barrels, tables and a bar
    - **penthouse (top floor):** floor-to-ceiling glass, carpet, a white column, a bed with a grey quilt, a glass desk and chair, a sofa and a rug
  - **Elevators:** every tower has a lift in the corner opposite the stairs, running from the lobby to the penthouse. Call it from any floor, step in and pick a floor on the panel; the landing doors only open where the car is waiting. If floors are shot out, the car only serves the floors still standing.
  - Floors carry loot, and some penthouses hold a chest. Towers on a slope stand on a level stone plinth with entrance ramps. All towers share a few merged meshes, and interiors are only drawn when you're close.
  - **Every building can be destroyed with weapons.** Bullets hit structures 1.7× harder, and an explosion damages each structure piece once. The map is restored for the next match.
  - **Skyscrapers break the way buildings do.** Every window bay is its own pane: gunfire shatters it and you can climb through the gap. Facade panels, interior walls and furniture are scenery, so shooting them never weakens the building. Only the floor slabs and stairs hold a tower up. They shrug off gunfire (12 %) and take full damage from explosives, so about nine rockets bring a storey down, along with everything above it. Shooting one wall can no longer collapse a skyscraper.
  - Haunted Manor and Northstar Village still appear for the seasonal events. Houses have working doors, destructible walls, roofs that cave in, glass, containers, trees and rocks to harvest, chests and floor loot.
- **Physics and collision:**
  - The ground you stand on matches the terrain as drawn up close, so feet never sink into hillsides or float over them.
  - Tree, rock and crystal collision is fitted to each model: trunks for trees, the base for rocks. The stadium's angled walls and the observatory's round base no longer leave invisible corners.
  - Cars slide along walls instead of bouncing straight back. Crash damage counts only the speed going into the obstacle, once per crash, so scraping a wall doesn't wreck the car. You can't be run over by the car you just jumped out of.
- **Weather:** the weather drifts over a match between clear, overcast, windy, rain, thunderstorm, fog and morning mist, always easing in and out.
  - One fog pass: the storm's fog is blended over the weather's, so entering the storm never pops. Rain and snow fade out smoothly as you climb above them.
  - What falls depends on where you are: rain turns to snow (and storms to blizzards) in the snowfields and to blowing sand in the desert. The volcanic wastes rain ash, and the swamp is always misty.
  - Rain darkens and wets the ground and splashes around you. Thunderstorms bring lightning bolts (Thunder Ridge's spire draws them) with thunder that arrives after a delay that depends on the distance.
  - Wind bends trees and grass harder.
  - Fog never closes in below a fair distance, and bots see less through it too. From high up, the whole map shows through a soft haze.
- **A living world:** grass parts around anyone running through it, flocks of birds circle over every biome, and each biome has its own sounds (birdsong, frogs, howling wind, volcanic rumbles, rushing water near rivers and falls).
- **Movement:** walk, sprint with the spec's stamina numbers (100 max, 14/s drain, 1.2 s delay, 20/s regen, 20 to start), jump, crouch, slide, swim, mantle onto ledges, fall damage. Hold, toggle and auto sprint are all supported.
- **Weapons:** all 35 named weapons across seven categories, plus the six seasonal ones. Rarities run from Common to Exotic using the spec's drop rates. Includes hitscan and projectile weapons, scopes, damage fall-off, headshots, reloading and ammo types.
- **Rarities — every weapon comes in all seven:** Common ● (grey), Uncommon ◆ (green), Rare ▲ (blue), Epic ★ (purple), Legendary ♛ (orange), Mythic ☀ (gold) and Exotic ✦ (cyan, radiating energy). Each step is stronger (damage ×1.00 / 1.07 / 1.14 / 1.22 / 1.30 / 1.38 / 1.46). Rarity always shows a name and symbol, not just a colour.
  - Looks: Epic gets a glowing sight, Legendary polished orange trim, Mythic gilded trim with glowing gold inlays. Exotic gets a teal shell, glowing core and spinning cyan rings and fins, and gives off cyan energy in your hands.
  - **Where each rarity comes from** (all set in `CONFIG.loot`):
    - **Floor loot:** 60% Common/Uncommon (30 / 30), 30% Rare, 10% Epic, no Legendary.
    - **Chests:** 59% Common/Uncommon (30 / 29), 30% Rare, 10% Epic, 1% Legendary.
    - **Legendary chests:** always an Exotic, plus a second weapon (60% Epic, 40% Legendary).
    - **Supply drops:** 20% Exotic, otherwise Epic / Legendary / Mythic.
    - **Merchants:** Rare to Mythic.
    - **Seasonal bosses:** always an Exotic.
    - **Voltar:** always the Exotic GEARSTORM-9.
- **Exotic weapons (15):** GEARSTORM-9 (Voltar only), Solar Vengeance, Riftbreaker AR, Aegis Carbine, Voltage-9, Ghostfire SMG, Earthshatter, Frostbite-12, Horizon Zero, Phantom Sight, Reaper's Touch, Starfall Magnum, Singularity Cannon, Tempest Launcher and Cinderfang.
  - Each one has its own working mechanic with limits: charge counters that reset, per-target cooldowns, caps on stacking, and diminishing slows. Bots use the same mechanics.
  - Each has its own look (teal-chrome shell, glowing core, spinning rings and fins in its colour), tracer, firing sound and description.
  - They drop at every rarity like any other weapon, and their ability works at every rarity. Their listed stats are their Exotic-rarity stats; lower rarities scale down.
  - On the ground an Exotic shows a thick cyan beam with a white core, rising embers and a pulsing ring. Picking it up plays "EXOTIC WEAPON DISCOVERED!" with its own fanfare.
- **Chests:** doubled again with the bigger map: about 570 a match. Every chest gets a partner beside it on the same floor, or on a free loot spot inside a building. Normal chests are gold-painted plank chests bound in dark iron, with light leaking from the lid and golden mist rolling out. **Legendary chests** (blue steel framed in silver, a glowing sigil lock and drifting blue wisps) replace 5% of chests, or 35% of the hidden cave caches. They always contain an Exotic plus a Legendary-or-better weapon, a shield battery, ammo and metal. The odds live in `CONFIG.chests`.
- **Inventory (I):** sections for weapons, ammunition, healing, shields, utility, building materials, the elemental artifact and special equipment.
  - **Actions:** inspect, equip, move slots left or right, drop items or ammo, and compare two weapons side by side. The comparison shows the better value on each line and the numeric difference, with no overall verdict.
  - **Inspect panel:** a rotating 3D model, the rarity badge, the description and an Exotic ability box.
  - **Stats shown:** damage per hit (with per-pellet and full-spread damage for shotguns), headshot, body shot, burst DPS and DPS including reloads, fire rate, magazine, reload, range with fall-off, projectile speed, explosion direct and splash damage, aimed and hip-fire accuracy, stability and recoil, ammo loaded and in reserve.
  - **Stat bars:** damage, fire rate, accuracy, range, stability and reload speed, on fixed scales shared by every weapon.
  - **One source of numbers:** every value comes from the same `weaponStats()` and `weaponDamage()` functions combat uses. A test fires each weapon at a dummy and checks the damage shown equals the damage dealt.
- **Pickup card:** looking at a weapon on the ground shows its rarity, damage, fire rate, DPS, magazine, reload and special effect, with differences against the weapon you carry in the same category.
- **Armory (main menu):** every weapon. Undiscovered weapons appear as a silhouette with how to find them. Discovered ones show the model, your discovery record and the full inspect panel.
  - **Rarities discovered:** each card has seven pips, one per rarity (Common to Exotic), lit for every rarity of that weapon you have picked up. The header counts weapons and rarities found. The inspect view has a rarity switcher: click any rarity you've found to see its model and stats; the others are locked. Older saves start with the best rarity they recorded.
  - **Elemental Mythicals:** a section at the bottom lists all seven elemental artifacts (Inferno Core, Ancient Heartstone, Tempest Crown, Tidal Heart, Spectral Core, Aurora Core, Storm Coil). Claiming one in a real match records it, with the date and how many times; claimed cards list the element's primary attack, abilities and Supremacy. Playground picks don't count.
- **Melee:** every swing has a wind-up, a strike and a follow-through, and the hit lands on the strike. Quick swings chain into a forehand, backhand and overhead combo, and the harvesting tool and hammer alternate overhead and side swings. A glowing arc follows the weapon's head in each weapon's colour. Hits throw sparks (metal), chips (stone), splinters (wood) or a red burst (players), with a shock ring, a thud and a little camera shake.
- **Healing and shields:** small and full med kits, **Minis** (+25 shield, always found in packs of 3) and **Shield Pots** (+50 shield), and a field stim. Duos and squads have downed states and revives.
- **Building:** wood, brick and metal walls, floors, ramps and roofs on a 4.6 m grid, a little taller than a player.
  - **Pieces sit on top of the ground.** A new structure starts at the highest ground under its first piece, so walls no longer sink into slopes. Anything you build next to or on top of it shares its grid and keeps connecting.
  - **Hold to build:** a new piece goes down the instant your aim moves to a new grid cell, otherwise at a steady quick beat. Build while running and jumping. The preview glides between cells.
  - Each material has its own look, construction, hit effects and sound. Wood planks spring up. Brick rises course by course from the ground in a puff of dust. Metal panels unfold sideways in a shower of sparks. Hits throw splinters, brick chips and dust, or sparks.
  - Support checks and collapse are unchanged.
- **The Vanguard:** a four-engine, high-wing transport in the Breakpoint livery. It is about twice the size of the old Skybus. The skin is charcoal and olive camouflage slashed with lime-green and violet stripes, with glowing lime wingtip lights, violet engine glows, an upswept tail with a rear ramp, and the Breakpoint crest on a tall swept fin and on top of the wing.
  - It crosses the whole expanded map at 1,060 m (twice its old height) on a new random route every match (drawn on the map) and takes 30 seconds. It climbs through a bank of clouds.
  - The match opens in a zoomed-out third-person view: the camera sits about 190 m behind and above the plane with the map spread out below. The mouse swings it around the plane.
  - R or right mouse cycles to the cabin view (you ride in a lit cabin amidships with up to 15 other players in their outfits, seen through a band of windows) and to a close outside orbit.
  - The rear belly ramp opens a few seconds in. Jumping walks you aft and you drop out through it, and the camera eases into the skydive.
  - Freefall has wind streaks, and you fall through the clouds with the whole map visible below.
  - **Dive:** look down and hold forward to tuck into a head-first dive. You fall up to about twice as fast (85 m/s instead of 40) and trade some forward speed for it.
  - **Fast glider:** gliding carries you across the ground 3× faster than before (57 m/s, 78 m/s with the Air artifact) while sinking at the same gentle rate, so a single glide covers about three times the distance.
  - **Glider redeploy:** press Space (A / Cross) at any height to open the glider, and again to close it and dive. Switch as often as you like until you're 70 m above the ground; below that the glider opens by itself and stays open.
  - Four propellers, engine drone, wind and a short intro theme.
- **The storm:** six shrinking phases. A supply drop arrives with each of phases 2–5.
- **Bots:** 59 per match, five skill tiers drawn with the spec's odds (30/30/22/15/3%). Bots obey line of sight, view cones, reaction time, range, ammo, fire rate and projectile travel. In testing, measured accuracy was roughly 15–25%, 30–35%, 40–50% and 55–65% for the lower four tiers, and about 90% for elite bots (from a smaller sample). Bots loot, open doors, heal, build cover, follow the storm, revive teammates, chase artifacts and use elemental powers.
- **Elemental powers:**
  - **Five** permanent artifacts (Fire, Earth, Air, Water and the new **Electricity**), at most one of each per match, appearing with the spec's 40/40/17/3% odds.
  - Powers show as **auras around the body**, not as things held in the hand: flames along the arms and shoulders, rings of water orbiting the chest, wind spirals climbing the legs, stones orbiting the body, and arcs crawling over the body. The aura flares when you cast.
  - Each element has a clear role:
    - **Fire:** offence, with explosions, burning and area denial.
    - **Water:** defence. **Tidal Barrier** wraps you in a rotating sphere of water that absorbs 125 damage, splashes where it's hit and bursts when it breaks.
    - **Air:** mobility. **Wind Burst** (5-second cooldown) throws enemies back and launches you on a long, floaty, wind-carried leap of about 45 m toward where you look. Air holders also run 12% faster, steer better in mid-air and glide fastest.
    - **Electricity:** speed and precision. A fast Arc Bolt that jumps to a second target, **Chain Lightning** (up to four targets), **Static Field** (stuns, slows and damages) and **Voltaic Dash** (blinks through enemies).
    - **Earth:** durability and control. It cuts incoming damage by 10% and has walls, ground waves and slams.
  - Every ability has a cast pose and its own particles and sound. They wake 90 seconds after the drop, and an artifact drops when its holder is eliminated.
  - Every power has its M1 attack at the spec's damage and fire rate, plus three abilities with their own cooldowns.
  - Each power also has an Elemental Supremacy Super Attack. It charges with 5 eliminations while carrying the power and has a 100-second cooldown. It shows a warning ring before it lands, and its damage is capped below a full-health kill.
- **Seasonal events (UTC calendar, editable in `CONFIG.events`):**
  - Haunted Frontier: Pumpkin Warden boss, Spectral Core, Nightfall look.
  - Winterfront Festival: Frostbound Sentinel boss, Aurora Core, snow and gifts.
  - Independence: 1776: flags and fireworks.
  - Both bosses have 100 health and 1,000 shield.
- **Mini-bosses (`src/09c-minis.js`, locations in `src/03e-minis.js`):** four small locations, each guarded by its own boss from the very start of every battle royale match (all four at once, one of each).
  - **Stats, all four:** exactly 200 health and 350 shield (550 total), much weaker than Voltar. They never build, and they use the normal bot rules: line of sight, view cones, reaction time, per-shot accuracy, real magazines, reloads and weapon ranges. Hitboxes and collision grow with their size.
  - **Commander Hale, the Warmaster, at Ironwatch Outpost:** green and charcoal uniform, heavy vest, a beret with a gold badge, commander's bars and stars. He carries the **Tactical AR-42** (about 65% accuracy) and fires controlled 3–5 round bursts. He takes cover while reloading or when his shield is down, and moves to new angles while still firing. **Tactical Barrage** (16 s cooldown): he radios for one second, then six shells land around where his target stood. Each landing spot shows a red ring 1.3 s or more before it lands (24 damage each).
  - **Ragnar, the Frostborn, at Frostfang Keep:** iron helmet with a nose guard, a braided red beard, a fur mantle, and the **Frostcleaver** battle axe (40 per swing). He moves 45% faster than a player and sidesteps when hit. **Berserker Rush** (10 s cooldown): he roars while a red lane shows his path, charges in a straight line (no homing), then raises the axe over a red circle for 0.55 s before it lands for 60 damage. After the strike he recovers for 0.8 s. Leave the lane or the circle and it misses.
  - **Morrow, the Relic Keeper, at Gloamwatch Ruins:** burgundy and charcoal armor, a hood, a gold mask with glowing eye slits and a relic medallion. He uses the **Relic Burst Rifle** (3-round bursts, about 70% accuracy), keeps his distance (he backsteps when you get within about 14 m), and moves between cover positions. **Phantom Decoy** (15 s cooldown): in a puff of smoke two look-alikes run off to the sides while he slips away. They are scenery only: no hitbox, no damage, not shown on any map, never targeted by bots, and they vanish after 5 s or when you walk up to them.
  - **Vexa, the Marsh Stalker, at Mirefang Camp:** a hooded swamp hunter in leather with a bolt bandolier, a tooth necklace, feathers and a quiver. She fires the **Marshfang** repeating crossbow (about 60% accuracy), moves every few seconds to a spot behind a tree or bush, rolls aside when hit, and is 15% quicker than a player. **Thorn Snare** (12 s cooldown): she throws a ring of thorns that arms on the ground. Stepping in snaps it shut for 10 damage and a 60% slow for 2 s, and you can still walk out. At most three are out at once and each lasts 14 s.
  - **Rewards (once per boss):** their signature weapon at Legendary, ammo for it, a Shield Pot and a pack of Minis, wood, brick and metal, and 125 Credits for whoever eliminates them (real matches only). Their weapons only come from them, and the Armory says where.
  - **Locations** (open ground between the major POIs, clear of roads, rivers and bridges; they get their own flattened plot and no new roads):
    - **Ironwatch Outpost** (a hill between Ironclad Airbase and Meadowbrook): sandbag/HESCO walls with two gates, zig-zag sandbag cover, a command building, barracks, a lattice communications tower with containers and dishes, two watchtowers with stairs, crates, a flag and floodlights.
    - **Frostfang Keep** (the snowfields between Summit Lodge and Obsidian Forge): a sharpened-log palisade hung with round shields, two stone gate towers with braziers, a longhouse with crossed gable beams, two huts, a fire pit, weapon racks, banners and an antler totem.
    - **Gloamwatch Ruins** (a meadow between Grand Stadium, Neon Harbor and Sunstone Desert): broken mossy curtain walls, a gate arch, a ruined keep tower, an old chamber and a collapsed one, broken and toppled columns, and a **crypt under the courtyard**: stairs down through a hatch to a vaulted room with sarcophagi, candles, a relic altar and a hidden chest.
    - **Mirefang Camp** (the swamp near Murkwater Bayou): two crossing water channels shallow enough to wade, three shacks on stilts with rusty corrugated roofs and stairs, boardwalks (some under arched corrugated canopies), a lookout platform, and supply chests hidden in the reeds.
  - **Orange labels (#FF9A32):** the full-screen map (with a ☠ marker on each living boss), the minimap when you're near, a floating orange name over each location in the world (it fades as you arrive and dims once the boss is down), the location name in the HUD, and an orange boss bar with the boss's name, title, location and special. The major locations keep their white labels.
  - **Playground:** Training panel → Bosses has a spawn button for each one.
- **VOLTAR, the Mechanical Enforcer (world boss, `src/09b-voltar.js`):**
  - **When and where:** in every battle royale match, the moment the first storm circle finishes closing, a giant lightning blast strikes the open street nearest the middle of Meridian City and Voltar rises out of it. The strike knocks nearby players back but does no damage. It is the only lightning in his kit. In the Playground, **Training panel → Bosses → Spawn Voltar** drops him in front of you with the same entrance.
  - **Stats:** 500 health and 500 shield, 1.5× a player's height (hitboxes and collision grow with him), about 65% accuracy and 0.7 s reactions. He never builds.
  - **Look:** matte-black armor with dark purple panels and several greens, mechanical joints with turning gears, pistons on the arms and legs, reinforced shoulders, a power pack with exposed gears, and a robotic helmet with a glowing green visor.
  - **Mechanical aura (always on):** turning gears, orbiting armor plates and small gears, two mechanical rings, a band of green and purple holographic glyphs and a glyph ring on the floor, hydraulic steam from his exhaust stacks and knee vents, and small green and purple particles.
  - **GEARSTORM-9 (Exotic AR):** 23 body / 34.5 head (the game rounds damage to whole numbers, so a headshot shows 35), 4 shots a second, 30-round magazine, 2.5 s reload. **Precision Calibration:** each consecutive hit cuts spread and recoil by 15% (up to −60%), and two misses in a row reset it.
  - **Gear Burst** (6 s cooldown): a short wind-up, then a spinning gear projectile with a small impact burst (30 direct, splash in 3.5 m).
  - **Servo Shield** (12 s): armor plates spin up around him and halve incoming damage for 4 s. He raises it when he is taking heavy damage.
  - **Overdrive** (18 s): a hydraulic dash with steam from his knees, ending in a ground slam (25 damage in 4.5 m).
  - **AI:** the normal bot rules (line of sight, view cone, reactions, per-shot accuracy, real magazines and reloads with finite ammo). He switches between the GEARSTORM-9 and an Epic shotgun by range. He takes cover out of his target's sight while reloading or when exposed without his shield, swings round to new angles while still firing, and stays within 150 m of where he landed.
  - **Phases:** Phase 1 "Mechanical Guardian". At 500 or less health + shield he enters Phase 2 "Overclocked": the aura turns faster and brighter and ability cooldowns are 40% shorter. Damage and accuracy don't change. A boss bar at the top of the screen shows his shield, health, phase and Servo Shield.
  - **Rewards:** the Exotic GEARSTORM-9, one high-rarity weapon (supply-drop odds), two Shield Pots, and 350 Credits to whoever eliminates him. Credits are only paid in real matches, not the Playground.
  - In online matches the host's game runs him, and everyone else sees his position and health from the host.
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
- **Modes:** Solo, Duos, Squads, Zero Build, Elemental Chaos, Playground and Tutorial.
  - **Tutorial** (the button above the party panel): 18 steps covering looking, moving, sprinting, jumping, crouching and sliding, harvesting, building walls, ramps, floors and roofs, switching materials, opening a chest, picking up and firing a weapon, aiming, reloading, healing, the inventory, the map and an elemental power. Each step shows the key it's bound to (rebinds included), waits until you actually do it, and shows your progress. You can skip any step. Finishing returns you to the lobby.
  - **Playground** (in the mode list) is the old free-practice Training Grounds. It has target dummies with adjustable health and shields, every weapon on a rack, all seven powers, and nothing counts toward progression.
- **Progression:**
  - Levels, XP and earned Credits, three daily and three weekly challenges, and a career page with bot eliminations counted separately.
  - **The Outbreak Pass** (20 tiers) and **The Elemental Pass** (200 tiers). They share XP, every tier has a real reward, and tier 200 is The Moonwalker.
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
  - skyscrapers with glass curtain walls, mullions, corner columns, parapets, rooftop plant rooms and antennas
- **Male and female bodies (`src/04b-human.js`, `src/04c-body.js`):** two body structures, each sculpted from its own anatomy rather than one mannequin rescaled.
  - **Male:** broader shoulders with a V-taper through the lats and trapezius, a longer ribcage, a straighter waist, a narrower pelvis, a thicker neck. Builds: **Lean, Average, Athletic, Broad, Heavyset** (Heavyset adds a belly).
  - **Female:** narrower shoulders, a shorter ribcage, a higher, narrower waist, a wider pelvis with the hip joints set further apart and fuller outer thighs, a bust, a slimmer neck, slimmer wrists and ankles. Builds: **Lean, Average, Athletic, Strong, Broad, Curvy** (Curvy is an hourglass: a much fuller bust, wide hips and glutes, a narrow waist and long legs).
  - **Different skeletons:** each build has its own leg and arm length, pelvis height and shoulder and hip spacing. The animation rig is built from the same numbers, so joints, feet and hands line up on every build, and every animation (idle, walk, run, sprint, jump, land, crouch, slide, swim, climb, shoot, reload, build, abilities, emotes) runs on all of them.
  - **Clothing fits each body:** outfits are painted onto the body itself, so a shirt, trousers or armour follows that body's shoulders, chest, waist and hips with nothing stretched or clipping. Necklines, waistbands, sleeves and trouser legs are measured along each build's own torso and limbs, so they end in the same places on every body. Armour plates, collars, chains and packs are placed on the body's surface for that build.
  - **Faces:** eight face shapes (jaw, chin, nose, cheekbones), each with a male and a female form (stronger jaw, brow and nose; or a softer jaw, higher cheekbones, fuller lips and a finer brow).
  - **Skins:** every skin has its own body: soldiers and knights are Athletic or Broad, mascots and big characters Heavyset, dancers and pop stars Athletic, Lean or Curvy, guardians Strong or Broad. Franklin is now a man. Bots are an even mix of male and female: a female bot usually wears a skin made for a female body, otherwise any skin refitted to a female body (and the same for male). Bots wearing the same skin also vary their build and face.
  - **Locker → Outfits → Body:** keep the skin's own body or choose **Male** or **Female**, any build and any of the eight faces. It applies to whichever skin you wear, in the lobby and in matches.
  - **Fair play:** body type and build are cosmetic only. Every body has the same hitbox, health, shield, speed, jump, stamina, damage and aim.
- **Size:** every person (you, bots, bosses, merchants and training dummies) is twice the old size, about 3.8 m tall, set by `ACTOR_K` in `src/01-core.js`. Hitboxes, collision, eye and aim heights, melee reach, the camera, gliders, swimming depth and how close you need to be to pick things up all scale with it. People move 1.5x as fast to suit the size (walk about 10 m/s, sprint about 16 m/s) and swim much faster (about 14 m/s). Jump height is unchanged. Vehicles are twice the size too (bodies, collision and wheels), with 1.5x the top speed and acceleration, and they're probed front and back at their own width so they don't snag on trees beside the road. Spawns move a vehicle clear of rocks and walls. Chests (`CHEST_K`) and everything dropped on the ground (`PICK_K`) are twice as big.
- **Inside the storm:** the daylight drains away and the sky and clouds turn black-violet, thick dark purple fog closes in to a few dozen metres, and the screen darkens at the edges with a slow heartbeat pulse. Dark wisps tear past, violet lightning strikes nearby with delayed thunder and a purple flash, and a low drone plays under everything. It all fades back out as you leave.
- **Playground: immortal and respawn.** The Training panel's **You → Immortal** toggle (remembered between visits) makes you take no damage from anything. With it off, being eliminated no longer ends the Playground: you respawn at the training spot 3 s later with full health and shield and everything you were carrying. The panel scrolls on short screens.
- **Aiming:** your shots travel down the crosshair line (starting level with your chest), so what's under the crosshair is what you hit, even when the gun's barrel is beside a corner. It never lets you shoot through a wall you're pressed against. Tracers still leave the barrel.
  - **Spread is a cone and the crosshair shows it:** each shot lands inside a circle around the crosshair, weighted toward the centre. The crosshair arms open to exactly that circle: wider from the hip, moving or in the air; tighter aiming down sights or crouched. A sniper's scope hides it.
  - **Shotguns** have a much wider cone (about 7.5 degrees from the hip, 5 aimed, 1.55x the old spread) shown as a large circle reticle, and their pellets fan out in an even ring pattern inside it.
- **Bots and walls:** a bot that can't get past something chops through it with its harvesting tool (walls, built pieces, trees, rocks; it opens doors) and keeps the materials. Bots no longer mistake hopping on the spot for progress.
- **Sprint dash:** sprint, jump, then press jump again in mid-air to dash forward (about 27 m). It costs 30 stamina, once per jump.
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

There are 65 outfits. The 12 "Spotlight Collection" characters keep the performer and athlete roles from the character sheet. They have **original names, colours and outfits**, with no real faces, jersey numbers or logos. The spec's own §47 notes that parody names of real people aren't cleared for commercial use. The Independence outfits are stylised historical figures with descriptive names. Zeyro and The Moonwalker are in the Elemental Pass. The Moonwalker is a faceless display mannequin with a smooth, featureless head, in a black open-front sequin jacket with white sleeve bands, a white crew-neck tee, slim black trousers, a black belt with a silver buckle, polished black dress shoes and a black felt fedora.

Every character, whether player, bot, NPC, training dummy, boss, or in the lobby or locker, is built by one system (`src/04b-human.js` and `src/04c-body.js`) on the same skeleton and hitbox. Outfits change only looks, never gameplay.

- **One continuous body.** Each body is sculpted from anatomical volumes: ribcage, abdomen, pelvis, glutes, chest, lats, trapezius, deltoids, biceps, triceps, forearms, quads, kneecaps and calves. These are blended into a single smooth skin and bound to the skeleton, so shoulders, elbows, the waist, hips and knees bend without seams. Every skin shares one house build: slim and straight, with narrow shoulders, long legs and light muscle tone. Feminine skins keep the same shape, slightly narrower at the shoulders and waist, a little fuller at the hips, with a light bust.
- **Clothing on the skin.** Each outfit is painted onto the body as fabric, with crisp hems, stitching, folds at the elbows, knees and waist, and a little thickness. Shirts, jackets, hoodies, jerseys (stripes and hoops), tank tops, sequin halter tops, shorts, trousers, skirts, socks and belts are all done this way. Fabrics include cotton, denim, leather, athletic mesh, knit, canvas, sparkling sequins and metal. Skirts, coat tails, collars, chains, buttons and armour plates are separate pieces.
- **Faces.** Each head is sculpted in one piece in five shapes: skull, jaw, chin, cheekbones, brow, nose and lips. Eyes have a fibrous iris, pupil, glossy cornea and highlight, and the lids blink. Brows and lashes sit on top. Eyes glance around and follow your aim, and expressions change for effort, a wince when hit, a squint when aiming and a smile when emoting.
- **Hair.** Flowing styles (long waves, ponytails, short cuts, buns) are layered cards of fine strands. Curls, afros, braids, locs and dreads (with coloured tips) are individual strands. Long hair, skirts and coat tails swing with movement.
- **Movement.** Walking and running follow a human gait. The opposite arm swings with each leg as a whole from the shoulder joint, and the shoulder rolls forward and back with it. Elbows stay relaxed (only a moderate bend when running) and bend a little more on the forward swing, and the wrist follows a beat behind. The hip swings the thigh, the knee folds as the leg swings through and straightens for the heel strike, and the ankle lifts the toe and then pushes off behind. The pelvis dips toward the swinging leg. The legs point where the body travels, so strafing and backpedalling look different from running forward. Characters shuffle their feet when turning on the spot, flinch when hit, and reach to interact. Hands grip whatever they hold.
- **Surface textures (Poly Haven).** Wooden walls, floors and wood builds use photo-scanned *Hinoki Planks*. Stone, brick and plain walls carry the grain and hairline cracks of *Concrete Wall 009*, and metal uses *Corrugated Iron*. Open ground has *Rocky Terrain 02* (grass with scattered stones), while cliffs, steep slopes and boulders use *Dark Rock 02*. Floors are textured too: wooden houses have hinoki planks, stone and brick houses have terracotta *Brown Floor Tiles*, and metal buildings (outposts, hangars, the foundry) have black *Rubber Tiles*. Tower lobbies and offices also use the terracotta tiles instead of a drawn checkerboard. Each texture is laid on in world space with its normal map, so walls get real relief: planks, ridged iron, pitted concrete. They work as detail on top of each surface's own colour, so painted houses keep their paint and snow and sand keep their tone. Up close they are at full strength; further away they fade to a lighter touch, so the tiling never shows across the map.
- **Character design (Quaternius).** Up close (the close-up and near levels), every human body uses the Quaternius *Universal Base Characters* superhero meshes, male or female. Each of the 11 builds gets its own copy, posed into the game's skeleton and fitted part of the way toward that build's shape (lean, broad, heavyset, curvy…), so the builds still differ. It is skinned to the same 12 joints, so animation, hitboxes, hands, shoes, hats and the painted-on outfits work as before. The kit also provides the face (eyes, brows, painted lips and shading), the skin normal map, and the buzzed, side-parted, long, bun and beard hairstyles, tinted to the outfit's hair colour. Other hairstyles keep the game's own. Hats, helmets, masks and other headwear are refitted to the larger, rounder head, so they sit on it rather than inside it. The shoulders are narrowed and the trapezius lowered so nobody looks hunched, and the builds' proportions are exaggerated so they read differently from across the map. The six female builds each have their own silhouette: a tall, slim Lean; Average; a toned Athletic with wider shoulders; a broad-shouldered Strong with heavy arms and legs; a solid, thick-waisted Broad; and an hourglass Curvy. Mascot costumes and far-away characters use the game's own body.
- **Motion capture (Mixamo).** Running and sprinting, swimming, treading water and dying are motion-captured clips. Each was converted once into joint rotations for the game's skeleton and blended over the hand-made animation. The run's stride is locked to the feet's travel. While you hold a weapon the clip drives only the legs and hips, so aiming stays steady. Swimming blends into treading water as you slow down. Eliminated players play out the death fall instead of tipping over.
- **Animation library (Quaternius).** Everything else people do also uses motion-captured clips, from the *Universal Animation Library*: standing idle (eased to a natural, upright stance with the feet under the hips), walking, jogging and sprinting (the run stays Mixamo's), crouching and crouch-walking, jumping (take-off, mid-air, landing) and a roll after a long drop, driving, kneeling to revive a teammate or to patch up with a med item, melee swings (an overhead slash, or a straight strike for light weapons), spellcasting, reloading, opening chests, doors and supply drops, picking things up, flinching when hit, vendors and squadmates chatting in the lobby, and the Side Groove emote. Like the Mixamo clips, each is converted once into the game's skeleton. Every walk and run cycle is lined up so the same foot leads, and the stride follows how fast you're actually moving. Walking backwards plays the cycle in reverse, and strafing turns the legs toward where you travel while the chest keeps facing the aim. Clips that only involve the hands (reloading, casting, picking up) drive just the upper body, so you can still move while they play. The Moonwalker walks with a formal stride. Skydiving, gliding, sliding, being knocked down, building and aiming a gun have no matching clip, so they keep the hand-made animation.
- **Level of detail.** There are three detail levels: close-up (within about 11 m), near (within about 38 m) and far. Faces, fingers and strand hair are hidden on far characters. Every body and head is sculpted ahead of time while the menus are open, so nothing stalls mid-match.

## Owner codes

Settings has a hidden **Codes** tab. To show it, click the **Network** tab five times quickly (within about six seconds). Enter a 16-character owner code (dashes and letter case don't matter) to unlock a group of owner abilities on that device:

- **Owner** — every ability below.
- **Survival** — god mode and a full heal.
- **Supplies** — infinite ammo (no reloads) and infinite building materials.
- **Vault** — unlock every cosmetic, max both passes, add credits.
- **Arsenal** — a top weapon loadout and supply drops on demand.
- **Mobility** — fly (Jump rises, Crouch descends), super speed, teleport by clicking the full map.
- **World** — freeze or advance the storm, lock the weather, become invisible to bots, eliminate every opponent.

Unlocked groups and switched-on abilities are saved with your profile. **Lock owner abilities on this device** clears them. The tab works from the main menu and from the pause menu during a match. After five wrong codes, entry is locked for 30 seconds.

The codes are not in the source. `src/14b-admin.js` holds only salted SHA-256 hashes of them. The check runs on the player's device. That stops casual guessing, but it is not server-grade security.

## Online play

Online play works when the game is opened as a Claude artifact by someone signed in to claude.ai. Opened as a local file, or by someone who isn't signed in, the game runs offline exactly as before.

- **Account.** Your claude.ai sign-in is your account; there is no separate password. Your in-game gamertag is set in **Career → Rename**. The header chip shows **Online** or **Offline**.
- **Cloud save.** Your profile (level, XP, credits, cosmetics, passes, Armory) and your settings are saved to your account a few seconds after each change, and are private to you. On a new device you get your cloud copy. When a device has local progress too, the two are merged: every unlock from either side is kept, along with the higher XP and pass progress, and the newer wallet.
- **Friends.** Share the artifact with friends and give them **can interact** access (people with view-only access can't join rooms). Everyone with the page open appears in the Play tab's **Online** list. Press **Invite**, and they press **Accept** in their **Invites** list.
- **Party sizes.** Solo 1, Duos 2, **Trios 3** (new mode), Squads 4. The Playground, and any future custom modes, take up to 10. The party leader picks the mode and presses Play, and everyone follows.
- **Servers.** Each Battle Royale server has 100 places. Your party joins the oldest open server with enough free places for all of you, or opens a new one. A server waits up to 25 seconds for players, then starts; bots take every place no real player filled. A server that has started, or is full of 100 real players, is closed, and the next players get a new one. A party always stays on one team; strangers are on other teams.
- **Playground with friends.** Your party gets its own Playground with no bots and no storm.
- **How it syncs.** Each player's own game runs their character. One player (the host) runs the bots, the storm, the boss, supply drops and loot spawns. If the host leaves, another player takes over. Loot and chests are laid out the same on every player's screen from a shared seed. Hits, eliminations, downs, revives, pickups, chests and builds are sent as events.

Limits:

- Each player's game reports its own hits, so cheating is only as hard as editing your own browser. There's no server that checks shots.
- Vehicles, element abilities and building edits are only partly synced. Other players see you move while driving or using an ability, but not every effect.
- Owner codes are switched off in online matches, except for cosmetics, passes and credits, which only affect your own profile.
- There's no voice or text chat.

## Not included (needs a server or wasn't built)

- **Dedicated servers.** Online play (above) runs between players' browsers, with one player as host. There are no dedicated servers, no server-side anti-cheat, and no voice chat.
- **Real-money payments.** Credit packs, a paid Elemental Pass and donations need a payment provider (e.g. Stripe) and a server. The passes are free in this build, and no checkout is faked.
- Bots don't drive vehicles. There's no editing or repair of built pieces and no touch controls.
- **Weapon attachments** (optics, muzzles, magazines, grips, stocks) don't exist yet. The inventory says so plainly rather than showing stat changes that wouldn't happen in play.
- Damage isn't validated by a server. Offline, all damage is computed locally; online, the owner of the target (the player, or the host for bots) applies hits that other players report.
- The grottos are caves built into hillsides out of rock. The terrain is a heightfield, so there are no tunnels that run beneath the ground itself. Rivers have a flowing, animated surface, but there is no fluid simulation, and puddles are shown as the ground darkening rather than as reflective pools.
- Water's Maelstrom and Air's Gale Lance were replaced by Tidal Barrier and Wind Burst to give each element a distinct role.
- The spec named both Water's third ability and its Super "Leviathan's Wrath". The ability is called **Abyssal Crest** here.

## Editing the game

The source is in `src/`, numbered in load order:

| Files | Contents |
|---|---|
| `01-core` | config and content |
| `01z-online` | online play: account, cloud save, lobby, parties, matchmaking and match sync |
| `02b-art` | art kit: palette, quality presets, foliage/building/water/storm materials, trees, clouds, ground cover |
| `03-world`, `03b-biomes`, `03c-towers` | terrain and locations; the expanded world (biomes, rivers, lakes, bridges, new locations, chunked terrain); skyscrapers with interiors |
| `04-character`, `04b-human`, `04c-body` | hats, gliders, weapons and animation; characters, faces and hair; the sculpted skinned body, head and cloth shader |
| `04e-heroes`, `04f-anim` | the Quaternius character meshes fitted to each build; the motion-captured clips (Mixamo and the Universal Animation Library) and when each plays |
| `05-combat` | combat |
| `06-build-loot` | building and loot |
| `08-elements`, `08b-auras` | elemental powers; auras and the new abilities |
| `09-bots` | bot AI |
| `10b-weather` | weather, wildlife flocks, ambient sound |
| `11-match`, `11b-skybus` | match flow; the Skybus and skydive |
| `14-menus` | menus |

Run `./build.sh` to rebuild `../breakpoint.html`. Files in `assets/` (images, `.glb` models and `.json` clip data) are embedded into the page by the build.

**Third-party assets:** the character meshes, faces and hairstyles are *Universal Base Characters* by Quaternius (CC0). The sky and lighting come from the *Kloofendal 48d Partly Cloudy* and *Meadow* HDRIs from Poly Haven (CC0), and the surface textures are Poly Haven's *Hinoki Planks*, *Concrete Wall 009*, *Corrugated Iron*, *Rocky Terrain 02*, *Dark Rock 02*, *Brown Floor Tiles* and *Rubber Tiles* (CC0). The run, swim, tread-water and dying motions are from Mixamo (Adobe), used under Mixamo's terms, which allow them in games. All other motions are from the *Universal Animation Library* by Quaternius (CC0). Balance numbers such as prices, drop rates, storm timings, bot skill and event dates all live in `CONFIG` in `src/01-core.js`.
