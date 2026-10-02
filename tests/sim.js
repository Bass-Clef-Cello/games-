const { engine, hod } = require('./extract');
const FB = engine();
const N = +process.argv[2] || 300;
const kinds = {}, rounds = {}; let errors = 0, lines = 0, repeats = 0;
(async () => {
  for (let i = 0; i < N; i++) {
    const said = [];
    const g = new FB.Game({ mode: 'sim', humans: [], seed: i + 1, timers: { disc: 360000, mission: 60000, phar: 60000, vote: 120000 }, hooks: { line: l => { if (l.text) said.push(l.text); } } });
    try { const e = await g.run(); kinds[e.kind] = (kinds[e.kind] || 0) + 1; rounds[g.round] = (rounds[g.round] || 0) + 1; }
    catch (e) { errors++; if (errors < 4) console.error(e); }
    lines += said.length; const seen = new Set(); said.forEach(s => { if (seen.has(s)) repeats++; seen.add(s); });
  }
  console.log('main game', N, 'games', kinds, 'rounds', rounds, 'errors', errors, 'lines/game', (lines / N).toFixed(1), 'exact repeats/game', (repeats / N).toFixed(1));
  const HOD = hod(); const hk = {}; let he = 0;
  for (let i = 0; i < Math.min(N, 200); i++) { try { const g = new HOD.Game({ seed: i + 7 }); const o = await g.run(); hk[o.kind] = (hk[o.kind] || 0) + 1; } catch (e) { he++; if (he < 3) console.error(e); } }
  console.log('house of david', hk, 'errors', he);
})();
