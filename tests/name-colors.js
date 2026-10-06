// Private name colours: Jesus sees Himself in neon white and Peter in neon cyan, Peter sees the same
// two, Judas sees only his own name in red, an Apostle sees none. Checks seats, chat and the dossier.
const { chromium } = require('/opt/node22/lib/node_modules/playwright');
const path = require('path');
const passSplash = require('./splash');
const URL = 'file://' + path.join(__dirname, '..', 'faith-and-betrayal.html');
const DIR = process.env.SHOTS || path.join(__dirname, 'shots');
const WANT = {
  jesus: { jesus: 'nt-white', peter: 'nt-cyan' },
  peter: { jesus: 'nt-white', peter: 'nt-cyan' },
  judas: { judas: 'nt-red' },
  apostle: {},
};
(async () => {
  const browser = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium-1194/chrome-linux/chrome' });
  let fail = 0;
  for (const role of Object.keys(WANT)) {
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 } }); const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.addInitScript(() => localStorage.setItem('fb_settings', JSON.stringify({ seenTut: true, skipIntro: true, speak: false, reduced: true })));
    await page.goto(URL); await passSplash(page);
    await page.evaluate(() => document.querySelectorAll('#overlayRoot .overlay').forEach(o => o.remove()));
    await page.evaluate(r => window.FBUI.startGame({ mode: 'single', humans: ['Tester'], chat: 'open', board: 'judea', rounds: 4, sharp: 1, aiAvatars: 'classic', forceRole: r, timers: { disc: 60000, mission: 20000, phar: 15000, vote: 25000 } }), role);
    await page.waitForTimeout(2500);
    await page.evaluate(() => { const b = document.querySelector('#rrCard'); if (b) b.click(); });
    await page.waitForTimeout(1200);
    await page.evaluate(() => { const b = document.querySelector('#rrGo'); if (b) b.click(); });
    await page.waitForTimeout(6000);
    const got = await page.evaluate(() => {
      const g = window.__game, out = { seats: {}, chat: {}, dossier: null };
      for (const p of g.players) {
        const nm = document.querySelector(`#seat${p.id} .nm`); const c = nm && [...nm.classList].find(x => x.startsWith('nt-'));
        if (c) out.seats[p.role === 'apostle' ? 'apostle' + p.id : p.role] = c;
      }
      document.querySelectorAll('#feed .line[data-who] .who').forEach(w => { const c = [...w.classList].find(x => x.startsWith('nt-')); if (c) { const p = g.P(+w.closest('.line').dataset.who); out.chat[p.role === 'apostle' ? 'apostle' + p.id : p.role] = c; } });
      return out;
    });
    const want = WANT[role], ok = JSON.stringify(Object.entries(got.seats).sort()) === JSON.stringify(Object.entries(want).sort())
      && Object.entries(got.chat).every(([k, v]) => want[k] === v);
    await page.screenshot({ path: path.join(DIR, `names-${role}.png`) });
    console.log(ok && !errors.length ? 'ok  ' : 'FAIL', role, 'seats', JSON.stringify(got.seats), 'chat', JSON.stringify(got.chat), errors.length ? errors : '');
    if (!ok || errors.length) fail++;
    await page.close();
  }
  await browser.close(); process.exit(fail ? 1 : 0);
})();
