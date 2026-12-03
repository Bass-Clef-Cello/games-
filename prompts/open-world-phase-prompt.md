# Prompt: Open-world Jerusalem phase for Faith & Betrayal

> Copy everything below the line into a new request when you're ready. Nothing here has been added to the game.

---

Add an open-world exploration phase to **Faith & Betrayal** (`faith-and-betrayal.html`). Build it as a **separate test copy first** (`faith-and-betrayal-open-world-test.html`) and do not change the real game until I approve the test.

## The idea

When a round starts, the first stage becomes a **6-minute third-person exploration game**. Each player controls their own character and walks around a small area of Jerusalem, from the **Upper Room (the house of the Last Supper)** to the **house of the Pharisees** (where Judas passes them information). Everyone except Judas has tasks. Tasks give the stage a purpose and earn clues that bring the faithful closer to finding Judas. Judas has no real tasks but can pretend to do them, and can sabotage as he does now. Everything else in the game works the same. This is the same game with an open world added.

## Where it fits in a round

- The open-world stage **replaces Phase I (Discussion)** and lasts **6 minutes** by default. Show a visible countdown. Keep the timer presets editable in Custom Game.
- The Event Card still comes first. The Mission, the Pharisees Move and the Council Vote still follow in the same order with the same rules.
- When the 6 minutes end, everyone is brought back to the Council table. Hold a short **Gathering** (about 60 to 90 seconds) to talk over what was seen, then continue to the Mission.
- Keep the old table-only Discussion as an option in Settings and Custom Game ("Open world: on/off") so the classic game still works.

## The map (small, hand-built, one screen of walking each way)

Locations, in walking order:
1. **The Upper Room**, the house of the Last Supper. This is the start point, with the table, the basin and the bread.
2. **The lower city streets and market**, with stalls, a well and a potter's yard.
3. **The Pool of Siloam.**
4. **The Temple courts gate.**
5. **The house of the Pharisees**, where Judas meets them. Treat it as a restricted area: anyone seen going in or out is noted.

- Draw it in the game's existing candlelit gold-and-obsidian style, at dusk or night. It should feel like the hub and the table, not a different game.
- The world is **2.5D or top-down with a third-person camera** that follows your character. Keep it light enough to run in one HTML file in the browser with **no external libraries and no downloaded assets**. Draw everything in canvas or SVG, as the game already does.
- Characters use their existing portraits and avatar colours, with name tags above their heads. The private name colours still apply: Jesus sees Himself in neon white and Peter in neon cyan, Peter sees the same two, and Judas sees only his own name in red.

## Controls

- **Desktop:** WASD or the arrow keys to move, **E** or **Space** to interact, **Tab** for the task list, **Esc** for the menu.
- **Phone:** an on-screen joystick at the bottom left and an **Interact** button at the bottom right. Tap a task on the list to see where it is.
- **Accessibility:** a "Click to walk" option (click or tap a spot and the character walks there) and full keyboard play. Reduced motion turns off camera sway and particles. Every task works without timing reflexes.

## Tasks (for everyone except Judas)

- Each faithful player gets **3 to 5 tasks** per round, spread across the map. Each takes **5 to 20 seconds** of holding Interact or doing a simple mini-game with no luck in it.
- Example tasks: fill the water jar at the well, carry bread to the Upper Room, light the lamps on the street, buy oil in the market, wash the feet at the basin, give alms at the Temple gate, deliver a scroll, mend a net.
- **Tasks earn clues** that bring the faithful closer to Judas. For example:
  - a fact about where a player was at a certain moment ("Levi was seen near the house of the Pharisees after the third lamp was lit");
  - a fragment of the Pharisees' Ledger;
  - a footprint or dropped silver coin near the house of the Pharisees.
- Clues are real evidence from the game, **never random**. There are no dice anywhere, as in the rest of the game.
- A shared **"Faithful work" bar** fills as tasks are completed. If it fills before the 6 minutes end, the faithful get a reward, for example one extra **Divine Revelation** question at the next Council, or the next sabotage is shown on the Ledger.

## Judas

- Judas has **no real tasks**. He sees a **fake task list** so he can blend in. Standing at a task spot plays the same animation, but it **does not fill the Faithful work bar**. A careful player can notice the bar didn't move.
- He can **sabotage like he does now** (False Teaching silence for 3 minutes, Sow Doubt for 2 mystery votes, and the others). Sabotages can be triggered **from anywhere on the map** with cooldowns.
- Add **world sabotages** that only exist in the open world:
  - put out the street lamps for 30 seconds, which shrinks everyone's view;
  - block a street for 30 seconds;
  - spill a water jar, which undoes one completed task.
- **Visiting the house of the Pharisees** is how Judas passes information. Every visit is noted. If anyone sees him go in or out, they get a witness clue. That is the risk Judas takes.

## Jesus and Peter

- Jesus and Peter do the faithful tasks like everyone else.
- **Divine Protection, The Shepherd Knows His Flock** and Jesus's other gifts work exactly as they do now.
- **Divine Revelation stays unchanged.**
- Give Jesus a gentle **"Shepherd's light"** that lets Him see a little further at night. Peter keeps **The Rock** and **Feed My Sheep** unchanged.

## AI players

- AI players walk the map with paths that make sense, do their tasks, and react to what they see.
- They remember who they saw near the house of the Pharisees and who stood at a task without the bar moving, and bring it up at the Gathering and the Council Vote.
- The AI Judas fakes tasks believably, picks safe moments to visit the Pharisees, and sabotages when it helps him.

## Multiplayer modes

- **Single-player:** the full open world as described.
- **Pass-the-device:** one shared screen can't keep everyone's view secret. Either skip the open world in this mode, or let each player take a **short private turn** walking the map. Suggest which is better, and default to keeping the classic table if unsure.

## Tests

- Keep every existing test passing (`edge.js`, `sim.js`, `hod.js`, `pages.js`, `i18n.js`, `local.js`, `first-run.js`, `play.js`, `name-colors.js`).
- Add an `open-world.js` Playwright test that plays a whole round on desktop and phone and checks that:
  - you can walk to every location and finish tasks;
  - Judas's fake tasks never fill the bar;
  - sabotages work from the map;
  - clues show up in the dossier;
  - the round moves on to the Gathering and the Mission when the 6 minutes end.
- Run an all-AI balance simulation and report Judas's win rate before and after.

## Deliverables

1. The test copy as a link I can play and a file I can download.
2. Screenshots of the map, a task, a sabotage and the Gathering, on desktop and phone.
3. A short list of anything you had to decide that I didn't specify.

Then wait for my approval before adding it to the real game.
