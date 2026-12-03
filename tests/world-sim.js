// Plays all-AI games with Jerusalem at Night switched on and off, and reports endings, how much
// work gets done in the streets, how often Judas is seen, and any errors.
// FB_FILE=faith-and-betrayal-open-world-test.html node tests/world-sim.js 200
const { engine } = require('./extract');
const FB = engine();
const N = +process.argv[2] || 100;
(async () => {
  for (const ow of [false, true]) {
    const kinds = {}, w = { done: 0, all: 0, rewarded: 0, visited: 0, seen: 0, sawFake: 0, facts: 0, worlds: 0 }; let errors = 0;
    for (let i = 0; i < N; i++) {
      const g = new FB.Game({ mode: 'sim', humans: [], seed: i + 1, openWorld: ow, timers: { disc: 360000, mission: 60000, phar: 60000, vote: 120000 } });
      try {
        const e = await g.run(); kinds[e.kind] = (kinds[e.kind] || 0) + 1;
        for (const r of Object.values(g.roundLog)) if (r.world) { w.worlds++; w.done += r.world.done; w.all += r.world.all; w.rewarded += r.world.rewarded ? 1 : 0; w.visited += r.world.visited ? 1 : 0; w.facts += r.world.facts; w.seen += r.world.seen || 0; w.sawFake += r.world.sawFake || 0; }
      } catch (e) { errors++; if (errors < 4) console.error(e); }
    }
    const judas = (kinds.judasWins || 0) / N;
    console.log(ow ? 'OPEN WORLD' : 'TABLE ONLY', N, 'games', kinds, 'Judas wins', (judas * 100).toFixed(0) + '%', 'errors', errors);
    if (ow) console.log('  per walk: tasks', (w.done / w.worlds).toFixed(1), '/', (w.all / w.worlds).toFixed(1), '| work complete', (w.rewarded / w.worlds * 100).toFixed(0) + '%', '| Judas visited the Pharisees', (w.visited / w.worlds * 100).toFixed(0) + '%', '| clues on record', (w.facts / w.worlds).toFixed(1), '| witnesses to a visit', (w.seen / w.worlds).toFixed(2), '| close witnesses to a faked task', (w.sawFake / w.worlds).toFixed(2));
  }
})();
