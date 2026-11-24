# OUTLANDS: BREAKPOINT

A 3D multiplayer battle-royale and open-world game built with Three.js and JavaScript.

## What's in this folder

| File | Contents |
|---|---|
| [`MASTER_DESIGN.md`](MASTER_DESIGN.md) | The complete master development spec: the world, movement, weapons, building and destruction, the Vanguard aircraft, 60-player matchmaking and bots, elemental powers, seasonal events and bosses, cosmetics, Credits, the Outbreak and Elemental passes, The Vault, donations, accounts, payments, servers, settings, controllers, and acceptance criteria. |
| [`breakpoint.html`](breakpoint.html) | **Outlands: Breakpoint — the new game built from the spec.** Open it in a browser. Source and full feature list in [`breakpoint/`](breakpoint/README.md). |
| [`outbreak.html`](outbreak.html) | **The game itself.** A single self-contained file (about 7,700 lines, 880 KB). Open it in a modern browser; it loads Three.js 0.170 from jsDelivr, so it needs an internet connection. Progress is saved in the browser's local storage. Online accounts turn on only when `window.OUTBREAK_CONFIG` supplies Supabase keys; none are included. |
| [`art/character-lineup.webp`](art/character-lineup.webp) | Reference render of the current character roster. |
| [`art/lobby-screenshot.png`](art/lobby-screenshot.png) | The original Outbreak lobby. |
| `art/breakpoint-*.png` | Screenshots of Outlands: Breakpoint (Super Attack, Winterfront event, building). |

The in-game title is currently **OUTBREAK**; the spec names the game **OUTLANDS: BREAKPOINT**.

## Character roster (reference render)

Shown left to right in `art/character-lineup.webp`, matched to the working names in the "Almost Famous Collection" (spec §47):

**Top row:** Bruno Earth · Taylor Shift · The Moonwalker · Queen B · Cristiano Goal-naldo · Messy Messi · Michael Jumpman · Serena Slam

**Bottom row:** XXX-Treme · Juice Galaxy · Good Bunny · Short Yet Sweet

> **Before release:** spec §46–47 says these characters must be independently designed and must not copy real people's likenesses, logos or signature outfits. The current render still has real-world identifiers (for example jersey numbers 7, 10 and 23, the "BULLS" jersey, sportswear logos, and the "XXX" and "999" shirts). Redesign them and have them reviewed before commercial use.
