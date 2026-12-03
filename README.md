# Faith & Betrayal

A candlelit social-deduction game for one browser tab. Thirteen seats sit at the Council table: Jesus, the hidden Shepherd; Judas Iscariot, the single betrayer; Saint Peter; and ten Apostles. The faithful hunt Judas while Judas hunts Jesus.

There are no dice anywhere in the game. Outcomes come from what players say, notice, vote and choose.

**Play:** open `faith-and-betrayal.html` in any modern browser. Everything is in that one file. It needs no server and no install, and it keeps your progress in the browser's local storage.

## What is inside

- **The Council game.** Each round runs through an Event Card, then Discussion, the Mission, the Pharisees Move, and the Council Vote. The vote has its own stages: nominations, last words, a secret ballot, a sealed lock, a staged reveal and an explained result.
  - Play solo against AI players, or with several people passing one device. A custom mode sets the number of rounds, how sharp the AI is, and the board.
  - Every AI player has a temperament and remembers accusations, defences, votes, Peter claims and contradictions. They react to the table and speak in context.
  - Each seat has a dossier showing its public record, flagged contradictions, what you privately know about that player, and your own Trust / Unsure / Suspect note.
  - The Pharisees' Ledger keeps a public trace of every night.
- **The House of David.** This is a separate mystery mode with 13 members of the household, a hidden vessel, locations, evidence, Temptation Cards and Judgment Gatherings. Resisting temptation costs **Resolve**, a resource you can see before you choose; there is no hidden chance roll. Prayer at the Temple restores Resolve. If you are the vessel, you get a second card, *Satan's Vessel*, and each night you choose who is tempted, with which card, and against whom. Open chat lets you type to the household; members you name answer, and accusations go on the record.
- **Logo and opening.** The game opens with a logo cinematic: the title appears, then the circle behind it, then the silhouette of Jesus. The same reveal opens every Council game. The hub shows the Last Supper banner, and the circle logo is the tab icon.
- **Private name colours.** In single-player, Jesus sees His own name in neon white and Saint Peter's in neon cyan, Peter sees the same two, and Judas sees only his own name in bright red. No one else sees them.
- **The hub**
  - Play: the main game, a custom game, and The House of David
  - Collection: characters, cards, collections and the Shop (in-game Silver only, never real money)
  - Scripture: all 150 Psalms in English and Latin, and the Library
  - Progression: quests, achievements and your profile
  - Settings
- **Accessibility and comfort.** Text scaling, high contrast, text labels on every marker, reduced motion, subtitles, full keyboard play (Escape closes dialogs and skips cinematics), and screen-reader announcements for phase changes. There are 11 interface languages, including right-to-left Hebrew.
- **Sound.** The game synthesises its own room tone, phase music and effects. To use your own tracks, put a file in any `MUSIC_CUES` entry's `src`.

## Open world test: Jerusalem at Night

`faith-and-betrayal-open-world-test.html` is a separate test copy. It has not been added to the real game yet. In single-player, the first stage of each round becomes a third-person walk through Jerusalem at night, from the Upper Room to the house of the Pharisees. The faithful do tasks for clues and fill a shared work bar. Judas fakes tasks, sabotages the streets, and slips into the Pharisees' house. Then everyone returns for a short Gathering at the table. It is built from `openworld/`:

```sh
python3 openworld/build.py   # faith-and-betrayal.html -> faith-and-betrayal-open-world-test.html
node tests/open-world.js     # plays the walk as an apostle and Judas on desktop and as Jesus on a phone
node tests/world-sim.js 200  # Judas's win rate with and without the open world
```

Assets (all CC0): Universal Base Characters and the Universal Animation Library by Quaternius (idle, talk, walk, jog, interact and pick-up clips, packed by `openworld/tools/pack_anims.py`), and the kloofendal_48d_partly_cloudy_puresky sky by Poly Haven, turned to night by `openworld/tools/night_sky.py`. three.js r170 is MIT.

## Tests

The game engines contain no DOM code, so whole games can be simulated headlessly:

```sh
node tests/sim.js 400      # 400 all-AI Council games plus House of David games: endings, balance, errors
node tests/edge.js         # every ending, Revelation, The Rock, Feed My Sheep, ties, silence, privacy rules
node tests/hod.js 400      # House of David balance with the Resolve system
```

The browser checks use Playwright with the preinstalled Chromium. Screenshots go to `$SHOTS`, or `tests/shots` if that is unset.

```sh
node tests/play.js apostle|peter|judas|jesus [mobile] [seconds]   # plays a whole game as that role
node tests/local.js        # pass-the-device game: secret information must never leak
node tests/pages.js        # every hub page and dialog, desktop and phone; old saves must survive
node tests/i18n.js         # every language, in the hub and in a game
node tests/first-run.js    # a brand-new player clicks from the title screen into a game
node tests/hod-play.js     # plays The House of David
node tests/name-colors.js  # each role sees only the name colours it should
node tests/hod-vessel.js   # human vessel and David: night plans, illegal choices, open chat
node tests/hod-vessel-ui.js <code>  # enters a House of David code on the keypad and plays it through
```
