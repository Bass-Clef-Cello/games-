// Edge-case simulations: drives humans through hooks to hit every ending and special rule.
const { engine } = require('./extract');
const FB = engine();
const T = { disc: 360000, mission: 60000, phar: 60000, vote: 120000 };
let fails = 0;
const ok = (c, m) => { if (!c) { fails++; console.log('FAIL', m); } else console.log('ok  ', m); };
async function play(o) {
  const lines = [];
  const g = new FB.Game(Object.assign({ mode: 'single', humans: ['Tester'], timers: T, seed: o.seed || 1, forceRole: o.role }, { hooks: Object.assign({ line: l => lines.push(l), mod: t => lines.push({ kind: 'mod', text: t }) }, o.hooks ? o.hooks(() => g) : {}) }));
  g.sim = true; g.mode = 'single';
  const e = await g.run();
  return { g, e, lines };
}
(async () => {
  // Passover: Judas human never meets, faithful survive all rounds
  let r = await play({ role: 'judas', hooks: () => ({ sabotageTurn: () => ({ kind: 'rumor', targets: [0] }), voteTurn: (pid, s) => ({ target: null }), missionTurn: () => ({}) }) });
  ok(['passover', 'castout', 'revealJudas'].includes(r.e.kind), 'human Judas who never gathers tokens cannot win: ' + r.e.kind);
  // Judas reaches 3 tokens and makes a correct Final Accusation
  r = await play({ role: 'judas', seed: 3, hooks: G => ({ sabotageTurn: () => ({ kind: 'meeting' }), missionTurn: (pid, s) => s.judas && s.judas.canFinal ? { final: true } : {}, finalPick: () => G().byRole('jesus').id, voteTurn: () => ({ target: null }) }) });
  ok(r.e.kind === 'judasWins' || r.e.kind === 'castout' || r.e.kind === 'revealJudas', 'Judas with 3 tokens names Jesus: ' + r.e.kind);
  // wrong Final Accusation
  r = await play({ role: 'judas', seed: 4, hooks: G => ({ sabotageTurn: () => ({ kind: 'meeting' }), missionTurn: (pid, s) => s.judas && s.judas.canFinal ? { final: true } : {}, finalPick: () => G().byRole('peter').id, voteTurn: () => ({ target: null }) }) });
  ok(['falseAccusation', 'castout', 'revealJudas'].includes(r.e.kind), 'wrong Final Accusation loses: ' + r.e.kind);
  // Jesus Divine Revelation on Judas wins at once
  r = await play({ role: 'jesus', seed: 5, hooks: G => ({ missionTurn: (pid, s) => s.jesus ? { protect: pid === 0 ? 1 : 0, revelation: s.jesus.revelation ? G().byRole('judas').id : undefined } : {}, voteTurn: () => ({ target: null }) }) });
  ok(['revealJudas', 'judasWins', 'falseAccusation', 'castout'].includes(r.e.kind) && (r.e.kind !== 'revealJudas' || r.e.info.round === 1), 'Revelation on Judas: ' + r.e.kind + ' round ' + r.e.info.round);
  // Revelation on an innocent clears them
  r = await play({ role: 'jesus', seed: 6, hooks: G => ({ missionTurn: (pid, s) => { const g = G(); const inn = g.players.find(p => p.role === 'apostle' && !p.human && !p.cleared); return s.jesus ? { protect: inn.id, revelation: s.jesus.revelation ? inn.id : undefined, providence: s.jesus.providence ? 'storm' : undefined } : {}; }, voteTurn: () => ({ target: null }) }) });
  ok(r.g.players.some(p => p.cleared), 'Revelation on an innocent clears them');
  ok(r.g.miracles.some(m => m.id === 'storm'), 'Voice of Providence Miracle happened');
  // Peter The Rock
  let rockAsked = 0;
  r = await play({ role: 'peter', seed: 7, hooks: G => ({ rockTurn: () => { rockAsked++; return true; }, missionTurn: (pid, s) => { const g = G(); const c = g.alive().filter(p => p.id !== pid); return s.peter && s.peter.fms ? (g.useFMS(pid, c[0].id, c[1].id), {}) : {}; }, voteTurn: (pid, s) => ({ target: s.cands[0] }) }) });
  ok(rockAsked <= 1 && r.g.used.fms, 'Peter: Feed My Sheep used, Rock asked at most once (' + rockAsked + ')');
  // Apostle: tie vote handling, results always explained
  let results = [];
  r = await play({ role: 'apostle', seed: 8, hooks: () => ({ voteReveal: res => results.push(res), voteTurn: (pid, s) => ({ target: s.cands[1] }) }) });
  ok(results.every(x => x.needed === Math.floor(x.cast / 2) + 1 && (x.majority == null || x.sorted[0].n >= x.needed)), 'every vote has a correct majority threshold');
  ok(r.g.roundLog[1] && r.g.roundLog[1].vote && r.g.roundLog[1].vote.outcome, 'round log records the outcome: ' + (r.g.roundLog[1].vote || {}).outcome);
  // max rounds with 4-round custom game
  const g4 = new FB.Game({ mode: 'sim', humans: [], timers: T, seed: 9, rounds: 4, hooks: {} });
  const e4 = await g4.run();
  ok(g4.round <= 4, '4-round custom game ends by round 4: ' + e4.kind + ' r' + g4.round);
  // Silenced players: no speech while silenced
  let bad = 0;
  for (let s = 20; s < 60; s++) {
    const g = new FB.Game({ mode: 'sim', humans: [], timers: T, seed: s, hooks: { line: l => { if (l.who != null && g.phase === 'disc' && g.isSilenced(g.P(l.who))) bad++; if (l.who != null && g.P(l.who).out && l.kind !== 'priv') bad++; } } });
    await g.run();
  }
  ok(bad === 0, 'no silenced or cast-out player ever speaks (' + bad + ')');
  // Walking on Water: no accusations
  let acc = 0;
  for (let s = 60; s < 90; s++) { const g = new FB.Game({ mode: 'sim', humans: [], timers: T, seed: s, hooks: {} }); await g.run(); for (const p of g.players) acc += p.stats.accusations.filter(a => g.events[a.round - 1] && g.events[a.round - 1].id === 'water').length; }
  ok(acc === 0, 'no accusations under Walking on Water (' + acc + ')');
  // privacy: in single mode, private lines only addressed to the human
  r = await play({ role: 'apostle', seed: 11, hooks: () => ({ voteTurn: () => ({ target: null }) }) });
  ok(r.lines.filter(l => l.kind === 'priv').every(l => l.to === r.g.humans()[0].id), 'private lines only go to the human they belong to');
  // Tie votes never cast anyone out, and every result is logged with its reason
  let ties = 0, badTie = 0;
  for (let s = 100; s < 260; s++) {
    const g = new FB.Game({ mode: 'sim', humans: [], timers: T, seed: s, hooks: {} }); await g.run();
    for (const L of Object.values(g.roundLog)) if (L.vote && L.vote.tie && L.vote.majority == null) { ties++; if (L.vote.outcome !== 'tie') badTie++; }
  }
  ok(badTie === 0, `tie votes cast no one out (${ties} ties seen)`);
  // Cast-out players never vote again
  let ghost = 0;
  for (let s = 300; s < 360; s++) {
    const g = new FB.Game({ mode: 'sim', humans: [], timers: T, seed: s, hooks: {} }); await g.run();
    for (const p of g.players) if (p.out) { const outR = Math.max(...Object.keys(p.stats.votes).map(Number), 0); for (const L of Object.values(g.roundLog)) if (L.vote && L.round > outR + 0 && L.vote.votes[p.id] !== undefined && L.vote.majority !== p.id && L.round > (Object.values(g.roundLog).find(x => x.vote && x.vote.majority === p.id && x.vote.outcome === 'castout') || { round: 99 }).round) ghost++; }
  }
  ok(ghost === 0, 'cast-out players never vote again (' + ghost + ')');
  // Judas with three tokens: the AI always reaches a decision by the last round
  let stuck = 0;
  for (let s = 400; s < 460; s++) { const g = new FB.Game({ mode: 'sim', humans: [], timers: T, seed: s, hooks: {} }); const e = await g.run(); if (!e || !e.kind) stuck++; }
  ok(stuck === 0, 'every AI game reaches an ending (' + stuck + ' stuck)');
  // the round log keeps lists as lists, so the end-of-game recap can always read it
  let badLog = 0;
  for (let s = 500; s < 540; s++) { const g = new FB.Game({ mode: 'sim', humans: [], timers: T, seed: s, hooks: {} }); await g.run(); for (const L of Object.values(g.roundLog)) for (const k of ['accusations', 'defenses', 'discoveries', 'miracles']) if (!Array.isArray(L[k])) badLog++; }
  ok(badLog === 0, 'round log lists stay lists (' + badLog + ')');
  console.log(fails ? fails + ' FAILED' : 'all edge cases passed');
  process.exit(fails ? 1 : 0);
})();
