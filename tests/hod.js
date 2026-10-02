const { hod } = require('./extract');
const HOD = hod();
(async () => {
  const k = {}; let err = 0, rounds = 0, res = 0, fail = 0, acc = 0, deaths = 0; const N = +process.argv[2] || 400;
  for (let i = 0; i < N; i++) {
    try { const g = new HOD.Game({ seed: i + 7 }); const o = await g.run(); k[o.kind] = (k[o.kind] || 0) + 1; rounds += o.rounds; deaths += o.deaths.length;
      for (const x of o.recap) if (x.type === 'temptation') { if (x.outcome === 'resisted') res++; if (x.outcome === 'failed') fail++; if (x.outcome === 'accepted') acc++; } }
    catch (e) { err++; if (err < 3) console.error(e); }
  }
  console.log('HOD', k, 'avg rounds', (rounds / N).toFixed(1), 'avg deaths', (deaths / N).toFixed(1), 'resisted', res, 'failed', fail, 'accepted', acc, 'errors', err);
})();
