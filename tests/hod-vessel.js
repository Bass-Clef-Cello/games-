// The House of David with a human vessel (the 731945286 code) and a human David (284617953):
// the vessel's night plans are honoured when legal and repaired when not, and open chat gets answers.
const { hod } = require('./extract');
const HOD = hod();
let fails = 0; const ok = (c, m) => { if (!c) { fails++; console.log('FAIL', m); } else console.log('ok  ', m); };
(async () => {
  const kinds = {}; let honoured = 0, asked = 0, illegal = 0, selfTempt = 0, told = 0;
  for (let s = 1; s <= 120; s++) {
    const mine = HOD.MEMBERS[s % 12 + 1].id; // never David
    const g = new HOD.Game({ humans: [mine], seed: s, forceVessel: true, hooks: {
      line: l => { if (l.priv && /resisted|gave in|shielded|takes hold/.test(l.text)) told++; },
      vesselTurn: spec => {
        asked++;
        const c = spec.cands.filter(x => !x.david);
        const plan = [];
        if (c[0]) plan.push({ target: c[0].id, type: spec.lethal ? 'gate' : 'lie', victim: (c[1] || c[0]).id });
        if (c[1]) plan.push({ target: c[1].id, type: 'gate', victim: c[1].id });   // illegal: victim is the target
        plan.push({ target: 999, type: 'nonsense' });                             // illegal: no such member
        return plan;
      } } });
    const me = g.players.find(p => p.human);
    if (!me.vessel || g.vessel !== me) illegal++;
    const before = g.recap.length;
    const o = await g.run();
    kinds[o.kind] = (kinds[o.kind] || 0) + 1;
    for (const x of o.recap) { if (x.type === 'temptation' && x.target === me.id) selfTempt++; }
    honoured += o.recap.filter(x => x.type === 'temptation' && x.card === 'gate' && x.victim === x.target).length === 0 ? 1 : 0;
  }
  ok(illegal === 0, 'the vessel code always makes the human the vessel');
  ok(asked > 0, `the human vessel is asked to plan the night (${asked} nights)`);
  ok(selfTempt === 0, 'a human vessel is never tempted by their own Satan');
  ok(honoured === 120, 'illegal plans (victim = target, unknown member) are discarded');
  ok(told > 0, `the vessel is told how temptations went (${told} reports)`);
  console.log('human-vessel endings', kinds);
  // David code: human David, vessel someone else
  let bad = 0;
  for (let s = 1; s <= 40; s++) { const g = new HOD.Game({ humans: ['david'], seed: s, hooks: {} }); const me = g.players.find(p => p.human); if (me.cid !== 'david' || me.vessel) bad++; }
  ok(bad === 0, 'the David code makes the human David and never the vessel');
  // open chat
  const g = new HOD.Game({ humans: ['nathan'], seed: 3, hooks: {} });
  g.phase = 'investigation';
  ok(!!g.humanSay(g.players.find(p => p.human).id, 'hello').error, 'chat outside the Social Phase is refused politely');
  g.phase = 'social'; g.round = 1; g.players.forEach(p => { p.locs[1] = 'courtyard'; });
  const me = g.players.find(p => p.human), other = g.players.find(p => !p.human && p.cid !== 'david');
  const lines = []; g.hooks.line = l => lines.push(l);
  let r = g.humanSay(me.id, `${other.name}, where were you this morning?`); r.reactions.forEach(x => x.run());
  ok(lines.some(l => l.who === other.id && /^At /.test(l.text)), 'asking a named member where they were gets testimony');
  lines.length = 0; r = g.humanSay(me.id, `I think ${other.name} is the vessel.`); r.reactions.forEach(x => x.run());
  ok(lines.some(l => l.who === other.id) && g.recap.some(x => x.type === 'accusation' && x.open), 'an accusation in chat is answered and recorded');
  lines.length = 0; r = g.humanSay(me.id, `I trust ${other.name}.`); r.reactions.forEach(x => x.run());
  ok(lines.some(l => l.who === other.id && /thank|remember|clearly/i.test(l.text)), 'a kind word is thanked');
  lines.length = 0; r = g.humanSay(me.id, 'Who do you all suspect?'); r.reactions.forEach(x => x.run());
  ok(r.reactions.length >= 1, 'an open question draws answers from the House');
  console.log(fails ? fails + ' FAILED' : 'all House of David vessel tests passed');
  process.exit(fails ? 1 : 0);
})();
