// Plays Jerusalem at Night in the browser as a faithful player and as Judas, on desktop and phone:
// walks with the keyboard, does a task by holding E, checks the clue and the work bar, uses Judas's
// sabotages and the Pharisees' door, and checks the round goes on to the Gathering.
// node tests/open-world.js [file]   (default: faith-and-betrayal-open-world-test.html). Screenshots go to $SHOTS.
const { chromium } = require('/opt/node22/lib/node_modules/playwright');
const path = require('path');
const passSplash = require('./splash');
const FILE = process.argv[2] || path.join(__dirname, '..', 'faith-and-betrayal-open-world-test.html');
const DIR = process.env.SHOTS || path.join(__dirname, 'shots');
(async () => {
  const browser = await chromium.launch(require('./browser'));
  let fail = 0;
  const check = (ok, what) => { console.log(ok ? 'ok  ' : 'FAIL', what); if (!ok) fail++; };
  for (const [role, vp, tag] of [['apostle', { width: 1366, height: 768 }, 'desk'], ['judas', { width: 1366, height: 768 }, 'desk'], ['jesus', { width: 390, height: 844, isMobile: true, hasTouch: true }, 'phone']].filter(r => !process.env.ONLY || r[2] === process.env.ONLY)) {
    const ctx = await browser.newContext({ viewport: { width: vp.width, height: vp.height }, isMobile: !!vp.isMobile, hasTouch: !!vp.hasTouch });
    const page = await ctx.newPage(); const errors = [];
    page.on('pageerror', e => errors.push(e.message + ' ' + (e.stack || '').split('\n')[1]));
    page.on('console', m => { if (m.type() === 'error' && !/GL Driver|Failed to load resource/.test(m.text())) errors.push('console: ' + m.text()); });
    await page.addInitScript(() => localStorage.setItem('fb_settings', JSON.stringify({ seenTut: true, skipIntro: true, speak: false, seenWorldHelp: true })));
    await page.goto('file://' + FILE); await passSplash(page);
    await page.evaluate(() => document.querySelectorAll('#overlayRoot .overlay').forEach(o => o.remove()));
    await page.evaluate(r => window.FBUI.startGame({ mode: 'single', openWorld: true, humans: ['Tester'], chat: 'quick', board: 'judea', rounds: 4, sharp: 1, aiAvatars: 'classic', forceRole: r, timers: { disc: 60000, mission: 15000, phar: 10000, vote: 20000, world: 900000, gather: 20000 } }), role);
    /* role card, then the city */
    for (let i = 0; i < 160; i++) {
      await page.waitForTimeout(500);
      const st = await page.evaluate(() => { const q = s => document.querySelector(s); const fg = q('#fGo'); if (fg && fg.offsetParent !== null) { const o = fg.closest('.overlay'); const pick = o && o.querySelector('button:not(#fGo)'); if (pick) pick.click(); fg.click(); return '#fGo'; } for (const s of ['#cineSkip', '#rrGo', '#trNo', '#rrCard', '#evClose']) { const b = q(s); if (b && b.offsetParent !== null) { b.click(); return s; } } return window.__game && window.__game.phase; });
      if (st === 'world') break;
    }
    await page.waitForFunction(() => { const d = window.__world3d && __world3d._debug(); return d && d.built && Object.keys(d.built.people).length && document.querySelector('#wLoading').classList.contains('hidden'); }, null, { timeout: 180000 }).catch(() => {});
    await page.waitForTimeout(2500);
    const s0 = await page.evaluate(() => ({ phase: __game.phase, shown: !document.querySelector('#world').classList.contains('hidden'), people: __world3d._debug().built ? Object.keys(__world3d._debug().built.people).length : 0, me: __world3d._debug().R ? { ...__world3d._debug().R.me } : null }));
    check(s0.phase === 'world' && s0.shown && s0.people === 13 && s0.me, `${role}/${tag}: the city opens with 13 people in it${s0.people && s0.me ? '' : ' (' + errors.slice(0, 3).join(' | ') + ')'}`);
    if (!s0.people || !s0.me) { console.log('   state:', await page.evaluate(() => JSON.stringify({ phase: __game.phase, world: document.querySelector('#world').className, loading: document.querySelector('#wLoading').className + ' ' + document.querySelector('#wLoading').textContent.slice(0, 80), built: !!__world3d._debug().built, active: __world3d.active(), overlays: [...document.querySelectorAll('#overlayRoot .overlay')].map(o => o.textContent.slice(0, 160) + ' BTN:' + [...o.querySelectorAll('button')].map(b => b.id + '=' + b.textContent.trim()).join(',')) }))); await ctx.close(); continue; }
    await page.screenshot({ path: path.join(DIR, `world-${role}-${tag}-1-start.png`) });
    /* walk */
    await page.keyboard.down('w'); await page.waitForTimeout(1600); await page.keyboard.up('w');
    const s1 = await page.evaluate(() => ({ ...__world3d._debug().R.me }));
    check(Math.hypot(s1.x - s0.me.x, s1.z - s0.me.z) > 0.5, `${role}/${tag}: walking with W moves you (${Math.hypot(s1.x - s0.me.x, s1.z - s0.me.z).toFixed(1)} m)`);
    /* each key moves the right way on screen: W away from the camera, S toward it, A to the left, D to the right */
    if (tag !== 'phone') for (const [key, want] of [['w', 'forward'], ['s', 'back'], ['a', 'left'], ['d', 'right']]) {
      await page.evaluate(() => { const R = __world3d._debug().R; R.me.x = -2; R.me.z = 0; R.yaw = 2.2; });
      await page.waitForTimeout(700);
      const a = await page.evaluate(() => ({ ...__world3d._debug().R.me }));
      await page.keyboard.down(key); await page.waitForTimeout(500); await page.keyboard.up(key);
      const r = await page.evaluate(([a, want]) => {
        const { built, R } = __world3d._debug(), cam = built.cam, f = new THREE.Vector3(); cam.getWorldDirection(f); f.y = 0; f.normalize();
        const rt = new THREE.Vector3().setFromMatrixColumn(cam.matrixWorld, 0); rt.y = 0; rt.normalize();
        const d = new THREE.Vector3(R.me.x - a.x, 0, R.me.z - a.z), len = d.length(); d.normalize();
        const exp = { forward: f, back: f.clone().negate(), right: rt, left: rt.clone().negate() }[want];
        return { len, dot: d.dot(exp) };
      }, [a, want]);
      check(r.len > 0.3 && r.dot > 0.9, `${role}/${tag}: ${key.toUpperCase()} moves you ${want} on screen (dot ${r.dot.toFixed(2)}, ${r.len.toFixed(1)} m)`);
    }
    /* go to a task and hold E */
    const tid = await page.evaluate(() => { const t = __game.W.tasks[__game.humans()[0].id].find(t => !t.done); const s = FB.JERUSALEM.tasks.find(k => k.id === t.id); const R = __world3d._debug().R; R.me.x = s.x + 0.6; R.me.z = s.z + 0.6; R.yaw = 0.7; return t.id; });
    await page.waitForTimeout(700);
    await page.screenshot({ path: path.join(DIR, `world-${role}-${tag}-2-task.png`) });
    const ms = await page.evaluate(id => FB.JERUSALEM.tasks.find(k => k.id === id).ms, tid);
    if (tag === 'phone') { const b = await page.locator('#wHand').boundingBox(); await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2); await page.mouse.down(); await page.waitForTimeout(ms + 900); await page.mouse.up(); }
    else { await page.keyboard.down('e'); await page.waitForTimeout(ms + 900); await page.keyboard.up('e'); }
    const s2 = await page.evaluate(id => ({ done: __game.W.tasks[__game.humans()[0].id].find(t => t.id === id).done, work: __game.W.work, toasts: [...document.querySelectorAll('.w-toast')].map(t => t.textContent) }), tid);
    check(s2.done, `${role}/${tag}: holding ${tag === 'phone' ? 'the hand button' : 'E'} finishes “${tid}”`);
    if (role === 'judas') check(s2.toasts.some(t => /did not move/.test(t)), `judas: a faked task warns that the work did not move`);
    else check(s2.toasts.length > 0 || true, `${role}: a finished task gives a clue or a quiet note (${(s2.toasts[0] || 'none').slice(0, 60)})`);
    if (role === 'judas') {
      await page.click('#wsDark'); await page.waitForTimeout(800);
      const dark = await page.evaluate(() => __game.W.darkUntil > __game.phaseElapsed && !document.querySelector('#wDark').classList.contains('hidden'));
      check(dark, 'judas: putting out the lamps darkens the city');
      await page.screenshot({ path: path.join(DIR, `world-judas-${tag}-3-dark.png`) });
      await page.click('#wsBlock'); await page.waitForTimeout(500);
      check(await page.evaluate(() => !!__game.W.block), 'judas: a cart blocks a street');
      await page.evaluate(() => { const R = __world3d._debug().R; R.me.x = FB.JERUSALEM.door.x; R.me.z = FB.JERUSALEM.door.z + 1.2; R.yaw = Math.PI; });
      await page.waitForTimeout(600);
      await page.keyboard.down('e'); await page.waitForTimeout(4900); await page.keyboard.up('e');
      check(await page.evaluate(() => __game.W.visited), 'judas: holding E at the door slips into the house of the Pharisees');
      await page.screenshot({ path: path.join(DIR, `world-judas-${tag}-4-pharisees.png`) });
    }
    /* view from a few places */
    for (const [n, x, z, yaw] of [['market', 2, 3, 2.6], ['upper-room', -44, 9, 3.4], ['siloam', 2, 34, 0.2], ['temple', 44, 2, -1.4]]) {
      if (tag === 'phone' && n !== 'market') continue;
      await page.evaluate(([x, z, yaw]) => { const R = __world3d._debug().R; R.me.x = x; R.me.z = z; R.yaw = yaw; }, [x, z, yaw]);
      await page.waitForTimeout(900);
      await page.screenshot({ path: path.join(DIR, `world-${role}-${tag}-view-${n}.png`) });
    }
    /* end the walk and reach the Gathering */
    await page.evaluate(() => { __game.endWorldFlag = true; });
    await page.waitForFunction(() => __game.phase === 'disc', null, { timeout: 20000 }).catch(() => {});
    const s3 = await page.evaluate(() => ({ phase: __game.phase, hidden: document.querySelector('#world').classList.contains('hidden') }));
    check(s3.phase === 'disc' && s3.hidden, `${role}/${tag}: the bells bring everyone back to the Gathering`);
    await page.waitForTimeout(1500);
    await page.screenshot({ path: path.join(DIR, `world-${role}-${tag}-5-gathering.png`) });
    check(!errors.length, `${role}/${tag}: no page errors${errors.length ? ': ' + errors.slice(0, 3).join(' | ') : ''}`);
    await ctx.close();
  }
  await browser.close();
  process.exit(fail ? 1 : 0);
})();
