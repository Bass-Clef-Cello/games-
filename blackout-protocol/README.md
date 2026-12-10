# Blackout Protocol

An asymmetric multiplayer horror game for the browser: **one Hunter versus up to four Survivors**.
Survivors hack terminals to power the exits, then get out. The Hunter strikes them down,
carries them to Stasis Cradles and freezes them before they can escape.

Everything is original: the names, six maps, procedural textures, character rigs and
synthesized audio. There are no external art or sound files.

## Run it

```bash
cd blackout-protocol
npm install
npm start            # http://localhost:8080
```

Open the page in one or more browsers. **Quick Play** joins or creates a public match,
**Create Private Match** gives you a 5-letter code that friends can enter in **Join**, and
**Play Offline** runs the whole server inside your browser against bots. Offline progress is
saved in localStorage.

Environment variables: `PORT` (default 8080) and `DATA_DIR` (default `./data`, where
`profiles.json` is stored).

Tests:

```bash
npm test             # simulates whole rounds headlessly and checks every map
node tests/maps.js dump research   # ASCII floor plan of a map
```

## How a round plays

`lobby → intermission (map vote) → map reveal → loading → role reveal (Hunter picks an
ability) → 15 s survivor head start → hunt → exits powered → escape → results → rewards →
back to the staging hall`

* Terminals needed = survivors + 1; one extra terminal always spawns. Skill checks appear
  while hacking. A miss costs a little progress, flashes an error and pings the Hunter.
  Two survivors on one terminal hack 60% faster.
* When the last required terminal is done, the exits power up (red → amber). Opening one
  takes about 12 s at its console. Once open it turns green and stays open, and survivors
  must physically run through it.
* The Hunter's strike downs a survivor. Downed survivors are bound, carried (they wriggle
  free after a while) and sealed in a Stasis Cradle, which drains them. A teammate can
  release them, and the damage they already took stays.
* A round ends when every survivor has escaped or been frozen, or when the timer runs
  out. Survivors win if anyone escaped.

### Controls

| | Keyboard & mouse | Gamepad | Touch |
|---|---|---|---|
| Move / look | WASD + mouse | sticks | left stick area / drag right |
| Run | Shift | LT / L3 | » toggle |
| Jump (double jump as survivor) | Space | A | ⤒ |
| Crawl | C / Ctrl (automatic in vents) | B toggles | ⇩ |
| Interact / skill check | E or F (survivors: click) | X | ✋ or tap the prompt |
| Hunter strike | Left click | RT | ⚔ |
| Hunter ability | Q or right click | RB / Y | ✦ |
| Chat / menu / zoom | Enter / Esc / wheel or V | Start | ☰ |

### Hunter abilities (pick one each round)

* **Runner**: +35% speed for 6 s (35 s cooldown).
* **Stalker**: silent for 14 s, with no survivor heartbeat warning and fast doors and
  vaults (40 s cooldown).
* **Seer**: see every survivor not hiding in a locker for 6 s (45 s cooldown).

### Maps

Helix Research Facility · Meridian Airport · Blackwater Penitentiary · Ashgrove High School ·
Deepcore Complex · The Yellow Interval. Each map has two floors, vents only survivors fit
through, windows (fast for survivors, slow for the Hunter), lockers, stairs, several routes,
15 terminal spots, 5 cradles and 2 exits.

## Progression & cosmetics

XP and **shards** come from hacking, rescues, escapes, captures, eliminations, wins and simply
playing. Rewards are granted once per match, on the server. Each level-up also gives a
shard bonus. The shop sells outfits, Hunter appearances, core gems, cradle themes, footstep
effects, victory animations, titles and nameplates, in rarities from Common to Mythical.
Cosmetics never change gameplay. The trading post swaps items and shards with players
(they confirm) or bots (they want a fair deal).

## Architecture

```
shared/   simulation used by the server, the offline mode, client prediction and bots
  world.js     grid world: cells, thin walls/doors/windows/vents, props, collision queries
  maps.js      the six maps + lobby, built in code and decorated from a seed
  physics.js   character movement (walk/run/crawl/double jump/step/ground snap)
  interact.js  interaction rules; the client's prompts and the server's validation share them
  match.js     authoritative round: roles, terminals, skill checks, cradles, exits, abilities
  core.js      rooms, matchmaking, round state machine, rewards, shop, trading, bots, reconnects
  bots.js      survivor and hunter AI on an A*/Dijkstra navigation graph (nav.js)
server/   Node HTTP + WebSocket server and the JSON profile store
client/   Three.js renderer, procedural textures/models, WebAudio synth, HUD and lobby UI
```

The server is authoritative. Clients send input samples (movement and edge-triggered actions).
The server enforces a real-time budget, so a client cannot simulate faster than real time
(speed hacks). It validates every interaction with the same rules the client uses for its
prompts, checks skill-check timing against measured round-trip time, owns cooldowns, timers and
captures, and pays out rewards once per match id. Clients predict their own movement and
reconcile against acknowledged inputs, and they interpolate everyone else 110 ms in the past.
If a player disconnects mid-round, AI keeps their character in play until they reconnect with
the same profile token. Nobody can join a round already in progress: new arrivals wait in the
staging hall for the next one.
