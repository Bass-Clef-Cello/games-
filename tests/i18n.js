// Switches through every interface language (including right-to-left Hebrew) on the hub,
// on each page and in a running game, with high contrast, labels and reduced motion on.
const { chromium } = require('/opt/node22/lib/node_modules/playwright');
const path = require('path');
const passSplash = require('./splash');
const URL = 'file://' + path.join(__dirname, '..', 'faith-and-betrayal.html');
(async () => {
  const browser = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium-1194/chrome-linux/chrome' });
  const page = await browser.newPage({ viewport: { width: 1280, height: 820 } });
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.addInitScript(() => localStorage.setItem('fb_settings', JSON.stringify({ seenTut: true, skipIntro: true, speak: false, hc: true, labels: true, reduced: true, scale: 1.3 })));
  await page.goto(URL); await passSplash(page); await page.waitForTimeout(500);
  const missing = await page.evaluate(async () => {
    document.querySelectorAll('#overlayRoot .overlay').forEach(o => o.remove());
    const raw = [];
    for (const l of ['en', 'es', 'fr', 'it', 'de', 'pt', 'pl', 'la', 'el', 'he', 'ko']) {
      window.FBUI.setLang(l);
      for (const k of ['quests', 'characters', 'cards', 'shop', 'collections', 'library', 'achievements', 'profile']) window.FBUI.openPage(k);
      /* any dotted key left visible means a string has no translation and no English fallback */
      const txt = document.body.innerText;
      (txt.match(/\b(?:hub|tile|q|cg|rel|cd|cards|shop|shopd|coll|ach|profile|lib|play)\.[a-zA-Z]+\b/g) || []).forEach(m => raw.push(l + ':' + m));
    }
    window.FBUI.setLang('he');
    window.FBUI.startGame({ mode: 'single', humans: ['Tester'], chat: 'open', board: 'judea', rounds: 4, sharp: 1, aiAvatars: 'biblical', timers: { disc: 15000, mission: 8000, phar: 6000, vote: 10000 } });
    await new Promise(r => setTimeout(r, 1500));
    window.FBUI.setLang('ko');
    window.FBUI.setLang('en');
    return [...new Set(raw)];
  });
  await page.waitForTimeout(1500);
  console.log('i18n: untranslated keys shown:', missing.length ? missing.slice(0, 20).join(', ') : 'none', '| errors:', errors.length ? errors : 'none');
  await browser.close();
  process.exit(errors.length || missing.length ? 1 : 0);
})();
