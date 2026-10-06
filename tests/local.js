// Local pass-the-device game with three people and fast timers. Checks that secret
// information only ever appears after a "Pass to <name>" screen for that same person,
// and never in the shared conversation or on the shared table.
const { chromium } = require('/opt/node22/lib/node_modules/playwright');
const path = require('path');
const passSplash = require('./splash');
const URL = 'file://' + path.join(__dirname, '..', 'faith-and-betrayal.html');
(async () => {
  const browser = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium-1194/chrome-linux/chrome' });
  const page = await browser.newPage({ viewport: { width: 1280, height: 860 } });
  const errors = [], leaks = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.addInitScript(() => localStorage.setItem('fb_settings', JSON.stringify({ seenTut: true, skipIntro: true, speak: false })));
  await page.goto(URL); await passSplash(page); await page.waitForTimeout(500);
  await page.evaluate(() => { document.querySelectorAll('#overlayRoot .overlay').forEach(o => o.remove()); window.FBUI.startGame({ mode: 'local', humans: ['Ana', 'Ben', 'Cyd'], chat: 'quick', board: 'judea', rounds: 4, sharp: 1, aiAvatars: 'classic', timers: { disc: 20000, mission: 10000, phar: 8000, vote: 15000 } }); });
  let passedTo = null, privateTurns = 0;
  const t0 = Date.now();
  while (Date.now() - t0 < 200000) {
    await page.waitForTimeout(300);
    const r = await page.evaluate(() => {
      const g = window.__game; if (!g) return { done: true };
      const q = s => document.querySelector(s), vis = el => el && el.offsetParent !== null;
      const out = { over: !!g.over, phase: g.phase };
      const feed = q('#feed').innerText;
      out.feedLeak = /Your truthful answer|Feed My Sheep, on|Discernment Token|False Teaching will bind|Sow Doubt was whispered/.test(feed) ? feed.slice(-300) : null;
      out.tableLeak = /Judas Iscariot|Hidden Shepherd/.test(q('#boardInner').innerText) ? 'table shows a role' : null;
      const pass = q('#overlayRoot .pass .pn');
      if (pass && vis(pass)) { out.pass = pass.textContent; q('#passGo').click(); return out; }
      if (vis(q('#rrCard')) && !q('#rrCard').classList.contains('flip')) { out.reveal = q('#rrHead').textContent; q('#rrCard').click(); return out; }
      if (vis(q('#rrGo'))) { q('#rrGo').click(); return out; }
      const m = q('#overlayRoot .modal');
      if (m) {
        out.modal = (m.querySelector('h3') || {}).textContent || '';
        m.querySelectorAll('.pick').forEach(p => { const b = p.querySelector('button:not([disabled])[aria-pressed="false"]'); if (b && !p.querySelector('[aria-pressed="true"]')) b.click(); });
        const o = m.querySelector('.opts .opt[data-s="meeting"], .opts .opt[data-k], .opts .opt[data-lw]'); if (o) { o.click(); return out; }
        for (const id of ['#mDone', '#vGo', '#fGo', '#acYes', '#wOk']) { const b = m.querySelector(id); if (b && !b.disabled) { b.click(); return out; } }
      }
      const sk = q('#cineSkip'); if (vis(sk)) sk.click();
      if (g.phase === 'disc' && !q('#btnEndPhase').classList.contains('hidden')) q('#btnEndPhase').click();
      return out;
    });
    if (r.done) break;
    if (r.feedLeak) leaks.push('feed: ' + r.feedLeak);
    if (r.tableLeak) leaks.push(r.tableLeak);
    if (r.pass) passedTo = r.pass;
    if (r.modal && /Mission|Garden|Vote|vote/.test(r.modal) && !r.modal.includes(passedTo || '###')) leaks.push(`private modal "${r.modal}" shown after passing to ${passedTo}`);
    if (r.modal && /Mission|Garden/.test(r.modal)) privateTurns++;
    if (r.over) break;
  }
  const fin = await page.evaluate(() => window.__game && window.__game.over ? window.__game.over.kind : 'unfinished');
  console.log('local game:', fin, '| private turns seen:', privateTurns, '| leaks:', leaks.length ? [...new Set(leaks)].join('\n') : 'none', '| errors:', errors.length ? errors : 'none');
  await browser.close();
  process.exit(leaks.length || errors.length ? 1 : 0);
})();
