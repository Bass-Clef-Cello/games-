// Plays a single-player game in Chromium as a chosen role, auto-answering every prompt,
// taking screenshots along the way. Usage: node tests/play.js <role> [mobile] [maxSeconds]
// Screenshots go to $SHOTS (default tests/shots, which is git-ignored).
const { chromium } = require('/opt/node22/lib/node_modules/playwright');
const path = require('path');
const passSplash = require('./splash');
const fs = require('fs');
const URL = 'file://' + path.join(__dirname, '..', 'faith-and-betrayal.html');
const role = process.argv[2] || 'apostle', mobile = process.argv[3] === 'mobile', maxS = +process.argv[4] || 240;
const DIR = process.env.SHOTS || path.join(__dirname, 'shots');
fs.mkdirSync(DIR, { recursive: true });
const shot = (page, n) => page.screenshot({ path: path.join(DIR, `${role}${mobile ? '-m' : ''}-${n}.png`) });
(async () => {
  const browser = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium-1194/chrome-linux/chrome' });
  const page = await browser.newPage({ viewport: mobile ? { width: 390, height: 844 } : { width: 1440, height: 900 } });
  const errors = [];
  page.on('pageerror', e => errors.push('pageerror: ' + e.message + '\n' + e.stack));
  page.on('console', m => { if (m.type() === 'error' && !/ERR_CERT|Failed to load resource/.test(m.text())) errors.push('console: ' + m.text()); });
  await page.addInitScript(() => { localStorage.setItem('fb_settings', JSON.stringify({ seenTut: true, skipIntro: true, speak: false })); });
  await page.goto(URL); await passSplash(page);
  await page.waitForTimeout(600);
  await page.evaluate(() => document.querySelectorAll('#overlayRoot .overlay').forEach(o => o.remove()));
  await page.evaluate(r => window.FBUI.startGame({ mode: 'single', humans: ['Tester'], chat: 'open', board: 'judea', rounds: 6, sharp: 1, aiAvatars: 'classic', forceRole: r === 'random' ? null : r, timers: { disc: 45000, mission: 20000, phar: 15000, vote: 25000 } }), role);
  const t0 = Date.now(); let n = 0; const acted = {};
  const seen = new Set();
  while (Date.now() - t0 < maxS * 1000) {
    await page.waitForTimeout(400);
    const st = await page.evaluate(() => { const g = window.__game; return g ? { phase: g.phase, round: g.round, over: !!g.over } : null; });
    const sig = st ? st.phase + st.round : 'none';
    if (!seen.has(sig) && st) { seen.add(sig); await page.waitForTimeout(700); await shot(page, String(++n).padStart(2, '0') + '-' + sig); }
    await page.evaluate(() => {
      const q = s => document.querySelector(s);
      const vis = el => el && el.offsetParent !== null && !el.disabled;
      const click = el => { el.click(); return true; };
      if (vis(q('#rrCard')) && !q('#rrCard').classList.contains('flip')) return click(q('#rrCard'));
      for (const id of ['#rrGo', '#trNo', '#lgOk']) if (vis(q(id))) return click(q(id));
      const modal = q('#overlayRoot .modal');
      if (modal) {
        modal.querySelectorAll('.pick').forEach(p => { const b = p.querySelector('button:not([disabled])[aria-pressed="false"]'); if (b && !p.querySelector('[aria-pressed="true"]')) b.click(); });
        const opt = modal.querySelector('.opts .opt[data-s="meeting"]:not([aria-pressed="true"]), .opts .opt[data-k], .opts .opt[data-lw]'); if (opt) return click(opt);
        for (const id of ['#mDone', '#vGo', '#sGo', '#fGo', '#rNo', '#acYes', '#wOk', '#lwGo', '#accGo', '#ncGo']) { const b = modal.querySelector(id); if (vis(b)) return click(b); }
      }
      const skip = q('#cineSkip'); if (vis(skip)) return click(skip);
      return false;
    });
    if (st && st.phase === 'disc' && !acted[st.round]) {
      acted[st.round] = true;
      await page.evaluate(() => { const g = window.__game; const t = g.alive().find(p => !p.human); document.querySelector('#seat' + t.id).click(); });
      await page.waitForTimeout(500); await shot(page, String(++n).padStart(2, '0') + '-select');
      await page.evaluate(() => { const b = document.querySelector('[data-act="question"]'); if (b && !b.disabled) b.click(); });
      await page.evaluate(() => { const i = document.querySelector('#chatIn'); if (i) { i.value = 'I do not trust anyone yet, who voted strangely?'; document.querySelector('#chatSend').click(); } });
    }
    if (st && st.over) { await page.waitForTimeout(9000); await page.evaluate(() => { const s = document.querySelector('#cineSkip'); if (s) s.click(); }); await page.waitForTimeout(1500); await shot(page, String(++n).padStart(2, '0') + '-end'); break; }
    if (!st && Date.now() - t0 > 5000) break;
  }
  const fin = await page.evaluate(() => { const g = window.__game; return g ? { over: g.over && g.over.kind, round: g.round, phase: g.phase } : 'menu'; });
  console.log(role, JSON.stringify(fin), 'errors:', errors.length ? errors.join('\n') : 'none', 'time', Math.round((Date.now() - t0) / 1000) + 's');
  await shot(page, 'zz-final');
  await browser.close();
})();
