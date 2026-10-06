// Plays The House of David in Chromium, answering every prompt, with screenshots.
const { chromium } = require('/opt/node22/lib/node_modules/playwright');
const path = require('path');
const passSplash = require('./splash');
const URL = 'file://' + path.join(__dirname, '..', 'faith-and-betrayal.html');
const DIR = process.env.SHOTS || path.join(__dirname, 'shots');
const mobile = process.argv[2] === 'mobile';
(async () => {
  const browser = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium-1194/chrome-linux/chrome' });
  const page = await browser.newPage({ viewport: mobile ? { width: 390, height: 844 } : { width: 1440, height: 900 } });
  const errors = [];
  page.on('pageerror', e => errors.push(e.message + '\n' + e.stack));
  await page.addInitScript(() => localStorage.setItem('fb_settings', JSON.stringify({ seenTut: true, speak: false, reduced: true })));
  await page.goto(URL); await passSplash(page); await page.waitForTimeout(500);
  await page.evaluate(() => { document.querySelectorAll('#overlayRoot .overlay').forEach(o => o.remove()); window.FBUI.hodStart(); });
  const t0 = Date.now(); let n = 0; const seen = new Set();
  while (Date.now() - t0 < 160000) {
    await page.waitForTimeout(350);
    const st = await page.evaluate(() => {
      const g = window.__hod; if (!g) return { done: true };
      const q = s => document.querySelector(s), vis = el => el && el.offsetParent !== null && !el.disabled;
      const r = { phase: g.phase, round: g.round, over: !!g.over };
      const c = q('#cineSkip'); if (vis(c)) { c.click(); r.k = 'cine'; return r; }
      const m = q('#overlayRoot .modal');
      if (m) {
        r.modal = (m.querySelector('h3, .tc-t') || {}).textContent;
        for (const id of ['#miGo', '#tcR', '#acYes']) { const b = m.querySelector(id); if (vis(b)) { b.click(); return r; } }
        const pk = m.querySelector('.pick button[data-id]'); if (pk) { pk.click(); return r; }
        const op = m.querySelector('.opts [data-l]'); if (op) { op.click(); return r; }
        const he = m.querySelector('#heMenu'); if (he) { r.end = true; return r; }
        const any = m.querySelector('.modal-foot .btn'); if (any) any.click();
        return r;
      }
      if (q('#hodMap.choosing')) { const l = [...document.querySelectorAll('.hloc')]; l[(g.round * 3) % l.length].click(); return r; }
      const sh = q('[data-ha="share"]'); if (sh && g.round % 2 === 1 && !g._shared) { g._shared = g.round; }
      const es = q('[data-ha="endsocial"]'); if (vis(es) && Math.random() < 0.3) { es.click(); }
      return r;
    });
    if (st.done) break;
    const sig = st.phase + st.round;
    if (!seen.has(sig) || st.modal && !seen.has(st.modal)) { seen.add(sig); if (st.modal) seen.add(st.modal); await page.screenshot({ path: path.join(DIR, `hod${mobile ? '-m' : ''}-${String(++n).padStart(2, '0')}-${sig}.png`) }); }
    if (st.end) { await page.screenshot({ path: path.join(DIR, `hod${mobile ? '-m' : ''}-zz-end.png`) }); break; }
  }
  const fin = await page.evaluate(() => window.__hod ? { over: window.__hod.over && window.__hod.over.kind, round: window.__hod.round } : 'menu');
  console.log('HOD', JSON.stringify(fin), 'errors:', errors.length ? errors.join('\n') : 'none');
  await browser.close();
})();
