// Enters the vessel code on the House of David play menu, plays as Satan's vessel using the
// night-planning screen and the open chat, and reports what was seen. Screenshots go to $SHOTS.
const { chromium } = require('/opt/node22/lib/node_modules/playwright');
const path = require('path');
const passSplash = require('./splash');
const URL = 'file://' + path.join(__dirname, '..', 'faith-and-betrayal.html');
const DIR = process.env.SHOTS || path.join(__dirname, 'shots');
const CODE = process.argv[2] || '731945286';
(async () => {
  const browser = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium-1194/chrome-linux/chrome' });
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  const errors = [], seen = { vesselCard: false, plan: 0, chatAnswered: false, david: false };
  page.on('pageerror', e => errors.push(e.message + '\n' + e.stack));
  await page.addInitScript(() => localStorage.setItem('fb_settings', JSON.stringify({ seenTut: true, speak: false, reduced: true, hodChat: 'open' })));
  await page.goto(URL); await passSplash(page); await page.waitForTimeout(500);
  await page.evaluate(() => { document.querySelectorAll('#overlayRoot .overlay').forEach(o => o.remove()); });
  // open the House of David menu, then its play menu, then the keypad
  await page.evaluate(() => window.FBUI.openHouse());
  await page.waitForTimeout(600); await page.evaluate(() => { const s = document.querySelector('#cineSkip'); if (s) s.click(); });
  await page.waitForTimeout(600);
  await page.click('[data-h="play"]'); await page.waitForTimeout(300);
  await page.click('#hpCode'); await page.waitForTimeout(200);
  for (const d of CODE) await page.click(`#kpG [data-k="${d}"]`);
  await page.click('#kpGo'); await page.waitForTimeout(200);
  const msg = await page.textContent('#kpM');
  await page.click('#kpClose'); await page.waitForTimeout(200);
  const status = await page.textContent('#hpCodeSt');
  await page.screenshot({ path: path.join(DIR, `hodv-menu-${CODE}.png`) });
  await page.click('#hpNew');
  const t0 = Date.now(); let n = 0;
  while (Date.now() - t0 < 150000) {
    await page.waitForTimeout(350);
    const st = await page.evaluate(() => {
      const g = window.__hod; if (!g) return { done: true };
      const q = s => document.querySelector(s), vis = el => el && el.offsetParent !== null && !el.disabled;
      const me = g.players.find(p => p.human);
      const r = { phase: g.phase, round: g.round, over: !!g.over, vessel: me.vessel, david: me.cid === 'david' };
      const c = q('#cineSkip'); if (vis(c)) { c.click(); return r; }
      const m = q('#overlayRoot .modal');
      if (m) {
        if (m.querySelector('.vcard') && q('#vcGo')) { r.vesselCard = true; r.snap = 'card'; q('#vcGo').click(); return r; }
        if (m.querySelector('#vtGo')) {
          const t = m.querySelector('#vtT button:not([disabled])[aria-pressed="false"]'); if (t && !m.querySelector('#vtT [aria-pressed="true"]')) { t.click(); return r; }
          const opts = [...m.querySelectorAll('#vtC .opt:not([disabled])')]; const pick = opts.find(o => o.textContent.includes('☠')) || opts[0];
          if (pick && !m.querySelector('#vtC [aria-pressed="true"]')) { pick.click(); r.snap = 'plan'; return r; }
          const v = m.querySelector('#vtVs:not(.hidden) #vtV button:not([aria-pressed="true"])'); if (v && !m.querySelector('#vtV [aria-pressed="true"]')) { v.click(); return r; }
          if (vis(m.querySelector('#vtGo'))) { m.querySelector('#vtGo').click(); r.planned = true; }
          return r;
        }
        for (const id of ['#miGo', '#tcR', '#acYes']) { const b = m.querySelector(id); if (vis(b)) { b.click(); return r; } }
        const pk = m.querySelector('.pick button[data-id]'); if (pk) { pk.click(); return r; }
        const op = m.querySelector('.opts [data-l]'); if (op) { op.click(); return r; }
        if (m.querySelector('#heMenu')) { r.end = true; r.endText = m.innerText.slice(0, 200); return r; }
        const any = m.querySelector('.modal-foot .btn'); if (any) any.click();
        return r;
      }
      if (q('#hodMap.choosing')) { const l = [...document.querySelectorAll('.hloc')]; l[(g.round * 3) % l.length].click(); return r; }
      if (g.phase === 'social' && !g._chatted) {
        g._chatted = true; const other = g.players.find(p => !p.human && p.alive && p.cid !== 'david');
        const i = q('#hodChatIn'); if (i) { i.value = `${other.name}, where were you this morning?`; q('#hodChatSend').click(); r.chatTo = other.id; }
        return r;
      }
      if (g._chatted && !g._answer) { const f = q('#hodFeed').innerText; if (/\bAt The /.test(f.split('where were you this morning?').pop() || '')) { g._answer = true; r.chatAnswered = true; } }
      const es = q('[data-ha="endsocial"]'); if (vis(es) && g._answer) es.click();
      return r;
    });
    if (st.done) break;
    if (process.env.DEBUG && st.phase + st.round !== seen._p) { seen._p = st.phase + st.round; console.log('phase', seen._p, Math.round((Date.now() - t0) / 1000) + 's'); }
    if (st.vesselCard) seen.vesselCard = true;
    if (st.planned) seen.plan++;
    if (st.chatAnswered) seen.chatAnswered = true;
    if (st.david) seen.david = true;
    seen.vessel = st.vessel;
    if (st.snap) await page.screenshot({ path: path.join(DIR, `hodv-${CODE}-${String(++n).padStart(2, '0')}-${st.snap}.png`) });
    if (st.end) { seen.end = st.endText; await page.screenshot({ path: path.join(DIR, `hodv-${CODE}-end.png`) }); break; }
  }
  console.log(JSON.stringify({ keypad: msg, status, ...seen }, null, 1), '\nerrors:', errors.length ? errors.join('\n') : 'none');
  await browser.close();
})();
